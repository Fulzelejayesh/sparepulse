import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import { computeEtaBand, requireRole, writeAuditLog } from "@/lib/security";

export async function POST(
  req: Request,
  context: { params: Promise<{ matchId: string }> }
) {
  try {
    const auth = await requireRole(["customer", "vendor"]);
    if (auth.error) return auth.error;
    const { profile } = auth;
    const { matchId } = await context.params;

    const body = (await req.json()) as {
      decision?: "accept" | "decline";
      require_anonymous?: boolean;
    };

    if (body.decision !== "accept" && body.decision !== "decline") {
      return NextResponse.json(
        { error: "decision must be 'accept' or 'decline'." },
        { status: 400 }
      );
    }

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

    // Strict ownership verification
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

    if (match.status !== "pending") {
      return NextResponse.json(
        { error: `Match already ${match.status}.` },
        { status: 409 }
      );
    }

    const now = new Date().toISOString();
    if (body.decision === "decline") {
      await db
        .from("blind_request_matches")
        .update({ status: "declined", responded_at: now })
        .eq("id", matchId);

      // If ALL matches are now declined, mark request 'no_match'
      // so declined and no_match look IDENTICAL to the requester.
      const { data: remaining } = await db
        .from("blind_request_matches")
        .select("id, status")
        .eq("request_id", match.request_id);

      const hasPendingOrAccepted = (remaining || []).some(
        (m) => m.status === "pending" || m.status === "accepted"
      );
      if (!hasPendingOrAccepted) {
        await db
          .from("blind_requests")
          .update({ status: "no_match", updated_at: now })
          .eq("id", match.request_id);
      }

      await writeAuditLog(db, {
        actorProfileId: profile.auth_user_id,
        actorRole: profile.role,
        action: "blind_match.declined",
        entityType: "blind_request",
        entityId: match.request_id,
      });

      return NextResponse.json({ ok: true, status: "declined" });
    }

    // ACCEPT path: customer-owned stock is ALWAYS anonymous
    const supplierRequiresAnon =
      match.owner_type === "customer"
        ? true
        : Boolean(body.require_anonymous || match.supplier_requires_anonymous);

    const { data: reqRow } = await db
      .from("blind_requests")
      .select("*")
      .eq("id", match.request_id)
      .single();
    if (!reqRow) {
      return NextResponse.json({ error: "Parent request not found." }, { status: 404 });
    }

    const effectiveAnonymous = Boolean(reqRow.requested_anonymous || supplierRequiresAnon);
    const forcedBySupplier = Boolean(!reqRow.requested_anonymous && supplierRequiresAnon);
    const unitPrice = Number(match.unit_price_inr || 0);
    const totalPrice = unitPrice * Number(reqRow.quantity || 1);

    await db
      .from("blind_request_matches")
      .update({
        status: "accepted",
        supplier_requires_anonymous: supplierRequiresAnon,
        responded_at: now,
      })
      .eq("id", matchId);

    // Supersede other pending matches for the same request
    await db
      .from("blind_request_matches")
      .update({ status: "superseded", responded_at: now })
      .eq("request_id", match.request_id)
      .eq("status", "pending")
      .neq("id", matchId);

    await db
      .from("blind_requests")
      .update({
        accepted_match_id: matchId,
        effective_anonymous: effectiveAnonymous,
        forced_anonymous_by_supplier: forcedBySupplier,
        status: "awaiting_confirmation",
        eta_band: computeEtaBand(Number(match.lead_time_hours || 2)),
        unit_price_inr: unitPrice,
        total_price_inr: totalPrice,
        updated_at: now,
      })
      .eq("id", match.request_id);

    await writeAuditLog(db, {
      actorProfileId: profile.auth_user_id,
      actorRole: profile.role,
      action: "blind_match.accepted",
      entityType: "blind_request",
      entityId: match.request_id,
      metadata: {
        effective_anonymous: effectiveAnonymous,
        forced_by_supplier: forcedBySupplier,
      },
    });

    return NextResponse.json({
      ok: true,
      status: "accepted",
      effective_anonymous: effectiveAnonymous,
      branding_warning: effectiveAnonymous,
      notice: effectiveAnonymous
        ? "Anonymous delivery active: remove all company branding, labels, and invoices from the outside of the package."
        : "Named delivery accepted. Awaiting requester confirmation.",
    });
  } catch (err) {
    return apiError(err);
  }
}
