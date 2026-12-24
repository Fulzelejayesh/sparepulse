import { NextResponse } from "next/server";
import { getSupabaseAuthServer } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { password?: string };
    const password = body.password || "";
    if (password.length < 6) {
      return NextResponse.json(
        { error: "New password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const authClient = await getSupabaseAuthServer();
    const {
      data: { user },
    } = await authClient.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
    }

    const { error } = await authClient.auth.updateUser({ password });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true, message: "Password updated." });
  } catch (err) {
    return apiError(err);
  }
}
