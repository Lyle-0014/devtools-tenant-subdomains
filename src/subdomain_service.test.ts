import assert from "node:assert/strict";
import test from "node:test";
import { hostnameFor, tenantRequestSchema } from "./subdomain_service.ts";

test("a valid tenant request produces its own developer hostname", () => {
  const input = tenantRequestSchema.parse({ tenant: "checkout-ui", root_domain: "dev.example.com", target: "release.example.net" });
  assert.equal(hostnameFor(input), "checkout-ui.dev.example.com");
});

test("tenant labels with spaces are rejected at the request boundary", () => {
  assert.throws(() => tenantRequestSchema.parse({ tenant: "Checkout UI", root_domain: "dev.example.com", target: "release.example.net" }));
});
