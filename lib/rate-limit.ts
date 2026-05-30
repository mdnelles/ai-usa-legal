import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

export type RateLimitKind = "search" | "ai";

export interface RateLimitResult {
  allowed: boolean;
  retryAfter: number;
}

interface WindowBucket {
  timestamps: number[];
}

interface IntervalBucket {
  lastAt: number;
}

const windowBuckets = new Map<string, WindowBucket>();
const intervalBuckets = new Map<string, IntervalBucket>();

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export const SEARCH_MIN_INTERVAL_SEC = envInt("RATE_LIMIT_SEARCH_SECONDS", 30);
export const AI_MAX_PER_MINUTE = envInt("RATE_LIMIT_AI_PER_MINUTE", 30);

function pruneWindowBucket(bucket: WindowBucket, now: number, windowMs: number) {
  bucket.timestamps = bucket.timestamps.filter((t) => now - t < windowMs);
}

function pruneStaleEntries(now: number, maxIdleMs: number) {
  for (const [key, bucket] of windowBuckets.entries()) {
    pruneWindowBucket(bucket, now, maxIdleMs);
    if (bucket.timestamps.length === 0) windowBuckets.delete(key);
  }
  for (const [key, bucket] of intervalBuckets.entries()) {
    if (now - bucket.lastAt > maxIdleMs) intervalBuckets.delete(key);
  }
}

/** Extract client IP, honoring common proxy headers (Cloudflare, nginx, etc.). */
export function getClientIp(req: NextRequest): string {
  const cf = req.headers.get("cf-connecting-ip");
  if (cf) return cf.trim();

  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();

  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";

  return "unknown";
}

export function searchRateLimitKey(req: NextRequest): string {
  return `search:${getClientIp(req)}`;
}

export function aiRateLimitKey(req: NextRequest): string {
  return `ai:${getClientIp(req)}`;
}

/** Check whether a CourtListener-backed call is allowed (does not consume quota). */
export function peekSearchRateLimit(clientKey: string): RateLimitResult {
  const now = Date.now();
  pruneStaleEntries(now, 5 * 60 * 1000);

  const intervalMs = SEARCH_MIN_INTERVAL_SEC * 1000;
  const bucket = intervalBuckets.get(clientKey);
  if (!bucket) return { allowed: true, retryAfter: 0 };

  const elapsed = now - bucket.lastAt;
  if (elapsed >= intervalMs) {
    // Interval fully elapsed — wipe the slate so the next search starts fresh.
    intervalBuckets.delete(clientKey);
    return { allowed: true, retryAfter: 0 };
  }

  const retryAfter = Math.max(1, Math.ceil((intervalMs - elapsed) / 1000));
  return { allowed: false, retryAfter };
}

/** Record a successful CourtListener-backed call. Only successful responses should commit. */
export function commitSearchRateLimit(clientKey: string): void {
  intervalBuckets.set(clientKey, { lastAt: Date.now() });
}

/** @deprecated Use peekSearchRateLimit — kept for tests. */
export function checkSearchRateLimit(clientKey: string): RateLimitResult {
  const peek = peekSearchRateLimit(clientKey);
  if (peek.allowed) commitSearchRateLimit(clientKey);
  return peek;
}

/** Check whether an AI / voice call is allowed (does not consume quota). */
export function peekAiRateLimit(clientKey: string): RateLimitResult {
  const now = Date.now();
  const windowMs = 60_000;
  pruneStaleEntries(now, 5 * 60 * 1000);

  let bucket = windowBuckets.get(clientKey);
  if (!bucket) return { allowed: true, retryAfter: 0 };

  pruneWindowBucket(bucket, now, windowMs);
  if (bucket.timestamps.length === 0) {
    windowBuckets.delete(clientKey);
    return { allowed: true, retryAfter: 0 };
  }

  if (bucket.timestamps.length >= AI_MAX_PER_MINUTE) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfter = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    return { allowed: false, retryAfter };
  }

  return { allowed: true, retryAfter: 0 };
}

/** Record a successful AI / voice call. */
export function commitAiRateLimit(clientKey: string): void {
  const now = Date.now();
  const windowMs = 60_000;
  let bucket = windowBuckets.get(clientKey);
  if (!bucket) {
    bucket = { timestamps: [] };
    windowBuckets.set(clientKey, bucket);
  }
  pruneWindowBucket(bucket, now, windowMs);
  bucket.timestamps.push(now);
}

/** @deprecated Use peekAiRateLimit — kept for tests. */
export function checkAiRateLimit(clientKey: string): RateLimitResult {
  const peek = peekAiRateLimit(clientKey);
  if (peek.allowed) commitAiRateLimit(clientKey);
  return peek;
}

export function rateLimitMessage(retryAfter: number, kind: RateLimitKind): string {
  const unit = retryAfter === 1 ? "second" : "seconds";
  if (kind === "ai") {
    return `Please wait ${retryAfter} more ${unit} before your next voice query.`;
  }
  return `Please wait ${retryAfter} more ${unit} before your next search.`;
}

export function rateLimitResponse(retryAfter: number, kind: RateLimitKind): NextResponse {
  const message = rateLimitMessage(retryAfter, kind);
  return NextResponse.json(
    {
      error: "rate_limit_exceeded",
      retryAfter,
      message,
    },
    {
      status: 429,
      headers: { "Retry-After": String(retryAfter) },
    }
  );
}

export function enforceSearchRateLimit(req: NextRequest): NextResponse | null {
  if (process.env.RATE_LIMIT_DISABLED === "true") return null;
  const result = peekSearchRateLimit(searchRateLimitKey(req));
  if (!result.allowed) return rateLimitResponse(result.retryAfter, "search");
  return null;
}

export function enforceAiRateLimit(req: NextRequest): NextResponse | null {
  if (process.env.RATE_LIMIT_DISABLED === "true") return null;
  const result = peekAiRateLimit(aiRateLimitKey(req));
  if (!result.allowed) return rateLimitResponse(result.retryAfter, "ai");
  return null;
}

/** Visible to tests so limits can be reset between cases. */
export function resetRateLimitStore() {
  windowBuckets.clear();
  intervalBuckets.clear();
}
