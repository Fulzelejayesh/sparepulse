import { NextResponse } from "next/server";
import { getSupabaseAdmin, getSupabaseAuthServer } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import type { AuthSession, User } from "@/lib/types";

export async function GET() {
  try {
    const authClient = await getSupabaseAuthServer();
    const {
      data: { user: authUser },
    } = await authClient.auth.getUser();
    if (!authUser) {
      return NextResponse.json({ session: null });
    }

    const db = getSupabaseAdmin();
    const { data: profile, error } = await db
      .from("profiles")
      .select("*")
      .eq("id", authUser.id)
      .maybeSingle();

    if (error) throw error;
    if (!profile) return NextResponse.json({ session: null });

    const {
      data: { session: sbSession },
    } = await authClient.auth.getSession();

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
      token: sbSession?.access_token || "",
      logged_in_at: new Date().toISOString(),
      is_mock: false,
    };

    return NextResponse.json({ session });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const authClient = await getSupabaseAuthServer();
    const {
      data: { user: authUser },
    } = await authClient.auth.getUser();
    if (!authUser) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const patch = (await req.json()) as Partial<User>;
    const allowed: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (patch.name !== undefined) allowed.name = patch.name;
    if (patch.organization !== undefined) allowed.organization = patch.organization;
    if (patch.cluster !== undefined) allowed.cluster = patch.cluster;
    if (patch.designation !== undefined) allowed.designation = patch.designation;
    if (patch.avatar_initials !== undefined) allowed.avatar_initials = patch.avatar_initials;

    const db = getSupabaseAdmin();
    const { data: profile, error } = await db
      .from("profiles")
      .update(allowed)
      .eq("id", authUser.id)
      .select("*")
      .single();

    if (error) throw error;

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
    return NextResponse.json({ user });
  } catch (err) {
    return apiError(err);
  }
}
