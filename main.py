import asyncio
import io
import json
import math
import os
import random
import re
import sqlite3
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path
from typing import Literal, Optional

import pandas as pd
from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response, StreamingResponse
from google import genai
from google.genai import types
from pydantic import BaseModel, Field
from rapidfuzz import fuzz

from seed import DB_PATH, init_and_seed

BASE_DIR = Path(__file__).resolve().parent

load_dotenv(BASE_DIR / ".env")

CategoryType = Literal["Bearing", "Sensor", "Belt", "Valve", "Motor", "Electrical", "Other"]
ConditionType = Literal["New", "Unused Spare", "Refurbished"]
AvailabilityType = Literal["Sell", "Emergency Borrow"]


class PartItem(BaseModel):
    raw_name: str
    normalized_name: str
    category: CategoryType
    quantity: int = Field(ge=1)
    condition: ConditionType
    availability_type: AvailabilityType


class PartIdentification(BaseModel):
    identified_part: str
    search_query: str
    category: CategoryType


class BulkInventoryRequest(BaseModel):
    node_id: int
    items: list[PartItem]


class InventoryCreateRequest(BaseModel):
    node_id: int
    raw_name: str = Field(min_length=1)
    normalized_name: str = Field(min_length=1)
    category: CategoryType
    quantity: int = Field(ge=1)
    condition: ConditionType
    availability_type: AvailabilityType


class InventoryUpdateRequest(BaseModel):
    raw_name: Optional[str] = Field(default=None, min_length=1)
    normalized_name: Optional[str] = Field(default=None, min_length=1)
    category: Optional[CategoryType] = None
    quantity: Optional[int] = Field(default=None, ge=1)
    condition: Optional[ConditionType] = None
    availability_type: Optional[AvailabilityType] = None


UrgencyType = Literal["Line Stopped - Critical", "High"]
DealType = Literal["Emergency Borrow", "Urgent Purchase"]


class SosCreateRequest(BaseModel):
    requester_name: str = Field(min_length=1)
    requester_cluster: str = Field(min_length=1)
    part_query: str = Field(min_length=1)
    urgency: UrgencyType = "Line Stopped - Critical"
    deal_type: DealType = "Emergency Borrow"


class SosClaimRequest(BaseModel):
    node_id: int


sse_subscribers: set[asyncio.Queue] = set()


async def broadcast_sse(event_name: str, payload: dict) -> None:
    """Push an SSE event to all active connected subscribers."""
    message = {"event": event_name, "data": payload}
    for queue in list(sse_subscribers):
        try:
            queue.put_nowait(message)
        except asyncio.QueueFull:
            pass


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_and_seed(DB_PATH)
    yield


