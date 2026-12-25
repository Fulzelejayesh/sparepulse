import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import {
  requireRole,
  verifyHandoverCodeHash,
  writeAuditLog,
} from "@/lib/security";
import type { DeliveryJobStatus } from "@/lib/types";

const ALLOWED_TRANSITIONS: Record<DeliveryJobStatus, DeliveryJobStatus[]> = {
  assigned: ["accepted", "cancelled"],
  accepted: ["picked_up", "cancelled"],
  picked_up: ["at_hub", "delivered"],
  at_hub: ["delivered"],
  delivered: [],
  cancelled: [],
};

function requiredTransferPoint(
  leg: string,
  nextStatus: DeliveryJobStatus
): "pickup" | "hub_dropoff" | "hub_pickup" | "delivery" | null {
  if (nextStatus === "picked_up") {
    return leg === "leg2" ? "hub_pickup" : "pickup";
  }
  if (nextStatus === "at_hub" && leg === "leg1") {
    return "hub_dropoff";
  }
  if (nextStatus === "delivered" && (leg === "direct" || leg === "leg2")) {
    return "delivery";
  }
  return null;
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireRole(["delivery"]);
    if (auth.error) return auth.error;
    const { profile } = auth;
    const { id: jobId } = await context.params;

    const body = (await req.json()) as {
      status?: DeliveryJobStatus;
      handover_code?: string;
    };

    const nextStatus = body.status;
    if (!nextStatus) {
      return NextResponse.json({ error: "status is required." }, { status: 400 });
    }

    const db = getSupabaseAdmin();
    const { data: job, error: jErr } = await db
      .from("delivery_jobs")
      .select("*")
      .eq("id", jobId)
      .eq("assigned_rider_id", profile.auth_user_id)
      .maybeSingle();

    if (jErr) throw jErr;
    // Uniform 404 prevents IDOR across riders
    if (!job) {
      return NextResponse.json({ error: "Delivery job not found." }, { status: 404 });
    }

    const currentStatus = job.status as DeliveryJobStatus;
    if (!ALLOWED_TRANSITIONS[currentStatus]?.includes(nextStatus)) {
      return NextResponse.json(
        { error: `Invalid transition from "${currentStatus}" to "${nextStatus}".` },
        { status: 400 }
      );
    }

    // Verify one-time HMAC-SHA256 handover code for physical transfers
    const transferPoint = requiredTransferPoint(job.leg, nextStatus);
    if (transferPoint) {
      const providedCode = (body.handover_code || "").trim();
      if (!providedCode) {
        return NextResponse.json(
          { error: `One-time handover code required for ${transferPoint}.` },
          { status: 400 }
        );
      }

      const { data: codeRow, error: cErr } = await db
        .from("handover_codes")
        .select("*")
        .eq("job_id", job.id)
        .eq("transfer_point", transferPoint)
        .maybeSingle();
      if (cErr) throw cErr;

      if (!codeRow) {
        return NextResponse.json({ error: "Handover code not found." }, { status: 400 });
      }
      if (codeRow.used_at) {
        return NextResponse.json(
          { error: "Handover code has already been used." },
          { status: 400 }
        );
      }
      if (new Date(codeRow.expires_at).getTime() < Date.now()) {
        return NextResponse.json(
          { error: "Handover code has expired." },
          { status: 400 }
        );
      }
      if (codeRow.attempts >= codeRow.max_attempts) {
        return NextResponse.json(
          { error: "Too many failed attempts. Handover code locked." },
          { status: 429 }
        );
      }

      const valid = verifyHandoverCodeHash(providedCode, codeRow.salt, codeRow.code_hash);
      if (!valid) {
        await db
          .from("handover_codes")
          .update({ attempts: codeRow.attempts + 1 })
          .eq("id", codeRow.id);
        await writeAuditLog(db, {
          actorProfileId: profile.auth_user_id,
          actorRole: profile.role,
          action: "handover_code.failed",
          entityType: "delivery_job",
          entityId: job.id,
          metadata: { transfer_point: transferPoint, attempts: codeRow.attempts + 1 },
        });
        return NextResponse.json(
          { error: "Invalid handover code." },
          { status: 403 }
        );
      }

      // Mark single-use code consumed
      await db
        .from("handover_codes")
        .update({ used_at: new Date().toISOString(), attempts: codeRow.attempts + 1 })
        .eq("id", codeRow.id);
    }

    const now = new Date().toISOString();
    const { data: updated, error: uErr } = await db
      .from("delivery_jobs")
      .update({ status: nextStatus, updated_at: now })
      .eq("id", job.id)
      .select("id, package_code, leg, status, updated_at")
      .single();
    if (uErr) throw uErr;

    // If final leg delivered, mark parent blind request completed
    if (nextStatus === "delivered" && (job.leg === "direct" || job.leg === "leg2")) {
      await db
        .from("blind_requests")
        .update({ status: "completed", updated_at: now })
        .eq("id", job.request_id);
    }

    await writeAuditLog(db, {
      actorProfileId: profile.auth_user_id,
      actorRole: profile.role,
      action: `delivery.status_${nextStatus}`,
      entityType: "delivery_job",
      entityId: job.id,
      metadata: { leg: job.leg, transfer_point: transferPoint },
    });

    return NextResponse.json({ ok: true, job: updated });
  } catch (err) {
    return apiError(err);
  }
}
