import { createServerFn } from "@tanstack/react-start";

type RegisterInput = { username: string; password: string };
type AuthSession = {
  access_token: string;
  refresh_token: string;
  expires_at?: number;
  expires_in?: number;
  token_type?: string;
  user?: { id: string; email?: string; user_metadata?: { username?: string } };
};

function normalizeUsername(username: string) {
  return username.trim().toLowerCase();
}

function credentialsFrom(value: unknown): RegisterInput {
  if (!value || typeof value !== "object") throw new Error("Enter a username and password.");
  const input = value as Record<string, unknown>;
  if (typeof input["username"] !== "string" || typeof input["password"] !== "string") {
    throw new Error("Enter a username and password.");
  }
  const username = input["username"].trim();
  const key = normalizeUsername(username);
  const password = input["password"];
  if (!/^[a-z0-9._-]{3,24}$/.test(key)) {
    throw new Error("Username must be 3–24 characters using letters, numbers, dots, underscores, or hyphens.");
  }
  if (password.length < 8 || password.length > 128) {
    throw new Error("Password must be between 8 and 128 characters.");
  }
  return { username, password };
}

async function readPayload(response: Response): Promise<Record<string, unknown>> {
  return await response.json().catch(() => ({})) as Record<string, unknown>;
}

function errorMessage(payload: Record<string, unknown>) {
  for (const field of ["message", "msg", "error_description", "error"]) {
    const value = payload[field];
    if (typeof value === "string") return value;
  }
  return "Account request failed. Please try again.";
}

/** Admin credentials are read only inside this server handler. Never use a VITE_ prefix for the secret. */
export const registerDekaAccountOnServer = createServerFn({ method: "POST" })
  .validator((value: unknown) => credentialsFrom(value))
  .handler(async ({ data }) => {
    // Read secrets per request; edge runtimes inject environment values at runtime.
    const url = (process.env["SUPABASE_URL"] ?? process.env["VITE_SUPABASE_URL"] ?? "").replace(/\/$/, "");
    const publicKey = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["VITE_SUPABASE_ANON_KEY"] ?? "";
    const adminKey = process.env["DEKA_SERVICE_ROLE_KEY"] ?? "";
    if (!url || !publicKey || !adminKey) {
      throw new Error("Cloud account setup is incomplete. The site owner must configure the server-side Supabase URL, publishable key, and service-role secret.");
    }

    const key = normalizeUsername(data.username);
    // Keep the existing synthetic-email domain so existing DEKA accounts can still sign in.
    const email = `${key}@accounts.deka.invalid`;
    const adminHeaders = {
      apikey: adminKey,
      authorization: `Bearer ${adminKey}`,
    };

    const createResponse = await fetch(`${url}/auth/v1/admin/users`, {
      method: "POST",
      headers: { ...adminHeaders, "content-type": "application/json" },
      body: JSON.stringify({
        email,
        password: data.password,
        email_confirm: true,
        user_metadata: { username: data.username },
      }),
    });
    const created = await readPayload(createResponse);
    if (!createResponse.ok) {
      const message = errorMessage(created);
      if (/already registered|already exists|user exists|duplicate/i.test(message)) {
        throw new Error("That username is already taken. Try another one.");
      }
      throw new Error(message);
    }

    const createdUser = created["user"];
    const user = createdUser && typeof createdUser === "object"
      ? createdUser as Record<string, unknown>
      : created;
    const userId = user["id"];
    if (typeof userId !== "string" || !userId) {
      throw new Error("Supabase created the account but did not return its user ID. Please contact the site owner.");
    }

    // Create a normal user session using only the public key.
    const signInResponse = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { "content-type": "application/json", apikey: publicKey },
      body: JSON.stringify({ email, password: data.password }),
    });
    const session = await readPayload(signInResponse) as AuthSession;
    if (!signInResponse.ok || typeof session.access_token !== "string" || typeof session.refresh_token !== "string") {
      await fetch(`${url}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
        method: "DELETE",
        headers: adminHeaders,
      }).catch(() => undefined);
      throw new Error("The account was created, but sign-in did not finish. Please try registering again.");
    }

    const profileResponse = await fetch(`${url}/rest/v1/deka_profiles`, {
      method: "POST",
      headers: { ...adminHeaders, "content-type": "application/json", prefer: "return=minimal" },
      body: JSON.stringify({
        user_id: userId,
        username: data.username,
        username_key: key,
        saved_data: {},
      }),
    });
    if (!profileResponse.ok) {
      const detail = await profileResponse.text().catch(() => "");
      // Keep database diagnostics in server logs only; never send schema details to the browser.
      console.error("[DEKA registration] profile insert failed", {
        status: profileResponse.status,
        detail: detail.slice(0, 500),
      });
      await fetch(`${url}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
        method: "DELETE",
        headers: adminHeaders,
      }).catch(() => undefined);
      if (profileResponse.status === 409 || /duplicate|unique/i.test(detail)) {
        throw new Error("That username is already taken. Try another one.");
      }
      throw new Error("The account profile could not be saved. The site owner can check the server logs for the database error.");
    }

    return { session, username: data.username, data: {} };
  });
