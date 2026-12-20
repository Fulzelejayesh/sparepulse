import type {
  InventoryDraftItem,
  InventoryItem,
  NodeItem,
  SearchResultItem,
  SosRequestItem,
  DealType,
  UrgencyType,
} from "./types";

const STORAGE_INV_KEY = "sparepulse_mock_inventory_v1";
const STORAGE_SOS_KEY = "sparepulse_mock_sos_v1";

export const INITIAL_NODES: NodeItem[] = [
  { id: 1, name: "Vidarbha Precision Gears Pvt Ltd", node_type: "Factory Storeroom", cluster: "Hingna MIDC", lat: 21.1268, lng: 78.9885, phone: "+91 7104 234110", avg_response_mins: 12, verified: true, part_count: 0, total_units: 0 },
  { id: 2, name: "Nagpur Bearing & Belt House", node_type: "Local Dealer", cluster: "Hingna MIDC", lat: 21.1214, lng: 78.9932, phone: "+91 98230 45120", avg_response_mins: 8, verified: true, part_count: 0, total_units: 0 },
  { id: 3, name: "Mahalaxmi Agro Engg Works", node_type: "Factory Storeroom", cluster: "Hingna MIDC", lat: 21.1335, lng: 78.9841, phone: "+91 7104 236890", avg_response_mins: 18, verified: true, part_count: 0, total_units: 0 },
  { id: 4, name: "Shree Sai Motor Rewinding & Spares", node_type: "Repair Shop", cluster: "Hingna MIDC", lat: 21.1182, lng: 78.9854, phone: "+91 94221 77312", avg_response_mins: 10, verified: true, part_count: 0, total_units: 0 },
  { id: 5, name: "Hingna Automation & Pneumatics", node_type: "Local Dealer", cluster: "Hingna MIDC", lat: 21.1296, lng: 78.9968, phone: "+91 98901 66405", avg_response_mins: 7, verified: true, part_count: 0, total_units: 0 },
  { id: 6, name: "Deccan Castings Maintenance Store", node_type: "Factory Storeroom", cluster: "Hingna MIDC", lat: 21.1160, lng: 78.9910, phone: "+91 7104 239015", avg_response_mins: 20, verified: false, part_count: 0, total_units: 0 },
  { id: 7, name: "Apex Hydraulic & Valve Service", node_type: "Repair Shop", cluster: "Hingna MIDC", lat: 21.1362, lng: 78.9945, phone: "+91 93731 82914", avg_response_mins: 15, verified: true, part_count: 0, total_units: 0 },
  { id: 8, name: "Orange City Aero-Ancillary Stores", node_type: "Factory Storeroom", cluster: "MIHAN", lat: 21.0612, lng: 79.0245, phone: "+91 712 2804411", avg_response_mins: 15, verified: true, part_count: 0, total_units: 0 },
  { id: 9, name: "MIHAN Industrial Mill Stores", node_type: "Local Dealer", cluster: "MIHAN", lat: 21.0558, lng: 79.0314, phone: "+91 98231 55092", avg_response_mins: 9, verified: true, part_count: 0, total_units: 0 },
  { id: 10, name: "Central India Packaging Spares", node_type: "Factory Storeroom", cluster: "MIHAN", lat: 21.0524, lng: 79.0218, phone: "+91 712 2809120", avg_response_mins: 22, verified: false, part_count: 0, total_units: 0 },
  { id: 11, name: "TechPulse Controls & Switchgear", node_type: "Repair Shop", cluster: "MIHAN", lat: 21.0640, lng: 79.0352, phone: "+91 97650 31844", avg_response_mins: 12, verified: true, part_count: 0, total_units: 0 },
  { id: 12, name: "Butibori Textiles Maint. Cell", node_type: "Factory Storeroom", cluster: "Butibori MIDC", lat: 20.9375, lng: 78.9984, phone: "+91 7104 265301", avg_response_mins: 16, verified: true, part_count: 0, total_units: 0 },
  { id: 13, name: "Gondwana Power & Drive Traders", node_type: "Local Dealer", cluster: "Butibori MIDC", lat: 20.9312, lng: 79.0058, phone: "+91 98225 90117", avg_response_mins: 10, verified: true, part_count: 0, total_units: 0 },
  { id: 14, name: "Sahyadri Polyfilms Engineering Store", node_type: "Factory Storeroom", cluster: "Butibori MIDC", lat: 20.9280, lng: 78.9952, phone: "+91 7104 267840", avg_response_mins: 25, verified: true, part_count: 0, total_units: 0 },
  { id: 15, name: "Kaveri Electro-Mech Repair Hub", node_type: "Repair Shop", cluster: "Butibori MIDC", lat: 20.9410, lng: 79.0095, phone: "+91 94236 12809", avg_response_mins: 14, verified: false, part_count: 0, total_units: 0 },
];

