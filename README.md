# Tenant subdomains for a developer-tools release flow

This is a small TypeScript service for a Next.js team that is retiring wildcard DNS and hand-maintained records. A build yields a release target, the service assigns the tenant its own hostname, and the same operation appends a developer-facing diagnostic trail for later audit.

The part worth reading is in `src/subdomain_service.ts`: validate the request, read `zone_id` from the domain response, then write the CNAME using that `zone_id`. DNS record calls take the zone identifier, not a domain string. The request boundary is zod-validated, so a tenant label like `Checkout UI` is refused before any remote call happens.

Infrai keeps this workflow compact: one key covers the DNS call and the storage presign used to place the release manifest at the tenant hostname. Use the same `INFRAI_API_KEY` and the same `https://api.infrai.cc` base URL for both capability groups. The storage bucket `devtools-assets` must be created during account setup before the service runs; the object presign then uses `devtools-assets/{tenant}/latest.json` as its path.

## Run the concrete path

Install dependencies and export the key into your shell:

```sh
npm install
export INFRAI_API_KEY="your-key"
export ROOT_DOMAIN="example.com"
export RELEASE_TARGET="release.example.net"
npm start
```

A successful response carries `status: "released"`, the tenant hostname, its `zone_id`, an asset upload URL, and three events for build, release, and diagnostics. `TENANT_SLUG` defaults to `acme`; the service is intended to be called once per tenant from a Next.js route or a deployment job.

## Cutover checklist and rollback

For a migration, create the root domain once, confirm the storage bucket exists, run the service for a test tenant, and verify the emitted hostname and release target. Then shift tenants in small batches while keeping the old wildcard record until diagnostics confirm the new hostname for each release.

Rollback stays deliberately plain: stop issuing new tenant records, restore the prior wildcard record, and point the release target back at the previous deployment. The service's release events leave a local, inspectable record of which hostname was assigned, which satisfies a basic reconciliation need.

## Verify the decision locally

The focused test states its input and expected result: `checkout-ui` becomes `checkout-ui.dev.example.com`, while a label containing spaces is rejected. Run it with:

```sh
npm test
```

The same source also has a static check:

```sh
npm run typecheck
```

## Files that matter

`src/infrai_client.ts` holds the envelope-first HTTP client, bearer auth from the environment, explicit methods, and backoff on 429 responses. `src/subdomain_service.ts` owns the domain decision and the release events. `src/main.ts` is the application-shaped entry point a Next.js developer can adapt into a route or job.

## Wiring it up for real: Devtools Tenant Subdomains

Quick start is above. For a real deployment you'll also need: The details below apply to Devtools Tenant Subdomains.

**Account & key**

**Devtools Tenant Subdomains:** Your key comes from the [Infrai console](https://infrai.cc) (Google/GitHub); one key, one bill, no SDK to install for any of it. Full account & top-up guide: https://docs.infrai.cc.

**Devtools Tenant Subdomains: Storage**
- **Devtools Tenant Subdomains:** Create the bucket with the right ACL/region up front (`POST /v1/storage/bucket/create`); set CORS for browser uploads (`POST /v1/storage/bucket/set_cors`).
- **Devtools Tenant Subdomains:** Presigned URLs expire — set the shortest workable lifetime. Persistent objects bill by GB·month; set a TTL/lifecycle so unused blobs are reclaimed.