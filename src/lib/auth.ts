import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "nl_admin";
const MAX_AGE_SEC = 60 * 60 * 12; // 12 hours

function adminPassword(): string | null {
  const pw = process.env.ADMIN_PASSWORD;
  if (pw) return pw;
  // Convenience default for local development only.
  return process.env.NODE_ENV === "production" ? null : "admin";
}

function secret(): string {
  return process.env.SESSION_SECRET ?? `dev-secret:${adminPassword() ?? ""}`;
}

function sign(value: string) {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export function checkPassword(candidate: string): boolean {
  const pw = adminPassword();
  if (!pw) return false;
  // Compare HMACs so lengths always match and timing reveals nothing.
  return safeEqual(sign(`pw:${candidate}`), sign(`pw:${pw}`));
}

export async function startSession() {
  const expires = Math.floor(Date.now() / 1000) + MAX_AGE_SEC;
  const token = `${expires}.${sign(`session:${expires}`)}`;
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SEC,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function isAdmin(): Promise<boolean> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return false;
  const [exp, sig] = token.split(".");
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  return safeEqual(sig, sign(`session:${exp}`));
}
