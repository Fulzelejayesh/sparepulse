import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import {
  generateHandoverCode,
  hashHandoverCode,
  requireRole,
  signQrPayload,
  writeAuditLog,
} from "@/lib/security";

/**
 * Requester confirms a matched blind request (including forced-anonymous notice)
 * and dispatches either:
 *   - Named (effective_anonymous === false): 1 direct job (supplier -> requester)
 *   - Anonymous (effective_anonymous === true): 2 neutral-hub jobs:
 *       leg1: platform-assigned rider, supplier -> neutral hub (NO requester data)
 *       leg2: requester's own rider, neutral hub -> requester (NO supplier data)
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireRole(["customer"]);
    if (auth.error) return auth.error;
    const { profile } = auth;
    const { id } = await context.params;

    const body = (await req.json()) as {
      delivery_address?: string;
      delivery_phone?: string;
      requester_rider_id?: string;
    };

    const db = getSupabaseAdmin();
    const { data: requestRow, error: rErr } = await db
      .from("blind_requests")
      .select("*")
      .eq("id", id)
      .eq("requester_profile_id", profile.auth_user_id)
      .maybeSingle();

    if (rErr) throw rErr;
    if (!requestRow) {
      return NextResponse.json({ error: "Request not found." }, { status: 404 });
    }
    if (requestRow.status !== "awaiting_confirmation" || !requestRow.accepted_match_id) {
      return NextResponse.json(
        { error: "Request is not awaiting confirmation." },
        { status: 400 }
      );
    }

    const deliveryAddress = (body.delivery_address || requestRow.delivery_address || "").trim();
    const deliveryPhone = (body.delivery_phone || requestRow.delivery_phone || "").trim();
    if (!deliveryAddress || !deliveryPhone) {
      return NextResponse.json(
        { error: "Delivery address and contact phone are required." },
        { status: 400 }
      );
    }

    const { data: match, error: mErr } = await db
      .from("blind_request_matches")
      .select("*")
      .eq("id", requestRow.accepted_match_id)
      .single();
    if (mErr || !match) {
      return NextResponse.json({ error: "Accepted match not found." }, { status: 404 });
    }

    const { data: inv } = await db
      .from("inventory_items")
      .select("id, encrypted_pickup_address, encrypted_pickup_phone, cluster")
      .eq("id", match.inventory_item_id)
      .single();

    // Find available riders
    const { data: riders } = await db
      .from("profiles")
      .select("id, name, email")
      .eq("role", "delivery")
      .order("created_at", { ascending: true });

    if (!riders || riders.length === 0) {
      return NextResponse.json(
        { error: "No delivery riders available. Run the seed script to provision riders." },
        { status: 503 }
      );
    }

    const effectiveAnonymous = Boolean(requestRow.effective_anonymous);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const qrExp = Date.now() + 24 * 60 * 60 * 1000;

    let hubId: string | null = null;
    const handoverPlaintextForRequester: Record<string, string> = {};

    if (effectiveAnonymous) {
      // Pick neutral hub
      const { data: hub } = await db
        .from("delivery_hubs")
        .select("id, name, address, cluster")
        .eq("active", true)
        .limit(1)
        .single();
      if (!hub) {
        return NextResponse.json(
          { error: "No neutral delivery hub configured." },
          { status: 503 }
        );
      }
      hubId = hub.id;

      // Leg 1: platform-assigned rider (different from leg 2 rider whenever possible)
      const leg1Rider = riders[0];
      const leg2Rider =
        riders.find((r) => r.id === body.requester_rider_id && r.id !== leg1Rider.id) ||
        riders[1] ||
        riders[0];

      const leg1Qr = signQrPayload({ pkg: requestRow.package_code, leg: "leg1", exp: qrExp });
      const leg2Qr = signQrPayload({ pkg: requestRow.package_code, leg: "leg2", exp: qrExp });

      // Leg 1 job: NEVER stores dropoff_address or dropoff_phone (requester is invisible!)
      const { data: leg1Job, error: l1Err } = await db
        .from("delivery_jobs")
        .insert({
          request_id: requestRow.id,
          package_code: requestRow.package_code,
          leg: "leg1",
          is_anonymous: true,
          assigned_rider_id: leg1Rider.id,
          hub_id: hub.id,
          encrypted_pickup_address: inv?.encrypted_pickup_address || null,
          encrypted_pickup_phone: inv?.encrypted_pickup_phone || null,
          pickup_label: "Supplier Pickup (Confidential)",
          dropoff_label: hub.name,
          dropoff_address: null,
          dropoff_phone: null,
          qr_token: leg1Qr,
          status: "assigned",
        })
        .select("id")
        .single();
      if (l1Err) throw l1Err;

      // Leg 2 job: NEVER stores encrypted_pickup_address or encrypted_pickup_phone (supplier is invisible!)
      const { data: leg2Job, error: l2Err } = await db
        .from("delivery_jobs")
        .insert({
          request_id: requestRow.id,
          package_code: requestRow.package_code,
          leg: "leg2",
          is_anonymous: true,
          assigned_rider_id: leg2Rider.id,
          hub_id: hub.id,
          encrypted_pickup_address: null,
          encrypted_pickup_phone: null,
          pickup_label: hub.name,
          dropoff_label: "Requester Destination",
          dropoff_address: deliveryAddress,
          dropoff_phone: deliveryPhone,
          qr_token: leg2Qr,
          status: "assigned",
        })
        .select("id")
        .single();
      if (l2Err) throw l2Err;

      // Generate HMAC-SHA256 hashed one-time codes for each transfer point
      const codeSpecs = [
        { job_id: leg1Job.id, transfer_point: "pickup" as const },
        { job_id: leg1Job.id, transfer_point: "hub_dropoff" as const },
        { job_id: leg2Job.id, transfer_point: "hub_pickup" as const },
        { job_id: leg2Job.id, transfer_point: "delivery" as const },
      ];
      for (const spec of codeSpecs) {
        const plain = generateHandoverCode();
        const salt = crypto.randomBytes(16).toString("hex");
        const codeHash = hashHandoverCode(plain, salt);
        await db.from("handover_codes").insert({
          job_id: spec.job_id,
          transfer_point: spec.transfer_point,
          salt,
          code_hash: codeHash,
          expires_at: expiresAt,
        });
        // Requester ONLY receives the final delivery handover code (never supplier pickup code!)
        if (spec.transfer_point === "delivery") {
          handoverPlaintextForRequester.delivery_code = plain;
        }
      }
    } else {
      // Direct single-leg delivery (named order)
      const directRider =
        riders.find((r) => r.id === body.requester_rider_id) || riders[0];
      const directQr = signQrPayload({
        pkg: requestRow.package_code,
        leg: "direct",
        exp: qrExp,
      });

      const { data: directJob, error: dErr } = await db
        .from("delivery_jobs")
        .insert({
          request_id: requestRow.id,
          package_code: requestRow.package_code,
          leg: "direct",
          is_anonymous: false,
          assigned_rider_id: directRider.id,
          hub_id: null,
          encrypted_pickup_address: inv?.encrypted_pickup_address || null,
          encrypted_pickup_phone: inv?.encrypted_pickup_phone || null,
          pickup_label: "Supplier Pickup",
          dropoff_label: "Requester Delivery",
          dropoff_address: deliveryAddress,
          dropoff_phone: deliveryPhone,
          qr_token: directQr,
          status: "assigned",
        })
        .select("id")
        .single();
      if (dErr) throw dErr;

      for (const tp of ["pickup", "delivery"] as const) {
        const plain = generateHandoverCode();
        const salt = crypto.randomBytes(16).toString("hex");
        await db.from("handover_codes").insert({
          job_id: directJob.id,
          transfer_point: tp,
          salt,
          code_hash: hashHandoverCode(plain, salt),
          expires_at: expiresAt,
        });
        if (tp === "delivery") {
          handoverPlaintextForRequester.delivery_code = plain;
        }
      }
    }

    const { error: uErr } = await db
      .from("blind_requests")
      .update({
        requester_confirmed: true,
        status: "in_delivery",
        delivery_address: deliveryAddress,
        delivery_phone: deliveryPhone,
        hub_id: hubId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", requestRow.id);
    if (uErr) throw uErr;

    await writeAuditLog(db, {
      actorProfileId: profile.auth_user_id,
      actorRole: profile.role,
      action: "blind_request.confirmed_and_dispatched",
      entityType: "blind_request",
      entityId: requestRow.id,
      metadata: { effective_anonymous: effectiveAnonymous },
    });

    return NextResponse.json({
      ok: true,
      request_id: requestRow.id,
      package_code: requestRow.package_code,
      effective_anonymous: effectiveAnonymous,
      status: "in_delivery",
      ...handoverPlaintextForRequester,
    });
  } catch (err) {
    return apiError(err);
  }
}
