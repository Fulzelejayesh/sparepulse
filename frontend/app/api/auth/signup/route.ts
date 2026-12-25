import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import { writeAuditLog } from "@/lib/security";

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Security: Self-signup ALWAYS creates a standard 'customer' account.
 * Callers cannot assign themselves 'vendor' or 'delivery' roles (those must
 * be provisioned by an admin / seed script).
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      email?: string;
      password?: string;
      name?: string;
      role?: string;
      organization?: string;
      cluster?: string;
      designation?: string;
    };

    if (body.role && body.role !== "customer") {
      return NextResponse.json(
        {
          error:
            "Self-signup only allows 'customer' accounts. Vendor and delivery accounts must be provisioned by an administrator.",
        },
        { status: 403 }
      );
    }

    const email = (body.email || "").trim().toLowerCase();
    const password = body.password || "";
    const name = (body.name || "").trim();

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
      user_metadata: { name, role: "customer" },
    });
    if (cErr || !created.user) {
      return NextResponse.json(
        { error: cErr?.message || "Could not create user." },
        { status: 400 }
      );
    }

    const appUserId = `usr-cst-${crypto.randomUUID().slice(0, 8)}`;
    const profileRow = {
      id: created.user.id,
      app_user_id: appUserId,
      name,
      email,
      role: "customer" as const,
      organization: (body.organization || "").trim(),
      cluster: (body.cluster || "Hingna MIDC").trim(),
      designation: (body.designation || "Maintenance Lead").trim(),
      vendor_node_id: null,
      avatar_initials: makeInitials(name),
    };

    const { error: pErr } = await db.from("profiles").insert(profileRow);
    if (pErr) {
      await db.auth.admin.deleteUser(created.user.id).catch(() => undefined);
      throw pErr;
    }

    await writeAuditLog(db, {
      actorProfileId: created.user.id,
      actorRole: "customer",
      action: "auth.signup",
      entityType: "profile",
      entityId: created.user.id,
    });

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
          avatar_initials: profileRow.avatar_initials,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return apiError(err);
  }
}
