import type { AiNotesProvider } from "@/lib/ai/types";

// Wraps a real AiNotesProvider (LocalDeterministicProvider or
// AnthropicNotesProvider -- see lib/ai/index.ts) so the eval runner can
// capture latency/tokens/cost without changing either provider's public
// interface. For the local provider this is trivially zero-cost. For the
// Anthropic provider this mirrors the same monkey-patch technique
// scripts/verify-anthropic.ts already uses to observe real SDK usage.

export type InstrumentedCall<T> = {
  value: T;
  latencyMs: number;
  tokens: { input: number; output: number };
  model?: string;
  estimatedCostUsd: number;
};

// Pricing must be kept in sync with scripts/verify-anthropic.ts's PRICING
// table (last verified in docs/ai/ANTHROPIC_VERIFICATION.md, 2026-08-21).
// Claude Opus 4.8: $5.00 / MTok input, $25.00 / MTok output.
const PRICING: Record<string, { inputPerMTok: number; outputPerMTok: number }> = {
  "claude-opus-4-8": { inputPerMTok: 5, outputPerMTok: 25 },
};

function estimateCost(model: string | undefined, inputTokens: number, outputTokens: number): number {
  if (!model) return 0;
  const rate = PRICING[model];
  if (!rate) return 0;
  return (inputTokens / 1_000_000) * rate.inputPerMTok + (outputTokens / 1_000_000) * rate.outputPerMTok;
}

type CapturedUsage = { model: string; inputTokens: number; outputTokens: number };

export class InstrumentedProvider {
  readonly id: AiNotesProvider["id"];
  private readonly provider: AiNotesProvider;
  // Append-only log rather than a single "last call" field: reading via
  // .at(-1) after an await avoids a TypeScript control-flow narrowing trap
  // where a synchronous `this.field = undefined` reset right before an
  // `await` gets treated as still true afterward, since the reassignment
  // happens inside a different method's closure this function's flow
  // analysis can't see.
  private readonly capturedCalls: CapturedUsage[] = [];

  constructor(provider: AiNotesProvider) {
    this.provider = provider;
    this.id = provider.id;

    if (provider.id === "anthropic") {
      this.instrumentAnthropicClient(provider);
    }
  }

  // Only ever touches the Anthropic SDK client's `messages.create` -- the
  // exact same instrumentation point scripts/verify-anthropic.ts uses -- and
  // never on the local deterministic provider, which has no SDK client.
  private instrumentAnthropicClient(provider: AiNotesProvider) {
    const internal = provider as unknown as {
      client: { messages: { create: (...args: unknown[]) => Promise<unknown> } };
    };
    const originalCreate = internal.client.messages.create.bind(internal.client.messages);
    internal.client.messages.create = async (...args: unknown[]) => {
      const response = (await originalCreate(...args)) as {
        model: string;
        usage: { input_tokens: number; output_tokens: number };
      };
      this.capturedCalls.push({
        model: response.model,
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
      });
      return response;
    };
  }

  private async run<T>(fn: () => Promise<T>): Promise<InstrumentedCall<T>> {
    const callsBefore = this.capturedCalls.length;
    const start = Date.now();
    const value = await fn();
    const latencyMs = Date.now() - start;
    const captured = this.capturedCalls.length > callsBefore ? this.capturedCalls.at(-1) : undefined;
    const tokens = captured ? { input: captured.inputTokens, output: captured.outputTokens } : { input: 0, output: 0 };
    const estimatedCostUsd = captured ? estimateCost(captured.model, captured.inputTokens, captured.outputTokens) : 0;

    return { value, latencyMs, tokens, model: captured?.model, estimatedCostUsd };
  }

  draftInspectionItems(...args: Parameters<AiNotesProvider["draftInspectionItems"]>) {
    return this.run(() => this.provider.draftInspectionItems(...args));
  }

  suggestIssueTask(...args: Parameters<AiNotesProvider["suggestIssueTask"]>) {
    return this.run(() => this.provider.suggestIssueTask(...args));
  }

  answerOperationalQuestion(...args: Parameters<AiNotesProvider["answerOperationalQuestion"]>) {
    return this.run(() => this.provider.answerOperationalQuestion(...args));
  }
}
