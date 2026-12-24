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

function computeMatchScore(query: string, item: InventoryItem): number {
  const q = query.toLowerCase().trim();
  if (!q) return 100;
  const qCompact = q.replace(/[^a-z0-9]/g, "");
  const specText = Object.values(item.specs || {}).join(" ");
  const haystack = `${item.raw_name} ${item.normalized_name} ${item.model_number} ${item.manufacturer} ${item.category} ${specText}`.toLowerCase();
  const hayCompact = haystack.replace(/[^a-z0-9]/g, "");

  if (haystack.includes(q) || (qCompact.length >= 3 && hayCompact.includes(qCompact))) {
    return 96;
  }
  const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
  if (tokens.length === 0) return 0;
  const hits = tokens.filter((t) => {
    const tc = t.replace(/[^a-z0-9]/g, "");
    return haystack.includes(t) || (tc.length >= 2 && hayCompact.includes(tc));
  }).length;
  if (hits === 0) return 0;
  return Math.round((hits / tokens.length) * 90);
}

export async function fetchNodes(): Promise<{ count: number; nodes: NodeItem[] }> {
  const nodes = repoGetNodes();
  return { count: nodes.length, nodes };
}

export async function searchParts(params: {
  q: string;
  cluster?: string;
  user_lat: number;
  user_lng: number;
}): Promise<{ count: number; results: SearchResultItem[] }> {
  const inv = repoGetInventory();
  const nodeMap = new Map(repoGetNodes().map((n) => [n.id, n]));
  const results: SearchResultItem[] = [];

  for (const item of inv) {
    const node = nodeMap.get(item.node_id);
    if (!node) continue;
    if (params.cluster && params.cluster !== "All" && node.cluster !== params.cluster) {
      continue;
    }
    const matchScore = computeMatchScore(params.q, item);
    if (params.q.trim() && matchScore < 45) continue;

    const distKm = Number(
      haversineKm(params.user_lat, params.user_lng, node.lat, node.lng).toFixed(2)
    );
    const pickupEtaMins = Math.max(5, Math.round((distKm / 30) * 60 + node.avg_response_mins));
    const proximityScore = Math.max(0, 100 - distKm * 2.5);
    const combinedScore = Number(
      (params.q.trim() ? 0.76 * matchScore + 0.24 * proximityScore : proximityScore).toFixed(1)
    );

    results.push({
      ...item,
      lat: node.lat,
      lng: node.lng,
      phone: node.phone,
      avg_response_mins: node.avg_response_mins,
      verified: node.verified,
      distance_km: distKm,
      pickup_eta_mins: pickupEtaMins,
      match_score: matchScore,
      combined_score: combinedScore,
    });
  }

  results.sort((a, b) => b.combined_score - a.combined_score || a.distance_km - b.distance_km);
  return { count: results.length, results };
}

export function searchCompatibleParts(params: {
  category: CategoryType;
  targetModel?: string;
  targetManufacturer?: string;
  targetSpecs: PartSpecs;
  user_lat: number;
  user_lng: number;
  cluster?: string;
}): CompatibilitySearchItem[] {
  const inv = repoGetInventory();
  const nodeMap = new Map(repoGetNodes().map((n) => [n.id, n]));

  const items: CompatibilitySearchItem[] = [];
  for (const item of inv) {
    if (item.category !== params.category) continue;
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

    items.push({
      ...item,
      lat: node.lat,
      lng: node.lng,
      phone: node.phone,
      avg_response_mins: node.avg_response_mins,
      verified: node.verified,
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
  const items = repoGetInventory(params);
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
  repoDeleteInventoryItem(itemId);
  return { status: "deleted", id: itemId };
}

export async function bulkInsertInventory(
  nodeId: number,
  items: InventoryDraftItem[]
): Promise<{ status: string; node_id: number; node_name: string; added_count: number }> {
  const node = repoGetNodes().find((n) => n.id === nodeId);
  if (!node) throw new Error(`Vendor node ${nodeId} not found`);
  for (const item of items) {
    repoCreateInventoryItem({ node_id: nodeId, ...item });
  }
  return {
    status: "ok",
    node_id: nodeId,
    node_name: node.name,
    added_count: items.length,
  };
}

export async function analyzePhotoRegister(_file: File): Promise<{
  mode: string;
  source: string;
  items: InventoryDraftItem[];
}> {
  void _file;
  return {
    mode: "register",
    source: "mock_adapter",
    items: [
      {
        raw_name: "SKF 6308 brg - 4 nos",
        normalized_name: "SKF 6308 Deep Groove Ball Bearing",
        model_number: "6308-2Z",
        manufacturer: "SKF",
        category: "Bearing",
        quantity: 4,
        unit_price_inr: 1180,
        lead_time_hours: 1,
        condition: "Unused Spare",
        availability_type: "Emergency Borrow",
        specs: { bore_mm: 40, od_mm: 90 },
      },
    ],
  };
}

export async function fetchSosRequests(): Promise<{
  count: number;
  open_count: number;
  requests: SosRequestItem[];
}> {
  const list = repoGetSosRequests();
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
