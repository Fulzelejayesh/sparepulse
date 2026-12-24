import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import type { UserRole } from "@/lib/types";

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      email?: string;
      password?: string;
      name?: string;
      role?: UserRole;
      organization?: string;
      cluster?: string;
      designation?: string;
      vendor_node_id?: number;
    };

    const email = (body.email || "").trim().toLowerCase();
    const password = body.password || "";
    const name = (body.name || "").trim();
    const role: UserRole = body.role === "vendor" ? "vendor" : "engineer";

    if (!email || !password || !name) {
      return NextResponse.json(
        { error: "Name, email, and password are required." },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const db = getSupabaseAdmin();
    const { data: created, error: cErr } = await db.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name, role },
    });
    if (cErr || !created.user) {
      return NextResponse.json(
        { error: cErr?.message || "Could not create user." },
        { status: 400 }
      );
    }

    const appUserId = `usr-${role === "vendor" ? "vnd" : "eng"}-${Date.now().toString().slice(-6)}`;
    const profileRow = {
      id: created.user.id,
      app_user_id: appUserId,
      name,
      email,
      role,
      organization: (body.organization || "").trim(),
      cluster: (body.cluster || "Hingna MIDC").trim(),
      designation: (body.designation || (role === "vendor" ? "Store Manager" : "Maintenance Engineer")).trim(),
      vendor_node_id: role === "vendor" ? body.vendor_node_id ?? null : null,
      avatar_initials: makeInitials(name),
    };

    const { error: pErr } = await db.from("profiles").insert(profileRow);
    if (pErr) {
      await db.auth.admin.deleteUser(created.user.id).catch(() => undefined);
      throw pErr;
    }

    return NextResponse.json(
      {
        user: {
          id: appUserId,
          name: profileRow.name,
          email: profileRow.email,
          role: profileRow.role,
          organization: profileRow.organization,
          cluster: profileRow.cluster,
          designation: profileRow.designation,
          vendor_node_id: profileRow.vendor_node_id ?? undefined,
          avatar_initials: profileRow.avatar_initials,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return apiError(err);
  }
}
