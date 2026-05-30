import type { Lang } from "./i18n";
import { translations } from "./i18n";

export interface RateLimitPayload {
  error?: string;
  retryAfter?: number;
  message?: string;
}

export function formatRateLimitMessage(template: string, seconds: number): string {
  return template.replace("{seconds}", String(seconds));
}

export async function readRateLimitPayload(res: Response): Promise<RateLimitPayload | null> {
  if (res.status !== 429) return null;
  try {
    return (await res.json()) as RateLimitPayload;
  } catch {
    return { retryAfter: 10 };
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
  const seconds = payload.retryAfter ?? 10;
  return payload.message ?? rateLimitUserMessage(lang, kind, seconds);
}