app = FastAPI(title="SparePulse Nagpur", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_db() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    return conn


_GEMINI_MODELS = ("gemini-2.5-flash", "gemini-3.5-flash-lite")
_active_gemini_model: Optional[str] = None


def get_gemini_client() -> Optional[genai.Client]:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key or api_key == "your_key_here":
        return None
    return genai.Client(api_key=api_key)


def generate_gemini_json(client: genai.Client, contents: object, response_schema: object) -> str:
    """Call Gemini structured JSON output, falling back to gemini-3.5-flash-lite if 2.5-flash is unavailable."""
    global _active_gemini_model
    models_to_try = (_active_gemini_model,) if _active_gemini_model else _GEMINI_MODELS
    last_exc: Optional[Exception] = None
    for i, model_name in enumerate(models_to_try):
        for attempt in range(2):
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=contents,
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        response_schema=response_schema,
                        temperature=0.1,
                    ),
                )
                _active_gemini_model = model_name
                return response.text or ""
            except Exception as exc:
                last_exc = exc
                err_str = str(exc)
                if "404" in err_str or "NOT_FOUND" in err_str:
                    break
                if ("503" in err_str or "UNAVAILABLE" in err_str or "ServerError" in type(exc).__name__) and attempt == 0:
                    continue
                raise
    if last_exc is not None:
        raise last_exc
    return ""


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Calculate great-circle distance between two coordinates in kilometers."""
    r = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lng2 - lng1)
    a = (
        math.sin(d_phi / 2) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2) ** 2
    )
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def normalize_token_text(text: str) -> str:
    """Strip punctuation so 'B-52' and 'b52' or '1/4\"' match smoothly."""
    return re.sub(r"[^a-z0-9\s]", "", text.lower()).strip()


def compact_text(text: str) -> str:
    """Remove punctuation and collapse spaces for hyphen/space-insensitive matching."""
    return re.sub(r"[^a-z0-9]", "", text.lower())


def score_part(query: str, raw_name: str, normalized_name: str, category: str) -> float:
    """Compute fuzzy match score (0-100) using rapidfuzz WRatio and partial_ratio."""
    q_lower = query.lower().strip()
    q_clean = normalize_token_text(q_lower)
    q_compact = compact_text(q_lower)

    candidates = [
        (raw_name.lower(), normalize_token_text(raw_name), compact_text(raw_name)),
        (normalized_name.lower(), normalize_token_text(normalized_name), compact_text(normalized_name)),
    ]

    # Only use tokens of length >= 2 for per-token partial scoring so single letters like 'v' don't match '24v' everywhere
    tokens = [t for t in q_clean.split() if len(t) >= 2]

    best = 0.0
    for orig, clean, comp in candidates:
        w_ratio = fuzz.WRatio(q_lower, orig)
        p_ratio = fuzz.partial_ratio(q_lower, orig)
        comp_partial = fuzz.partial_ratio(q_compact, comp) * 0.96 if len(q_compact) >= 3 else 0.0

        token_score = 0.0
        if tokens:
            per_token = [
                max(fuzz.partial_ratio(tok, clean), fuzz.partial_ratio(tok, comp))
                for tok in tokens
            ]
            # Average plus minimum token floor prevents matching only one generic word like "sensor" or "valve" with zero match on the rest
            token_score = 0.7 * (sum(per_token) / len(per_token)) + 0.3 * min(per_token)

        candidate_score = max(
            w_ratio,
            p_ratio * 0.92,
            comp_partial,
            token_score,
        )
        if candidate_score > best:
            best = candidate_score

    # Slight category boost if user mentions category keyword and already has a decent match
    cat_score = fuzz.partial_ratio(q_lower, category.lower())
    if cat_score >= 85 and best >= 50:
        best = min(100.0, best + 3.0)

    return round(best, 1)


def read_messy_spreadsheet(content: bytes, filename: str) -> pd.DataFrame:
    """Read CSV or Excel file robustly, stripping blank rows and handling messy/missing headers."""
    lower_name = filename.lower()
    if lower_name.endswith(".csv"):
        try:
            df = pd.read_csv(io.BytesIO(content), header=None, dtype=str, keep_default_na=False)
        except UnicodeDecodeError:
            df = pd.read_csv(io.BytesIO(content), header=None, dtype=str, keep_default_na=False, encoding="latin1")
    elif lower_name.endswith((".xlsx", ".xls")):
        df = pd.read_excel(io.BytesIO(content), header=None, dtype=str, keep_default_na=False)
    else:
        raise HTTPException(status_code=400, detail="Unsupported file type. Please upload a .csv or .xlsx file.")

    # Clean whitespace and drop completely blank rows/columns
    df = df.map(lambda v: str(v).strip() if v is not None else "")
    df = df.loc[(df != "").any(axis=1)]
    df = df.loc[:, (df != "").any(axis=0)]
    if df.empty:
        raise HTTPException(status_code=400, detail="The uploaded file contains no readable rows.")
    return df.reset_index(drop=True)


def _looks_like_header(row_values: list[str]) -> bool:
    joined = " ".join(row_values).lower()
    header_keywords = ("item", "desc", "part", "name", "qty", "quantity", "remark", "cond", "avail", "stock", "material")
    return sum(1 for kw in header_keywords if kw in joined) >= 2


def _infer_category(text: str) -> CategoryType:
    t = text.lower()
    if any(k in t for k in ("brg", "bearing", "skf", "fag", "nbc", "nsk", "timken")):
        return "Bearing"
    if any(k in t for k in ("prox", "sensor", "swtch", "switch", "photo", "pt100", "omron", "omrn")):
        return "Sensor"
    if any(k in t for k in ("belt", "vbelt", "v-belt", "fenner", "fenr", "pix", "gates", "coupling")):
        return "Belt"
    if any(k in t for k in ("valve", "vlv", "solenoid", "sol ", "festo", "janatics", "yuken", "rexroth", "airtac")):
        return "Valve"
    if any(k in t for k in ("motor", "mtr", "hp", "rpm", "crompton", "kirloskar", "siemens", "abb")):
        if "contactor" in t or "cntctr" in t or "vfd" in t or "mcb" in t:
            return "Electrical"
        return "Motor"
    if any(k in t for k in ("contactor", "cntctr", "mcb", "relay", "olr", "smps", "vfd", "220v", "230v", "coil")):
        return "Electrical"
    return "Other"


def _expand_messy_name(raw: str) -> str:
    """Clean common industrial store-register shorthand for fallback normalization."""
    cleaned = re.sub(r"[-–—]+\s*\d+\s*(nos|pcs|pc|units?|qty)?\s*$", "", raw, flags=re.IGNORECASE).strip()
    replacements = [
        (r"\bskf\b", "SKF"),
        (r"\bnbc\b", "NBC"),
        (r"\bfag\b", "FAG"),
        (r"\bnsk\b", "NSK"),
        (r"\bomrn\b", "Omron"),
        (r"\bomron\b", "Omron"),
        (r"\bfenr\b", "Fenner"),
        (r"\bfenner\b", "Fenner"),
        (r"\bl&t\b", "L&T"),
        (r"\bbrg\b", "Ball Bearing"),
        (r"\bprox\b", "Inductive Proximity"),
        (r"\bswtch\b", "Sensor Switch"),
        (r"\bsensor\b", "Sensor"),
        (r"\bv[\s-]?belt\b", "V-Belt"),
        (r"\bsol\b", "Solenoid"),
        (r"\bvlv\b", "Valve"),
        (r"\bcntctr\b", "Contactor"),
        (r"\bmtr\b", "AC Induction Motor"),
        (r"\b24vdc\b", "24V DC"),
        (r"\b24v\b(?!\s*dc)", "24V DC"),
        (r"\b220v\b", "220V Coil"),
        (r"\bpnp\b", "PNP"),
    ]
    out = cleaned
    for pattern, repl in replacements:
        out = re.sub(pattern, repl, out, flags=re.IGNORECASE)
    # Capitalize brand names cleanly
    out = re.sub(r"\bfesto\b", "Festo", out, flags=re.IGNORECASE)
    # Uppercase belt sections like b48 / b52 / 6205zz
    out = re.sub(r"\bb(\d{2,3})\b", lambda m: f"B-{m.group(1)}", out, flags=re.IGNORECASE)
    out = re.sub(r"\b(\d{4})zz\b", lambda m: f"{m.group(1)}-ZZ", out, flags=re.IGNORECASE)
    return re.sub(r"\s+", " ", out).strip()


def fallback_parse_dataframe(df: pd.DataFrame) -> list[dict]:
    """Basic pandas column mapping & heuristic cleanup when Gemini API is unavailable."""
    rows = df.values.tolist()
    if not rows:
        return []

    headers: list[str] = []
    data_rows = rows
    if _looks_like_header(rows[0]):
        headers = [h.lower() for h in rows[0]]
        data_rows = rows[1:]

    desc_idx = 0
    qty_idx: Optional[int] = None
    rem_idx: Optional[int] = None

    for i, h in enumerate(headers):
        if any(k in h for k in ("item", "desc", "part", "name", "material")):
            desc_idx = i
        elif any(k in h for k in ("qty", "quantity", "count", "stock", "nos")):
            qty_idx = i
        elif any(k in h for k in ("remark", "cond", "avail", "status", "note", "type")):
            rem_idx = i

    items: list[dict] = []
    for row in data_rows:
        if not any(cell.strip() for cell in row):
            continue
        raw_desc = row[desc_idx].strip() if desc_idx < len(row) else ""
        if not raw_desc:
            raw_desc = next((c.strip() for c in row if c.strip()), "")
        if not raw_desc:
            continue

        qty_text = row[qty_idx].strip() if (qty_idx is not None and qty_idx < len(row)) else ""
        rem_text = row[rem_idx].strip() if (rem_idx is not None and rem_idx < len(row)) else ""
        combined_extra = f"{raw_desc} {qty_text} {rem_text}".lower()

        qty = 1
        qty_match = re.search(r"(\d+)", qty_text) if qty_text else None
        if not qty_match:
            qty_match = re.search(r"(?:[-–—]\s*(\d+)|(\d+)\s*(?:nos|pcs|pc|units?))\b", raw_desc, flags=re.IGNORECASE)
        if qty_match:
            qty_val = qty_match.group(1) or (qty_match.group(2) if qty_match.lastindex and qty_match.lastindex >= 2 else None)
            if qty_val:
                qty = max(1, int(qty_val))

        if "refurb" in combined_extra or "rewound" in combined_extra:
            condition: ConditionType = "Refurbished"
        elif "unused" in combined_extra or "spare" in combined_extra:
            condition = "Unused Spare"
        else:
            condition = "New"

        if "borrow" in combined_extra or "emergency" in combined_extra:
            availability: AvailabilityType = "Emergency Borrow"
        else:
            availability = "Sell"

        items.append(
            {
                "raw_name": raw_desc,
                "normalized_name": _expand_messy_name(raw_desc),
                "category": _infer_category(f"{raw_desc} {rem_text}"),
                "quantity": qty,
                "condition": condition,
                "availability_type": availability,
            }
        )
    return items


def _coerce_part_items(raw_items: list[dict]) -> list[dict]:
    valid_categories = {"Bearing", "Sensor", "Belt", "Valve", "Motor", "Electrical", "Other"}
    valid_conditions = {"New", "Unused Spare", "Refurbished"}
    valid_avails = {"Sell", "Emergency Borrow"}

    cleaned: list[dict] = []
    for item in raw_items:
        raw_name = str(item.get("raw_name", "")).strip()
        norm_name = str(item.get("normalized_name", "")).strip() or raw_name
        if not raw_name and not norm_name:
            continue
        cat = str(item.get("category", "Other")).strip()
        if cat not in valid_categories:
            cat = _infer_category(f"{raw_name} {norm_name}")
        cond = str(item.get("condition", "New")).strip()
        if cond not in valid_conditions:
            cond = "New"
        avail = str(item.get("availability_type", "Sell")).strip()
        if avail not in valid_avails:
            avail = "Sell"
        try:
            qty = max(1, int(item.get("quantity", 1)))
        except (TypeError, ValueError):
            qty = 1

        cleaned.append(
            {
                "raw_name": raw_name or norm_name,
                "normalized_name": norm_name or raw_name,
                "category": cat,
                "quantity": qty,
                "condition": cond,
                "availability_type": avail,
            }
        )
    return cleaned


@app.get("/")
def root():
    return {"status": "ok", "service": "SparePulse Nagpur API", "docs": "/docs"}


@app.get("/api/nodes")
def list_nodes():
    conn = get_db()
    try:
        rows = conn.execute(
            """
            SELECT
                n.id,
                n.name,
                n.node_type,
                n.cluster,
                n.lat,
                n.lng,
                n.phone,
                n.avg_response_mins,
                n.verified,
                COUNT(i.id) AS part_count,
                COALESCE(SUM(i.quantity), 0) AS total_units
            FROM nodes n
            LEFT JOIN inventory i ON i.node_id = n.id
            GROUP BY n.id
            ORDER BY n.cluster, n.name
            """
        ).fetchall()
        return {
            "count": len(rows),
            "nodes": [
                {**dict(row), "verified": bool(row["verified"])}
                for row in rows
            ],
        }
    finally:
        conn.close()


@app.get("/api/search")
def search_parts(
    q: str = Query(default="", description="Part search query"),
    cluster: Optional[str] = Query(default=None, description="Optional cluster filter"),
    user_lat: float = Query(default=21.125, description="User latitude"),
    user_lng: float = Query(default=78.990, description="User longitude"),
):
    conn = get_db()
    try:
        sql = """
            SELECT
                i.id,
                i.node_id,
                i.raw_name,
                i.normalized_name,
                i.category,
                i.quantity,
                i.condition,
                i.availability_type,
                i.last_updated,
                n.name AS node_name,
                n.node_type,
                n.cluster,
                n.lat,
                n.lng,
                n.phone,
                n.avg_response_mins,
                n.verified
            FROM inventory i
            JOIN nodes n ON n.id = i.node_id
        """
        params: list[object] = []
        if cluster and cluster.strip() and cluster.strip().lower() != "all":
            sql += " WHERE n.cluster = ?"
            params.append(cluster.strip())

        rows = conn.execute(sql, params).fetchall()
    finally:
        conn.close()

    query_text = q.strip()
    results = []

    for row in rows:
        dist_km = round(haversine_km(user_lat, user_lng, row["lat"], row["lng"]), 2)
        travel_mins = (dist_km / 30.0) * 60.0
        pickup_eta_mins = max(5, round(travel_mins + row["avg_response_mins"]))

        # Proximity score: 100 at 0 km, smoothly decays (~2.5 pts per km)
        proximity_score = max(0.0, 100.0 - dist_km * 2.5)

        if query_text:
            match_score = score_part(
                query_text,
                row["raw_name"],
                row["normalized_name"],
                row["category"],
            )
            if match_score < 60.0:
                continue
            combined_score = round(0.76 * match_score + 0.24 * proximity_score, 1)
        else:
            match_score = 100.0
            combined_score = round(proximity_score, 1)

        results.append(
            {
                "id": row["id"],
                "node_id": row["node_id"],
                "raw_name": row["raw_name"],
                "normalized_name": row["normalized_name"],
                "category": row["category"],
                "quantity": row["quantity"],
                "condition": row["condition"],
                "availability_type": row["availability_type"],
                "last_updated": row["last_updated"],
                "node_name": row["node_name"],
                "node_type": row["node_type"],
                "cluster": row["cluster"],
                "lat": row["lat"],
                "lng": row["lng"],
                "phone": row["phone"],
                "avg_response_mins": row["avg_response_mins"],
                "verified": bool(row["verified"]),
                "distance_km": dist_km,
                "pickup_eta_mins": pickup_eta_mins,
                "match_score": match_score,
                "combined_score": combined_score,
            }
        )

    results.sort(key=lambda x: (-x["combined_score"], x["distance_km"]))

    return {
        "query": query_text,
        "cluster": cluster,
        "user_lat": user_lat,
        "user_lng": user_lng,
        "count": len(results),
        "results": results,
    }


@app.post("/api/ingest/file")
async def ingest_spreadsheet(
    file: UploadFile = File(...),
    node_id: int = Form(...),
):
    content = await file.read()
    filename = file.filename or "upload.csv"
    df = read_messy_spreadsheet(content, filename)

    # Format spreadsheet rows into compact text lines for Gemini normalization
    lines = [" | ".join(row) for row in df.values.tolist()[:80]]
    table_text = "\n".join(lines)

    client = get_gemini_client()
    if client is None:
        items = fallback_parse_dataframe(df)
        return {
            "node_id": node_id,
            "filename": filename,
            "source": "pandas_fallback",
            "warning": "GEMINI_API_KEY not configured; used basic pandas column mapping.",
            "items": items,
        }

    prompt = (
        "You are cleaning an industrial factory storeroom spare-parts spreadsheet from Nagpur MIDC.\n"
        "The rows below may have missing/weird headers, typos, shorthand (e.g. 'brg', 'prox swtch', 'vlv', 'mtr', 'cntctr'), "
        "and quantities embedded in text (e.g. 'skf 6308 brg - 4 nos').\n"
        "Skip any header row or non-part row, and normalize each spare part into structured JSON.\n"
        "Keep `raw_name` as the original messy item description text from the sheet.\n"
        "Make `normalized_name` clean, standard industrial English with brand, model/size, and part type.\n"
        "Default `quantity` to 1 if unspecified, `condition` to 'New' if unclear, and `availability_type` to 'Sell' unless remarks mention borrow/emergency.\n\n"
        f"Spreadsheet rows:\n{table_text}"
    )

    try:
        raw_json = generate_gemini_json(client, prompt, list[PartItem])
        parsed = json.loads(raw_json or "[]")
        items = _coerce_part_items(parsed if isinstance(parsed, list) else [])
        if not items:
            items = fallback_parse_dataframe(df)
        return {
            "node_id": node_id,
            "filename": filename,
            "source": "gemini",
            "model": _active_gemini_model,
            "items": items,
        }
    except Exception as exc:
        items = fallback_parse_dataframe(df)
        return {
            "node_id": node_id,
            "filename": filename,
            "source": "pandas_fallback",
            "warning": f"Gemini normalization unavailable ({type(exc).__name__}); used pandas column mapping fallback.",
            "items": items,
        }


@app.post("/api/ingest/photo")
async def ingest_photo(
    file: UploadFile = File(...),
    mode: str = Form(...),
):
    if mode not in ("register", "part_search"):
        raise HTTPException(status_code=400, detail="Invalid mode. Expected 'register' or 'part_search'.")

    client = get_gemini_client()
    if client is None:
        raise HTTPException(
            status_code=400,
            detail="GEMINI_API_KEY is missing in .env. Please add a valid key to use Gemini Vision photo analysis.",
        )

    img_bytes = await file.read()
    if not img_bytes:
        raise HTTPException(status_code=400, detail="Uploaded image file is empty.")

    mime_type = file.content_type or "image/jpeg"
    if not mime_type.startswith("image/"):
        mime_type = "image/jpeg"

    image_part = types.Part.from_bytes(data=img_bytes, mime_type=mime_type)

    try:
        if mode == "register":
            prompt = (
                "Extract all industrial spare parts from this handwritten or printed factory stock register photo.\n"
                "Preserve the exact handwritten/printed entry in `raw_name`, and provide a clean standard industrial name in `normalized_name`.\n"
                "Infer `category`, integer `quantity` (default 1 if unclear), `condition`, and `availability_type` ('Sell' or 'Emergency Borrow')."
            )
            raw_json = generate_gemini_json(client, [image_part, prompt], list[PartItem])
            parsed = json.loads(raw_json or "[]")
            items = _coerce_part_items(parsed if isinstance(parsed, list) else [])
            return {"mode": "register", "source": "gemini", "model": _active_gemini_model, "items": items}

        prompt = (
            "Identify the industrial spare part or component shown in this photo (e.g., ball bearing, proximity sensor, V-belt, solenoid valve, motor, contactor).\n"
            "Return `identified_part` (clear descriptive name with any visible markings/codes), "
            "`search_query` (concise 2-4 word fuzzy search query such as '6205 brg', 'prox sensor', 'v belt b52', or 'solenoid valve'), "
            "and `category`."
        )
        raw_json = generate_gemini_json(client, [image_part, prompt], PartIdentification)
        parsed = json.loads(raw_json or "{}")
        return {
            "mode": "part_search",
            "identified_part": parsed.get("identified_part", "Industrial Spare Part"),
            "search_query": parsed.get("search_query", ""),
            "category": parsed.get("category", "Other"),
        }
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Gemini Vision could not process this photo: {exc}",
        )


def _fetch_inventory_item(conn: sqlite3.Connection, item_id: int) -> Optional[dict]:
    row = conn.execute(
        """
        SELECT
            i.id,
            i.node_id,
            i.raw_name,
            i.normalized_name,
            i.category,
            i.quantity,
            i.condition,
            i.availability_type,
            i.last_updated,
            n.name AS node_name,
            n.node_type,
            n.cluster
        FROM inventory i
        JOIN nodes n ON n.id = i.node_id
        WHERE i.id = ?
        """,
        (item_id,),
    ).fetchone()
    return dict(row) if row is not None else None


@app.get("/api/inventory")
def list_inventory(
    node_id: Optional[int] = Query(default=None, description="Optional node ID filter"),
    q: str = Query(default="", description="Optional search text"),
    category: Optional[str] = Query(default=None, description="Optional category filter"),
):
    conn = get_db()
    try:
        sql = """
            SELECT
                i.id,
                i.node_id,
                i.raw_name,
                i.normalized_name,
                i.category,
                i.quantity,
                i.condition,
                i.availability_type,
                i.last_updated,
                n.name AS node_name,
                n.node_type,
                n.cluster
            FROM inventory i
            JOIN nodes n ON n.id = i.node_id
            WHERE 1=1
        """
        params: list[object] = []
        if node_id is not None:
            sql += " AND i.node_id = ?"
            params.append(node_id)
        if category and category.strip() and category.strip().lower() != "all":
            sql += " AND i.category = ?"
            params.append(category.strip())
        if q.strip():
            like_q = f"%{q.strip()}%"
            sql += " AND (i.raw_name LIKE ? OR i.normalized_name LIKE ? OR i.category LIKE ?)"
            params.extend([like_q, like_q, like_q])
        sql += " ORDER BY i.last_updated DESC, i.id DESC"
        rows = conn.execute(sql, params).fetchall()
        items = [dict(r) for r in rows]
        return {"count": len(items), "items": items}
    finally:
        conn.close()


@app.get("/api/inventory/{item_id}")
def get_inventory_item(item_id: int):
    conn = get_db()
    try:
        item = _fetch_inventory_item(conn, item_id)
        if item is None:
            raise HTTPException(status_code=404, detail=f"Inventory item {item_id} not found.")
        return item
    finally:
        conn.close()


@app.post("/api/inventory", status_code=201)
def create_inventory_item(payload: InventoryCreateRequest):
    conn = get_db()
    try:
        node = conn.execute("SELECT id, name FROM nodes WHERE id = ?", (payload.node_id,)).fetchone()
        if node is None:
            raise HTTPException(status_code=404, detail=f"Node id {payload.node_id} not found.")

        timestamp = datetime.now().strftime("%Y-%m-%d %H:%M")
        cursor = conn.execute(
            """
            INSERT INTO inventory (node_id, raw_name, normalized_name, category, quantity, condition, availability_type, last_updated)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                payload.node_id,
                payload.raw_name.strip(),
                payload.normalized_name.strip(),
                payload.category,
                payload.quantity,
                payload.condition,
                payload.availability_type,
                timestamp,
            ),
        )
        conn.commit()
        created = _fetch_inventory_item(conn, cursor.lastrowid)
        return created
    finally:
        conn.close()


