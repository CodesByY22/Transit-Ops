"use server";

import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import {
  getVerifiedSession,
  signSessionToken,
  verifyPassword,
  type UserRole,
} from "@/lib/auth";

// In-memory rate-limit & lockout map keyed by normalized email.
const lockoutMap = new Map<string, { attempts: number; lockUntil: number }>();

const DEMO_ROLE_EMAIL_MAP: Record<UserRole, string> = {
  "Fleet Manager": "manager@transitops.in",
  Dispatcher: "raven.k@transitops.in",
  "Safety Officer": "safety@transitops.in",
  "Financial Analyst": "analyst@transitops.in",
};

export interface AuthState {
  success: boolean;
  error?: string;
  lockoutRemaining?: number;
}

async function issueSessionCookie(
  user: { id: number; email: string; name: string; role: { name: string } },
  rememberMe: boolean
) {
  const maxAge = rememberMe ? 60 * 60 * 24 * 7 : 60 * 60 * 4;
  const token = signSessionToken(
    {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role.name as UserRole,
    },
    maxAge
  );

  const cookieStore = await cookies();
  cookieStore.set("session", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge,
    path: "/",
  });
}

export async function login(prevState: AuthState, formData: FormData): Promise<AuthState> {
  void prevState;
  const email = formData.get("email")?.toString().trim().toLowerCase();
  const password = formData.get("password")?.toString() || "";
  const rememberMe = formData.get("rememberMe") === "on";

  if (!email || !password) {
    return { success: false, error: "Please enter both email address and password." };
  }

  const now = Date.now();
  const lockout = lockoutMap.get(email);
  if (lockout && lockout.attempts >= 5 && lockout.lockUntil > now) {
    const remaining = Math.ceil((lockout.lockUntil - now) / 1000);
    return {
      success: false,
      error: "Too many failed attempts. Account temporarily locked.",
      lockoutRemaining: remaining,
    };
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      include: { role: true },
    });

    const isValid = user ? verifyPassword(password, user.passwordHash) : false;

    if (!user || !isValid) {
      const attempts = lockout ? (lockout.attempts >= 5 ? 1 : lockout.attempts + 1) : 1;
      const lockUntil = attempts >= 5 ? Date.now() + 30000 : 0;
      lockoutMap.set(email, { attempts, lockUntil });

      if (attempts >= 5) {
        return {
          success: false,
          error: "Too many failed attempts. Account locked for 30 seconds.",
          lockoutRemaining: 30,
        };
      }
      return {
        success: false,
        error: `Invalid credentials. ${5 - attempts} attempt${5 - attempts === 1 ? "" : "s"} remaining.`,
      };
    }

    lockoutMap.delete(email);
    await issueSessionCookie(user, rememberMe);
    return { success: true };
  } catch (error) {
    console.error("Login server error:", error);
    return { success: false, error: "Unable to sign in right now. Please try again." };
  }
}

// Isolated server-side demo sign-in so demo passwords are never hardcoded in client bundles.
export async function demoLogin(role: UserRole): Promise<AuthState> {
  const allowedEmail = DEMO_ROLE_EMAIL_MAP[role];
  if (!allowedEmail) {
    return { success: false, error: "Unknown demo role requested." };
  }
  try {
    const user = await prisma.user.findUnique({
      where: { email: allowedEmail },
      include: { role: true },
    });
    if (!user || user.role.name !== role) {
      return { success: false, error: "Demo account is not configured in this database." };
    }
    await issueSessionCookie(user, false);
    return { success: true };
  } catch (error) {
    console.error("Demo login error:", error);
    return { success: false, error: "Unable to connect to authentication service." };
  }
}

export async function logout() {
  const cookieStore = await cookies();
  cookieStore.delete("session");
}

export async function getSession() {
  return getVerifiedSession();
}
