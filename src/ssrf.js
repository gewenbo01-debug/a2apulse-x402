/**
 * Strict SSRF & Private-IP guard for A2APulse x402.
 */

import dns from "node:dns/promises";
import net from "node:net";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata.google.internal",
  "metadata.goog",
  "169.254.169.254",
  "0.0.0.0",
]);

export function isPrivateIpAddress(ip) {
  const clean = String(ip || "").trim().toLowerCase();
  if (!clean) return true;
  if (clean.startsWith("::ffff:")) {
    return isPrivateIpAddress(clean.slice(7));
  }
  const version = net.isIP(clean);
  if (version === 4) {
    const parts = clean.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (version === 6) {
    if (clean === "::" || clean === "::1") return true;
    if (clean.startsWith("fc") || clean.startsWith("fd")) return true;
    if (clean.startsWith("fe80") || clean.startsWith("ff")) return true;
    return false;
  }
  return true;
}

export function normalizeTargetOrigin(rawUrl) {
  const input = String(rawUrl || "").trim();
  if (!input) throw new Error("Missing url parameter");
  if (input.length > 2048) throw new Error("URL exceeds 2048 characters");

  const withProto = /^https?:\/\//i.test(input) ? input : `https://${input}`;
  let parsed;
  try {
    parsed = new URL(withProto);
  } catch {
    throw new Error("Invalid URL format");
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Only http:// or https:// URLs are allowed");
  }
  if (parsed.username || parsed.password) {
    throw new Error("Credentials in URL are not allowed");
  }

  const host = parsed.hostname.toLowerCase();
  if (
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localhost")
  ) {
    throw new Error(`Blocked internal hostname: ${host}`);
  }
  if (net.isIP(host) && isPrivateIpAddress(host)) {
    throw new Error(`Blocked private IP address: ${host}`);
  }

  return parsed.origin;
}

export async function assertSafePublicOrigin(rawUrl) {
  const origin = normalizeTargetOrigin(rawUrl);
  const { hostname } = new URL(origin);
  if (net.isIP(hostname)) {
    if (isPrivateIpAddress(hostname)) {
      throw new Error(`Blocked private IP target: ${hostname}`);
    }
    return origin;
  }

  const records = await dns.lookup(hostname, { all: true });
  if (!records || records.length === 0) {
    throw new Error(`DNS lookup returned no addresses for ${hostname}`);
  }
  for (const rec of records) {
    if (isPrivateIpAddress(rec.address)) {
      throw new Error(`DNS resolved to private/reserved IP (${rec.address}) for ${hostname}`);
    }
  }
  return origin;
}

export function scanEmbeddedUrlSafety(urlStr) {
  const s = String(urlStr || "").trim();
  if (!s) return { safe: false, reason: "empty_url" };
  let parsed;
  try {
    parsed = new URL(s);
  } catch {
    return { safe: false, reason: "invalid_url" };
  }
  const host = parsed.hostname.toLowerCase();
  if (
    parsed.protocol !== "https:" ||
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    (net.isIP(host) && isPrivateIpAddress(host))
  ) {
    return { safe: false, reason: `unsafe_url_or_non_https:${host}` };
  }
  return { safe: true, reason: "ok" };
}
