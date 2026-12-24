import type {
  DealType,
  ImportRecord,
  InventoryDraftItem,
  InventoryItem,
  Machine,
  MachineComponent,
  MachineDocument,
  MaintenanceRecord,
  NodeItem,
  ProcurementRequest,
  ProcurementStatus,
  RepairRequest,
  RepairRequestStatus,
  RepairService,
  SosRequestItem,
  UrgencyType,
} from "./types";

// Centralized async data repository backed by Next.js API routes -> Supabase Postgres.
// UI components never call Supabase or localStorage directly.

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    cache: "no-store",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status}): ${url}`);
  }
  return data;
}

// ---------- Nodes / Vendors ----------
export async function repoGetNodes(): Promise<NodeItem[]> {
  const data = await apiJson<{ nodes: NodeItem[] }>("/api/nodes");
  return data.nodes;
}

export async function repoUpdateNode(nodeId: number, patch: Partial<NodeItem>): Promise<NodeItem> {
  const data = await apiJson<{ node: NodeItem }>(`/api/nodes/${nodeId}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
  return data.node;
}

// ---------- Inventory ----------
export async function repoGetInventory(filter?: {
  node_id?: number;
  q?: string;
  category?: string;
}): Promise<InventoryItem[]> {
  const qs = new URLSearchParams();
  if (filter?.node_id !== undefined) qs.set("node_id", String(filter.node_id));
  if (filter?.q) qs.set("q", filter.q);
  if (filter?.category) qs.set("category", filter.category);
  const query = qs.toString();
  const data = await apiJson<{ items: InventoryItem[] }>(
    `/api/inventory${query ? `?${query}` : ""}`
  );
  return data.items;
}

