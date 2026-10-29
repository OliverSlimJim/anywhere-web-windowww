// Safety checks so the proxy can't be pointed at private/internal addresses.

const PRIVATE_V4 = [
  /^0\./,
  /^10\./,
  /^127\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^192\.168\./,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./,
  /^(22[4-9]|2[3-5]\d)\./,
];

export function isBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/\.$/, "");
  if (!h) return true;
  if (h === "localhost" || h.endsWith(".localhost")) return true;
  if (h.endsWith(".local") || h.endsWith(".internal") || h.endsWith(".lan")) return true;
  // IPv6 literals (URL.hostname keeps the brackets)
  if (h.startsWith("[") || h.includes(":")) return true;
  // Numeric / hex / octal style IPv4 forms
  if (/^[0-9.]+$/.test(h)) return PRIVATE_V4.some((r) => r.test(h)) || h.split(".").length !== 4;
  if (/^0x[0-9a-f]+$/i.test(h)) return true;
  // Single-label hosts are internal names
  if (!h.includes(".")) return true;
  return false;
}

export function isAllowedTarget(target: URL, ownHost: string): boolean {
  if (target.protocol !== "http:" && target.protocol !== "https:") return false;
  if (target.username || target.password) return false;
  if (target.host.toLowerCase() === ownHost.toLowerCase()) return false;
  return !isBlockedHost(target.hostname);
}
