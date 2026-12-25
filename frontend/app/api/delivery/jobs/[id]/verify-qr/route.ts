import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import { requireRole, verifyQrPayload, writeAuditLog } from "@/lib/security";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireRole(["delivery"]);
    if (auth.error) return auth.error;
    const { profile } = auth;
    const { id: jobId } = await context.params;

    const body = (await req.json()) as { qr_token?: string };
    const token = (body.qr_token || "").trim();
    if (!token) {
      return NextResponse.json({ error: "qr_token is required." }, { status: 400 });
    }

    const db = getSupabaseAdmin();
    const { data: job } = await db
      .from("delivery_jobs")
      .select("id, package_code, leg")
      .eq("id", jobId)
      .eq("assigned_rider_id", profile.auth_user_id)
      .maybeSingle();

    if (!job) {
      return NextResponse.json({ error: "Delivery job not found." }, { status: 404 });
    }

    const parsed = verifyQrPayload(token);
    if (!parsed) {
      return NextResponse.json(
        { error: "QR signature invalid or expired." },
        { status: 403 }
      );
    }

    if (parsed.pkg !== job.package_code || parsed.leg !== job.leg) {
      return NextResponse.json(
        { error: "QR token does not match this delivery job." },
        { status: 403 }
      );
    }

    await writeAuditLog(db, {
      actorProfileId: profile.auth_user_id,
      actorRole: profile.role,
      action: "delivery.qr_verified",
      entityType: "delivery_job",
      entityId: job.id,
      metadata: { leg: job.leg },
    });

    return NextResponse.json({
      ok: true,
      package_code: parsed.pkg,
      leg: parsed.leg,
    });
  } catch (err) {
    return apiError(err);
  }
}
