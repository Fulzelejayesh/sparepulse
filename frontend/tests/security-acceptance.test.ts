import assert from "node:assert/strict";
import test from "node:test";
import { canAccessRoute, getDefaultRouteForRole } from "../lib/auth";
import {
  checkRateLimit,
  computeEtaBand,
  decryptSecret,
  encryptSecret,
  generateHandoverCode,
  generateOpaquePackageCode,
  hashHandoverCode,
  signQrPayload,
  toOwnerInventoryDto,
  toPublicNodeDto,
  verifyHandoverCodeHash,
  verifyQrPayload,
} from "../lib/security";

test("security: AES-256-GCM encrypts & decrypts supplier pickup info cleanly", () => {
  const secretAddress = "Plot X-99, Secret Factory Gate, Hingna MIDC";
  const secretPhone = "+91 98230 12345";
  const encAddr = encryptSecret(secretAddress);
  const encPhone = encryptSecret(secretPhone);

  assert.notEqual(encAddr, secretAddress);
  assert.ok(!encAddr.includes("Secret Factory"), "ciphertext must not contain plaintext");
  assert.ok(!encPhone.includes("98230"), "ciphertext must not contain plaintext phone");
  assert.equal(decryptSecret(encAddr), secretAddress);
  assert.equal(decryptSecret(encPhone), secretPhone);
});

test("security: HMAC-SHA256 one-time handover codes accept valid and reject wrong codes", () => {
  const code = generateHandoverCode();
  assert.match(code, /^\d{6}$/);
  const salt = "test-salt-123";
  const hash = hashHandoverCode(code, salt);

  assert.equal(verifyHandoverCodeHash(code, salt, hash), true);
  assert.equal(verifyHandoverCodeHash("000000", salt, hash), false);
  assert.equal(verifyHandoverCodeHash(code, "wrong-salt", hash), false);
});

test("security: signed QR tokens contain no identity and reject tampering/expiry", () => {
  const token = signQrPayload({
    pkg: "PKG-TEST123456",
    leg: "leg1",
    exp: Date.now() + 60_000,
  });
  const verified = verifyQrPayload(token);
  assert.ok(verified);
  assert.equal(verified.pkg, "PKG-TEST123456");
  assert.equal(verified.leg, "leg1");

  // Ensure no identity fields exist in payload
  const keys = Object.keys(verified);
  for (const forbidden of ["name", "email", "phone", "address", "supplier", "requester", "node_id"]) {
    assert.ok(!keys.includes(forbidden), `QR payload must not contain ${forbidden}`);
  }

  // Tampered token rejected
  assert.equal(verifyQrPayload(`${token}x`), null);

  // Expired token rejected
  const expired = signQrPayload({
    pkg: "PKG-EXPIRED123",
    leg: "leg2",
    exp: Date.now() - 1000,
  });
  assert.equal(verifyQrPayload(expired), null);
});

test("security: opaque package codes are random and non-sequential", () => {
  const set = new Set<string>();
  for (let i = 0; i < 50; i++) {
    const code = generateOpaquePackageCode();
    assert.match(code, /^PKG-[A-Z2-9]{10}$/);
    assert.ok(!code.startsWith("SP-"));
    set.add(code);
  }
  assert.equal(set.size, 50);
});

test("redaction: public node DTO strips phone, coordinates, and stock counts", () => {
  const dto = toPublicNodeDto({
    id: 2,
    name: "Nagpur Bearing & Belt House",
    node_type: "Local Dealer",
    cluster: "Hingna MIDC",
    lat: 21.1214,
    lng: 78.9932,
    phone: "+91 98230 45120",
    avg_response_mins: 8,
    verified: true,
    capabilities: ["parts", "repair"],
    reliability_score: 98,
    part_count: 14,
    total_units: 120,
  });

  assert.equal("phone" in dto, false);
  assert.equal("lat" in dto, false);
  assert.equal("lng" in dto, false);
  assert.equal("part_count" in dto, false);
  assert.equal("total_units" in dto, false);
});

test("redaction: owner inventory DTO never returns encrypted ciphertext columns", () => {
  const dto = toOwnerInventoryDto({
    id: 10,
    owner_type: "customer",
    owner_profile_id: "uuid-1",
    require_anonymous: true,
    raw_name: "SKF 6205",
    normalized_name: "SKF 6205 Bearing",
    category: "Bearing",
    quantity: 2,
    unit_price_inr: 450,
    lead_time_hours: 2,
    condition: "New",
    availability_type: "Sell",
    encrypted_pickup_address: "iv.tag.secret",
    encrypted_pickup_phone: "iv.tag.phone",
  }) as unknown as Record<string, unknown>;

  assert.equal("encrypted_pickup_address" in dto, false);
  assert.equal("encrypted_pickup_phone" in dto, false);
});

test("redaction: ETA bands are coarse ranges", () => {
  assert.equal(computeEtaBand(1), "1–2 hrs");
  assert.equal(computeEtaBand(3), "2–4 hrs");
  assert.equal(computeEtaBand(6), "4–8 hrs");
  assert.equal(computeEtaBand(18), "Same day");
  assert.equal(computeEtaBand(48), "1–2 days");
});

test("rbac: customer, vendor, and delivery portals are strictly isolated", () => {
  assert.equal(getDefaultRouteForRole("customer"), "/customer");
  assert.equal(getDefaultRouteForRole("vendor"), "/vendor");
  assert.equal(getDefaultRouteForRole("delivery"), "/delivery");

  assert.equal(canAccessRoute("customer", "/customer/listings"), true);
  assert.equal(canAccessRoute("customer", "/vendor/inventory"), false);
  assert.equal(canAccessRoute("customer", "/delivery"), false);

  assert.equal(canAccessRoute("delivery", "/delivery"), true);
  assert.equal(canAccessRoute("delivery", "/customer"), false);
  assert.equal(canAccessRoute("delivery", "/vendor"), false);

  assert.equal(canAccessRoute("vendor", "/vendor/requests"), true);
  assert.equal(canAccessRoute("vendor", "/delivery"), false);
  assert.equal(canAccessRoute("vendor", "/customer"), false);
});

test("security: sliding-window rate limiter blocks bursts", () => {
  const key = `test-rl-${Date.now()}`;
  assert.equal(checkRateLimit(key, 2, 10_000).allowed, true);
  assert.equal(checkRateLimit(key, 2, 10_000).allowed, true);
  const blocked = checkRateLimit(key, 2, 10_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);
});
