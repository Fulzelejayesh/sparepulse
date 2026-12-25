import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import { generateOpaquePackageCode, requireRole, writeAuditLog } from "@/lib/security";
import type { SosRequestItem } from "@/lib/types";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireRole(["vendor"]);
    if (auth.error) return auth.error;
    const { profile } = auth;
    if (!profile.vendor_node_id) {
      return NextResponse.json(
        { error: "Vendor account is not linked to a node." },
        { status: 400 }
      );
    }

    const { id } = await context.params;
    const sosId = Number(id);
    const db = getSupabaseAdmin();

    const { data: node, error: nErr } = await db
      .from("nodes")
      .select("id, name, node_type, cluster, phone, lat, lng")
      .eq("id", profile.vendor_node_id)
      .single();
    if (nErr || !node) {
      return NextResponse.json({ error: "Vendor node not found." }, { status: 404 });
    }

    // Random opaque pass code (never sequential SP-XXXX)
    const passCode = generateOpaquePackageCode();
    const { data, error } = await db
      .from("sos_requests")
      .update({
        status: "CLAIMED",
        claimed_by_node_id: node.id,
        pass_code: passCode,
      })
      .eq("id", sosId)
      .select("*")
      .single();
    if (error) throw error;

    await writeAuditLog(db, {
      actorProfileId: profile.auth_user_id,
      actorRole: profile.role,
      action: "sos.claimed",
      entityType: "sos_request",
      entityId: String(sosId),
    });

    const updated: SosRequestItem = {
      ...data,
      claimed_node: node,
    };
    return NextResponse.json({ request: updated });
  } catch (err) {
    return apiError(err);
  }
}
