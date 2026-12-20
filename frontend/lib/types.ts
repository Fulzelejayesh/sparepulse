export type CategoryType =
  | "Bearing"
  | "Sensor"
  | "Belt"
  | "Valve"
  | "Motor"
  | "Electrical"
  | "Other";

export type ConditionType = "New" | "Unused Spare" | "Refurbished";
export type AvailabilityType = "Sell" | "Emergency Borrow";
export type UrgencyType = "Line Stopped - Critical" | "High";
export type DealType = "Emergency Borrow" | "Urgent Purchase";

export const CATEGORIES: CategoryType[] = [
  "Bearing",
  "Sensor",
  "Belt",
  "Valve",
  "Motor",
  "Electrical",
  "Other",
];

export const CONDITIONS: ConditionType[] = ["New", "Unused Spare", "Refurbished"];
export const AVAILABILITY_TYPES: AvailabilityType[] = ["Sell", "Emergency Borrow"];

export const CLUSTERS: Record<string, { lat: number; lng: number; zoom: number }> = {
  "Hingna MIDC": { lat: 21.125, lng: 78.99, zoom: 14 },
  MIHAN: { lat: 21.058, lng: 79.028, zoom: 14 },
  "Butibori MIDC": { lat: 20.934, lng: 79.002, zoom: 14 },
};

export interface NodeItem {
  id: number;
  name: string;
  node_type: string;
  cluster: string;
  lat: number;
  lng: number;
  phone: string;
  avg_response_mins: number;
  verified: boolean;
  part_count: number;
  total_units: number;
}

export interface SearchResultItem {
  id: number;
  node_id: number;
  raw_name: string;
  normalized_name: string;
  category: CategoryType;
  quantity: number;
  condition: ConditionType;
  availability_type: AvailabilityType;
  last_updated: string;
  node_name: string;
  node_type: string;
  cluster: string;
  lat: number;
  lng: number;
  phone: string;
  avg_response_mins: number;
  verified: boolean;
  distance_km: number;
  pickup_eta_mins: number;
  match_score: number;
  combined_score: number;
}

export interface InventoryItem {
  id: number;
  node_id: number;
  raw_name: string;
  normalized_name: string;
  category: CategoryType;
  quantity: number;
  condition: ConditionType;
  availability_type: AvailabilityType;
  last_updated: string;
  node_name: string;
  node_type: string;
  cluster: string;
}

export interface InventoryDraftItem {
  raw_name: string;
  normalized_name: string;
  category: CategoryType;
  quantity: number;
  condition: ConditionType;
  availability_type: AvailabilityType;
}

export interface SosClaimedNode {
  id: number;
  name: string;
  node_type: string;
  cluster: string;
  phone: string;
  lat: number;
  lng: number;
}

export interface SosRequestItem {
  id: number;
  requester_name: string;
  requester_cluster: string;
  part_query: string;
  urgency: UrgencyType;
  deal_type: DealType;
  status: "OPEN" | "CLAIMED";
  claimed_by_node_id: number | null;
  pass_code: string | null;
  created_at: string;
  claimed_node: SosClaimedNode | null;
}

export function nodeTypeBadgeClass(nodeType: string): string {
  if (nodeType === "Factory Storeroom") {
    return "bg-slate-100 dark:bg-[#1C222D] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700";
  }
  if (nodeType === "Local Dealer") {
    return "bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-900/60";
  }
  return "bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-900/60";
}

export function availabilityBadgeClass(avail: string): string {
  if (avail === "Emergency Borrow") {
    return "bg-red-50 dark:bg-red-950/50 text-[#D9232D] dark:text-red-400 border-red-200 dark:border-red-900/60";
  }
  return "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/60";
}
