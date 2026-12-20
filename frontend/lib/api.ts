import {
  mockBulkInsertInventory,
  mockClaimSosRequest,
  mockCreateInventoryItem,
  mockCreateSosRequest,
  mockDeleteInventoryItem,
  mockFetchInventory,
  mockFetchSosRequests,
  mockGetNodes,
  mockSearchParts,
  mockUpdateInventoryItem,
} from "./mockData";
import type {
  InventoryDraftItem,
  InventoryItem,
  NodeItem,
  SearchResultItem,
  SosRequestItem,
  DealType,
  UrgencyType,
} from "./types";

// Instant mock mode backed by localStorage (seeded from seed.py data).
// No backend required — Add, Update, Delete persist across reloads.
export async function fetchNodes(): Promise<{ count: number; nodes: NodeItem[] }> {
  return mockGetNodes();
}

export async function searchParts(params: {
  q: string;
  cluster?: string;
  user_lat: number;
  user_lng: number;
}): Promise<{ count: number; results: SearchResultItem[] }> {
  return mockSearchParts(params);
}

export async function fetchInventory(params: {
  node_id?: number;
  q?: string;
  category?: string;
}): Promise<{ count: number; items: InventoryItem[] }> {
  return mockFetchInventory(params);
}

export async function createInventoryItem(
  payload: InventoryDraftItem & { node_id: number }
): Promise<InventoryItem> {
  return mockCreateInventoryItem(payload);
}

export async function updateInventoryItem(
  itemId: number,
  payload: Partial<InventoryDraftItem>
): Promise<InventoryItem> {
  return mockUpdateInventoryItem(itemId, payload);
}

export async function deleteInventoryItem(
  itemId: number
): Promise<{ status: string; id: number; node_id: number; normalized_name: string }> {
  return mockDeleteInventoryItem(itemId);
}

export async function bulkInsertInventory(
  nodeId: number,
  items: InventoryDraftItem[]
): Promise<{ status: string; node_id: number; node_name: string; added_count: number }> {
  return mockBulkInsertInventory(nodeId, items);
}

export async function analyzePhotoPartSearch(_file: File): Promise<{
  mode: string;
  identified_part: string;
  search_query: string;
  category: string;
}> {
  return {
    mode: "part_search",
    identified_part: "SKF 6205 Deep Groove Ball Bearing",
    search_query: "6205 brg",
    category: "Bearing",
  };
}

export async function analyzePhotoRegister(_file: File): Promise<{
  mode: string;
  source: string;
  items: InventoryDraftItem[];
}> {
  return {
    mode: "register",
    source: "mock",
    items: [
      {
        raw_name: "skf 6308 brg - 4 nos",
        normalized_name: "SKF 6308 Deep Groove Ball Bearing 40x90x23mm",
        category: "Bearing",
        quantity: 4,
        condition: "Unused Spare",
        availability_type: "Emergency Borrow",
      },
      {
        raw_name: "omrn prox swtch 24v",
        normalized_name: "Omron Inductive Proximity Sensor 24V DC PNP",
        category: "Sensor",
        quantity: 5,
        condition: "New",
        availability_type: "Sell",
      },
    ],
  };
}

export async function fetchSosRequests(): Promise<{
  count: number;
  open_count: number;
  requests: SosRequestItem[];
}> {
  return mockFetchSosRequests();
}

export async function createSosRequest(payload: {
  requester_name: string;
  requester_cluster: string;
  part_query: string;
  urgency: UrgencyType;
  deal_type: DealType;
}): Promise<SosRequestItem> {
  return mockCreateSosRequest(payload);
}

export async function claimSosRequest(
  sosId: number,
  nodeId: number
): Promise<SosRequestItem> {
  return mockClaimSosRequest(sosId, nodeId);
}

export function getSosStreamUrl(): string {
  return "";
}
