import {
  buildSeedInventory,
  INITIAL_NODES,
  SEED_IMPORT_RECORDS,
  SEED_MACHINES,
  SEED_PROCUREMENT_REQUESTS,
  SEED_REPAIR_REQUESTS,
  SEED_REPAIR_SERVICES,
  SEED_SOS,
} from "./seedData";
import type {
  ImportRecord,
  InventoryDraftItem,
  InventoryItem,
  Machine,
  MaintenanceRecord,
  NodeItem,
  ProcurementRequest,
  ProcurementStatus,
  RepairRequest,
  RepairRequestStatus,
  RepairService,
  SosRequestItem,
  DealType,
  UrgencyType,
} from "./types";

// Centralized persistence repository over localStorage (SSR-safe in-memory fallback).
// All UI components must access data through this layer so migrating to Supabase/PostgreSQL
// only requires swapping the implementation inside this file.

const KEYS = {
  nodes: "sparepulse_v2_nodes",
  inventory: "sparepulse_v2_inventory",
  machines: "sparepulse_v2_machines",
  repairServices: "sparepulse_v2_repair_services",
  repairRequests: "sparepulse_v2_repair_requests",
  procurement: "sparepulse_v2_procurement",
  imports: "sparepulse_v2_imports",
  sos: "sparepulse_v2_sos",
} as const;

const memoryStore = new Map<string, unknown>();

function readCollection<T>(key: string, seedFactory: () => T[]): T[] {
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as T[];
        if (Array.isArray(parsed)) {
          memoryStore.set(key, parsed);
          return parsed;
        }
      }
    } catch {
      // fall back to memory/seed
    }
  }
  const existing = memoryStore.get(key) as T[] | undefined;
  if (existing) return existing;
  const seeded = seedFactory();
  memoryStore.set(key, seeded);
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(key, JSON.stringify(seeded));
    } catch {
      // ignore storage quota errors
    }
  }
  return seeded;
}

function writeCollection<T>(key: string, value: T[]): void {
  memoryStore.set(key, value);
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // ignore
    }
  }
}

function nowStamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// ---------- Nodes / Vendors ----------
export function repoGetNodes(): NodeItem[] {
  const nodes = readCollection<NodeItem>(KEYS.nodes, () => [...INITIAL_NODES]);
  const inv = repoGetInventory();
  return nodes.map((n) => {
    const own = inv.filter((i) => i.node_id === n.id);
    return {
      ...n,
      part_count: own.length,
      total_units: own.reduce((s, i) => s + i.quantity, 0),
    };
  });
}

export function repoUpdateNode(nodeId: number, patch: Partial<NodeItem>): NodeItem {
  const nodes = readCollection<NodeItem>(KEYS.nodes, () => [...INITIAL_NODES]);
  const idx = nodes.findIndex((n) => n.id === nodeId);
  if (idx < 0) throw new Error(`Vendor node ${nodeId} not found`);
  const updated = { ...nodes[idx], ...patch, id: nodeId };
  const next = [...nodes];
  next[idx] = updated;
  writeCollection(KEYS.nodes, next);
  return updated;
}

// ---------- Inventory ----------
export function repoGetInventory(filter?: {
  node_id?: number;
  q?: string;
  category?: string;
}): InventoryItem[] {
  let items = readCollection<InventoryItem>(KEYS.inventory, buildSeedInventory);
  if (filter?.node_id !== undefined) {
    items = items.filter((i) => i.node_id === filter.node_id);
  }
  if (filter?.category && filter.category !== "All") {
    items = items.filter((i) => i.category === filter.category);
  }
  if (filter?.q && filter.q.trim()) {
    const q = filter.q.trim().toLowerCase();
    items = items.filter(
      (i) =>
        i.raw_name.toLowerCase().includes(q) ||
        i.normalized_name.toLowerCase().includes(q) ||
        i.model_number.toLowerCase().includes(q) ||
        i.manufacturer.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q)
    );
  }
  return [...items].sort((a, b) => b.id - a.id);
}