export async function repoCreateInventoryItem(
  payload: InventoryDraftItem & { node_id: number }
): Promise<InventoryItem> {
  const data = await apiJson<{ item: InventoryItem }>("/api/inventory", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return data.item;
}

export async function repoUpdateInventoryItem(
  itemId: number,
  payload: Partial<InventoryDraftItem>
): Promise<InventoryItem> {
  const data = await apiJson<{ item: InventoryItem }>(`/api/inventory/${itemId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return data.item;
}

export async function repoDeleteInventoryItem(itemId: number): Promise<void> {
  await apiJson(`/api/inventory/${itemId}`, { method: "DELETE" });
}

// ---------- Import Records ----------
export async function repoGetImportRecords(vendorNodeId?: number): Promise<ImportRecord[]> {
  const qs = vendorNodeId !== undefined ? `?vendor_node_id=${vendorNodeId}` : "";
  const data = await apiJson<{ records: ImportRecord[] }>(`/api/imports${qs}`);
  return data.records;
}

export async function repoAddImportRecord(
  record: Omit<ImportRecord, "id" | "created_at">
): Promise<ImportRecord> {
  const data = await apiJson<{ record: ImportRecord }>("/api/imports", {
    method: "POST",
    body: JSON.stringify(record),
  });
  return data.record;
}

// ---------- Machines ----------
export async function repoGetMachines(): Promise<Machine[]> {
  const data = await apiJson<{ machines: Machine[] }>("/api/machines");
  return data.machines;
}

export async function repoGetMachineById(machineId: string): Promise<Machine | null> {
  try {
    const data = await apiJson<{ machine: Machine }>(
      `/api/machines/${encodeURIComponent(machineId)}`
    );
    return data.machine;
  } catch {
    return null;
  }
}

export async function repoCreateMachine(
  input: Omit<Machine, "id" | "maintenance_history" | "documents" | "components"> & {
    id?: string;
  }
): Promise<Machine> {
  const data = await apiJson<{ machine: Machine }>("/api/machines", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return data.machine;
}

export async function repoUpdateMachine(machineId: string, patch: Partial<Machine>): Promise<Machine> {
  const data = await apiJson<{ machine: Machine }>(
    `/api/machines/${encodeURIComponent(machineId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(patch),
    }
  );
  return data.machine;
}

export async function repoAddMaintenanceRecord(
  machineId: string,
  record: Omit<MaintenanceRecord, "id" | "machine_id">
): Promise<Machine> {
  const data = await apiJson<{ machine: Machine }>(
    `/api/machines/${encodeURIComponent(machineId)}/maintenance`,
    {
      method: "POST",
      body: JSON.stringify(record),
    }
  );
  return data.machine;
}

// ---------- Machine Components ----------
export async function repoAddMachineComponent(
  machineId: string,
  component: Omit<MachineComponent, "id">
): Promise<MachineComponent> {
  const data = await apiJson<{ component: MachineComponent }>(
    `/api/machines/${encodeURIComponent(machineId)}/components`,
    {
      method: "POST",
      body: JSON.stringify(component),
    }
  );
  return data.component;
}

export async function repoUpdateMachineComponent(
  machineId: string,
  componentId: string,
  patch: Partial<MachineComponent>
): Promise<MachineComponent> {
  const data = await apiJson<{ component: MachineComponent }>(
    `/api/machines/${encodeURIComponent(machineId)}/components/${encodeURIComponent(componentId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(patch),
    }
  );
  return data.component;
}

export async function repoDeleteMachineComponent(
  machineId: string,
  componentId: string
): Promise<void> {
  await apiJson(
    `/api/machines/${encodeURIComponent(machineId)}/components/${encodeURIComponent(componentId)}`,
    { method: "DELETE" }
  );
}

// ---------- Machine Documents (Metadata only) ----------
export async function repoAddMachineDocument(
  machineId: string,
  doc: Omit<MachineDocument, "id" | "machine_id">
): Promise<MachineDocument> {
  const data = await apiJson<{ document: MachineDocument }>(
    `/api/machines/${encodeURIComponent(machineId)}/documents`,
    {
      method: "POST",
      body: JSON.stringify(doc),
    }
  );
  return data.document;
}

export async function repoDeleteMachineDocument(
  machineId: string,
  docId: string
): Promise<void> {
  await apiJson(
    `/api/machines/${encodeURIComponent(machineId)}/documents/${encodeURIComponent(docId)}`,
    { method: "DELETE" }
  );
}

// ---------- Notifications ----------
export async function sendNotificationEmail(payload: {
  to: string;
  subject: string;
  html?: string;
  text?: string;
}): Promise<{ ok: boolean; skipped?: boolean }> {
  return apiJson<{ ok: boolean; skipped?: boolean }>("/api/notifications/send", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// ---------- Repair Services ----------
export async function repoGetRepairServices(vendorNodeId?: number): Promise<RepairService[]> {
  const qs = vendorNodeId !== undefined ? `?vendor_node_id=${vendorNodeId}` : "";
  const data = await apiJson<{ services: RepairService[] }>(`/api/repairs/services${qs}`);
  return data.services;
}

export async function repoCreateRepairService(
  input: Omit<RepairService, "id">
): Promise<RepairService> {
  const data = await apiJson<{ service: RepairService }>("/api/repairs/services", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return data.service;
}

export async function repoUpdateRepairService(
  serviceId: string,
  patch: Partial<RepairService>
): Promise<RepairService> {
  const data = await apiJson<{ service: RepairService }>(
    `/api/repairs/services/${encodeURIComponent(serviceId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(patch),
    }
  );
  return data.service;
}

export async function repoDeleteRepairService(serviceId: string): Promise<void> {
  await apiJson(`/api/repairs/services/${encodeURIComponent(serviceId)}`, {
    method: "DELETE",
  });
}

// ---------- Repair Requests ----------
export async function repoGetRepairRequests(filter?: {
  vendor_node_id?: number;
  requester_user_id?: string;
}): Promise<RepairRequest[]> {
  const qs = new URLSearchParams();
  if (filter?.vendor_node_id !== undefined)
    qs.set("vendor_node_id", String(filter.vendor_node_id));
  if (filter?.requester_user_id) qs.set("requester_user_id", filter.requester_user_id);
  const query = qs.toString();
  const data = await apiJson<{ requests: RepairRequest[] }>(
    `/api/repairs/requests${query ? `?${query}` : ""}`
  );
  return data.requests;
}

export async function repoCreateRepairRequest(
  input: Omit<RepairRequest, "id" | "status" | "created_at" | "updated_at">
): Promise<RepairRequest> {
  const data = await apiJson<{ request: RepairRequest }>("/api/repairs/requests", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return data.request;
}

export async function repoUpdateRepairRequestStatus(
  requestId: string,
  status: RepairRequestStatus,
  vendorNotes?: string
): Promise<RepairRequest> {
  const data = await apiJson<{ request: RepairRequest }>(
    `/api/repairs/requests/${encodeURIComponent(requestId)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ status, vendor_notes: vendorNotes }),
    }
  );
  return data.request;
}

// ---------- Procurement Requests ----------
export async function repoGetProcurementRequests(filter?: {
  vendor_node_id?: number;
  requester_user_id?: string;
}): Promise<ProcurementRequest[]> {
  const qs = new URLSearchParams();
  if (filter?.vendor_node_id !== undefined)
    qs.set("vendor_node_id", String(filter.vendor_node_id));
  if (filter?.requester_user_id) qs.set("requester_user_id", filter.requester_user_id);
  const query = qs.toString();
  const data = await apiJson<{ requests: ProcurementRequest[] }>(
    `/api/procurement${query ? `?${query}` : ""}`
  );
  return data.requests;
}

export async function repoCreateProcurementRequest(
  input: Omit<ProcurementRequest, "id" | "status" | "created_at" | "updated_at">
): Promise<ProcurementRequest> {
  const data = await apiJson<{ request: ProcurementRequest }>("/api/procurement", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return data.request;
}

export async function repoUpdateProcurementStatus(
  requestId: string,
  status: ProcurementStatus
): Promise<ProcurementRequest> {
  const data = await apiJson<{ request: ProcurementRequest }>(
    `/api/procurement/${encodeURIComponent(requestId)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }
  );
  return data.request;
}

// ---------- SOS Requests ----------
export async function repoGetSosRequests(): Promise<SosRequestItem[]> {
  const data = await apiJson<{ requests: SosRequestItem[] }>("/api/sos");
  return data.requests;
}

export async function repoCreateSosRequest(payload: {
  requester_name: string;
  requester_cluster: string;
  part_query: string;
  urgency: UrgencyType;
  deal_type: DealType;
}): Promise<SosRequestItem> {
  const data = await apiJson<{ request: SosRequestItem }>("/api/sos", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return data.request;
}

export async function repoClaimSosRequest(sosId: number, nodeId: number): Promise<SosRequestItem> {
  const data = await apiJson<{ request: SosRequestItem }>(`/api/sos/${sosId}/claim`, {
    method: "POST",
    body: JSON.stringify({ node_id: nodeId }),
  });
  return data.request;
}
