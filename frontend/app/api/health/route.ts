import { NextResponse } from "next/server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, configured: false, error: "Supabase env vars missing" },
      { status: 503 }
    );
  }
  try {
    const db = getSupabaseAdmin();
    const { error } = await db.from("nodes").select("id").limit(1);
    if (error) {
      return NextResponse.json(
        { ok: false, configured: true, error: error.message },
        { status: 500 }
      );
    }
    return NextResponse.json({
      ok: true,
      configured: true,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, configured: true, error: err instanceof Error ? err.message : "DB error" },
      { status: 500 }
    );
  }
}
