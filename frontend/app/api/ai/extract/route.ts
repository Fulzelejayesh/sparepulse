import { NextResponse } from "next/server";
import { apiError } from "@/lib/serverHelpers";
import {
  CATEGORIES,
  type AvailabilityType,
  type CategoryType,
  type ConditionType,
  type InventoryDraftItem,
  type PartSpecs,
} from "@/lib/types";

const MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 MB

const EXTRACTION_PROMPT = `You are an industrial spare-parts inventory extractor.
Extract every spare part line item visible in the attached image or PDF document.

CRITICAL RULES:
- NEVER invent, guess, or fabricate missing specifications, prices, model numbers, or manufacturers.
- If a field is not explicitly visible in the document, omit it or use null.
- Keep raw_name as close to the original written/printed text as possible.
- normalized_name should clean abbreviations (e.g., "brg" -> "Bearing", "vlv" -> "Valve") without adding unverified specs.
- category must be one of: ${CATEGORIES.join(", ")} (or "" if unclear).
- condition must be one of: "New", "Unused Spare", "Refurbished" (default "New").
- availability_type must be one of: "Sell", "Emergency Borrow" (default "Sell").

Return ONLY a valid JSON array of objects with this shape:
[
  {
    "raw_name": "string",
    "normalized_name": "string",
    "model_number": "string or empty",
    "manufacturer": "string or empty",
    "category": "Bearing|Sensor|Belt|Valve|Motor|Electrical|Other|",
    "description": "string or empty",
    "quantity": number,
    "unit_price_inr": number or null,
    "lead_time_hours": number or null,
    "condition": "New|Unused Spare|Refurbished",
    "availability_type": "Sell|Emergency Borrow",
    "specs": {
      "bore_mm": number,
      "od_mm": number,
      "width_mm": number,
      "voltage_v": number,
      "current_a": number,
      "power_hp": number,
      "rpm": number,
      "load_kn": number,
      "belt_section": "string",
      "length_mm": number,
      "port_size": "string",
      "valve_type": "string",
      "output_type": "string",
      "sensing_range_mm": number,
      "material": "string",
      "ip_rating": "string"
    }
  }
]
Only include keys in "specs" that are explicitly present in the document.`;

function coerceCategory(raw: unknown): CategoryType {
  const s = String(raw || "").trim().toLowerCase();
  const exact = CATEGORIES.find((c) => c.toLowerCase() === s);
  if (exact) return exact;
  if (s.includes("brg") || s.includes("bear")) return "Bearing";
  if (s.includes("sens") || s.includes("prox")) return "Sensor";
  if (s.includes("belt")) return "Belt";
  if (s.includes("valv") || s.includes("vlv")) return "Valve";
  if (s.includes("motor") || s.includes("mtr")) return "Motor";
  if (s.includes("elec") || s.includes("relay") || s.includes("contactor")) return "Electrical";
  return "Other";
}

function cleanSpecs(raw: unknown): PartSpecs {
  if (!raw || typeof raw !== "object") return {};
  const result: PartSpecs = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (v === null || v === undefined || v === "") continue;
    if (typeof v === "number" && Number.isFinite(v)) {
      result[k] = v;
    } else if (typeof v === "string") {
      result[k] = v.trim();
    }
  }
  return result;
}

function parseJsonArrayFromText(text: string): unknown[] {
  const trimmed = text.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
  const start = candidate.indexOf("[");
  const end = candidate.lastIndexOf("]");
  const slice = start >= 0 && end > start ? candidate.slice(start, end + 1) : candidate;
  const parsed = JSON.parse(slice);
  return Array.isArray(parsed) ? parsed : [];
}

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "AI extraction is not configured. Add GEMINI_API_KEY to frontend/.env.local (or .env) to enable live PDF/image extraction.",
          configured: false,
        },
        { status: 503 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");
    const mode = String(formData.get("mode") || "register");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "A PDF or image file is required." }, { status: 400 });
    }
    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "File exceeds 15 MB limit for AI extraction." },
        { status: 400 }
      );
    }

    const mimeType =
      file.type || (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/jpeg");
    const base64Data = Buffer.from(await file.arrayBuffer()).toString("base64");

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const upstream = await fetch(geminiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              { text: EXTRACTION_PROMPT },
              {
                inlineData: {
                  mimeType,
                  data: base64Data,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0,
          responseMimeType: "application/json",
        },
      }),
    });

    const payload = (await upstream.json().catch(() => ({}))) as {
      error?: { message?: string };
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    if (!upstream.ok) {
      return NextResponse.json(
        { error: payload.error?.message || `Gemini API error (${upstream.status})` },
        { status: 502 }
      );
    }

    const text =
      payload.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || "")
        .join("\n")
        .trim() || "[]";

    const rawItems = parseJsonArrayFromText(text);
    const items: InventoryDraftItem[] = rawItems
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"))
      .map((row) => {
        const conditionRaw = String(row.condition || "New");
        const condition: ConditionType =
          conditionRaw === "Unused Spare" || conditionRaw === "Refurbished"
            ? conditionRaw
            : "New";
        const availRaw = String(row.availability_type || "Sell");
        const availability_type: AvailabilityType =
          availRaw === "Emergency Borrow" ? "Emergency Borrow" : "Sell";

        return {
          raw_name: String(row.raw_name || row.normalized_name || "").trim(),
          normalized_name: String(row.normalized_name || row.raw_name || "").trim(),
          model_number: String(row.model_number || "").trim(),
          manufacturer: String(row.manufacturer || "").trim(),
          category: coerceCategory(row.category),
          description: String(row.description || "").trim(),
          quantity: Math.max(1, Number(row.quantity) || 1),
          unit_price_inr:
            row.unit_price_inr !== null &&
            row.unit_price_inr !== undefined &&
            Number.isFinite(Number(row.unit_price_inr))
              ? Math.max(0, Number(row.unit_price_inr))
              : undefined,
          lead_time_hours:
            row.lead_time_hours !== null &&
            row.lead_time_hours !== undefined &&
            Number.isFinite(Number(row.lead_time_hours))
              ? Math.max(0, Number(row.lead_time_hours))
              : undefined,
          condition,
          availability_type,
          specs: cleanSpecs(row.specs),
        };
      })
      .filter((item) => Boolean(item.normalized_name));

    return NextResponse.json({
      mode,
      source: "gemini",
      model,
      count: items.length,
      items,
    });
  } catch (err) {
    return apiError(err);
  }
}
