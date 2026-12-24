import * as XLSX from "xlsx";
import { isDuplicateInventoryItem, validateInventoryDraft } from "./inventoryValidation";
import {
  CATEGORIES,
  type AvailabilityType,
  type CategoryType,
  type ConditionType,
  type ImportRowDraft,
  type ImportSourceType,
  type InventoryItem,
  type PartSpecs,
} from "./types";

// Provider-independent extraction module.
// Real SheetJS parsing is used for .xlsx and .csv files.
// PDF & image extraction uses a clearly labelled mock adapter until an OCR/LLM provider is attached.

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function pickField(row: Record<string, unknown>, aliases: string[]): string {
  const entries = Object.entries(row);
  for (const alias of aliases) {
    const found = entries.find(([k]) => normalizeHeader(k).includes(alias));
    if (found && found[1] !== undefined && found[1] !== null && String(found[1]).trim() !== "") {
      return String(found[1]).trim();
    }
  }
  return "";
}

function coerceCategory(raw: string): CategoryType | "" {
  const t = raw.trim().toLowerCase();
  const exact = CATEGORIES.find((c) => c.toLowerCase() === t);
  if (exact) return exact;
  if (t.includes("brg") || t.includes("bear")) return "Bearing";
  if (t.includes("sens") || t.includes("prox")) return "Sensor";
  if (t.includes("belt")) return "Belt";
  if (t.includes("valv") || t.includes("vlv")) return "Valve";
  if (t.includes("motor") || t.includes("mtr")) return "Motor";
  if (t.includes("elec") || t.includes("relay") || t.includes("contactor")) return "Electrical";
  return "";
}

function coerceCondition(raw: string): ConditionType {
  const t = raw.toLowerCase();
  if (t.includes("refurb")) return "Refurbished";
  if (t.includes("unused") || t.includes("spare")) return "Unused Spare";
  return "New";
}

function coerceAvailability(raw: string): AvailabilityType {
  return raw.toLowerCase().includes("borrow") ? "Emergency Borrow" : "Sell";
}

export function revalidateImportDraft(
  draft: ImportRowDraft,
  existing: InventoryItem[],
  vendorNodeId: number
): ImportRowDraft {
  const validation = validateInventoryDraft({
    raw_name: draft.raw_name || draft.normalized_name,
    normalized_name: draft.normalized_name,
    category: (draft.category || undefined) as CategoryType | undefined,
    quantity: Number(draft.quantity),
    unit_price_inr: draft.unit_price_inr !== "" ? Number(draft.unit_price_inr) : undefined,
    lead_time_hours: draft.lead_time_hours !== "" ? Number(draft.lead_time_hours) : undefined,
  });

  const isDup = isDuplicateInventoryItem(
    {
      model_number: draft.model_number,
      manufacturer: draft.manufacturer,
      normalized_name: draft.normalized_name,
      node_id: vendorNodeId,
    },
    existing
  );

  const issues = [...validation.errors];
  if (isDup) {
    issues.push("Potential duplicate of existing inventory item.");
  }

  return {
    ...draft,
    issues,
    is_duplicate: isDup,
  };
}

