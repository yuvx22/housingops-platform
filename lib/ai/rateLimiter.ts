// Simple in-memory, per-process rate limiter shared by every AI-backed
// server action (notes drafting, issue/task suggestions, supervisor chat).
// Good enough to stop a flaky client or runaway retry loop from hammering
// an AI provider; not a substitute for infra-level rate limiting if this
// app is ever deployed behind multiple server instances.
export function createRateLimiter(windowMs: number, maxCalls: number) {
  const callTimestampsByUser = new Map<string, number[]>();

  return function isRateLimited(userId: string): boolean {
    const now = Date.now();
    const recent = (callTimestampsByUser.get(userId) ?? []).filter(
      (timestamp) => now - timestamp < windowMs,
    );
    recent.push(now);
    callTimestampsByUser.set(userId, recent);
    return recent.length > maxCalls;
  };
}
