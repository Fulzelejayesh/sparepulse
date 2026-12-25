import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import { decryptSecret, requireRole, writeAuditLog } from "@/lib/security";
import type { DeliveryJobDto, DeliveryJobStatus, DeliveryLeg } from "@/lib/types";

/**
 * Neutral delivery rider job list.
 * Enforces strict leg-based redaction:
 *  - leg1: decrypts supplier pickup address/phone ONLY for the assigned leg1 rider;
 *          NEVER includes requester dropoff address/phone/identity.
 *  - leg2: includes neutral hub pickup + requester dropoff address/phone;
 *          NEVER includes supplier pickup address/phone/identity.
 *  - direct: named single-leg order, both sides visible to assigned rider.
 */
export async function GET() {
  try {
    const auth = await requireRole(["delivery"]);
    if (auth.error) return auth.error;
    const { profile } = auth;

    const db = getSupabaseAdmin();
    const { data: jobs, error } = await db
      .from("delivery_jobs")
      .select("*")
      .eq("assigned_rider_id", profile.auth_user_id)
      .order("created_at", { ascending: false });
    if (error) throw error;

    const hubIds = Array.from(
      new Set((jobs || []).map((j) => j.hub_id).filter(Boolean))
    ) as string[];
    const hubMap = new Map<string, { name: string; cluster: string; address: string }>();
    if (hubIds.length > 0) {
      const { data: hubs } = await db
        .from("delivery_hubs")
        .select("id, name, cluster, address")
        .in("id", hubIds);
      for (const h of hubs || []) {
        hubMap.set(h.id, { name: h.name, cluster: h.cluster, address: h.address });
      }
    }

    const result: DeliveryJobDto[] = [];
    for (const j of jobs || []) {
      const leg = j.leg as DeliveryLeg;
      const dto: DeliveryJobDto = {
        id: j.id,
        package_code: j.package_code,
        leg,
        is_anonymous: Boolean(j.is_anonymous),
        status: j.status as DeliveryJobStatus,
        qr_token: j.qr_token,
        pickup_label: j.pickup_label,
        dropoff_label: j.dropoff_label,
        created_at: j.created_at,
        updated_at: j.updated_at,
      };

      if (j.hub_id && hubMap.has(j.hub_id)) {
        dto.hub = hubMap.get(j.hub_id);
      }

      // Leg 1 & Direct: decrypt supplier pickup info ONLY for the assigned rider
      if (leg === "leg1" || leg === "direct") {
        if (j.encrypted_pickup_address) {
          dto.pickup_address = decryptSecret(j.encrypted_pickup_address);
        }
        if (j.encrypted_pickup_phone) {
          dto.pickup_phone = decryptSecret(j.encrypted_pickup_phone);
        }
        await writeAuditLog(db, {
          actorProfileId: profile.auth_user_id,
          actorRole: profile.role,
          action: "delivery.pickup_identity_accessed",
          entityType: "delivery_job",
          entityId: j.id,
          metadata: { leg },
        });
      }

      // Leg 2 & Direct: include requester dropoff info (NEVER on leg1!)
      if (leg === "leg2" || leg === "direct") {
        dto.dropoff_address = j.dropoff_address || "";
        dto.dropoff_phone = j.dropoff_phone || "";
      }

      result.push(dto);
    }

    return NextResponse.json({ count: result.length, jobs: result });
  } catch (err) {
    return apiError(err);
  }
}