@app.put("/api/inventory/{item_id}")
def update_inventory_item(item_id: int, payload: InventoryUpdateRequest):
    conn = get_db()
    try:
        existing = conn.execute("SELECT * FROM inventory WHERE id = ?", (item_id,)).fetchone()
        if existing is None:
            raise HTTPException(status_code=404, detail=f"Inventory item {item_id} not found.")

        updates: dict[str, object] = {}
        if payload.raw_name is not None:
            updates["raw_name"] = payload.raw_name.strip()
        if payload.normalized_name is not None:
            updates["normalized_name"] = payload.normalized_name.strip()
        if payload.category is not None:
            updates["category"] = payload.category
        if payload.quantity is not None:
            updates["quantity"] = payload.quantity
        if payload.condition is not None:
            updates["condition"] = payload.condition
        if payload.availability_type is not None:
            updates["availability_type"] = payload.availability_type

        if not updates:
            raise HTTPException(status_code=400, detail="No fields provided to update.")

        updates["last_updated"] = datetime.now().strftime("%Y-%m-%d %H:%M")
        set_clause = ", ".join(f"{col} = ?" for col in updates.keys())
        params = list(updates.values()) + [item_id]
        conn.execute(f"UPDATE inventory SET {set_clause} WHERE id = ?", params)
        conn.commit()
        return _fetch_inventory_item(conn, item_id)
    finally:
        conn.close()


