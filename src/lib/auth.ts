import crypto from "crypto";
import { cookies } from "next/headers";

export type UserRole =
  | "Fleet Manager"
  | "Dispatcher"
  | "Safety Officer"
  | "Financial Analyst";

export interface SessionUser {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  exp: number;
}

export const ROLE_ROUTE_PERMISSIONS: Record<string, string[]> = {
  "Fleet Manager": [
    "/dashboard",
    "/fleet",
    "/drivers",
    "/trips",
    "/maintenance",
    "/expenses",
    "/analytics",
    "/settings",
  ],
  Dispatcher: ["/dashboard", "/fleet", "/drivers", "/trips", "/maintenance"],
  "Safety Officer": ["/dashboard", "/fleet", "/drivers", "/maintenance"],
  "Financial Analyst": ["/dashboard", "/fleet", "/expenses", "/analytics"],
};

// Derived server secret: prefers explicit SESSION_SECRET env var; falls back to an
// HMAC derived from DATABASE_URL or ephemeral random bytes (never hardcoded credentials).
const ephemeralFallback = crypto.randomBytes(32).toString("hex");
function getSigningKey(): string {
  return (
    process.env.SESSION_SECRET ||
    (process.env.DATABASE_URL
      ? crypto.createHash("sha256").update(`transitops-session:${process.env.DATABASE_URL}`).digest("hex")
      : ephemeralFallback)
  );
}

export function signSessionToken(payload: Omit<SessionUser, "exp">, ttlSeconds: number): string {
  const fullPayload: SessionUser = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getSigningKey()).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): SessionUser | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  try {
    const expected = crypto.createHmac("sha256", getSigningKey()).update(encoded).digest("base64url");
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionUser;
    if (!parsed || typeof parsed.id !== "number" || !parsed.role || !parsed.exp) return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!password || !storedHash) return false;

  // Modern scrypt format
  if (storedHash.startsWith("scrypt$")) {
    const parts = storedHash.split("$");
    if (parts.length !== 3) return false;
    const [, salt, keyHex] = parts;
    const derived = crypto.scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(keyHex, "hex");
    return derived.length === keyBuf.length && crypto.timingSafeEqual(derived, keyBuf);
  }

  // Legacy seeded format compatibility: pbkdf2_sha256$placeholder$<plaintext>
  if (storedHash.startsWith("pbkdf2_sha256$placeholder$")) {
    const storedPw = storedHash.slice("pbkdf2_sha256$placeholder$".length);
    const a = Buffer.from(password, "utf8");
    const b = Buffer.from(storedPw, "utf8");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  return false;
}

export async function getVerifiedSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get("session")?.value;
  return verifySessionToken(raw);
}

export async function requireRole(allowedRoles: UserRole[]): Promise<
  | { ok: true; session: SessionUser }
  | { ok: false; error: string }
> {
  const session = await getVerifiedSession();
  if (!session) {
    return { ok: false, error: "Authentication required. Please sign in again." };
  }
  if (!allowedRoles.includes(session.role)) {
    return {
      ok: false,
      error: `Access denied. ${session.role} does not have permission for this action.`,
    };
  }
  return { ok: true, session };
}
