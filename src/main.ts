import { InfraiClient } from "./infrai_client.ts";
import { provisionTenant } from "./subdomain_service.ts";

const input = {
  tenant: process.env.TENANT_SLUG ?? "acme",
  root_domain: process.env.ROOT_DOMAIN ?? "example.com",
  target: process.env.RELEASE_TARGET ?? "release.example.net"
};

const result = await provisionTenant(input, new InfraiClient(), {
  configureDns: process.env.CONFIGURE_DNS === "true"
});
console.log(JSON.stringify({ status: "released", ...result }, null, 2));
