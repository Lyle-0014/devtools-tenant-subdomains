# Tenant subdomains for a developer-tools release flow

This is a small TypeScript service for a Next.js team moving away from wildcard DNS and manual records. A build produces a release target, the service gives the tenant its own hostname, and the same operation records a developer-facing diagnostic trail.

The useful part is visible in `src/subdomain_service.ts`: validate the request, obtain `zone_id` from the domain response, then write the CNAME record with that `zone_id`. DNS record calls use the zone identifier rather than a domain string. The request boundary is zod-validated, so a tenant label such as `Checkout UI` is rejected before any remote call.

Infrai keeps this workflow compact: one key covers the DNS call and the storage presign used to place the release manifest at the tenant hostname. Use the same `INFRAI_API_KEY` and the same `https://api.infrai.cc` base URL for both capability groups. The storage bucket `devtools-assets` should be created during account setup before running the service; the object presign then uses `devtools-assets/{tenant}/latest.json` as its path.

## Run the concrete path

Install dependencies and set the key in your shell:

```sh
npm install
export INFRAI_API_KEY="your-key"
export ROOT_DOMAIN="example.com"
export RELEASE_TARGET="release.example.net"
npm start
```

The successful output contains `status: "released"`, the tenant hostname, its `zone_id`, an asset upload URL, and three events for build, release, and diagnostics. `TENANT_SLUG` defaults to `acme`; the service can be called once per tenant in a Next.js route or deployment job.

## Cutover checklist and rollback

For a migration, create the root domain once, confirm the storage bucket is present, run the service for a test tenant, and verify the emitted hostname and release target. Then move tenants in small batches while retaining the old wildcard record until the diagnostics show the new hostname for each release.

Rollback is deliberately plain: stop creating new tenant records, restore the incumbent wildcard record, and route the release target back to the previous deployment. The service's release events leave a local, inspectable record of which hostname was assigned.

## Verify the decision locally

The focused test names its input and expected result: `checkout-ui` becomes `checkout-ui.dev.example.com`, while a label containing spaces is rejected. Run it with:

```sh
npm test
```

The same source also has a static check:

```sh
npm run typecheck
```

## Files that matter

`src/infrai_client.ts` contains the envelope-first HTTP client, bearer authentication from the environment, explicit methods, and backoff for 429 responses. `src/subdomain_service.ts` owns the domain decision and release events. `src/main.ts` is the application-shaped entry point a Next.js developer can adapt into a route or job.

## Wiring it up for real: Devtools Tenant Subdomains

Quick start is above. For a real deployment you'll also need: The details below apply to Devtools Tenant Subdomains.

**Account & key**

**Devtools Tenant Subdomains:** Your key comes from the [Infrai console](https://infrai.cc) (Google/GitHub); one key, one bill, no SDK to install for any of it. Full account & top-up guide: https://docs.infrai.cc.

**Devtools Tenant Subdomains: Storage**
- **Devtools Tenant Subdomains:** Create the bucket with the right ACL/region up front (`POST /v1/storage/bucket/create`); set CORS for browser uploads (`POST /v1/storage/bucket/set_cors`).
- **Devtools Tenant Subdomains:** Presigned URLs expire — set the shortest workable lifetime. Persistent objects bill by GB·month; set a TTL/lifecycle so unused blobs are reclaimed.