type SeedTuple = [
  number,
  string,
  string,
  InventoryItem["category"],
  number,
  InventoryItem["condition"],
  InventoryItem["availability_type"],
  string,
];

const SEED_INVENTORY: SeedTuple[] = [
  [1, "SKF 6205 ball brg", "SKF 6205 Deep Groove Ball Bearing 25x52x15mm", "Bearing", 6, "Unused Spare", "Emergency Borrow", "2026-12-18 09:15"],
  [1, "TIMKEN 30206 taper rlr brg", "Timken 30206 Tapered Roller Bearing 30mm", "Bearing", 2, "New", "Sell", "2026-12-17 16:40"],
  [1, "Omron prox sensor 24V PNP", "Omron E2B M12 Inductive Proximity Sensor 24V DC PNP", "Sensor", 3, "Unused Spare", "Emergency Borrow", "2026-12-18 11:05"],
  [2, "SKF 6205-2RS1 sealed brg", "SKF 6205-2RS1 Rubber Sealed Ball Bearing", "Bearing", 18, "New", "Sell", "2026-12-18 10:00"],
  [2, "NBC 6205 ZZ ball brg", "NBC 6205-ZZ Shielded Ball Bearing 25mm", "Bearing", 24, "New", "Sell", "2026-12-18 08:30"],
  [2, "Fenner V-Belt B-52", "Fenner Classical V-Belt B52 Section", "Belt", 14, "New", "Sell", "2026-12-18 09:45"],
  [2, "Pix X'set Vbelt B-52", "Pix Classical Wrapped V-Belt B-52", "Belt", 9, "New", "Sell", "2026-12-17 18:20"],
  [2, "SKF 6308 2Z brg", "SKF 6308-2Z Deep Groove Ball Bearing 40x90x23mm", "Bearing", 7, "New", "Sell", "2026-12-18 12:10"],
  [3, "Fenner B52 v-belt spare", "Fenner B-52 Industrial V-Belt", "Belt", 3, "Unused Spare", "Emergency Borrow", "2026-12-16 14:20"],
  [3, "L&T MNX-25 contactor 220V", "L&T MNX 25A 3-Pole AC Contactor 220V Coil", "Electrical", 2, "Unused Spare", "Emergency Borrow", "2026-12-18 07:50"],
  [3, "24V DC Solenoid Valve 1/4", "24V DC 2/2 Way Solenoid Valve 1/4 Inch BSP", "Valve", 2, "Unused Spare", "Emergency Borrow", "2026-12-17 15:10"],
  [4, "Crompton 3HP 1440rpm mtr", "Crompton Greaves 3HP 4-Pole 3-Phase Induction Motor", "Motor", 1, "Refurbished", "Sell", "2026-12-18 10:30"],
  [4, "Siemens 5HP foot mtr rewound", "Siemens 5HP 1440RPM B3 Foot Mounted AC Motor", "Motor", 1, "Refurbished", "Emergency Borrow", "2026-12-17 19:00"],
  [4, "ABB 16A thermal OLR relay", "ABB TA25DU 16A Thermal Overload Relay", "Electrical", 4, "New", "Sell", "2026-12-18 11:40"],
  [5, "Festo 5/2 sol vlv 24VDC 1/4", "Festo 5/2 Way Solenoid Valve 24V DC 1/4 BSP", "Valve", 8, "New", "Sell", "2026-12-18 09:00"],
  [5, "Janatics 24v dc solenoid valve 1/4\"", "Janatics 3/2 Pneumatic Solenoid Valve 24V DC 1/4 BSP", "Valve", 11, "New", "Sell", "2026-12-18 13:20"],
  [5, "P+F M12 prox sens PNP NO", "Pepperl+Fuchs M12 Inductive Proximity Sensor 24V PNP NO", "Sensor", 10, "New", "Sell", "2026-12-18 12:45"],
  [5, "Autonics photo sensor 24v", "Autonics BJ10M Photoelectric Sensor 12-24V DC", "Sensor", 6, "New", "Sell", "2026-12-17 17:15"],
  [6, "FAG 6206-2RSR brg", "FAG 6206-2RSR Ball Bearing 30x62x16mm", "Bearing", 4, "Unused Spare", "Emergency Borrow", "2026-12-16 11:30"],
  [6, "Gates Hi-Power B-54 belt", "Gates B-54 Classical V-Belt", "Belt", 5, "Unused Spare", "Emergency Borrow", "2026-12-15 16:00"],
  [6, "Schneider 32A 3P MCB C-crv", "Schneider Electric 32A Triple Pole MCB C-Curve", "Electrical", 3, "Unused Spare", "Emergency Borrow", "2026-12-18 08:15"],
  [7, "Yuken DSG-01 hyd sol vlv 24V", "Yuken DSG-01-3C2 Hydraulic Solenoid Valve 24V DC", "Valve", 3, "Refurbished", "Sell", "2026-12-18 11:20"],
  [7, "Rexroth 24VDC dir ctrl vlv", "Bosch Rexroth 4WE6 Hydraulic Directional Control Valve 24V", "Valve", 2, "New", "Sell", "2026-12-17 14:50"],
  [8, "SKF 6205-2Z C3 brg", "SKF 6205-2Z/C3 High Speed Ball Bearing", "Bearing", 5, "Unused Spare", "Emergency Borrow", "2026-12-18 09:30"],
  [8, "Sick opt prox sens 24V", "SICK WL12G Optical Proximity Sensor 24V DC PNP", "Sensor", 2, "Unused Spare", "Emergency Borrow", "2026-12-18 10:15"],
  [8, "SMC 24V sol vlv SY5120", "SMC SY5120 5-Port Solenoid Valve 24V DC", "Valve", 4, "Unused Spare", "Emergency Borrow", "2026-12-17 18:45"],
  [9, "FAG 6205 2ZR ball bearing", "FAG 6205-2ZR Deep Groove Ball Bearing", "Bearing", 15, "New", "Sell", "2026-12-18 08:45"],
  [9, "Fenner PB-52 vbelt", "Fenner Poly-V / Classical Belt B-52", "Belt", 12, "New", "Sell", "2026-12-18 11:55"],
  [9, "Optibelt SPZ-1120 wedge belt", "Optibelt SPZ 1120 Narrow Wedge V-Belt", "Belt", 20, "New", "Sell", "2026-12-17 15:30"],
  [9, "Omron E2E-X5ME1 prox 24v", "Omron E2E-X5ME1 M18 Inductive Proximity Sensor 24V PNP", "Sensor", 9, "New", "Sell", "2026-12-18 12:30"],
  [10, "Delta 2HP VFD drive 3ph", "Delta VFD-EL 2HP 1.5kW 3-Phase AC Drive", "Electrical", 1, "Unused Spare", "Emergency Borrow", "2026-12-16 17:10"],
  [10, "Rotex 28 spider coupling", "KTR Rotex 28 Polyurethane Jaw Coupling Spider", "Belt", 6, "Unused Spare", "Emergency Borrow", "2026-12-17 12:00"],
  [10, "ASCO 24VDC sol valve 1/2\"", "ASCO 2/2 Brass Solenoid Valve 24V DC 1/2 Inch", "Valve", 2, "Unused Spare", "Emergency Borrow", "2026-12-18 08:05"],
  [11, "Siemens 3RT2026 25A contactor", "Siemens Sirius 25A Power Contactor 24V DC Coil", "Electrical", 7, "New", "Sell", "2026-12-18 10:50"],
  [11, "ABB 2HP 1440rpm flange mtr", "ABB 2HP B5 Flange Mounted 3-Phase Motor", "Motor", 2, "New", "Sell", "2026-12-18 13:05"],
  [11, "MeanWell 24V 5A SMPS", "Mean Well NDR-120-24 DIN Rail Power Supply 24V 5A", "Electrical", 10, "New", "Sell", "2026-12-18 09:20"],
  [12, "NSK 6205 DDU ball brg", "NSK 6205DDU Sealed Ball Bearing 25x52x15mm", "Bearing", 8, "Unused Spare", "Emergency Borrow", "2026-12-18 07:40"],
  [12, "Fenner B52 wedge v-belt", "Fenner B-52 Power Transmission V-Belt", "Belt", 6, "Unused Spare", "Emergency Borrow", "2026-12-17 16:05"],
  [12, "IFM M18 prox sw 24V PNP", "IFM Electronic M18 Inductive Proximity Switch 24V PNP", "Sensor", 4, "Unused Spare", "Emergency Borrow", "2026-12-18 11:15"],
  [13, "SKF 6205 ball brg box", "SKF 6205 Open Deep Groove Ball Bearing", "Bearing", 22, "New", "Sell", "2026-12-18 09:10"],
  [13, "SKF 6305-2RS1 brg", "SKF 6305-2RS1 Sealed Ball Bearing 25x62x17mm", "Bearing", 14, "New", "Sell", "2026-12-18 10:40"],
  [13, "Pix Muscle B-52 vbelt", "Pix Muscle-XS3 Classical V-Belt B52", "Belt", 16, "New", "Sell", "2026-12-18 12:00"],
  [13, "Airtac 4V210-08 sol vlv 24v", "Airtac 4V210-08 5/2 Solenoid Valve 24V DC 1/4 BSP", "Valve", 12, "New", "Sell", "2026-12-18 13:15"],
  [14, "Danfoss PT100 temp sensor", "Danfoss MBT 5250 PT100 Temperature Sensor", "Sensor", 3, "Unused Spare", "Emergency Borrow", "2026-12-17 14:15"],
  [14, "Bharat Bijlee 7.5HP mtr", "Bharat Bijlee 7.5HP 1440RPM 3-Phase Induction Motor", "Motor", 1, "Unused Spare", "Emergency Borrow", "2026-12-16 18:30"],
  [14, "L&T 40A contactor 230V", "L&T MNX-40 40A 3-Pole Contactor 230V AC", "Electrical", 3, "Unused Spare", "Emergency Borrow", "2026-12-18 08:55"],
  [15, "Kirloskar 5HP mtr refurbd", "Kirloskar 5HP 3-Phase Squirrel Cage Motor", "Motor", 2, "Refurbished", "Sell", "2026-12-18 11:30"],
  [15, "Havells 1HP 2800rpm mtr", "Havells 1HP 2-Pole High Speed AC Motor", "Motor", 2, "Refurbished", "Sell", "2026-12-17 17:45"],
  [15, "Schneider 24V prox sens", "Schneider XS618B1PAL2 M18 Proximity Sensor 24V PNP", "Sensor", 5, "New", "Sell", "2026-12-18 12:20"],
];

