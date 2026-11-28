"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import type { FormState } from "./auth";

export async function setStudyHours(fd: FormData) {
  const user = await requireUser();
  const h = Math.min(8, Math.max(0.5, Number(fd.get("hours")) || 2));
  await db.user.update({ where: { id: user.id }, data: { studyHours: h } });
  revalidatePath("/plan");
  revalidatePath("/home");
}

const TYPES = ["study", "exam", "assignment", "reading"];
const RECUR = ["none", "daily", "weekly"];

export async function saveReminder(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const title = String(fd.get("title") || "").trim();
  const when = new Date(`${fd.get("date")}T${fd.get("time") || "09:00"}:00`);
  if (!title) return { error: "Give the reminder a title." };
  if (isNaN(when.getTime())) return { error: "Pick a date and time." };
  const data = {
    title,
    type: TYPES.includes(String(fd.get("type"))) ? String(fd.get("type")) : "study",
    recurring: RECUR.includes(String(fd.get("recurring"))) ? String(fd.get("recurring")) : "none",
    dueAt: when,
    courseId: String(fd.get("courseId") || "") || null,
  };
  const id = String(fd.get("id") || "");
  if (id) await db.reminder.updateMany({ where: { id, userId: user.id }, data });
  else await db.reminder.create({ data: { ...data, userId: user.id } });
  revalidatePath("/plan");
  revalidatePath("/home");
  return { ok: id ? "Reminder updated." : "Reminder added." };
}

/** Complete a reminder. Recurring ones roll forward to their next date instead. */
export async function completeReminder(fd: FormData) {
  const user = await requireUser();
  const r = await db.reminder.findFirst({ where: { id: String(fd.get("id")), userId: user.id } });
  if (!r) return;
  if (r.recurring !== "none" && !r.done) {
    const next = new Date(r.dueAt);
    next.setDate(next.getDate() + (r.recurring === "daily" ? 1 : 7));
    await db.reminder.update({ where: { id: r.id }, data: { dueAt: next } });
  } else {
    await db.reminder.update({ where: { id: r.id }, data: { done: !r.done } });
  }
  revalidatePath("/plan");
  revalidatePath("/home");
}

export async function deleteReminder(fd: FormData) {
  const user = await requireUser();
  await db.reminder.deleteMany({ where: { id: String(fd.get("id")), userId: user.id } });
  revalidatePath("/plan");
  revalidatePath("/home");
}
