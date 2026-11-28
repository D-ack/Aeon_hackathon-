"use server";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";

export type FormState = { error?: string; ok?: string } | undefined;

export async function signup(_: FormState, fd: FormData): Promise<FormState> {
  const name = String(fd.get("name") || "").trim();
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const password = String(fd.get("password") || "");
  if (!name || !email.includes("@")) return { error: "Enter your name and a valid email." };
  if (password.length < 6) return { error: "Password must be at least 6 characters." };
  if (await db.user.findUnique({ where: { email } })) return { error: "That email already has an account. Log in instead." };
  const user = await db.user.create({ data: { name, email, passwordHash: await hashPassword(password) } });
  await createSession(user.id);
  redirect("/onboarding");
}

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const password = String(fd.get("password") || "");
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) return { error: "Wrong email or password." };
  await createSession(user.id);
  redirect(user.onboarded ? "/home" : "/onboarding");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}

export async function requestReset(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") || "").trim();
  if (!email.includes("@")) return { error: "Enter a valid email." };
  // Stub: no email is sent in the MVP.
  return { ok: `If ${email} has an account, a reset link is on its way (demo stub, no email is sent).` };
}

export async function setLowData(on: boolean) {
  (await cookies()).set("aeon_lowdata", on ? "1" : "0", { path: "/", maxAge: 60 * 60 * 24 * 365 });
}
