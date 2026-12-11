/** Hosts that should load in the iframe without going through the proxy. */

export function isAuthHost(host: string): boolean {
  const h = host.toLowerCase().replace(/\.$/, "");
  const exact = new Set([
    "accounts.google.com",
    "login.microsoftonline.com",
    "login.live.com",
    "login.yahoo.com",
    "appleid.apple.com",
    "id.apple.com",
    "auth.openai.com",
    "sso.godaddy.com",
    "oauth.telegram.org",
  ]);
  if (exact.has(h)) return true;
  if (h.endsWith(".auth0.com") || h === "auth0.com") return true;
  if (h.endsWith(".okta.com") || h.endsWith(".oktacdn.com")) return true;
  if (h.endsWith(".microsoftonline.com")) return true;
  if (h.startsWith("accounts.") && (h.endsWith(".google.com") || h.endsWith(".google.co.uk"))) return true;
  if (h.includes("signin.") || h.includes("login.") || h.includes("sso.")) {
    // conservative: only well-known suffixes above; extra path handled by URL path check
  }
  return false;
}

/** Path-based auth hints on otherwise normal hosts. */
export function isAuthUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (isAuthHost(u.hostname)) return true;
    const p = u.pathname.toLowerCase();
    if (/\/(oauth|authorize|signin|sign-in|login|sso|auth)\b/i.test(p)) {
      if (isAuthHost(u.hostname)) return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function shouldLoadDirect(url: string): boolean {
  return isAuthUrl(url);
}
