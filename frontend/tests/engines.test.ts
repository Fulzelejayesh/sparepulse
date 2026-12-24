import assert from "node:assert/strict";
import test from "node:test";
import { authenticateUser, canAccessRoute } from "../lib/auth";
import { evaluateCompatibility } from "../lib/compatibilityEngine";
import { isDuplicateInventoryItem, isLowStock, validateInventoryDraft } from "../lib/inventoryValidation";
import { evaluateRepairVsReplace } from "../lib/repairEngine";
import { buildSeedInventory } from "../lib/seedData";

// --- Compatibility Engine ---
test("compatibility: exact manufacturer and model match", () => {
  const res = evaluateCompatibility({
    category: "Bearing",
    targetModel: "6205-2RS1",
    targetManufacturer: "SKF",
    targetSpecs: { bore_mm: 25, od_mm: 52, width_mm: 15, load_kn: 14.8, rpm: 14000 },
    candidateCategory: "Bearing",
    candidateModel: "6205-2RS1",
    candidateManufacturer: "SKF",
    candidateSpecs: { bore_mm: 25, od_mm: 52, width_mm: 15, load_kn: 14.8, rpm: 14000 },
  });
  assert.equal(res.status, "exact");
  assert.equal(res.requiresEngineerVerification, false);
  assert.ok(res.score >= 95);
});

test("compatibility: cross-manufacturer equivalent returns compatible and requires verification", () => {
  const res = evaluateCompatibility({
    category: "Bearing",
    targetModel: "6205-2RS1",
    targetManufacturer: "SKF",
    targetSpecs: { bore_mm: 25, od_mm: 52, width_mm: 15, load_kn: 14.8 },
    candidateCategory: "Bearing",
    candidateModel: "6205-ZZ",
    candidateManufacturer: "NBC",
    candidateSpecs: { bore_mm: 25, od_mm: 52, width_mm: 15, load_kn: 14.0 },
  });
  assert.equal(res.status, "compatible");
  assert.equal(res.requiresEngineerVerification, true);
});

test("compatibility: critical mismatch disqualifies regardless of score", () => {
  const res = evaluateCompatibility({
    category: "Bearing",
    targetSpecs: { bore_mm: 25, od_mm: 52, width_mm: 15 },
    candidateCategory: "Bearing",
    candidateSpecs: { bore_mm: 30, od_mm: 52, width_mm: 15 },
  });
  assert.equal(res.status, "disqualified");
  assert.ok(res.disqualificationReasons.length > 0);
});

test("compatibility: missing critical spec returns unverified", () => {
  const res = evaluateCompatibility({
    category: "Bearing",
    targetSpecs: { bore_mm: 25, od_mm: 52, width_mm: 15 },
    candidateCategory: "Bearing",
    candidateSpecs: { bore_mm: 25, width_mm: 15 },
  });
  assert.equal(res.status, "unverified");
  assert.ok(res.missingCriticalSpecs.includes("Outer Diameter"));
});

test("compatibility: sensor PNP vs NPN mismatch disqualifies", () => {
  const res = evaluateCompatibility({
    category: "Sensor",
    targetSpecs: { voltage_v: 24, output_type: "PNP", mounting: "M12" },
    candidateCategory: "Sensor",
    candidateSpecs: { voltage_v: 24, output_type: "NPN", mounting: "M12" },
  });
  assert.equal(res.status, "disqualified");
});

// --- RBAC & Mock Auth ---
test("rbac: protects engineer and vendor routes", () => {
  assert.equal(canAccessRoute("engineer", "/engineer/machines"), true);
  assert.equal(canAccessRoute("engineer", "/vendor/inventory"), false);
  assert.equal(canAccessRoute("vendor", "/vendor/import"), true);
  assert.equal(canAccessRoute("vendor", "/engineer/scan"), false);
  assert.equal(canAccessRoute(null, "/engineer"), false);
  assert.equal(canAccessRoute(null, "/login"), true);
});

test("auth: accepts valid demo credentials and rejects invalid ones", () => {
  const ok = authenticateUser("engineer@sparepulse.demo", "demo123");
  assert.ok(ok.session);
  assert.equal(ok.session?.user.role, "engineer");
  assert.equal(ok.error, null);

  const bad = authenticateUser("engineer@sparepulse.demo", "wrongpass");
  assert.equal(bad.session, null);
  assert.ok(bad.error);
});

// --- Inventory Validation ---
test("inventory validation: validates required fields and catches invalid values", () => {
  const ok = validateInventoryDraft({
    raw_name: "SKF 6205",
    normalized_name: "SKF 6205 Bearing",
    category: "Bearing",
    quantity: 5,
    unit_price_inr: 450,
    lead_time_hours: 1,
  });
  assert.equal(ok.valid, true);

  const bad = validateInventoryDraft({
    raw_name: "",
    normalized_name: "",
    quantity: 0,
    unit_price_inr: -10,
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.length >= 3);
});

test("inventory validation: detects duplicates and low stock", () => {
  const seeded = buildSeedInventory();
  assert.equal(
    isDuplicateInventoryItem({ model_number: "6205-2RS1", manufacturer: "SKF", node_id: 2 }, seeded),
    true
  );
  assert.equal(
    isDuplicateInventoryItem({ model_number: "9999-XYZ", manufacturer: "NEW", node_id: 2 }, seeded),
    false
  );
  assert.equal(isLowStock({ quantity: 2 }), true);
  assert.equal(isLowStock({ quantity: 10 }), false);
});

// --- Repair vs Replacement Engine ---
test("repair engine: never recommends unsafe/infeasible repair", () => {
  const evalRes = evaluateRepairVsReplace({
    hourlyProductionLossInr: 4000,
    replaceOption: {
      label: "New Belt",
      kind: "replace",
      directCostMin: 500,
      directCostMax: 500,
      downtimeHours: 2,
      warrantyMonths: 12,
      technicallyFeasible: true,
      isConfirmedQuote: false,
      conditionLabel: "New",
      availabilityLabel: "In Stock",
    },
    repairOption: {
      label: "Splice Repair",
      kind: "repair",
      directCostMin: 100,
      directCostMax: 100,
      downtimeHours: 1,
      warrantyMonths: 0,
      technicallyFeasible: false,
      isConfirmedQuote: false,
      conditionLabel: "Spliced",
      availabilityLabel: "Available",
      safetyWarning: "Unsafe for high-RPM spindle.",
    },
  });
  assert.equal(evalRes.recommended, "replace");
});

test("repair engine: factors downtime cost into recommendation", () => {
  const evalRes = evaluateRepairVsReplace({
    hourlyProductionLossInr: 5000,
    replaceOption: {
      label: "New Motor",
      kind: "replace",
      directCostMin: 15000,
      directCostMax: 15000,
      downtimeHours: 1, // total = 20,000
      warrantyMonths: 12,
      technicallyFeasible: true,
      isConfirmedQuote: false,
      conditionLabel: "New",
      availabilityLabel: "In Stock",
    },
    repairOption: {
      label: "Rewind Motor",
      kind: "repair",
      directCostMin: 5000,
      directCostMax: 5000,
      downtimeHours: 18, // total = 95,000
      warrantyMonths: 6,
      technicallyFeasible: true,
      isConfirmedQuote: false,
      conditionLabel: "Rewound",
      availabilityLabel: "Available",
    },
  });
  assert.equal(evalRes.recommended, "replace");
  assert.equal(evalRes.replaceTotalCost, 20000);
  assert.equal(evalRes.repairTotalCost, 95000);
  assert.equal(evalRes.savingsInr, 75000);
});
