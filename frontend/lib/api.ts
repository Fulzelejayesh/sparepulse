import { evaluateCompatibility } from "./compatibilityEngine";
import {
  repoClaimSosRequest,
  repoCreateInventoryItem,
  repoCreateSosRequest,
  repoDeleteInventoryItem,
  repoGetInventory,
  repoGetNodes,
  repoGetSosRequests,
  repoUpdateInventoryItem,
} from "./repository";
import type {
  CategoryType,
  CompatibilitySearchItem,
  DealType,
  InventoryDraftItem,
  InventoryItem,
  NodeItem,
  PartSpecs,
  SearchResultItem,
  SosRequestItem,
  UrgencyType,
} from "./types";

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const r = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dPhi = toRad(lat2 - lat1);
  const dLambda = toRad(lng2 - lng1);
  const a =
    Math.sin(dPhi / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLambda / 2) ** 2;
  return 2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function fetchNodes(): Promise<{ count: number; nodes: NodeItem[] }> {
  const nodes = await repoGetNodes();
  return { count: nodes.length, nodes };
}

export async function searchParts(params: {
  q: string;
  cluster?: string;
  user_lat: number;
  user_lng: number;
}): Promise<{ count: number; results: SearchResultItem[] }> {
  const qs = new URLSearchParams({
    q: params.q,
    cluster: params.cluster || "All",
    user_lat: String(params.user_lat),
    user_lng: String(params.user_lng),
  });
  const res = await fetch(`/api/search?${qs.toString()}`, { cache: "no-store" });
  const data = (await res.json().catch(() => ({}))) as {
    count: number;
    results: SearchResultItem[];
    error?: string;
  };
  if (!res.ok) throw new Error(data.error || `Search failed (${res.status})`);
  return { count: data.count, results: data.results };
}

export async function searchCompatibleParts(params: {
  category: CategoryType;
  targetModel?: string;
  targetManufacturer?: string;
  targetSpecs: PartSpecs;
  user_lat: number;
  user_lng: number;
  cluster?: string;
}): Promise<CompatibilitySearchItem[]> {
  const [inv, nodes] = await Promise.all([
    repoGetInventory({ category: params.category }),
    repoGetNodes(),
  ]);
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  const items: CompatibilitySearchItem[] = [];
  for (const item of inv) {
    if (item.category !== params.category) continue;
    if (item.node_id === null) continue;
    const node = nodeMap.get(item.node_id);
    if (!node) continue;
    if (params.cluster && params.cluster !== "All" && node.cluster !== params.cluster) {
      continue;
    }

    const compatibility = evaluateCompatibility({
      category: params.category,
      targetModel: params.targetModel,
      targetManufacturer: params.targetManufacturer,
      targetSpecs: params.targetSpecs,
      candidateModel: item.model_number,
      candidateManufacturer: item.manufacturer,
      candidateCategory: item.category,
      candidateSpecs: item.specs,
    });

    const distKm = Number(
      haversineKm(params.user_lat, params.user_lng, node.lat, node.lng).toFixed(2)
    );
    const pickupEtaMins = Math.max(5, Math.round((distKm / 30) * 60 + node.avg_response_mins));

    // Hardened /api/search returns redacted catalog items; evaluate compatibility
    // on available specs without exposing supplier identity or stock counts.
    items.push({
      ...item,
      lat: node?.lat ?? 21.125,
      lng: node?.lng ?? 78.99,
      phone: node?.phone ?? "",
      avg_response_mins: node?.avg_response_mins ?? 15,
      verified: node?.verified ?? true,
      distance_km: distKm,
      pickup_eta_mins: pickupEtaMins,
      match_score: compatibility.score,
      combined_score: compatibility.score,
      compatibility,
    });
  }

  const order = { exact: 0, compatible: 1, unverified: 2, disqualified: 3 };
  items.sort(
    (a, b) =>
      order[a.compatibility.status] - order[b.compatibility.status] ||
      b.compatibility.score - a.compatibility.score ||
      a.distance_km - b.distance_km
  );
  return items;
}

export async function fetchInventory(params: {
  node_id?: number;
  q?: string;
  category?: string;
}): Promise<{ count: number; items: InventoryItem[] }> {
  const items = await repoGetInventory(params);
  return { count: items.length, items };
}

export async function createInventoryItem(
  payload: InventoryDraftItem & { node_id: number }
): Promise<InventoryItem> {
  return repoCreateInventoryItem(payload);
}

export async function updateInventoryItem(
  itemId: number,
  payload: Partial<InventoryDraftItem>
): Promise<InventoryItem> {
  return repoUpdateInventoryItem(itemId, payload);
}

export async function deleteInventoryItem(
  itemId: number
): Promise<{ status: string; id: number }> {
  await repoDeleteInventoryItem(itemId);
  return { status: "deleted", id: itemId };
}

export async function bulkInsertInventory(
  nodeId: number,
  items: InventoryDraftItem[]
): Promise<{ status: string; node_id: number; node_name: string; added_count: number }> {
  const res = await fetch("/api/inventory/bulk", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ node_id: nodeId, items }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    status: string;
    node_id: number;
    node_name: string;
    added_count: number;
    error?: string;
  };
  if (!res.ok) throw new Error(data.error || `Bulk insert failed (${res.status})`);
  return data;
}

export async function analyzePhotoRegister(file: File): Promise<{
  mode: string;
  source: string;
  model?: string;
  items: InventoryDraftItem[];
}> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("mode", "register");
  const res = await fetch("/api/ai/extract", {
    method: "POST",
    body: formData,
  });
  const data = (await res.json().catch(() => ({}))) as {
    mode?: string;
    source?: string;
    model?: string;
    items?: InventoryDraftItem[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `AI extraction failed (${res.status})`);
  }
  return {
    mode: data.mode || "register",
    source: data.source || "gemini",
    model: data.model,
    items: data.items || [],
  };
}

export async function fetchSosRequests(): Promise<{
  count: number;
  open_count: number;
  requests: SosRequestItem[];
}> {
  const list = await repoGetSosRequests();
  return {
    count: list.length,
    open_count: list.filter((s) => s.status === "OPEN").length,
    requests: list,
  };
}

export async function createSosRequest(payload: {
  requester_name: string;
  requester_cluster: string;
  part_query: string;
  urgency: UrgencyType;
  deal_type: DealType;
}): Promise<SosRequestItem> {
  return repoCreateSosRequest(payload);
}

export async function claimSosRequest(
  sosId: number,
  nodeId: number
): Promise<SosRequestItem> {
  return repoClaimSosRequest(sosId, nodeId);
}
