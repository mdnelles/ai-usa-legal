import type { Lang } from "./i18n";
import { translations } from "./i18n";

export interface RateLimitPayload {
  error?: string;
  retryAfter?: number;
  message?: string;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function formatRateLimitMessage(template: string, seconds: number): string {
  return template.replace("{seconds}", String(seconds));
}

export async function readRateLimitPayload(res: Response): Promise<RateLimitPayload | null> {
  if (res.status !== 429) return null;
  try {
    return (await res.json()) as RateLimitPayload;
  } catch {
    return { retryAfter: 30 };
  }
}

export function rateLimitUserMessage(
  lang: Lang,
  kind: "search" | "ai",
  retryAfter: number
): string {
  const template =
    kind === "ai"
      ? translations[lang].rateLimitVoice
      : translations[lang].rateLimitSearch;
  return formatRateLimitMessage(template, retryAfter);
}

export async function getRateLimitErrorMessage(
  res: Response,
  lang: Lang,
  kind: "search" | "ai"
): Promise<string | null> {
  const payload = await readRateLimitPayload(res);
  if (!payload) return null;
  const seconds = payload.retryAfter ?? 30;
  return payload.message ?? rateLimitUserMessage(lang, kind, seconds);
}

const MAX_RATE_LIMIT_RETRIES = 10;

/**
 * Fetch with automatic wait-and-retry on 429. Waits out the server-provided
 * cooldown (with a live countdown), then retries so the user gets results
 * without clicking search again.
 */
export async function fetchWithRateLimitRetry(
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  lang: Lang,
  kind: "search" | "ai",
  onCountdown?: (secondsRemaining: number) => void
): Promise<Response> {
  for (let attempt = 0; attempt < MAX_RATE_LIMIT_RETRIES; attempt++) {
    const res = await fetch(input, init);
    if (res.status !== 429) return res;

    const payload = await readRateLimitPayload(res);
    const waitSec = Math.max(1, payload?.retryAfter ?? 30);

    for (let remaining = waitSec; remaining >= 1; remaining--) {
      onCountdown?.(remaining);
      await sleep(1000);
    }
  }

  return fetch(input, init);
}