function mapRawRowToDraft(
  row: Record<string, unknown>,
  index: number,
  existing: InventoryItem[],
  vendorNodeId: number
): ImportRowDraft {
  const name = pickField(row, ["productname", "normalizedname", "name", "item", "desc", "part"]);
  const model = pickField(row, ["modelnumber", "model", "sku", "partno"]);
  const mfg = pickField(row, ["manufacturer", "brand", "make"]);
  const catRaw = pickField(row, ["category", "type", "group"]);
  const qty = pickField(row, ["quantity", "qty", "stock", "count"]);
  const price = pickField(row, ["unitprice", "price", "rate", "cost"]);
  const lead = pickField(row, ["leadtime", "lead", "eta", "hours"]);
  const desc = pickField(row, ["description", "notes", "remarks"]);
  const condRaw = pickField(row, ["condition", "state"]);
  const availRaw = pickField(row, ["availability", "mode"]);

  // Only populate specs explicitly present in the file — never invent missing specs
  const specs: PartSpecs = {};
  const bore = pickField(row, ["bore", "boremm"]);
  const od = pickField(row, ["od", "outerdiameter", "odmm"]);
  const width = pickField(row, ["width", "widthmm"]);
  const volt = pickField(row, ["voltage", "volt"]);
  const curr = pickField(row, ["current", "amp"]);
  const hp = pickField(row, ["power", "hp"]);
  const rpm = pickField(row, ["rpm"]);
  const mat = pickField(row, ["material"]);
  const port = pickField(row, ["portsize", "port"]);
  const outType = pickField(row, ["outputtype", "output"]);
  const beltSec = pickField(row, ["beltsection", "section"]);
  const len = pickField(row, ["length", "lengthmm"]);

  if (bore && !Number.isNaN(Number(bore))) specs.bore_mm = Number(bore);
  if (od && !Number.isNaN(Number(od))) specs.od_mm = Number(od);
  if (width && !Number.isNaN(Number(width))) specs.width_mm = Number(width);
  if (volt && !Number.isNaN(Number(volt))) specs.voltage_v = Number(volt);
  if (curr && !Number.isNaN(Number(curr))) specs.current_a = Number(curr);
  if (hp && !Number.isNaN(Number(hp))) specs.power_hp = Number(hp);
  if (rpm && !Number.isNaN(Number(rpm))) specs.rpm = Number(rpm);
  if (len && !Number.isNaN(Number(len))) specs.length_mm = Number(len);
  if (mat) specs.material = mat;
  if (port) specs.port_size = port;
  if (outType) specs.output_type = outType;
  if (beltSec) specs.belt_section = beltSec;

  const base: ImportRowDraft = {
    row_id: `row-${Date.now()}-${index}`,
    raw_name: name || model || `Row ${index + 1}`,
    normalized_name: name,
    model_number: model,
    manufacturer: mfg,
    category: coerceCategory(catRaw),
    description: desc,
    quantity: qty,
    unit_price_inr: price,
    lead_time_hours: lead,
    condition: coerceCondition(condRaw),
    availability_type: coerceAvailability(availRaw),
    specs,
    issues: [],
    is_duplicate: false,
    selected: true,
  };

  return revalidateImportDraft(base, existing, vendorNodeId);
}

export async function parseSpreadsheetFile(
  file: File,
  existing: InventoryItem[],
  vendorNodeId: number
): Promise<{ rows: ImportRowDraft[]; sourceType: ImportSourceType; isMock: boolean }> {
  const lower = file.name.toLowerCase();
  const sourceType: ImportSourceType = lower.endsWith(".csv") ? "csv" : "xlsx";
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error("The uploaded spreadsheet has no readable sheets.");
  }
  const sheet = workbook.Sheets[sheetName];
  const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: "",
  });

  if (jsonRows.length === 0) {
    throw new Error("No data rows found in the uploaded file.");
  }

  const rows = jsonRows.map((r, i) => mapRawRowToDraft(r, i, existing, vendorNodeId));
  return { rows, sourceType, isMock: false };
}

