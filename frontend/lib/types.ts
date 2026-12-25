export type UserRole = "customer" | "vendor" | "delivery";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  organization: string;
  cluster: string;
  designation: string;
  vendor_node_id?: number;
  avatar_initials: string;
}

export interface AuthSession {
  user: User;
  token: string;
  logged_in_at: string;
  is_mock: boolean;
}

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

export interface PartSpecs {
  bore_mm?: number;
  od_mm?: number;
  width_mm?: number;
  voltage_v?: number;
  current_a?: number;
  power_hp?: number;
  rpm?: number;
  load_kn?: number;
  belt_section?: string;
  length_mm?: number;
  port_size?: string;
  valve_type?: string;
  output_type?: string;
  sensing_range_mm?: number;
  material?: string;
  temp_min_c?: number;
  temp_max_c?: number;
  mounting?: string;
  ip_rating?: string;
  [key: string]: string | number | undefined;
}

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
  capabilities: ("parts" | "repair")[];
  reliability_score: number;
  part_count: number;
  total_units: number;
}

export interface InventoryItem {
  id: number;
  node_id: number | null;
  owner_type?: "vendor" | "customer";
  owner_profile_id?: string | null;
  require_anonymous?: boolean;
  raw_name: string;
  normalized_name: string;
  model_number: string;
  manufacturer: string;
  category: CategoryType;
  description: string;
  quantity: number;
  unit_price_inr: number;
  lead_time_hours: number;
  condition: ConditionType;
  availability_type: AvailabilityType;
  expected_lifespan_hours?: number;
  specs: PartSpecs;
  last_updated: string;
  node_name: string;
  node_type: string;
  cluster: string;
}

export interface InventoryDraftItem {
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
  expected_lifespan_hours?: number;
  require_anonymous?: boolean;
  pickup_address?: string;
  pickup_phone?: string;
  specs?: PartSpecs;
}

// ---------- Blind Requests & Anonymous Delivery ----------
export type BlindRequestStatus =
  | "awaiting_supplier"
  | "awaiting_confirmation"
  | "no_match"
  | "confirmed"
  | "in_delivery"
  | "completed"
  | "cancelled";

export type DeliveryLeg = "direct" | "leg1" | "leg2";

export type DeliveryJobStatus =
  | "assigned"
  | "accepted"
  | "picked_up"
  | "at_hub"
  | "delivered"
  | "cancelled";

export interface BlindRequestDto {
  id: string;
  package_code: string;
  machine_id: string;
  category: CategoryType;
  part_query: string;
  target_model: string;
  target_manufacturer: string;
  target_specs: PartSpecs;
  quantity: number;
  urgency: "Line Stopped - Critical" | "High" | "Standard";
  requested_anonymous: boolean;
  effective_anonymous: boolean;
  forced_anonymous_by_supplier: boolean;
  requester_confirmed: boolean;
  status: BlindRequestStatus;
  eta_band: string | null;
  unit_price_inr: number | null;
  total_price_inr: number | null;
  supplier?: {
    // ONLY populated when effective_anonymous === false
    name: string;
    cluster: string;
  };
  delivery_code?: string;
  hub_name?: string;
  created_at: string;
  updated_at: string;
}

export interface IncomingMatchDto {
  match_id: string;
  request_id: string;
  package_code: string;
  category: CategoryType;
  part_query: string;
  target_model: string;
  quantity: number;
  urgency: string;
  requested_anonymous: boolean;
  supplier_requires_anonymous: boolean;
  compatibility_status: "exact" | "compatible" | "unverified";
  compatibility_score: number;
  unit_price_inr: number;
  status: "pending" | "accepted" | "declined" | "superseded";
  inventory_item_name: string;
  branding_warning: boolean;
  pickup_handover_code?: string;
  created_at: string;
}

export interface DeliveryHub {
  id: string;
  name: string;
  cluster: string;
  address: string;
  phone: string;
  operating_hours: string;
}

