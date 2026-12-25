import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError, nowStamp } from "@/lib/serverHelpers";
import {
  encryptSecret,
  requireRole,
  toOwnerInventoryDto,
  writeAuditLog,
} from "@/lib/security";
import type { InventoryDraftItem } from "@/lib/types";

function isOwner(
  existing: { owner_type?: string; owner_profile_id?: string | null; node_id?: number | null },
  profile: { role: string; auth_user_id: string; vendor_node_id: number | null }
): boolean {
  if (profile.role === "customer") {
    return (
      existing.owner_type === "customer" &&
      existing.owner_profile_id === profile.auth_user_id
    );
  }
  if (profile.role === "vendor") {
    return (
      existing.owner_type !== "customer" &&
      profile.vendor_node_id !== null &&
      Number(existing.node_id) === Number(profile.vendor_node_id)
    );
  }
  return false;
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireRole(["customer", "vendor"]);
    if (auth.error) return auth.error;
    const { profile } = auth;

    const { id } = await context.params;
    const itemId = Number(id);
    if (!Number.isFinite(itemId)) {
      return NextResponse.json({ error: "Invalid inventory id" }, { status: 400 });
    }

    const db = getSupabaseAdmin();
    const { data: existing, error: eErr } = await db
      .from("inventory_items")
      .select("id, owner_type, owner_profile_id, node_id")
      .eq("id", itemId)
      .maybeSingle();
    if (eErr) throw eErr;
    if (!existing || !isOwner(existing, profile)) {
      return NextResponse.json({ error: "Not found or forbidden." }, { status: 404 });
    }

    const body = (await req.json()) as Partial<InventoryDraftItem>;
    const patch: Record<string, unknown> = { last_updated: nowStamp() };
    if (body.raw_name !== undefined) patch.raw_name = body.raw_name.trim();
    if (body.normalized_name !== undefined) patch.normalized_name = body.normalized_name.trim();
    if (body.model_number !== undefined) patch.model_number = body.model_number.trim();
    if (body.manufacturer !== undefined) patch.manufacturer = body.manufacturer.trim();
    if (body.category !== undefined) patch.category = body.category;
    if (body.description !== undefined) patch.description = body.description.trim();
    if (body.quantity !== undefined) patch.quantity = Math.max(0, Number(body.quantity));
    if (body.unit_price_inr !== undefined)
      patch.unit_price_inr = Math.max(0, Number(body.unit_price_inr));
    if (body.lead_time_hours !== undefined)
      patch.lead_time_hours = Math.max(0, Number(body.lead_time_hours));
    if (body.condition !== undefined) patch.condition = body.condition;
    if (body.availability_type !== undefined) patch.availability_type = body.availability_type;
    if (body.specs !== undefined) patch.specs = body.specs;
    if (body.pickup_address !== undefined) {
      patch.encrypted_pickup_address = body.pickup_address
        ? encryptSecret(body.pickup_address.trim())
        : null;
    }
    if (body.pickup_phone !== undefined) {
      patch.encrypted_pickup_phone = body.pickup_phone
        ? encryptSecret(body.pickup_phone.trim())
        : null;
    }
    // Customers are ALWAYS anonymous; vendors can toggle require_anonymous
    patch.require_anonymous =
      profile.role === "customer"
        ? true
        : body.require_anonymous !== undefined
          ? Boolean(body.require_anonymous)
          : undefined;
    if (patch.require_anonymous === undefined) delete patch.require_anonymous;

    const { data, error } = await db
      .from("inventory_items")
      .update(patch)
      .eq("id", itemId)
      .select("*")
      .single();
    if (error) throw error;

    await writeAuditLog(db, {
      actorProfileId: profile.auth_user_id,
      actorRole: profile.role,
      action: "inventory.updated",
      entityType: "inventory_item",
      entityId: String(itemId),
    });

    return NextResponse.json({
      item: toOwnerInventoryDto(data as Record<string, unknown>),
    });
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireRole(["customer", "vendor"]);
    if (auth.error) return auth.error;
    const { profile } = auth;

    const { id } = await context.params;
    const itemId = Number(id);
    if (!Number.isFinite(itemId)) {
      return NextResponse.json({ error: "Invalid inventory id" }, { status: 400 });
    }

    const db = getSupabaseAdmin();
    const { data: existing, error: eErr } = await db
      .from("inventory_items")
      .select("id, owner_type, owner_profile_id, node_id")
      .eq("id", itemId)
      .maybeSingle();
    if (eErr) throw eErr;
    if (!existing || !isOwner(existing, profile)) {
      return NextResponse.json({ error: "Not found or forbidden." }, { status: 404 });
    }

    const { error } = await db.from("inventory_items").delete().eq("id", itemId);
    if (error) throw error;

    await writeAuditLog(db, {
      actorProfileId: profile.auth_user_id,
      actorRole: profile.role,
      action: "inventory.deleted",
      entityType: "inventory_item",
      entityId: String(itemId),
    });

    return NextResponse.json({ status: "deleted", id: itemId });
  } catch (err) {
    return apiError(err);
  }
}