function buildInitialInventory(): InventoryItem[] {
  const nodeMap = new Map(INITIAL_NODES.map((n) => [n.id, n]));
  return SEED_INVENTORY.map((t, idx) => {
    const node = nodeMap.get(t[0])!;
    return {
      id: idx + 1,
      node_id: t[0],
      raw_name: t[1],
      normalized_name: t[2],
      category: t[3],
      quantity: t[4],
      condition: t[5],
      availability_type: t[6],
      last_updated: t[7],
      node_name: node.name,
      node_type: node.node_type,
      cluster: node.cluster,
    };
  });
}

const INITIAL_SOS: SosRequestItem[] = [
  {
    id: 1,
    requester_name: "Shree Ganesh Auto Works",
    requester_cluster: "Hingna MIDC",
    part_query: "SKF 6205 Ball Bearing",
    urgency: "Line Stopped - Critical",
    deal_type: "Emergency Borrow",
    status: "OPEN",
    claimed_by_node_id: null,
    pass_code: null,
    created_at: "2026-12-20T21:45:00",
    claimed_node: null,
  },
];

let memoryInventory: InventoryItem[] | null = null;
let memorySos: SosRequestItem[] | null = null;

function nowTimestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function loadMockInventory(): InventoryItem[] {
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(STORAGE_INV_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as InventoryItem[];
        if (Array.isArray(parsed)) {
          memoryInventory = parsed;
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  if (!memoryInventory) {
    memoryInventory = buildInitialInventory();
  }
  return memoryInventory;
}

function saveMockInventory(items: InventoryItem[]): void {
  memoryInventory = items;
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_INV_KEY, JSON.stringify(items));
    } catch {
      // ignore storage errors
    }
  }
}

