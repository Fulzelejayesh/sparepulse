import { NextResponse } from "next/server";
import { getSupabaseAuthServer } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";

export async function POST() {
  try {
    const authClient = await getSupabaseAuthServer();
    await authClient.auth.signOut();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err);
  }
}
