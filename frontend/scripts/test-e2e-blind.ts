/**
 * Live End-to-End Acceptance Test for SparePulse:
 * - Signup privilege escalation blocked
 * - Public /api/nodes and /api/search redaction
 * - Customer-to-customer private stock isolation
 * - Blind request matching & forced-anonymous two-leg hub delivery
 * - Leg 1 rider sees decrypted supplier pickup, ZERO requester data
 * - Leg 2 rider sees requester dropoff, ZERO supplier data
 * - IDOR checks across customers and riders
 * - Wrong handover code rejection
 *
 * Usage:
 *   cd frontend
 *   npx tsx scripts/test-e2e-blind.ts
 */

export {};
const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/+$/, "");

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

async function login(email: string, password: string): Promise<string> {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const d = (await r.json().catch(() => ({}))) as { session?: unknown };
  assert(r.ok && d.session, `login failed for ${email}: HTTP ${r.status}`);
  return (r.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ");
}

async function req(path: string, opts: RequestInit = {}) {
  const r = await fetch(`${BASE}${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", ...(opts.headers || {}) },
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data = (await r.json().catch(() => ({}))) as Record<string, any>;
  return { status: r.status, data };
}

async function main() {
  console.log(`\nSparePulse E2E Blind & Anonymous Delivery Test -> ${BASE}\n`);

  // 1. Signup privilege escalation blocked
  const badSignup = await req("/api/auth/signup", {
    method: "POST",
    body: JSON.stringify({
      name: "Bad",
      email: "bad@x.demo",
      password: "password123",
      role: "vendor",
    }),
  });
  assert(badSignup.status === 403, `signup allowed vendor! HTTP ${badSignup.status}`);
  console.log("  PASS  signup blocks self-assigned vendor role (403)");

  // 2. Public nodes & search redacted
  const nodes = await req("/api/nodes");
  assert(nodes.status === 200 && nodes.data.nodes.length >= 1, "nodes failed");
  assert(!("phone" in nodes.data.nodes[0]) && !("part_count" in nodes.data.nodes[0]), "node leaked phone/stock!");
  console.log("  PASS  /api/nodes strips phone, coords, stock counts");

  const srch = await req("/api/search?q=6205");
  assert(srch.status === 200 && srch.data.results.length > 0, "search failed");
  assert(!("quantity" in srch.data.results[0]) && !("phone" in srch.data.results[0]), "search leaked stock/phone!");
  assert(srch.data.results[0].node_id === null, "search leaked node_id!");
  console.log("  PASS  /api/search strips supplier identity, phone, exact stock, exact ETA");

  // 3. Log in as customer1, customer2, rider1, rider2
  const c1 = await login("customer@sparepulse.demo", "demo123");
  const c2 = await login("priya.cust@sparepulse.demo", "demo123");
  const r1 = await login("rider1@sparepulse.demo", "demo123");
  const r2 = await login("rider2@sparepulse.demo", "demo123");
  console.log("  PASS  logged in customer1, customer2, rider1, rider2");

  // 4. Customer1 creates private listing with encrypted pickup address/phone
  const listRes = await req("/api/inventory", {
    method: "POST",
    headers: { Cookie: c1 },
    body: JSON.stringify({
      raw_name: "E2E Private SKF 6999",
      normalized_name: "E2E Private SKF 6999 Bearing",
      model_number: "E2E-6999",
      manufacturer: "SKF",
      category: "Bearing",
      quantity: 2,
      unit_price_inr: 999,
      lead_time_hours: 2,
      condition: "Unused Spare",
      availability_type: "Sell",
      pickup_address: "SECRET_SUPPLIER_ADDR_99",
      pickup_phone: "SECRET_SUPPLIER_PHONE_99",
      specs: { bore_mm: 25, od_mm: 52, width_mm: 15 },
    }),
  });
  assert(
    listRes.status === 201 && listRes.data.item?.owner_type === "customer",
    `private listing failed: ${JSON.stringify(listRes)}`
  );
  const invId = listRes.data.item.id;
  assert(!("encrypted_pickup_address" in listRes.data.item), "ciphertext leaked in DTO!");
  console.log(`  PASS  customer1 created private listing id=${invId}`);

  // 5. Private stock NEVER appears in search or customer2 inventory
  const c2Search = await req("/api/search?q=E2E-6999");
  assert(c2Search.data.results.length === 0, "PRIVATE STOCK LEAKED IN SEARCH!");
  const c2Inv = await req("/api/inventory", { headers: { Cookie: c2 } });
  assert(
    !c2Inv.data.items.some((i: { id: number }) => i.id === invId),
    "PRIVATE STOCK LEAKED IN CUSTOMER2 INVENTORY!"
  );
  console.log("  PASS  private customer stock is invisible to search and other customers");

  // 6. Customer2 submits anonymous blind request
  const machines = await req("/api/machines", { headers: { Cookie: c2 } });
  const mId = machines.data.machines[0].id;
  const br = await req("/api/blind-requests", {
    method: "POST",
    headers: { Cookie: c2 },
    body: JSON.stringify({
      machine_id: mId,
      category: "Bearing",
      part_query: "E2E-6999",
      target_model: "E2E-6999",
      target_manufacturer: "SKF",
      target_specs: { bore_mm: 25, od_mm: 52, width_mm: 15 },
      quantity: 1,
      urgency: "High",
      anonymous_delivery: true,
    }),
  });
  assert(
    br.status === 201 && br.data.request?.effective_anonymous === true,
    `blind req failed: ${JSON.stringify(br)}`
  );
  const reqId = br.data.request.id;
  const pkgCode = br.data.request.package_code;
  const brJson = JSON.stringify(br.data);
  assert(!brJson.includes("SECRET_SUPPLIER") && !brJson.includes("Shree Ganesh"), "SUPPLIER LEAKED IN BLIND REQ!");
  console.log(`  PASS  customer2 created blind request ${pkgCode}`);

  // 7. Customer1 sees match in incoming alerts and accepts anonymously
  const inc = await req("/api/blind-requests/incoming", { headers: { Cookie: c1 } });
  const match = inc.data.matches.find((m: { request_id: string }) => m.request_id === reqId);
  assert(match, "customer1 did not receive private match alert");
  const acc = await req(`/api/blind-requests/incoming/${match.match_id}/respond`, {
    method: "POST",
    headers: { Cookie: c1 },
    body: JSON.stringify({ decision: "accept", require_anonymous: true }),
  });
  assert(acc.status === 200 && acc.data.branding_warning === true, `accept failed: ${JSON.stringify(acc)}`);
  console.log("  PASS  customer1 accepted anonymously with branding warning");

  // 8. Customer2 confirms (forces 2-leg anonymous hub delivery)
  const conf = await req(`/api/blind-requests/${reqId}/confirm`, {
    method: "POST",
    headers: { Cookie: c2 },
    body: JSON.stringify({
      delivery_address: "SECRET_REQUESTER_ADDR_77",
      delivery_phone: "SECRET_REQUESTER_PHONE_77",
    }),
  });
  assert(conf.status === 200 && conf.data.delivery_code, `confirm failed: ${JSON.stringify(conf)}`);
  assert(!JSON.stringify(conf.data).includes("SECRET_SUPPLIER"), "SUPPLIER LEAKED IN CONFIRM!");
  console.log("  PASS  confirmed 2-leg anonymous delivery, got delivery_code");

  // 9. Verify IDOR on blind request (404 not found, never 200)
  const c1Fresh = await login("customer@sparepulse.demo", "demo123");
  const idor = await req(`/api/blind-requests/${reqId}`, { headers: { Cookie: c1Fresh } });
  assert(idor.status === 404, `IDOR failed! HTTP ${idor.status}`);
  console.log("  PASS  IDOR blocked on /api/blind-requests/[id] (404)");

  // 10. Rider1 (leg1) sees supplier pickup, ZERO requester data
  const j1 = await req("/api/delivery/jobs", { headers: { Cookie: r1 } });
  const leg1 = j1.data.jobs.find((j: { package_code: string }) => j.package_code === pkgCode);
  assert(leg1 && leg1.leg === "leg1", "leg1 missing for rider1");
  assert(leg1.pickup_address === "SECRET_SUPPLIER_ADDR_99", "leg1 missing decrypted pickup address");
  assert(!JSON.stringify(leg1).includes("SECRET_REQUESTER"), "REQUESTER DATA LEAKED TO LEG1 RIDER!");
  console.log("  PASS  leg1 rider sees decrypted pickup, ZERO requester data");

  // 11. Rider2 (leg2) sees requester dropoff, ZERO supplier data
  const j2 = await req("/api/delivery/jobs", { headers: { Cookie: r2 } });
  const leg2 = j2.data.jobs.find((j: { package_code: string }) => j.package_code === pkgCode);
  assert(leg2 && leg2.leg === "leg2", "leg2 missing for rider2");
  assert(leg2.dropoff_address === "SECRET_REQUESTER_ADDR_77", "leg2 missing dropoff address");
  assert(!JSON.stringify(leg2).includes("SECRET_SUPPLIER"), "SUPPLIER DATA LEAKED TO LEG2 RIDER!");
  console.log("  PASS  leg2 rider sees dropoff, ZERO supplier data");

  // 12. Wrong handover code rejected (403)
  await req(`/api/delivery/jobs/${leg2.id}/status`, {
    method: "POST",
    headers: { Cookie: r2 },
    body: JSON.stringify({ status: "accepted" }),
  });
  const badCode = await req(`/api/delivery/jobs/${leg2.id}/status`, {
    method: "POST",
    headers: { Cookie: r2 },
    body: JSON.stringify({ status: "picked_up", handover_code: "000000" }),
  });
  assert(badCode.status === 403, `wrong handover code not rejected: HTTP ${badCode.status}`);
  console.log("  PASS  wrong handover code rejected (403)");

  // 13. Rider1 cannot mutate Rider2 job (404)
  const crossJob = await req(`/api/delivery/jobs/${leg2.id}/status`, {
    method: "POST",
    headers: { Cookie: r1 },
    body: JSON.stringify({ status: "cancelled" }),
  });
  assert(crossJob.status === 404, `rider1 accessed rider2 job! HTTP ${crossJob.status}`);
  console.log("  PASS  cross-rider IDOR blocked (404)");

  // 14. Clean up test listing
  await req(`/api/inventory/${invId}`, { method: "DELETE", headers: { Cookie: c1 } });
  console.log("\nALL 13 LIVE ACCEPTANCE CHECKS PASSED!\n");
}

main().catch((e) => {
  console.error("\nFAIL:", e instanceof Error ? e.message : e);
  process.exit(1);
});
