type SupabaseSession = {
  access_token: string;
  refresh_token: string;
  expires_at?: number;
  expires_in?: number;
  token_type?: string;
  user?: { id: string; email?: string; user_metadata?: { username?: string } };
};

export type DekaCloudData = {
  preferences?: unknown;
  achievements?: string[];
};

type StoredSession = SupabaseSession & { username: string };

const SESSION_KEY = "deka-cloud-session-v1";
const env = (import.meta as ImportMeta & {
  env?: {
    VITE_SUPABASE_URL?: string;
    VITE_SUPABASE_ANON_KEY?: string;
  };
}).env;
const SUPABASE_URL = env?.VITE_SUPABASE_URL?.replace(/\/$/, "") ?? "";
const SUPABASE_KEY = env?.VITE_SUPABASE_ANON_KEY ?? "";

export const isDekaAccountsConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);

function normalizeUsername(username: string) {
  return username.trim().toLowerCase();
}

function usernameEmail(username: string) {
  // Supabase password auth expects an email or phone. This synthetic address
  // is not a real mailbox and is never shown to the user.
  return `${normalizeUsername(username)}@accounts.deka.invalid`;
}

function validateCredentials(username: string, password: string) {
  const key = normalizeUsername(username);
  if (!/^[a-z0-9._-]{3,24}$/.test(key)) {
    throw new Error("Username must be 3–24 characters using letters, numbers, dots, underscores, or hyphens.");
  }
  if (password.length < 8 || password.length > 128) {
    throw new Error("Password must be between 8 and 128 characters.");
  }
  return key;
}

function readStoredSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) as StoredSession : null;
  } catch {
    return null;
  }
}

function storeSession(session: SupabaseSession, username: string): StoredSession {
  const stored: StoredSession = {
    ...session,
    expires_at: session.expires_at ?? Math.floor(Date.now() / 1000) + (session.expires_in ?? 3600),
    username,
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(stored));
  return stored;
}

function clearStoredSession() {
  try { localStorage.removeItem(SESSION_KEY); } catch { /* storage can be disabled */ }
}

async function authRequest(path: string, body: Record<string, unknown>) {
  if (!isDekaAccountsConfigured) throw new Error("Cloud accounts aren't configured yet. Add the Supabase URL and publishable key in the deployment settings.");
  const response = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", apikey: SUPABASE_KEY },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({})) as { message?: string; msg?: string; error_description?: string; error?: string; [key: string]: unknown };
  if (!response.ok) {
    const message = payload.message ?? payload.msg ?? payload.error_description ?? payload.error;
    if (typeof message === "string" && /already registered|already exists|user exists/i.test(message)) {
      throw new Error("That username is already taken. Try another one.");
    }
    if (typeof message === "string" && /invalid login credentials/i.test(message)) {
      throw new Error("Incorrect username or password.");
    }
    throw new Error(typeof message === "string" ? message : "Account request failed. Please try again.");
  }
  return payload as SupabaseSession;
}

async function apiRequest(path: string, session: StoredSession, init: RequestInit = {}) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SUPABASE_KEY,
      authorization: `Bearer ${session.access_token}`,
      "content-type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  if (!response.ok) {
    const message = await response.text().catch(() => "");
    throw new Error(response.status === 409 ? "That username is already taken. Try another one." : `Cloud save failed (${response.status}). ${message.slice(0, 180)}`);
  }
  if (response.status === 204) return null;
  return response.json().catch(() => null);
}

async function refreshSession(session: StoredSession): Promise<StoredSession> {
  if ((session.expires_at ?? 0) > Math.floor(Date.now() / 1000) + 60) return session;
  const next = await authRequest("token?grant_type=refresh_token", { refresh_token: session.refresh_token });
  return storeSession(next, session.username);
}

export async function restoreDekaAccount(): Promise<{ username: string; data: DekaCloudData } | null> {
  if (!isDekaAccountsConfigured) return null;
  let session = readStoredSession();
  if (!session) return null;
  try {
    session = await refreshSession(session);
    const rows = await apiRequest(
      `deka_profiles?select=username,saved_data&user_id=eq.${encodeURIComponent(session.user?.id ?? "")}&limit=1`,
      session,
    ) as Array<{ username: string; saved_data: DekaCloudData }>;
    if (!rows?.[0]) throw new Error("This account's profile is missing. Sign out and register again or contact the site owner.");
    return { username: rows[0].username, data: rows[0].saved_data ?? {} };
  } catch {
    clearStoredSession();
    return null;
  }
}

export async function registerDekaAccount(username: string, password: string): Promise<{ username: string; data: DekaCloudData }> {
  const key = validateCredentials(username, password);
  const displayName = username.trim();
  const session = await authRequest("signup", {
    email: usernameEmail(key),
    password,
    data: { username: displayName },
  });
  if (!session.access_token || !session.user?.id) {
    throw new Error("Supabase didn't start a session. In Supabase Auth settings, turn off email confirmation for this username-only setup.");
  }
  const stored = storeSession(session, displayName);
  try {
    await apiRequest("deka_profiles", stored, {
      method: "POST",
      headers: { prefer: "return=minimal" },
      body: JSON.stringify({
        user_id: session.user.id,
        username: displayName,
        username_key: key,
        saved_data: {},
      }),
    });
  } catch (error) {
    clearStoredSession();
    throw error;
  }
  return { username: displayName, data: {} };
}

export async function loginDekaAccount(username: string, password: string): Promise<{ username: string; data: DekaCloudData }> {
  const key = validateCredentials(username, password);
  const session = await authRequest("token?grant_type=password", { email: usernameEmail(key), password });
  if (!session.access_token || !session.user?.id) throw new Error("Sign-in failed. Check your username and password.");
  const stored = storeSession(session, key);
  const rows = await apiRequest(
    `deka_profiles?select=username,saved_data&user_id=eq.${encodeURIComponent(session.user.id)}&limit=1`,
    stored,
  ) as Array<{ username: string; saved_data: DekaCloudData }>;
  if (!rows?.[0]) {
    clearStoredSession();
    throw new Error("This account's profile is missing. It may have been created before account setup finished.");
  }
  const updated = storeSession(session, rows[0].username);
  return { username: rows[0].username, data: rows[0].saved_data ?? {} };
}

export async function saveDekaCloudData(data: DekaCloudData): Promise<void> {
  if (!isDekaAccountsConfigured) return;
  let session = readStoredSession();
  if (!session) return;
  session = await refreshSession(session);
  await apiRequest("deka_profiles?on_conflict=user_id", session, {
    method: "POST",
    headers: { prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({
      user_id: session.user?.id,
      username: session.username,
      username_key: normalizeUsername(session.username),
      saved_data: data,
      updated_at: new Date().toISOString(),
    }),
  });
}

export function logoutDekaAccount() {
  const session = readStoredSession();
  clearStoredSession();
  if (session && isDekaAccountsConfigured) {
    void fetch(`${SUPABASE_URL}/auth/v1/logout`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, authorization: `Bearer ${session.access_token}` },
    }).catch(() => undefined);
  }
}