// Live Gemini API extraction for PDF invoices & images via POST /api/ai/extract.
// Falls back to the clearly labelled mock adapter ONLY if GEMINI_API_KEY is not configured (503).
export async function mockExtractDocumentFile(
  file: File,
  existing: InventoryItem[],
  vendorNodeId: number
): Promise<{ rows: ImportRowDraft[]; sourceType: ImportSourceType; isMock: boolean; notice: string }> {
  const lower = file.name.toLowerCase();
  const sourceType: ImportSourceType = lower.endsWith(".pdf") ? "pdf" : "image";

  try {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("mode", sourceType);
    const res = await fetch("/api/ai/extract", { method: "POST", body: formData });
    if (res.ok) {
      const data = (await res.json()) as {
        model?: string;
        items?: Array<{
          raw_name: string;
          normalized_name: string;
          model_number?: string;
          manufacturer?: string;
          category: CategoryType;
          description?: string;
          quantity: number;
          unit_price_inr?: number;
          lead_time_hours?: number;
          condition: ConditionType;
          availability_type: AvailabilityType;
          specs?: PartSpecs;
        }>;
      };
      const rows = (data.items || []).map((item, i) =>
        revalidateImportDraft(
          {
            row_id: `ai-${Date.now()}-${i}`,
            raw_name: item.raw_name || item.normalized_name,
            normalized_name: item.normalized_name,
            model_number: item.model_number || "",
            manufacturer: item.manufacturer || "",
            category: item.category || "",
            description: item.description || "",
            quantity: String(item.quantity ?? ""),
            unit_price_inr:
              item.unit_price_inr !== undefined ? String(item.unit_price_inr) : "",
            lead_time_hours:
              item.lead_time_hours !== undefined ? String(item.lead_time_hours) : "",
            condition: item.condition || "New",
            availability_type: item.availability_type || "Sell",
            specs: item.specs || {},
            issues: [],
            is_duplicate: false,
            selected: true,
          },
          existing,
          vendorNodeId
        )
      );
      return {
        rows,
        sourceType,
        isMock: false,
        notice: `Extracted ${rows.length} rows from "${file.name}" using Gemini (${data.model || "gemini-2.5-flash"}). Verify specs and quantities before importing.`,
      };
    }
    if (res.status !== 503) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errData.error || `AI extraction failed (${res.status})`);
    }
  } catch (err) {
    // Re-throw real API errors; only fall back to mock when GEMINI_API_KEY is unconfigured (503)
    if (err instanceof Error && !err.message.includes("Failed to fetch")) {
      throw err;
    }
  }

  const simulatedRawRows: Record<string, unknown>[] =
    sourceType === "pdf"
      ? [
          {
            "Product Name": "SKF 6204-2RSH Deep Groove Ball Bearing",
            "Model Number": "6204-2RSH",
            Manufacturer: "SKF",
            Category: "Bearing",
            Quantity: 10,
            "Unit Price": 380,
            "Lead Time": 2,
            bore_mm: 20,
            od_mm: 47,
            // width_mm intentionally omitted to avoid fabricating missing specs
            Description: "Extracted from PDF invoice line 1 (verify width before import).",
          },
          {
            "Product Name": "Omron M12 Inductive Proximity Sensor",
            "Model Number": "E2B-M12KS04-WP-B1",
            Manufacturer: "Omron",
            Category: "Sensor",
            Quantity: 4,
            "Unit Price": 1420,
            "Lead Time": 1,
            voltage_v: 24,
            output_type: "PNP",
            mounting: "M12",
            Description: "Duplicate test row from PDF invoice.",
          },
        ]
      : [
          {
            "Product Name": "Fenner Classical V-Belt B-56",
            "Model Number": "PB-B56",
            Manufacturer: "Fenner",
            Category: "Belt",
            Quantity: 6,
            "Unit Price": 365,
            "Lead Time": 1.5,
            belt_section: "B",
            // length_mm intentionally left blank so vendor confirms label
            Description: "Extracted from label photo (length missing — please enter manually).",
          },
          {
            "Product Name": "24V DC Solenoid Valve",
            "Model Number": "4V210-08",
            Manufacturer: "Airtac",
            Category: "Valve",
            Quantity: "",
            "Unit Price": 1490,
            "Lead Time": 2,
            voltage_v: 24,
            Description: "Quantity unreadable on image — please verify before import.",
          },
        ];

  const rows = simulatedRawRows.map((r, i) => mapRawRowToDraft(r, i, existing, vendorNodeId));
  return {
    rows,
    sourceType,
    isMock: true,
    notice: `GEMINI_API_KEY not configured — showing mock ${sourceType.toUpperCase()} preview for "${file.name}". Add GEMINI_API_KEY to .env.local for live AI extraction.`,
  };
}

export function downloadSampleInventoryTemplate(format: "xlsx" | "csv" = "xlsx"): void {
  const sampleRows = [
    {
      "Product Name": "SKF 6204-2RS1 Ball Bearing",
      "Model Number": "6204-2RS1",
      Manufacturer: "SKF",
      Category: "Bearing",
      Quantity: 12,
      "Unit Price": 395,
      "Lead Time": 1,
      Condition: "New",
      Availability: "Sell",
      bore_mm: 20,
      od_mm: 47,
      width_mm: 14,
      material: "Chrome Steel",
      Description: "20x47x14mm sealed deep groove ball bearing",
    },
    {
      "Product Name": "Festo 5/2 Solenoid Valve 24VDC",
      "Model Number": "MFH-5-1/4",
      Manufacturer: "Festo",
      Category: "Valve",
      Quantity: 4,
      "Unit Price": 3100,
      "Lead Time": 2,
      Condition: "New",
      Availability: "Emergency Borrow",
      voltage_v: 24,
      port_size: "1/4 BSP",
      Description: "Pneumatic solenoid valve for automation manifolds",
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Inventory");

  if (format === "csv") {
    XLSX.writeFile(workbook, "sparepulse_inventory_template.csv", { bookType: "csv" });
  } else {
    XLSX.writeFile(workbook, "sparepulse_inventory_template.xlsx", { bookType: "xlsx" });
  }
}
