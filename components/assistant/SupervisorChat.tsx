"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

import GlassCard from "@/components/ui/GlassCard";
import MotionSection from "@/components/ui/MotionSection";
import StatusPill from "@/components/ui/StatusPill";
import { askOperationsAssistant } from "@/lib/actions/assistant-chat";
import { SUPPORTED_QUESTIONS } from "@/lib/assistant/exampleQuestions";

type ChatMessage =
  | { role: "user"; text: string }
  | {
      role: "assistant";
      text: string;
      citations: { label: string; href: string }[];
      suggestedActions: { label: string; href: string }[];
      refused: boolean;
      provider: string;
    }
  | { role: "error"; text: string };

export default function SupervisorChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [isPending, startTransition] = useTransition();

  function ask(text: string) {
    const trimmed = text.trim();
    if (!trimmed || isPending) return;

    setMessages((current) => [...current, { role: "user", text: trimmed }]);
    setQuestion("");

    startTransition(async () => {
      const result = await askOperationsAssistant(trimmed);

      if ("error" in result) {
        setMessages((current) => [...current, { role: "error", text: result.error }]);
        return;
      }

      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: result.answer,
          citations: result.citations,
          suggestedActions: result.suggestedActions,
          refused: result.refused,
          provider: result.provider,
        },
      ]);
    });
  }

  return (
    <div className="space-y-6">
      <MotionSection padding="p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold tracking-tight text-slate-100">Supervisor AI Chat</h2>
          <StatusPill tone="purple">AI Assistant</StatusPill>
          <StatusPill tone="cyan">Grounded in real data</StatusPill>
          <StatusPill tone="amber">Cites its sources</StatusPill>
        </div>
        <p className="mt-2 text-sm text-slate-500">
          Answers are built from the same live inspection, issue, task, and vendor records the rest
          of the app uses — nothing here is invented, and nothing here changes a record. Suggested
          next actions link to the real page where you take them.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {SUPPORTED_QUESTIONS.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => ask(example)}
              disabled={isPending}
              className="rounded-full border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {example}
            </button>
          ))}
        </div>
      </MotionSection>

      <MotionSection padding="p-5" delay={0.06}>
        <div className="space-y-4">
          {messages.length === 0 ? (
            <p className="rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm text-slate-500">
              Ask a question above, or try one of the example prompts.
            </p>
          ) : null}

          {messages.map((message, index) => {
            if (message.role === "user") {
              return (
                <div key={index} className="ml-auto max-w-xl rounded-xl rounded-tr-sm bg-cyan-500/10 border border-cyan-500/30 p-3 text-sm text-cyan-100">
                  {message.text}
                </div>
              );
            }

            if (message.role === "error") {
              return (
                <div key={index} className="max-w-xl rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
                  {message.text}
                </div>
              );
            }

            return (
              <GlassCard key={index} glow="none" interactive={false} padding="p-4" className="max-w-2xl rounded-tl-sm">
                <p className="text-sm leading-6 text-slate-100">{message.text}</p>

                {message.refused ? (
                  <StatusPill tone="neutral" className="mt-3">
                    No matching data — refused rather than guessing
                  </StatusPill>
                ) : null}

                {message.citations.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {message.citations.map((citation) => (
                      <Link
                        key={citation.href + citation.label}
                        href={citation.href}
                        className="rounded-full border border-slate-700 px-3 py-1 text-xs font-medium text-cyan-300 hover:border-cyan-500/40 hover:bg-slate-800"
                      >
                        {citation.label}
                      </Link>
                    ))}
                  </div>
                ) : null}

                {message.suggestedActions.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {message.suggestedActions.map((action) => (
                      <Link
                        key={action.href + action.label}
                        href={action.href}
                        className="rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                      >
                        {action.label}
                      </Link>
                    ))}
                  </div>
                ) : null}

                <p className="mt-3 text-xs uppercase tracking-[0.2em] text-slate-600">
                  {message.provider === "anthropic" ? "Anthropic API" : "Local deterministic"}
                </p>
              </GlassCard>
            );
          })}

          {isPending ? (
            <p className="text-sm text-slate-500">Thinking...</p>
          ) : null}
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            ask(question);
          }}
          className="mt-4 flex flex-col gap-2 sm:flex-row"
        >
          <input
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="Ask about readiness, today's priorities, vendors, or walkthrough-ready units..."
            className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-cyan-500"
          />
          <button
            type="submit"
            disabled={isPending || !question.trim()}
            className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? "Asking..." : "Ask"}
          </button>
        </form>
      </MotionSection>
    </div>
  );
}
