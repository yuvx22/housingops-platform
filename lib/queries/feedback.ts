import { desc, eq } from "drizzle-orm";

import { db } from "@/db";
import { feedback, type FeedbackCategory } from "@/db/schema";

export type FeedbackEntry = {
  id: string;
  roleLabel: string;
  category: FeedbackCategory;
  page: string | null;
  message: string;
  createdAt: string;
};

export function getAllFeedbackEntries(): FeedbackEntry[] {
  return db.select().from(feedback).orderBy(desc(feedback.createdAt)).all();
}

export function getFeedbackEntriesForUser(userId: string): FeedbackEntry[] {
  return db
    .select()
    .from(feedback)
    .where(eq(feedback.submittedByUserId, userId))
    .orderBy(desc(feedback.createdAt))
    .all();
}
