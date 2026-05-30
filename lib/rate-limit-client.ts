import type { Lang } from "./i18n";
import { translations } from "./i18n";

export interface RateLimitPayload {
  error?: string;
  retryAfter?: number;
  message?: string;
}

export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }

    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true }
    );
  });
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
  onCountdown?: (secondsRemaining: number) => void,
  signal?: AbortSignal
): Promise<Response> {
  const abortSignal = signal ?? init?.signal ?? undefined;
  const requestInit = abortSignal ? { ...init, signal: abortSignal } : init;

  for (let attempt = 0; attempt < MAX_RATE_LIMIT_RETRIES; attempt++) {
    if (abortSignal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }

    const res = await fetch(input, requestInit);
    if (res.status !== 429) return res;

    const payload = await readRateLimitPayload(res);
    const waitSec = Math.max(1, payload?.retryAfter ?? 30);

    for (let remaining = waitSec; remaining >= 1; remaining--) {
      if (abortSignal?.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }
      onCountdown?.(remaining);
      await sleep(1000, abortSignal);
    }
  }

  return fetch(input, requestInit);
}
