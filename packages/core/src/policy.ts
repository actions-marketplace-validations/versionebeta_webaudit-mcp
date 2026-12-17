import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import ipaddr from "ipaddr.js";

export class AuditError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export function parseTarget(value: string): URL {
  if (value.length > 2048)
    throw new AuditError("INVALID_INPUT", "URL is too long");
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new AuditError("INVALID_INPUT", "Invalid URL");
  }
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password
  )
    throw new AuditError(
      "POLICY_DENIED",
      "Only credential-free HTTP(S) URLs are allowed",
    );
  url.hash = "";
  return url;
}

export function safeUrl(value: string): string {
  const url = parseTarget(value);
  url.search = "";
  return url.href;
}

export function isPublicAddress(address: string): boolean {
  try {
    let parsed = ipaddr.parse(address);
    if (
      parsed.kind() === "ipv6" &&
      (parsed as ipaddr.IPv6).isIPv4MappedAddress()
    )
      parsed = (parsed as ipaddr.IPv6).toIPv4Address();
    return parsed.range() === "unicast";
  } catch {
    return false;
  }
}

export function isLoopback(address: string): boolean {
  try {
    let parsed = ipaddr.parse(address);
    if (
      parsed.kind() === "ipv6" &&
      (parsed as ipaddr.IPv6).isIPv4MappedAddress()
    )
      parsed = (parsed as ipaddr.IPv6).toIPv4Address();
    return parsed.range() === "loopback";
  } catch {
    return false;
  }
}

export type NetworkOptions = { localOrigins?: string[] };
export type PinnedTarget = { url: URL; address: string; family: number };

export async function pinTarget(
  value: string,
  options: NetworkOptions = {},
): Promise<PinnedTarget> {
  const url = parseTarget(value);
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const local = (options.localOrigins ?? []).some(
    (origin) => parseTarget(origin).origin === url.origin,
  );
  const addresses = isIP(host)
    ? [{ address: host, family: isIP(host) }]
    : await lookup(host, { all: true });
  if (
    !addresses.length ||
    addresses.some((a) =>
      local ? !isLoopback(a.address) : !isPublicAddress(a.address),
    )
  )
    throw new AuditError(
      "POLICY_DENIED",
      "Destination address is outside the permitted network",
    );
  const first = addresses[0]!;
  return { url, address: first.address, family: first.family };
}
