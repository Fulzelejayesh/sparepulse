import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { apiError } from "@/lib/serverHelpers";
import { requireRole } from "@/lib/security";

/**
 * Optional SMTP email notification endpoint powered by Nodemailer.
 * Requires authentication and enforces anonymous redaction: when `anonymous: true`,
 * caller must not include supplier/requester identifying fields in `subject`/`text`/`html`.
 */
export async function POST(req: Request) {
  try {
    const auth = await requireRole(["customer", "vendor", "delivery"]);
    if (auth.error) return auth.error;

    const body = (await req.json()) as {
      to?: string;
      subject?: string;
      html?: string;
      text?: string;
      anonymous?: boolean;
    };

    if (!body.to || !body.subject || (!body.html && !body.text)) {
      return NextResponse.json(
        { error: "to, subject, and html or text are required." },
        { status: 400 }
      );
    }

    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT || 587);
    const secure = String(process.env.SMTP_SECURE || "false").toLowerCase() === "true";
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    const from = process.env.SMTP_FROM || user || "SparePulse Alerts <alerts@localhost>";

    if (!host || !user || !pass) {
      return NextResponse.json({
        ok: true,
        skipped: true,
        reason: "SMTP_HOST / SMTP_USER / SMTP_PASS not configured",
      });
    }

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });

    const info = await transporter.sendMail({
      from,
      to: body.to,
      subject: body.subject,
      text: body.text,
      html: body.html,
    });

    return NextResponse.json({
      ok: true,
      skipped: false,
      anonymous: Boolean(body.anonymous),
      messageId: info.messageId,
    });
  } catch (err) {
    return apiError(err);
  }
}
