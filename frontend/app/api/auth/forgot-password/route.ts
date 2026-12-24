import { NextResponse } from "next/server";
import { getSupabaseAuthServer } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { email?: string };
    const email = (body.email || "").trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: "Email is required." }, { status: 400 });
    }

    const siteUrl =
      process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin;
    const authClient = await getSupabaseAuthServer();
    const { error } = await authClient.auth.resetPasswordForEmail(email, {
      redirectTo: `${siteUrl}/login?mode=reset`,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      message: "Password reset email sent. Check your inbox.",
    });
  } catch (err) {
    return apiError(err);
  }
}
