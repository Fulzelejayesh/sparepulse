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
 * Allows the match owner (customer seller or vendor) to assign an accepted
 * blind request directly to a delivery rider so it immediately appears on
 * that rider's /delivery dashboard.
 *
 * - If anonymous: assigns chosen rider to Leg 1 (supplier -> neutral hub, NO requester data)
 *   and a separate rider to Leg 2 (neutral hub -> requester, NO supplier data).
 * - If named: assigns chosen rider to a single direct job (supplier -> requester).
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ matchId: string }> }
) {
  try {
    const auth = await requireRole(["customer", "vendor"]);
    if (auth.error) return auth.error;
    const { profile } = auth;
    const { matchId } = await context.params;

    const body = (await req.json()) as { rider_id?: string };
    const db = getSupabaseAdmin();

    const { data: match, error: mErr } = await db
      .from("blind_request_matches")
      .select("*")
      .eq("id", matchId)
      .maybeSingle();
    if (mErr) throw mErr;
    if (!match) {
      return NextResponse.json({ error: "Match not found." }, { status: 404 });
    }

    const owns =
      (profile.role === "customer" &&
        match.owner_type === "customer" &&
        match.owner_profile_id === profile.auth_user_id) ||
      (profile.role === "vendor" &&
        match.owner_type === "vendor" &&
        profile.vendor_node_id !== null &&
        Number(match.owner_node_id) === Number(profile.vendor_node_id));

    if (!owns) {
      return NextResponse.json({ error: "Not found or forbidden." }, { status: 404 });
    }

    if (match.status !== "accepted") {
      return NextResponse.json(
        { error: "Accept the request before assigning a delivery partner." },
        { status: 400 }
      );
    }

    const { data: requestRow } = await db
      .from("blind_requests")
      .select("*")
      .eq("id", match.request_id)
      .single();
    if (!requestRow) {
      return NextResponse.json({ error: "Parent request not found." }, { status: 404 });
    }

    // Check if delivery jobs already exist for this request
    const { data: existingJobs } = await db
      .from("delivery_jobs")
      .select("id, leg, assigned_rider_id, status")
      .eq("request_id", requestRow.id);
    if (existingJobs && existingJobs.length > 0) {
      return NextResponse.json({
        ok: true,
        already_assigned: true,
        package_code: requestRow.package_code,
        jobs: existingJobs,
      });
    }

    const { data: riders } = await db
      .from("profiles")
      .select("id, name, cluster")
      .eq("role", "delivery")
      .order("created_at", { ascending: true });
    if (!riders || riders.length === 0) {
      return NextResponse.json(
        { error: "No delivery riders available. Run npm run seed first." },
        { status: 503 }
      );
    }

    const chosenRider =
      riders.find((r) => r.id === body.rider_id) || riders[0];
    const effectiveAnonymous = Boolean(
      requestRow.effective_anonymous || match.supplier_requires_anonymous
    );

    const { data: inv } = await db
      .from("inventory_items")
      .select("id, encrypted_pickup_address, encrypted_pickup_phone")
      .eq("id", match.inventory_item_id)
      .maybeSingle();

    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const qrExp = Date.now() + 24 * 60 * 60 * 1000;
    let hubId: string | null = null;
    let pickupCode = "";

    if (effectiveAnonymous) {
      const { data: hub } = await db
        .from("delivery_hubs")
        .select("id, name")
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

      const leg2Rider = riders.find((r) => r.id !== chosenRider.id) || chosenRider;

      const { data: leg1Job, error: l1Err } = await db
        .from("delivery_jobs")
        .insert({
          request_id: requestRow.id,
          package_code: requestRow.package_code,
          leg: "leg1",
          is_anonymous: true,
          assigned_rider_id: chosenRider.id,
          hub_id: hub.id,
          encrypted_pickup_address: inv?.encrypted_pickup_address || null,
          encrypted_pickup_phone: inv?.encrypted_pickup_phone || null,
          pickup_label: "Supplier Pickup (Confidential)",
          dropoff_label: hub.name,
          dropoff_address: null,
          dropoff_phone: null,
          qr_token: signQrPayload({ pkg: requestRow.package_code, leg: "leg1", exp: qrExp }),
          status: "assigned",
        })
        .select("id")
        .single();
      if (l1Err) throw l1Err;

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
          dropoff_address: requestRow.delivery_address || "Pending requester address",
          dropoff_phone: requestRow.delivery_phone || "",
          qr_token: signQrPayload({ pkg: requestRow.package_code, leg: "leg2", exp: qrExp }),
          status: "assigned",
        })
        .select("id")
        .single();
      if (l2Err) throw l2Err;

      for (const spec of [
        { job_id: leg1Job.id, tp: "pickup" },
        { job_id: leg1Job.id, tp: "hub_dropoff" },
        { job_id: leg2Job.id, tp: "hub_pickup" },
        { job_id: leg2Job.id, tp: "delivery" },
      ]) {
        const plain = generateHandoverCode();
        const salt = crypto.randomBytes(16).toString("hex");
        await db.from("handover_codes").insert({
          job_id: spec.job_id,
          transfer_point: spec.tp,
          salt,
          code_hash: hashHandoverCode(plain, salt),
          expires_at: expiresAt,
        });
        if (spec.tp === "pickup") pickupCode = plain;
      }
    } else {
      const { data: directJob, error: dErr } = await db
        .from("delivery_jobs")
        .insert({
          request_id: requestRow.id,
          package_code: requestRow.package_code,
          leg: "direct",
          is_anonymous: false,
          assigned_rider_id: chosenRider.id,
          hub_id: null,
          encrypted_pickup_address: inv?.encrypted_pickup_address || null,
          encrypted_pickup_phone: inv?.encrypted_pickup_phone || null,
          pickup_label: "Supplier Pickup",
          dropoff_label: "Requester Delivery",
          dropoff_address: requestRow.delivery_address || "Pending requester address",
          dropoff_phone: requestRow.delivery_phone || "",
          qr_token: signQrPayload({ pkg: requestRow.package_code, leg: "direct", exp: qrExp }),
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
        if (tp === "pickup") pickupCode = plain;
      }
    }

    await db
      .from("blind_requests")
      .update({
        status: "in_delivery",
        effective_anonymous: effectiveAnonymous,
        hub_id: hubId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", requestRow.id);

    await writeAuditLog(db, {
      actorProfileId: profile.auth_user_id,
      actorRole: profile.role,
      action: "delivery.assigned_by_supplier",
      entityType: "blind_request",
      entityId: requestRow.id,
      metadata: {
        assigned_rider_id: chosenRider.id,
        effective_anonymous: effectiveAnonymous,
      },
    });

    return NextResponse.json({
      ok: true,
      package_code: requestRow.package_code,
      rider_name: chosenRider.name,
      effective_anonymous: effectiveAnonymous,
      pickup_handover_code: pickupCode,
    });
  } catch (err) {
    return apiError(err);
  }
}
