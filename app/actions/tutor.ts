"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { quizFromChat, relevantNotes, tutorReply, wantsQuiz } from "@/lib/tutor";

export type ChatMsg = { id: string; role: "user" | "assistant"; content: string };

export async function sendMessage(input: {
  conversationId: string | null;
  courseId: string | null;
  text: string;
}): Promise<{ conversationId: string; reply: ChatMsg; user: ChatMsg } | { error: string }> {
  const user = await requireUser();
  const text = input.text.trim().slice(0, 4000);
  if (!text) return { error: "Type a question first." };
  const course = input.courseId ? await db.course.findFirst({ where: { id: input.courseId, userId: user.id } }) : null;

  let conv = input.conversationId
    ? await db.conversation.findFirst({ where: { id: input.conversationId, userId: user.id } })
    : null;
  if (!conv) {
    conv = await db.conversation.create({
      data: { userId: user.id, courseId: course?.id ?? null, title: text.replace(/\s+/g, " ").slice(0, 60) },
    });
  }
  const userMsg = await db.chatMessage.create({ data: { conversationId: conv.id, role: "user", content: text } });

  let replyText: string;
  if (wantsQuiz(text)) {
    const quiz = await quizFromChat(user.id, course?.id ?? conv.courseId, text);
    replyText = quiz
      ? `Done! I made a **${quiz.count}-question quiz** on ${quiz.about ? `**${quiz.about}**` : "your notes"} for ${quiz.course}. 🎯\n\n[▶ Review & start the quiz](/practise/sets/${quiz.setId})\n\nTip: come back here after the quiz and ask me to explain anything you got wrong.`
      : "I need notes to build a quiz from. Pick a course that has uploaded notes, then ask again.";
  } else {
    const history = await db.chatMessage.findMany({ where: { conversationId: conv.id }, orderBy: { createdAt: "asc" } });
    const { context } = await relevantNotes(user.id, course?.id ?? conv.courseId, text);
    replyText = await tutorReply({
      history: history.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
      courseLabel: course ? `${course.code} - ${course.title}` : "",
      notes: context,
    });
  }
  const reply = await db.chatMessage.create({ data: { conversationId: conv.id, role: "assistant", content: replyText } });
  await db.conversation.update({ where: { id: conv.id }, data: { updatedAt: new Date() } });
  revalidatePath("/tutor");
  return {
    conversationId: conv.id,
    user: { id: userMsg.id, role: "user", content: userMsg.content },
    reply: { id: reply.id, role: "assistant", content: reply.content },
  };
}

export async function deleteConversation(fd: FormData) {
  const user = await requireUser();
  await db.conversation.deleteMany({ where: { id: String(fd.get("conversationId")), userId: user.id } });
  revalidatePath("/tutor");
  redirect("/tutor");
}
