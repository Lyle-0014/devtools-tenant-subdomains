import { z } from "zod";
import { InfraiClient } from "./infrai_client.ts";

export const tenantRequestSchema = z.object({
  tenant: z.string().regex(/^[a-z0-9-]+$/),
  root_domain: z.string().min(3),
  target: z.string().min(1)
});

export type TenantRequest = z.infer<typeof tenantRequestSchema>;

export type ReleaseEvent = {
  kind: "build" | "release" | "diagnostic";
  tenant: string;
  message: string;
  at: string;
};

export type TenantProvision = {
  hostname: string;
  zone_id?: string;
  asset_url: string;
  events: ReleaseEvent[];
};

export function hostnameFor(input: TenantRequest): string {
  return `${input.tenant}.${input.root_domain}`;
}

export async function provisionTenant(
  input: unknown,
  client: InfraiClient,
  options: { configureDns?: boolean } = {}
): Promise<TenantProvision> {
  const request = tenantRequestSchema.parse(input);
  const hostname = hostnameFor(request);
  const operationKey = `tenant-${request.tenant}`;
  let zoneId: string | undefined;
  if (options.configureDns) {
    const zone = await client.request<{ zone_id: string }>("POST", "/v1/dns/domain/add", {
      domain: request.root_domain,
      metadata: { operation_key: operationKey }
    });
    zoneId = zone.zone_id;
    await client.request("PUT", "/v1/dns/record/upsert", {
      zone_id: zone.zone_id,
      record_type: "CNAME",
      name: request.tenant,
      content: request.target,
      metadata: { operation_key: operationKey }
    });
  }
  const asset = await client.request<{ url: string }>("POST", `/v1/storage/object/presign/devtools-assets/${encodeURIComponent(`${request.tenant}/latest.json`)}`, {
    op: "put",
    expires_seconds: 900,
    content_type: "application/json",
    idempotency_key: operationKey
  });
  const events: ReleaseEvent[] = [
    { kind: "build", tenant: request.tenant, message: "build accepted", at: new Date().toISOString() },
    { kind: "release", tenant: request.tenant, message: `hostname ${hostname} mapped to ${request.target}`, at: new Date().toISOString() },
    { kind: "diagnostic", tenant: request.tenant, message: "asset upload URL prepared", at: new Date().toISOString() }
  ];
  return { hostname, ...(zoneId === undefined ? {} : { zone_id: zoneId }), asset_url: asset.url, events };
}
