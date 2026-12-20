"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";

import { db } from "@/db";
import { feedback, feedbackCategoryValues, type FeedbackCategory } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/dal";

export type SubmitFeedbackInput = {
  category: FeedbackCategory | "";
  page: string;
  message: string;
};

export type FeedbackActionState =
  | { error: string }
  | { success: true }
  | undefined;

export async function submitFeedback(
  _prevState: FeedbackActionState,
  formData: FormData,
): Promise<FeedbackActionState> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "You must be signed in to send feedback." };
  }

  const category = formData.get("category");
  const page = formData.get("page");
  const message = formData.get("message");

  if (typeof category !== "string" || !feedbackCategoryValues.includes(category as FeedbackCategory)) {
    return { error: "Choose a feedback category." };
  }

  if (typeof message !== "string" || !message.trim()) {
    return { error: "Write a short message before sending." };
  }

  db.insert(feedback)
    .values({
      id: `feedback-${randomUUID()}`,
      submittedByUserId: user.id,
      roleLabel: user.roleLabel,
      category: category as FeedbackCategory,
      page: typeof page === "string" && page.trim() ? page.trim() : null,
      message: message.trim(),
    })
    .run();

  revalidatePath("/feedback");

  return { success: true };
}
