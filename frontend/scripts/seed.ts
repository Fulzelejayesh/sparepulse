/**
 * Seed script for SparePulse Supabase database + Auth demo users.
 *
 * Usage:
 *   cd frontend
 *   npx tsx scripts/seed.ts
 *
 * Requires frontend/.env.local (or frontend/.env) with:
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import {
  INITIAL_NODES,
  SEED_DELIVERY_HUBS,
  SEED_IMPORT_RECORDS,
  SEED_MACHINES,
  SEED_PROCUREMENT_REQUESTS,
  SEED_REPAIR_REQUESTS,
  SEED_REPAIR_SERVICES,
  SEED_SOS,
  SEED_USERS,
  buildSeedInventory,
} from "../lib/seedData";

function loadEnvFiles() {
  for (const name of [".env.local", ".env"]) {
    const envPath = resolve(process.cwd(), name);
    if (!existsSync(envPath)) continue;
    const lines = readFileSync(envPath, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const idx = trimmed.indexOf("=");
      if (idx <= 0) continue;
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

loadEnvFiles();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local or .env");
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function seedUsers() {
  const { data: existingList } = await supabase.auth.admin.listUsers({ perPage: 200 });
  const byEmail = new Map((existingList?.users || []).map((u) => [u.email?.toLowerCase(), u]));
  const { data: existingProfiles } = await supabase
    .from("profiles")
    .select("id, app_user_id, email");
  const profileByAppId = new Map(
    (existingProfiles || []).map((p) => [p.app_user_id, p])
  );

  for (const u of SEED_USERS) {
    let authUser = byEmail.get(u.email.toLowerCase());
    const existingProfile = profileByAppId.get(u.id);

    if (existingProfile && (!authUser || authUser.id !== existingProfile.id)) {
      // Remove duplicate orphaned auth user if we just created one without a profile
      if (authUser && authUser.id !== existingProfile.id) {
        await supabase.auth.admin.deleteUser(authUser.id).catch(() => undefined);
      }
      // Reuse the migrated profile's auth user and update its email to the new renamed email
      const { data: updatedAuth, error: uErr } = await supabase.auth.admin.updateUserById(
        existingProfile.id,
        {
          email: u.email,
          password: u.demo_password,
          email_confirm: true,
          user_metadata: { name: u.name, role: u.role },
        }
      );
      if (uErr) throw new Error(`Failed updating auth user ${u.email}: ${uErr.message}`);
      authUser = updatedAuth.user;
      console.log(`Updated migrated auth user -> ${u.email}`);
    } else if (!authUser) {
      const { data, error } = await supabase.auth.admin.createUser({
        email: u.email,
        password: u.demo_password,
        email_confirm: true,
        user_metadata: { name: u.name, role: u.role },
      });
      if (error) throw new Error(`Failed creating auth user ${u.email}: ${error.message}`);
      authUser = data.user;
      console.log(`Created auth user: ${u.email}`);
    }

    const { error: pErr } = await supabase.from("profiles").upsert({
      id: authUser.id,
      app_user_id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      organization: u.organization,
      cluster: u.cluster,
      designation: u.designation,
      vendor_node_id: u.vendor_node_id ?? null,
      avatar_initials: u.avatar_initials,
    });
    if (pErr) throw new Error(`Failed upserting profile ${u.email}: ${pErr.message}`);
  }
  console.log(`Seeded ${SEED_USERS.length} demo users & profiles.`);
}

async function main() {
  console.log("Seeding SparePulse Supabase database...");

  // 1. Nodes
  const nodeRows = INITIAL_NODES.map(({ part_count: _p, total_units: _t, ...n }) => {
    void _p;
    void _t;
    return n;
  });
  const { error: nodeErr } = await supabase.from("nodes").upsert(nodeRows, { onConflict: "id" });
  if (nodeErr) throw nodeErr;
  console.log(`Seeded ${nodeRows.length} nodes.`);

  // 2. Demo Auth users & profiles
  await seedUsers();

  // 3. Inventory
  const inventory = buildSeedInventory();
  const { error: invErr } = await supabase
    .from("inventory_items")
    .upsert(inventory, { onConflict: "id" });
  if (invErr) throw invErr;
  console.log(`Seeded ${inventory.length} inventory items.`);

  // 4. Machines, components, maintenance, documents
  for (const m of SEED_MACHINES) {
    const { components, maintenance_history, documents, ...machineRow } = m;
    const { error: mErr } = await supabase.from("machines").upsert(machineRow, { onConflict: "id" });
    if (mErr) throw mErr;

    if (components.length > 0) {
      const compRows = components.map((c) => ({ ...c, machine_id: m.id }));
      const { error } = await supabase
        .from("machine_components")
        .upsert(compRows, { onConflict: "id" });
      if (error) throw error;
    }
    if (maintenance_history.length > 0) {
      const { error } = await supabase
        .from("maintenance_records")
        .upsert(maintenance_history, { onConflict: "id" });
      if (error) throw error;
    }
    if (documents.length > 0) {
      const { error } = await supabase
        .from("machine_documents")
        .upsert(documents, { onConflict: "id" });
      if (error) throw error;
    }
  }
  console.log(`Seeded ${SEED_MACHINES.length} machines with components, history, and docs.`);

  // 5. Repair services
  const { error: rsErr } = await supabase
    .from("repair_services")
    .upsert(SEED_REPAIR_SERVICES, { onConflict: "id" });
  if (rsErr) throw rsErr;

  // 6. Repair requests
  const { error: rrErr } = await supabase
    .from("repair_requests")
    .upsert(SEED_REPAIR_REQUESTS, { onConflict: "id" });
  if (rrErr) throw rrErr;

  // 7. Procurement requests
  const { error: prErr } = await supabase
    .from("procurement_requests")
    .upsert(SEED_PROCUREMENT_REQUESTS, { onConflict: "id" });
  if (prErr) throw prErr;

  // 8. Import records
  const { error: imErr } = await supabase
    .from("import_records")
    .upsert(SEED_IMPORT_RECORDS, { onConflict: "id" });
  if (imErr) throw imErr;

  // 9. SOS requests
  const sosRows = SEED_SOS.map(({ claimed_node: _cn, ...s }) => {
    void _cn;
    return s;
  });
  const { error: sosErr } = await supabase
    .from("sos_requests")
    .upsert(sosRows, { onConflict: "id" });
  if (sosErr) throw sosErr;

  // 10. Neutral Delivery Hub (idempotent insert if none exist)
  const { count: hubCount } = await supabase
    .from("delivery_hubs")
    .select("id", { count: "exact", head: true });
  if (!hubCount || hubCount === 0) {
    const { error: hubErr } = await supabase
      .from("delivery_hubs")
      .insert(SEED_DELIVERY_HUBS);
    if (hubErr) {
      console.warn("Delivery hub seed warning (run migration 002 first):", hubErr.message);
    } else {
      console.log(`Seeded ${SEED_DELIVERY_HUBS.length} neutral delivery hub(s).`);
    }
  }

  console.log("SparePulse seed completed successfully.");
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