@app.delete("/api/inventory/{item_id}")
def delete_inventory_item(item_id: int):
    conn = get_db()
    try:
        existing = conn.execute("SELECT id, normalized_name, node_id FROM inventory WHERE id = ?", (item_id,)).fetchone()
        if existing is None:
            raise HTTPException(status_code=404, detail=f"Inventory item {item_id} not found.")
        conn.execute("DELETE FROM inventory WHERE id = ?", (item_id,))
        conn.commit()
        return {
            "status": "deleted",
            "id": item_id,
            "node_id": existing["node_id"],
            "normalized_name": existing["normalized_name"],
        }
    finally:
        conn.close()


@app.post("/api/inventory/bulk")
def bulk_insert_inventory(payload: BulkInventoryRequest):
    if not payload.items:
        raise HTTPException(status_code=400, detail="No items provided to publish.")

    conn = get_db()
    try:
        node = conn.execute("SELECT id, name FROM nodes WHERE id = ?", (payload.node_id,)).fetchone()
        if node is None:
            raise HTTPException(status_code=404, detail=f"Node id {payload.node_id} not found.")

        timestamp = datetime.now().strftime("%Y-%m-%d %H:%M")
        rows_to_insert = [
            (
                payload.node_id,
                item.raw_name.strip(),
                item.normalized_name.strip(),
                item.category,
                item.quantity,
                item.condition,
                item.availability_type,
                timestamp,
            )
            for item in payload.items
        ]
        conn.executemany(
            """
            INSERT INTO inventory (node_id, raw_name, normalized_name, category, quantity, condition, availability_type, last_updated)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            rows_to_insert,
        )
        conn.commit()
        return {
            "status": "ok",
            "node_id": payload.node_id,
            "node_name": node["name"],
            "added_count": len(rows_to_insert),
            "last_updated": timestamp,
        }
    finally:
        conn.close()


@app.get("/api/sample-messy-csv")
def download_sample_messy_csv():
    csv_content = "\n".join(
        [
            '"Item Desc / Qty / Remarks","Store Qty","Notes"',
            '"skf 6308 brg - 4 nos","","unused spare - emergency borrow"',
            '"omrn prox swtch 24v","5 pcs","new pnp sell"',
            '"fenr v belt b48","10","new stock sale"',
            '"","",""',
            '"festo 5/2 sol vlv 24vdc 1/4","3 nos","emergency borrow ok"',
            '"l&t 32a cntctr 220v","2","refurbished tested sell"',
            '"nbc 6205zz brg","12 nos","new packed"',
        ]
    )
    return Response(
        content=csv_content,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="messy_hingna_store.csv"'},
    )


def _fetch_sos_by_id(conn: sqlite3.Connection, sos_id: int) -> Optional[dict]:
    row = conn.execute(
        """
        SELECT
            s.id,
            s.requester_name,
            s.requester_cluster,
            s.part_query,
            s.urgency,
            s.deal_type,
            s.status,
            s.claimed_by_node_id,
            s.pass_code,
            s.created_at,
            n.name AS claimed_node_name,
            n.node_type AS claimed_node_type,
            n.cluster AS claimed_node_cluster,
            n.phone AS claimed_node_phone,
            n.lat AS claimed_node_lat,
            n.lng AS claimed_node_lng
        FROM sos_requests s
        LEFT JOIN nodes n ON n.id = s.claimed_by_node_id
        WHERE s.id = ?
        """,
        (sos_id,),
    ).fetchone()
    if row is None:
        return None

    claimed_node = None
    if row["claimed_by_node_id"] is not None:
        claimed_node = {
            "id": row["claimed_by_node_id"],
            "name": row["claimed_node_name"],
            "node_type": row["claimed_node_type"],
            "cluster": row["claimed_node_cluster"],
            "phone": row["claimed_node_phone"],
            "lat": row["claimed_node_lat"],
            "lng": row["claimed_node_lng"],
        }

    return {
        "id": row["id"],
        "requester_name": row["requester_name"],
        "requester_cluster": row["requester_cluster"],
        "part_query": row["part_query"],
        "urgency": row["urgency"],
        "deal_type": row["deal_type"],
        "status": row["status"],
        "claimed_by_node_id": row["claimed_by_node_id"],
        "pass_code": row["pass_code"],
        "created_at": row["created_at"],
        "claimed_node": claimed_node,
    }


def _generate_unique_pass_code(conn: sqlite3.Connection) -> str:
    for _ in range(50):
        code = f"SP-{random.randint(1000, 9999)}"
        exists = conn.execute(
            "SELECT 1 FROM sos_requests WHERE pass_code = ?",
            (code,),
        ).fetchone()
        if exists is None:
            return code
    return f"SP-{random.randint(10000, 99999)}"


@app.get("/api/sos/stream")
async def stream_sos_events(request: Request):
    queue: asyncio.Queue = asyncio.Queue(maxsize=100)
    sse_subscribers.add(queue)

    async def event_generator():
        try:
            yield ": connected\n\n"
            while True:
                if await request.is_disconnected():
                    break
                try:
                    msg = await asyncio.wait_for(queue.get(), timeout=15.0)
                    yield f"event: {msg['event']}\ndata: {json.dumps(msg['data'])}\n\n"
                except asyncio.TimeoutError:
                    yield ": keep-alive\n\n"
        finally:
            sse_subscribers.discard(queue)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.get("/api/sos")
def list_sos_requests():
    conn = get_db()
    try:
        rows = conn.execute("SELECT id FROM sos_requests ORDER BY id DESC").fetchall()
        items = []
        for r in rows:
            sos_obj = _fetch_sos_by_id(conn, r["id"])
            if sos_obj is not None:
                items.append(sos_obj)
        open_count = sum(1 for item in items if item["status"] == "OPEN")
        return {"count": len(items), "open_count": open_count, "requests": items}
    finally:
        conn.close()


@app.post("/api/sos")
async def create_sos_request(payload: SosCreateRequest):
    conn = get_db()
    try:
        created_at = datetime.now().isoformat(timespec="seconds")
        cursor = conn.execute(
            """
            INSERT INTO sos_requests (
                requester_name, requester_cluster, part_query, urgency, deal_type, status, created_at
            )
            VALUES (?, ?, ?, ?, ?, 'OPEN', ?)
            """,
            (
                payload.requester_name.strip(),
                payload.requester_cluster.strip(),
                payload.part_query.strip(),
                payload.urgency,
                payload.deal_type,
                created_at,
            ),
        )
        conn.commit()
        sos_obj = _fetch_sos_by_id(conn, cursor.lastrowid)
    finally:
        conn.close()

    if sos_obj is not None:
        await broadcast_sse("sos_created", sos_obj)
    return sos_obj


@app.post("/api/sos/{sos_id}/claim")
async def claim_sos_request(sos_id: int, payload: SosClaimRequest):
    conn = get_db()
    try:
        existing = conn.execute(
            "SELECT id, status FROM sos_requests WHERE id = ?",
            (sos_id,),
        ).fetchone()
        if existing is None:
            raise HTTPException(status_code=404, detail=f"SOS request {sos_id} not found.")
        if existing["status"] == "CLAIMED":
            raise HTTPException(status_code=409, detail="This SOS alert has already been claimed by a supplier.")

        node = conn.execute("SELECT id FROM nodes WHERE id = ?", (payload.node_id,)).fetchone()
        if node is None:
            raise HTTPException(status_code=404, detail=f"Node {payload.node_id} not found.")

        pass_code = _generate_unique_pass_code(conn)
        conn.execute(
            """
            UPDATE sos_requests
            SET status = 'CLAIMED', claimed_by_node_id = ?, pass_code = ?
            WHERE id = ?
            """,
            (payload.node_id, pass_code, sos_id),
        )
        conn.commit()
        updated = _fetch_sos_by_id(conn, sos_id)
    finally:
        conn.close()

    if updated is not None:
        await broadcast_sse("sos_claimed", updated)
    return updated