export function repoCreateInventoryItem(
  payload: InventoryDraftItem & { node_id: number }
): InventoryItem {
  const items = readCollection<InventoryItem>(KEYS.inventory, buildSeedInventory);
  const nodes = readCollection<NodeItem>(KEYS.nodes, () => [...INITIAL_NODES]);
  const node = nodes.find((n) => n.id === payload.node_id);
  if (!node) throw new Error(`Vendor node ${payload.node_id} not found`);
  const nextId = items.reduce((m, i) => Math.max(m, i.id), 0) + 1;

  const created: InventoryItem = {
    id: nextId,
    node_id: payload.node_id,
    raw_name: payload.raw_name.trim(),
    normalized_name: payload.normalized_name.trim(),
    model_number: (payload.model_number || "").trim(),
    manufacturer: (payload.manufacturer || "").trim(),
    category: payload.category,
    description: (payload.description || "").trim(),
    quantity: Math.max(1, Number(payload.quantity) || 1),
    unit_price_inr: Math.max(0, Number(payload.unit_price_inr ?? 0)),
    lead_time_hours: Math.max(0, Number(payload.lead_time_hours ?? 1)),
    condition: payload.condition,
    availability_type: payload.availability_type,
    expected_lifespan_hours: payload.expected_lifespan_hours,
    specs: payload.specs || {},
    last_updated: nowStamp(),
    node_name: node.name,
    node_type: node.node_type,
    cluster: node.cluster,
  };

  writeCollection(KEYS.inventory, [created, ...items]);
  return created;
}

export function repoUpdateInventoryItem(
  itemId: number,
  payload: Partial<InventoryDraftItem>
): InventoryItem {
  const items = readCollection<InventoryItem>(KEYS.inventory, buildSeedInventory);
  const idx = items.findIndex((i) => i.id === itemId);
  if (idx < 0) throw new Error(`Inventory item ${itemId} not found`);
  const updated: InventoryItem = {
    ...items[idx],
    ...payload,
    specs: payload.specs !== undefined ? payload.specs : items[idx].specs,
    last_updated: nowStamp(),
  };
  const next = [...items];
  next[idx] = updated;
  writeCollection(KEYS.inventory, next);
  return updated;
}

export function repoDeleteInventoryItem(itemId: number): void {
  const items = readCollection<InventoryItem>(KEYS.inventory, buildSeedInventory);
  writeCollection(
    KEYS.inventory,
    items.filter((i) => i.id !== itemId)
  );
}

