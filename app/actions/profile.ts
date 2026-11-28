"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { OTHER } from "@/lib/institutions";
import type { FormState } from "./auth";

function pick(fd: FormData, key: string) {
  const v = String(fd.get(key) || "").trim();
  if (v === OTHER) return String(fd.get(`${key}_other`) || "").trim();
  return v;
}

export async function saveProfile(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser({ allowNotOnboarded: true });
  const data = {
    name: String(fd.get("name") || user.name).trim() || user.name,
    institution: pick(fd, "institution"),
    faculty: pick(fd, "faculty"),
    department: pick(fd, "department"),
    level: pick(fd, "level"),
    session: pick(fd, "session"),
  };
  if (!data.institution || !data.department || !data.level || !data.session)
    return { error: "Please fill institution, department, level and session." };
  await db.user.update({ where: { id: user.id }, data: { ...data, onboarded: true } });
  revalidatePath("/", "layout");
  if (fd.get("mode") === "onboarding") redirect("/courses?welcome=1");
  return { ok: "Profile saved." };
}
