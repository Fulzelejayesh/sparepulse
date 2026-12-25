/**
 * End-to-end backend API smoke test script for SparePulse (Next.js + Supabase).
 *
 * Tests:
 *  - GET  /api/health
 *  - POST /api/auth/login -> GET /api/auth/session -> POST /api/auth/logout
 *  - GET  /api/nodes
 *  - GET  /api/search
 *  - Inventory CRUD: POST /api/inventory -> PATCH /api/inventory/[id] -> DELETE /api/inventory/[id]
 *  - GET  /api/machines -> GET /api/machines/[id]
 *  - Components CRUD: POST -> PATCH -> DELETE
 *  - Documents metadata CRUD: POST -> DELETE
 *  - Repair services CRUD: POST -> PATCH -> DELETE
 *  - GET  /api/repairs/requests, /api/procurement, /api/imports, /api/sos
 *  - POST /api/notifications/send (verifies SMTP skip or real send)
 *  - POST /api/ai/extract (verifies 400/503 validation cleanly)
 *
 * Usage:
 *   cd frontend
 *   npx tsx scripts/test-backend.ts
 *   (or override target: $env:BASE_URL="http://localhost:3000"; npx tsx scripts/test-backend.ts)
 */

export {};
const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/+$/, "");

let passed = 0;
let failed = 0;

async function check(
  name: string,
  fn: () => Promise<string | void>
) {
  try {
    const note = await fn();
    passed += 1;
    console.log(`  PASS  ${name}${note ? ` â€” ${note}` : ""}`);
  } catch (err) {
    failed += 1;
    console.log(`  FAIL  ${name} â€” ${err instanceof Error ? err.message : String(err)}`);
  }
}

async function reqJson(
  path: string,
  init?: RequestInit
): Promise<{ status: number; data: Record<string, unknown>; headers: Headers }> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(init?.headers || {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, data, headers: res.headers };
}

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