export function loadMockSos(): SosRequestItem[] {
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(STORAGE_SOS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SosRequestItem[];
        if (Array.isArray(parsed)) {
          memorySos = parsed;
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  if (!memorySos) {
    memorySos = [...INITIAL_SOS];
  }
  return memorySos;
}

function saveMockSos(items: SosRequestItem[]): void {
  memorySos = items;
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_SOS_KEY, JSON.stringify(items));
    } catch {
      // ignore storage errors
    }
  }
}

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
  const haystack = `${item.raw_name} ${item.normalized_name} ${item.category}`.toLowerCase();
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

export function mockGetNodes(): { count: number; nodes: NodeItem[] } {
  const inv = loadMockInventory();
  const nodes = INITIAL_NODES.map((n) => {
    const own = inv.filter((i) => i.node_id === n.id);
    return {
      ...n,
      part_count: own.length,
      total_units: own.reduce((s, i) => s + i.quantity, 0),
    };
  });
  return { count: nodes.length, nodes };
}

export function mockSearchParts(params: {
  q: string;
  cluster?: string;
  user_lat: number;
  user_lng: number;
}): { count: number; results: SearchResultItem[] } {
  const inv = loadMockInventory();
  const nodeMap = new Map(INITIAL_NODES.map((n) => [n.id, n]));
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

export function mockFetchInventory(params: {
  node_id?: number;
  q?: string;
  category?: string;
}): { count: number; items: InventoryItem[] } {
  let items = [...loadMockInventory()];
  if (params.node_id !== undefined) {
    items = items.filter((i) => i.node_id === params.node_id);
  }
  if (params.category && params.category !== "All") {
    items = items.filter((i) => i.category === params.category);
  }
  if (params.q && params.q.trim()) {
    const q = params.q.trim().toLowerCase();
    items = items.filter(
      (i) =>
        i.raw_name.toLowerCase().includes(q) ||
        i.normalized_name.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q)
    );
  }
  items.sort((a, b) => b.id - a.id);
  return { count: items.length, items };
}