export interface DeliveryJobDto {
  id: string;
  package_code: string;
  leg: DeliveryLeg;
  is_anonymous: boolean;
  status: DeliveryJobStatus;
  qr_token: string;
  pickup_label: string;
  dropoff_label: string;
  // Populated ONLY for assigned leg1/direct rider (decrypted server-side)
  pickup_address?: string;
  pickup_phone?: string;
  // Populated ONLY for leg2/direct rider (NEVER on leg1)
  dropoff_address?: string;
  dropoff_phone?: string;
  hub?: {
    name: string;
    cluster: string;
    address: string;
  };
  created_at: string;
  updated_at: string;
}

export interface SearchResultItem extends InventoryItem {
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

// ---------- Compatibility Engine ----------
export type CompatibilityStatus =
  | "exact"
  | "compatible"
  | "unverified"
  | "disqualified";

export type SpecMatchOutcome = "match" | "tolerance" | "mismatch" | "missing";

export interface SpecRule {
  key: string;
  label: string;
  weight: number;
  critical: boolean;
  tolerancePct?: number;
  toleranceAbs?: number;
  unit?: string;
}

export interface CategoryCompatibilityRule {
  category: CategoryType;
  specs: SpecRule[];
}

export interface SpecComparisonItem {
  key: string;
  label: string;
  unit?: string;
  critical: boolean;
  requiredValue: string | number | undefined;
  candidateValue: string | number | undefined;
  outcome: SpecMatchOutcome;
  note: string;
}

export interface CompatibilityResult {
  status: CompatibilityStatus;
  score: number;
  comparisons: SpecComparisonItem[];
  reasons: string[];
  disqualificationReasons: string[];
  missingCriticalSpecs: string[];
  requiresCustomerVerification: boolean;
}

export interface CompatibilitySearchItem extends SearchResultItem {
  compatibility: CompatibilityResult;
}

// ---------- Machine Registry & Digital Passport ----------
export type MachineStatus =
  | "Operational"
  | "Degraded"
  | "Breakdown"
  | "Maintenance";

export interface MachineConfigField {
  key: string;
  label: string;
  value: string;
  unit?: string;
}

export interface MachineComponent {
  id: string;
  name: string;
  category: CategoryType;
  manufacturer: string;
  model_number: string;
  specs: PartSpecs;
  quantity: number;
  installed_date: string;
  condition: ConditionType;
  approved_alternatives: string[];
}

export type MaintenanceRecordType =
  | "Preventive"
  | "Breakdown"
  | "Replacement"
  | "Repair"
  | "Scheduled";

export interface MaintenanceRecord {
  id: string;
  machine_id: string;
  type: MaintenanceRecordType;
  date: string;
  summary: string;
  component_name?: string;
  cost_inr?: number;
  technician?: string;
  notes?: string;
  status: "Completed" | "Upcoming";
}

export interface MachineDocument {
  id: string;
  machine_id: string;
  title: string;
  doc_type: "Manual" | "Datasheet" | "Service Report" | "Warranty";
  uploaded_at: string;
  file_size: string;
  reference_url: string;
}

export interface Machine {
  id: string;
  name: string;
  category: string;
  manufacturer: string;
  model_number: string;
  serial_number: string;
  installation_date: string;
  location: string;
  cluster: string;
  status: MachineStatus;
  last_maintenance_date: string;
  hourly_downtime_loss_inr: number;
  configuration: {
    voltage?: string;
    power_rating?: string;
    current?: string;
    rpm?: string;
    operating_temperature?: string;
    capacity?: string;
    custom_fields: MachineConfigField[];
  };
  components: MachineComponent[];
  maintenance_history: MaintenanceRecord[];
  documents: MachineDocument[];
}

// ---------- Repair Services & Requests ----------
export interface RepairService {
  id: string;
  vendor_node_id: number;
  vendor_name: string;
  cluster: string;
  title: string;
  supported_categories: CategoryType[];
  supported_machines: string[];
  estimated_cost_min_inr: number;
  estimated_cost_max_inr: number;
  turnaround_hours: number;
  warranty_months: number;
  availability: "Available" | "Limited" | "Unavailable";
  technically_feasible: boolean;
  safety_notes?: string;
  expected_lifespan_hours?: number;
  description: string;
}

export type RepairRequestStatus =
  | "Pending"
  | "Accepted"
  | "In Progress"
  | "Completed"
  | "Rejected";

export interface RepairRequest {
  id: string;
  service_id: string;
  service_title: string;
  vendor_node_id: number;
  vendor_name: string;
  requester_user_id: string;
  requester_name: string;
  machine_id?: string;
  machine_name?: string;
  component_name: string;
  issue_description: string;
  estimated_cost_inr: number;
  turnaround_hours: number;
  status: RepairRequestStatus;
  vendor_notes?: string;
  created_at: string;
  updated_at: string;
}

// ---------- Procurement Requests & Orders ----------
export type ProcurementStatus =
  | "Pending"
  | "Confirmed"
  | "Dispatched"
  | "Delivered"
  | "Cancelled";

export interface ProcurementRequest {
  id: string;
  inventory_item_id: number;
  part_name: string;
  model_number: string;
  manufacturer: string;
  vendor_node_id: number;
  vendor_name: string;
  requester_user_id: string;
  requester_name: string;
  machine_id?: string;
  machine_name?: string;
  component_name?: string;
  is_alternative: boolean;
  customer_verified: boolean;
  quantity: number;
  unit_price_inr: number;
  total_price_inr: number;
  estimated_lead_time_hours: number;
  status: ProcurementStatus;
  notes?: string;
  created_at: string;
  updated_at: string;
}

// ---------- Smart Inventory Import ----------
export type ImportSourceType = "xlsx" | "csv" | "pdf" | "image";

export interface ImportRowDraft {
  row_id: string;
  raw_name: string;
  normalized_name: string;
  model_number: string;
  manufacturer: string;
  category: CategoryType | "";
  description: string;
  quantity: string;
  unit_price_inr: string;
  lead_time_hours: string;
  condition: ConditionType;
  availability_type: AvailabilityType;
  specs: PartSpecs;
  issues: string[];
  is_duplicate: boolean;
  selected: boolean;
}

export interface ImportRecord {
  id: string;
  vendor_node_id: number;
  filename: string;
  source_type: ImportSourceType;
  is_mock_extraction: boolean;
  total_rows: number;
  imported_count: number;
  skipped_count: number;
  failed_count: number;
  created_at: string;
}

// ---------- SOS Requests (preserved) ----------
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

// ---------- Repair vs Replacement ----------
export interface DecisionOptionInput {
  label: string;
  kind: "replace" | "repair";
  directCostMin: number;
  directCostMax: number;
  downtimeHours: number;
  warrantyMonths: number;
  expectedLifespanHours?: number;
  technicallyFeasible: boolean;
  isConfirmedQuote: boolean;
  conditionLabel: string;
  availabilityLabel: string;
  safetyWarning?: string;
}

export interface DecisionEvaluation {
  recommended: "replace" | "repair" | "manual_review";
  replaceTotalCost: number;
  repairTotalCost: number;
  replaceDowntimeCost: number;
  repairDowntimeCost: number;
  savingsInr: number;
  confidence: "High" | "Medium" | "Low";
  reasons: string[];
  assumptions: string[];
  requiresCustomerConfirmation: true;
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

export function machineStatusBadgeClass(status: MachineStatus): string {
  switch (status) {
    case "Operational":
      return "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/60";
    case "Breakdown":
      return "bg-red-50 dark:bg-red-950/50 text-[#D9232D] dark:text-red-400 border-red-200 dark:border-red-900/60";
    case "Degraded":
      return "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-900/60";
    case "Maintenance":
      return "bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-400 border-sky-200 dark:border-sky-900/60";
  }
}

export function compatibilityStatusBadgeClass(status: CompatibilityStatus): string {
  switch (status) {
    case "exact":
      return "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/60";
    case "compatible":
      return "bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-900/60";
    case "unverified":
      return "bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-900/60";
    case "disqualified":
      return "bg-red-50 dark:bg-red-950/50 text-[#D9232D] dark:text-red-400 border-red-200 dark:border-red-900/60";
  }
}

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}