async function main() {
  console.log(`\nSparePulse Backend Smoke Test -> ${BASE}\n`);

  // 1. Health check
  await check("GET /api/health", async () => {
    const { status, data } = await reqJson("/api/health");
    assert(status === 200 && data.ok === true, `HTTP ${status}: ${JSON.stringify(data)}`);
    return "Supabase connected";
  });

  // 2. Auth login -> session -> logout
  let cookieHeader = "";
  await check("POST /api/auth/login (customer demo)", async () => {
    const { status, data, headers } = await reqJson("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "customer@sparepulse.demo",
        password: "demo123",
      }),
    });
    assert(status === 200 && data.session, `HTTP ${status}: ${JSON.stringify(data)}`);
    const setCookies = headers.getSetCookie?.() || [];
    cookieHeader = setCookies.map((c) => c.split(";")[0]).join("; ");
    return "logged in";
  });

  await check("GET /api/auth/session", async () => {
    const { status, data } = await reqJson("/api/auth/session", {
      headers: cookieHeader ? { Cookie: cookieHeader } : {},
    });
    assert(status === 200, `HTTP ${status}: ${JSON.stringify(data)}`);
    return data.session ? "session active" : "no cookie session (OK for stateless fetch)";
  });

  await check("POST /api/auth/logout", async () => {
    const { status } = await reqJson("/api/auth/logout", {
      method: "POST",
      headers: cookieHeader ? { Cookie: cookieHeader } : {},
    });
    assert(status === 200, `HTTP ${status}`);
  });

  // 3. Nodes & Search
  await check("GET /api/nodes", async () => {
    const { status, data } = await reqJson("/api/nodes");
    assert(status === 200 && Number(data.count) > 0, `HTTP ${status}: ${JSON.stringify(data)}`);
    return `${data.count} nodes`;
  });

  await check("GET /api/search?q=6205", async () => {
    const { status, data } = await reqJson("/api/search?q=6205&user_lat=21.125&user_lng=78.99");
    assert(status === 200 && Number(data.count) > 0, `HTTP ${status}: ${JSON.stringify(data)}`);
    return `${data.count} results`;
  });

  // 4. Inventory CRUD
  let createdInvId: number | null = null;
  await check("POST /api/inventory", async () => {
    const { status, data } = await reqJson("/api/inventory", {
      method: "POST",
      body: JSON.stringify({
        node_id: 2,
        raw_name: "Smoke Test Bearing",
        normalized_name: "Smoke Test 6205 Bearing",
        model_number: "TEST-6205",
        manufacturer: "SKF",
        category: "Bearing",
        quantity: 3,
        unit_price_inr: 450,
        lead_time_hours: 1,
        condition: "New",
        availability_type: "Sell",
        specs: { bore_mm: 25, od_mm: 52 },
      }),
    });
    assert(status === 201 && data.item, `HTTP ${status}: ${JSON.stringify(data)}`);
    createdInvId = (data.item as { id: number }).id;
    return `id=${createdInvId}`;
  });

  await check("PATCH /api/inventory/[id]", async () => {
    assert(createdInvId !== null, "Skipped â€” create failed");
    const { status, data } = await reqJson(`/api/inventory/${createdInvId}`, {
      method: "PATCH",
      body: JSON.stringify({ quantity: 7 }),
    });
    assert(
      status === 200 && (data.item as { quantity: number }).quantity === 7,
      `HTTP ${status}: ${JSON.stringify(data)}`
    );
    return "quantity=7";
  });

  await check("DELETE /api/inventory/[id]", async () => {
    assert(createdInvId !== null, "Skipped â€” create failed");
    const { status } = await reqJson(`/api/inventory/${createdInvId}`, { method: "DELETE" });
    assert(status === 200, `HTTP ${status}`);
  });

  // 5. Machines + Components + Documents CRUD
  let machineId = "";
  await check("GET /api/machines", async () => {
    const { status, data } = await reqJson("/api/machines");
    assert(status === 200 && Number(data.count) > 0, `HTTP ${status}: ${JSON.stringify(data)}`);
    machineId = ((data.machines as Array<{ id: string }>)[0] || {}).id || "";
    return `${data.count} machines (first=${machineId})`;
  });

  await check("Machine component CRUD (POST/PATCH/DELETE)", async () => {
    assert(machineId, "Skipped â€” no machine");
    const created = await reqJson(`/api/machines/${encodeURIComponent(machineId)}/components`, {
      method: "POST",
      body: JSON.stringify({
        name: "Smoke Test Sensor",
        category: "Sensor",
        manufacturer: "Omron",
        model_number: "TEST-E2B",
        specs: { voltage_v: 24 },
        quantity: 1,
        condition: "New",
      }),
    });
    assert(created.status === 201, `POST HTTP ${created.status}: ${JSON.stringify(created.data)}`);
    const compId = (created.data.component as { id: string }).id;

    const patched = await reqJson(
      `/api/machines/${encodeURIComponent(machineId)}/components/${encodeURIComponent(compId)}`,
      {
        method: "PATCH",
        body: JSON.stringify({ quantity: 2 }),
      }
    );
    assert(patched.status === 200, `PATCH HTTP ${patched.status}`);

    const deleted = await reqJson(
      `/api/machines/${encodeURIComponent(machineId)}/components/${encodeURIComponent(compId)}`,
      { method: "DELETE" }
    );
    assert(deleted.status === 200, `DELETE HTTP ${deleted.status}`);
    return `id=${compId}`;
  });

  await check("Machine document metadata CRUD (POST/DELETE)", async () => {
    assert(machineId, "Skipped â€” no machine");
    const created = await reqJson(`/api/machines/${encodeURIComponent(machineId)}/documents`, {
      method: "POST",
      body: JSON.stringify({
        title: "Smoke Test Datasheet",
        doc_type: "Datasheet",
        reference_url: "https://example.com/datasheet.pdf",
      }),
    });
    assert(created.status === 201, `POST HTTP ${created.status}: ${JSON.stringify(created.data)}`);
    const docId = (created.data.document as { id: string }).id;

    const deleted = await reqJson(
      `/api/machines/${encodeURIComponent(machineId)}/documents/${encodeURIComponent(docId)}`,
      { method: "DELETE" }
    );
    assert(deleted.status === 200, `DELETE HTTP ${deleted.status}`);
    return `id=${docId}`;
  });

  // 6. Repair services CRUD
  await check("Repair service CRUD (POST/PATCH/DELETE)", async () => {
    const created = await reqJson("/api/repairs/services", {
      method: "POST",
      body: JSON.stringify({
        vendor_node_id: 2,
        vendor_name: "Nagpur Bearing & Belt House",
        cluster: "Hingna MIDC",
        title: "Smoke Test Repair Service",
        supported_categories: ["Bearing"],
        supported_machines: ["CNC"],
        estimated_cost_min_inr: 1000,
        estimated_cost_max_inr: 2000,
        turnaround_hours: 6,
        warranty_months: 3,
        availability: "Available",
        technically_feasible: true,
        description: "Temporary smoke test record",
      }),
    });
    assert(created.status === 201, `POST HTTP ${created.status}: ${JSON.stringify(created.data)}`);
    const srvId = (created.data.service as { id: string }).id;

    const patched = await reqJson(`/api/repairs/services/${encodeURIComponent(srvId)}`, {
      method: "PATCH",
      body: JSON.stringify({ turnaround_hours: 4 }),
    });
    assert(patched.status === 200, `PATCH HTTP ${patched.status}`);

    const deleted = await reqJson(`/api/repairs/services/${encodeURIComponent(srvId)}`, {
      method: "DELETE",
    });
    assert(deleted.status === 200, `DELETE HTTP ${deleted.status}`);
    return `id=${srvId}`;
  });

  // 7. Read-only list endpoints
  for (const ep of [
    "/api/repairs/requests",
    "/api/procurement",
    "/api/imports",
    "/api/sos",
  ]) {
    await check(`GET ${ep}`, async () => {
      const { status, data } = await reqJson(ep);
      assert(status === 200, `HTTP ${status}: ${JSON.stringify(data)}`);
      return `count=${data.count}`;
    });
  }

  // 8. SMTP notification endpoint (skips cleanly if SMTP env vars aren't set yet)
  await check("POST /api/notifications/send (SMTP)", async () => {
    const { status, data } = await reqJson("/api/notifications/send", {
      method: "POST",
      body: JSON.stringify({
        to: "test@example.com",
        subject: "SparePulse Smoke Test",
        text: "Testing SMTP notification route.",
      }),
    });
    assert(status === 200 && data.ok === true, `HTTP ${status}: ${JSON.stringify(data)}`);
    return data.skipped ? "skipped (SMTP not configured yet)" : `sent (${data.messageId})`;
  });

  // 9. AI extract endpoint validation check
  await check("POST /api/ai/extract (config/validation check)", async () => {
    const fd = new FormData();
    const { status, data } = await reqJson("/api/ai/extract", {
      method: "POST",
      body: fd,
    });
    assert(
      status === 400 || status === 503,
      `Expected 400 or 503, got HTTP ${status}: ${JSON.stringify(data)}`
    );
    return status === 503 ? "GEMINI_API_KEY not set (503)" : "Gemini configured (validated 400 no-file)";
  });

  console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