// ---------- Import Records ----------
export function repoGetImportRecords(vendorNodeId?: number): ImportRecord[] {
  const list = readCollection<ImportRecord>(KEYS.imports, () => [...SEED_IMPORT_RECORDS]);
  const filtered =
    vendorNodeId !== undefined
      ? list.filter((r) => r.vendor_node_id === vendorNodeId)
      : list;
  return [...filtered].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function repoAddImportRecord(record: Omit<ImportRecord, "id" | "created_at">): ImportRecord {
  const list = readCollection<ImportRecord>(KEYS.imports, () => [...SEED_IMPORT_RECORDS]);
  const created: ImportRecord = {
    ...record,
    id: `IMP-${3000 + list.length + 1}`,
    created_at: new Date().toISOString().slice(0, 19),
  };
  writeCollection(KEYS.imports, [created, ...list]);
  return created;
}

// ---------- Machines ----------
export function repoGetMachines(): Machine[] {
  return readCollection<Machine>(KEYS.machines, () => JSON.parse(JSON.stringify(SEED_MACHINES)));
}

export function repoGetMachineById(machineId: string): Machine | null {
  const norm = machineId.trim().toLowerCase();
  return repoGetMachines().find((m) => m.id.toLowerCase() === norm) || null;
}

export function repoCreateMachine(
  input: Omit<Machine, "id" | "maintenance_history" | "documents" | "components"> & {
    id?: string;
  }
): Machine {
  const list = repoGetMachines();
  const nextNum = String(list.length + 1).padStart(3, "0");
  const prefix =
    input.cluster === "MIHAN"
      ? "MIH"
      : input.cluster === "Butibori MIDC"
        ? "BTB"
        : "HNG";
  const created: Machine = {
    ...input,
    id: input.id?.trim() || `MCH-${prefix}-${nextNum}`,
    components: [],
    maintenance_history: [],
    documents: [],
  };
  writeCollection(KEYS.machines, [created, ...list]);
  return created;
}

export function repoUpdateMachine(machineId: string, patch: Partial<Machine>): Machine {
  const list = repoGetMachines();
  const idx = list.findIndex((m) => m.id === machineId);
  if (idx < 0) throw new Error(`Machine ${machineId} not found`);
  const updated: Machine = { ...list[idx], ...patch, id: machineId };
  const next = [...list];
  next[idx] = updated;
  writeCollection(KEYS.machines, next);
  return updated;
}

export function repoAddMaintenanceRecord(
  machineId: string,
  record: Omit<MaintenanceRecord, "id" | "machine_id">
): Machine {
  const machine = repoGetMachineById(machineId);
  if (!machine) throw new Error(`Machine ${machineId} not found`);
  const created: MaintenanceRecord = {
    ...record,
    id: `MNT-${Date.now().toString().slice(-5)}`,
    machine_id: machineId,
  };
  const lastMaint =
    record.status === "Completed" ? record.date : machine.last_maintenance_date;
  return repoUpdateMachine(machineId, {
    maintenance_history: [created, ...machine.maintenance_history],
    last_maintenance_date: lastMaint,
  });
}

// ---------- Repair Services ----------
export function repoGetRepairServices(vendorNodeId?: number): RepairService[] {
  const list = readCollection<RepairService>(KEYS.repairServices, () => [
    ...SEED_REPAIR_SERVICES,
  ]);
  return vendorNodeId !== undefined
    ? list.filter((s) => s.vendor_node_id === vendorNodeId)
    : list;
}

export function repoCreateRepairService(
  input: Omit<RepairService, "id">
): RepairService {
  const list = repoGetRepairServices();
  const created: RepairService = {
    ...input,
    id: `SRV-${String(Date.now()).slice(-4)}`,
  };
  writeCollection(KEYS.repairServices, [created, ...list]);
  return created;
}

export function repoUpdateRepairService(
  serviceId: string,
  patch: Partial<RepairService>
): RepairService {
  const list = repoGetRepairServices();
  const idx = list.findIndex((s) => s.id === serviceId);
  if (idx < 0) throw new Error(`Repair service ${serviceId} not found`);
  const updated = { ...list[idx], ...patch, id: serviceId };
  const next = [...list];
  next[idx] = updated;
  writeCollection(KEYS.repairServices, next);
  return updated;
}

export function repoDeleteRepairService(serviceId: string): void {
  const list = repoGetRepairServices();
  writeCollection(
    KEYS.repairServices,
    list.filter((s) => s.id !== serviceId)
  );
}

// ---------- Repair Requests ----------
export function repoGetRepairRequests(filter?: {
  vendor_node_id?: number;
  requester_user_id?: string;
}): RepairRequest[] {
  let list = readCollection<RepairRequest>(KEYS.repairRequests, () => [
    ...SEED_REPAIR_REQUESTS,
  ]);
  if (filter?.vendor_node_id !== undefined) {
    list = list.filter((r) => r.vendor_node_id === filter.vendor_node_id);
  }
  if (filter?.requester_user_id) {
    list = list.filter((r) => r.requester_user_id === filter.requester_user_id);
  }
  return [...list].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function repoCreateRepairRequest(
  input: Omit<RepairRequest, "id" | "status" | "created_at" | "updated_at">
): RepairRequest {
  const list = readCollection<RepairRequest>(KEYS.repairRequests, () => [
    ...SEED_REPAIR_REQUESTS,
  ]);
  const now = new Date().toISOString().slice(0, 19);
  const created: RepairRequest = {
    ...input,
    id: `RPR-${2000 + list.length + 1}`,
    status: "Pending",
    created_at: now,
    updated_at: now,
  };
  writeCollection(KEYS.repairRequests, [created, ...list]);
  return created;
}

export function repoUpdateRepairRequestStatus(
  requestId: string,
  status: RepairRequestStatus,
  vendorNotes?: string
): RepairRequest {
  const list = readCollection<RepairRequest>(KEYS.repairRequests, () => [
    ...SEED_REPAIR_REQUESTS,
  ]);
  const idx = list.findIndex((r) => r.id === requestId);
  if (idx < 0) throw new Error(`Repair request ${requestId} not found`);
  const updated: RepairRequest = {
    ...list[idx],
    status,
    vendor_notes: vendorNotes !== undefined ? vendorNotes : list[idx].vendor_notes,
    updated_at: new Date().toISOString().slice(0, 19),
  };
  const next = [...list];
  next[idx] = updated;
  writeCollection(KEYS.repairRequests, next);
  return updated;
}

// ---------- Procurement Requests ----------
export function repoGetProcurementRequests(filter?: {
  vendor_node_id?: number;
  requester_user_id?: string;
}): ProcurementRequest[] {
  let list = readCollection<ProcurementRequest>(KEYS.procurement, () => [
    ...SEED_PROCUREMENT_REQUESTS,
  ]);
  if (filter?.vendor_node_id !== undefined) {
    list = list.filter((p) => p.vendor_node_id === filter.vendor_node_id);
  }
  if (filter?.requester_user_id) {
    list = list.filter((p) => p.requester_user_id === filter.requester_user_id);
  }
  return [...list].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function repoCreateProcurementRequest(
  input: Omit<ProcurementRequest, "id" | "status" | "created_at" | "updated_at">
): ProcurementRequest {
  const list = readCollection<ProcurementRequest>(KEYS.procurement, () => [
    ...SEED_PROCUREMENT_REQUESTS,
  ]);
  const now = new Date().toISOString().slice(0, 19);
  const created: ProcurementRequest = {
    ...input,
    id: `PRC-${1000 + list.length + 1}`,
    status: "Pending",
    created_at: now,
    updated_at: now,
  };
  writeCollection(KEYS.procurement, [created, ...list]);
  return created;
}

export function repoUpdateProcurementStatus(
  requestId: string,
  status: ProcurementStatus
): ProcurementRequest {
  const list = readCollection<ProcurementRequest>(KEYS.procurement, () => [
    ...SEED_PROCUREMENT_REQUESTS,
  ]);
  const idx = list.findIndex((p) => p.id === requestId);
  if (idx < 0) throw new Error(`Procurement request ${requestId} not found`);
  const updated: ProcurementRequest = {
    ...list[idx],
    status,
    updated_at: new Date().toISOString().slice(0, 19),
  };
  const next = [...list];
  next[idx] = updated;
  writeCollection(KEYS.procurement, next);
  return updated;
}

// ---------- SOS Requests ----------
export function repoGetSosRequests(): SosRequestItem[] {
  return readCollection<SosRequestItem>(KEYS.sos, () => [...SEED_SOS]);
}

export function repoCreateSosRequest(payload: {
  requester_name: string;
  requester_cluster: string;
  part_query: string;
  urgency: UrgencyType;
  deal_type: DealType;
}): SosRequestItem {
  const list = repoGetSosRequests();
  const nextId = list.reduce((m, s) => Math.max(m, s.id), 0) + 1;
  const created: SosRequestItem = {
    id: nextId,
    requester_name: payload.requester_name.trim(),
    requester_cluster: payload.requester_cluster,
    part_query: payload.part_query.trim(),
    urgency: payload.urgency,
    deal_type: payload.deal_type,
    status: "OPEN",
    claimed_by_node_id: null,
    pass_code: null,
    created_at: new Date().toISOString().slice(0, 19),
    claimed_node: null,
  };
  writeCollection(KEYS.sos, [created, ...list]);
  return created;
}

export function repoClaimSosRequest(sosId: number, nodeId: number): SosRequestItem {
  const list = repoGetSosRequests();
  const idx = list.findIndex((s) => s.id === sosId);
  if (idx < 0) throw new Error(`SOS ${sosId} not found`);
  const node = repoGetNodes().find((n) => n.id === nodeId) || INITIAL_NODES[0];
  const passCode = `SP-${Math.floor(1000 + Math.random() * 9000)}`;
  const updated: SosRequestItem = {
    ...list[idx],
    status: "CLAIMED",
    claimed_by_node_id: node.id,
    pass_code: passCode,
    claimed_node: {
      id: node.id,
      name: node.name,
      node_type: node.node_type,
      cluster: node.cluster,
      phone: node.phone,
      lat: node.lat,
      lng: node.lng,
    },
  };
  const next = [...list];
  next[idx] = updated;
  writeCollection(KEYS.sos, next);
  return updated;
}
