import { NextResponse } from "next/server";
import { getSupabaseAdmin, getSupabaseAuthServer } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import type { AuthSession, User } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { email?: string; password?: string };
    const email = (body.email || "").trim().toLowerCase();
    const password = body.password || "";
    if (!email || !password) {
      return NextResponse.json(
        { error: "Please enter both email and password." },
        { status: 400 }
      );
    }

    const authClient = await getSupabaseAuthServer();
    const { data, error } = await authClient.auth.signInWithPassword({ email, password });
    if (error || !data.user || !data.session) {
      return NextResponse.json(
        { error: error?.message || "Invalid email or password." },
        { status: 401 }
      );
    }

    const db = getSupabaseAdmin();
    const { data: profile, error: pErr } = await db
      .from("profiles")
      .select("*")
      .eq("id", data.user.id)
      .maybeSingle();

    if (pErr) throw pErr;
    if (!profile) {
      return NextResponse.json(
        { error: "Account profile not found. Run the seed script or contact admin." },
        { status: 404 }
      );
    }

    const user: User = {
      id: profile.app_user_id || profile.id,
      name: profile.name,
      email: profile.email,
      role: profile.role,
      organization: profile.organization,
      cluster: profile.cluster,
      designation: profile.designation,
      vendor_node_id: profile.vendor_node_id ?? undefined,
      avatar_initials: profile.avatar_initials,
    };

    const session: AuthSession = {
      user,
      token: data.session.access_token,
      logged_in_at: new Date().toISOString(),
      is_mock: false,
    };

    return NextResponse.json({ session });
  } catch (err) {
    return apiError(err);
  }
}
