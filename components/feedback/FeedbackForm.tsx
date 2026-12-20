"use client";

import { useActionState, useEffect, useRef } from "react";

import type { FeedbackCategory } from "@/db/schema";
import { submitFeedback, type FeedbackActionState } from "@/lib/actions/feedback";

const feedbackCategories: FeedbackCategory[] = ["Bug", "Confusing", "Suggestion", "Praise", "Other"];

export default function FeedbackForm() {
  const [state, action, pending] = useActionState<FeedbackActionState, FormData>(
    submitFeedback,
    undefined,
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state && "success" in state) {
      formRef.current?.reset();
    }
  }, [state]);

  return (
    <form ref={formRef} action={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="category" className="text-sm font-medium text-slate-300">
            Category
          </label>
          <select
            id="category"
            name="category"
            required
            defaultValue=""
            className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-cyan-500"
          >
            <option value="" disabled>
              Choose a category
            </option>
            {feedbackCategories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="page" className="text-sm font-medium text-slate-300">
            Where in the app? (optional)
          </label>
          <input
            id="page"
            name="page"
            type="text"
            placeholder="e.g. Inspections / New inspection"
            className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-cyan-500"
          />
        </div>
      </div>

      <div>
        <label htmlFor="message" className="text-sm font-medium text-slate-300">
          Message
        </label>
        <textarea
          id="message"
          name="message"
          required
          rows={4}
          placeholder="What worked, what was confusing, what broke — be specific."
          className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-cyan-500"
        />
      </div>

      {state && "error" in state ? (
        <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {state.error}
        </p>
      ) : null}

      {state && "success" in state ? (
        <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
          Thanks — your feedback was saved.
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors duration-150 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
      >
        {pending ? "Sending..." : "Send feedback"}
      </button>
    </form>
  );
}