export function mockCreateInventoryItem(
  payload: InventoryDraftItem & { node_id: number }
): InventoryItem {
  const items = loadMockInventory();
  const node = INITIAL_NODES.find((n) => n.id === payload.node_id);
  if (!node) throw new Error(`Node ${payload.node_id} not found`);
  const nextId = items.reduce((m, i) => Math.max(m, i.id), 0) + 1;
  const created: InventoryItem = {
    id: nextId,
    node_id: payload.node_id,
    raw_name: payload.raw_name.trim(),
    normalized_name: payload.normalized_name.trim(),
    category: payload.category,
    quantity: payload.quantity,
    condition: payload.condition,
    availability_type: payload.availability_type,
    last_updated: nowTimestamp(),
    node_name: node.name,
    node_type: node.node_type,
    cluster: node.cluster,
  };
  saveMockInventory([created, ...items]);
  return created;
}

export function mockUpdateInventoryItem(
  itemId: number,
  payload: Partial<InventoryDraftItem>
): InventoryItem {
  const items = loadMockInventory();
  const idx = items.findIndex((i) => i.id === itemId);
  if (idx < 0) throw new Error(`Inventory item ${itemId} not found`);
  const updated: InventoryItem = {
    ...items[idx],
    ...payload,
    last_updated: nowTimestamp(),
  };
  const next = [...items];
  next[idx] = updated;
  saveMockInventory(next);
  return updated;
}

export function mockDeleteInventoryItem(itemId: number): {
  status: string;
  id: number;
  node_id: number;
  normalized_name: string;
} {
  const items = loadMockInventory();
  const target = items.find((i) => i.id === itemId);
  if (!target) throw new Error(`Inventory item ${itemId} not found`);
  saveMockInventory(items.filter((i) => i.id !== itemId));
  return {
    status: "deleted",
    id: itemId,
    node_id: target.node_id,
    normalized_name: target.normalized_name,
  };
}

export function mockBulkInsertInventory(
  nodeId: number,
  drafts: InventoryDraftItem[]
): { status: string; node_id: number; node_name: string; added_count: number } {
  const node = INITIAL_NODES.find((n) => n.id === nodeId);
  if (!node) throw new Error(`Node ${nodeId} not found`);
  for (const d of drafts) {
    mockCreateInventoryItem({ node_id: nodeId, ...d });
  }
  return {
    status: "ok",
    node_id: nodeId,
    node_name: node.name,
    added_count: drafts.length,
  };
}

export function mockFetchSosRequests(): {
  count: number;
  open_count: number;
  requests: SosRequestItem[];
} {
  const list = loadMockSos();
  return {
    count: list.length,
    open_count: list.filter((s) => s.status === "OPEN").length,
    requests: list,
  };
}

export function mockCreateSosRequest(payload: {
  requester_name: string;
  requester_cluster: string;
  part_query: string;
  urgency: UrgencyType;
  deal_type: DealType;
}): SosRequestItem {
  const list = loadMockSos();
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
  saveMockSos([created, ...list]);
  return created;
}

export function mockClaimSosRequest(sosId: number, nodeId: number): SosRequestItem {
  const list = loadMockSos();
  const idx = list.findIndex((s) => s.id === sosId);
  if (idx < 0) throw new Error(`SOS ${sosId} not found`);
  const node = INITIAL_NODES.find((n) => n.id === nodeId) || INITIAL_NODES[0];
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
  saveMockSos(next);
  return updated;
}
