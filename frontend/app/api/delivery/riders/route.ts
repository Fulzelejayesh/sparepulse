import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import { requireRole } from "@/lib/security";

/**
 * Lists neutral delivery riders (allow-listed id, name, cluster only — no email/phone).
 */
export async function GET() {
  try {
    const auth = await requireRole(["customer", "vendor"]);
    if (auth.error) return auth.error;

    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from("profiles")
      .select("id, name, cluster")
      .eq("role", "delivery")
      .order("name", { ascending: true });
    if (error) throw error;

    return NextResponse.json({ count: (data || []).length, riders: data || [] });
  } catch (err) {
    return apiError(err);
  }
}
