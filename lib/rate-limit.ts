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

export const SEARCH_MIN_INTERVAL_SEC = envInt("RATE_LIMIT_SEARCH_SECONDS", 10);
export const AI_MAX_PER_MINUTE = envInt("RATE_LIMIT_AI_PER_MINUTE", 10);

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

/** Minimum seconds between CourtListener-backed API calls for one client. */
export function checkSearchRateLimit(clientKey: string): RateLimitResult {
  const now = Date.now();
  pruneStaleEntries(now, 5 * 60 * 1000);

  const intervalMs = SEARCH_MIN_INTERVAL_SEC * 1000;
  const bucket = intervalBuckets.get(clientKey);
  if (bucket && now - bucket.lastAt < intervalMs) {
    const retryAfter = Math.max(1, Math.ceil((intervalMs - (now - bucket.lastAt)) / 1000));
    return { allowed: false, retryAfter };
  }

  intervalBuckets.set(clientKey, { lastAt: now });
  return { allowed: true, retryAfter: 0 };
}

/** Max AI / voice requests per rolling minute for one client. */
export function checkAiRateLimit(clientKey: string): RateLimitResult {
  const now = Date.now();
  const windowMs = 60_000;
  pruneStaleEntries(now, 5 * 60 * 1000);

  let bucket = windowBuckets.get(clientKey);
  if (!bucket) {
    bucket = { timestamps: [] };
    windowBuckets.set(clientKey, bucket);
  }

  pruneWindowBucket(bucket, now, windowMs);

  if (bucket.timestamps.length >= AI_MAX_PER_MINUTE) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfter = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    return { allowed: false, retryAfter };
  }

  bucket.timestamps.push(now);
  return { allowed: true, retryAfter: 0 };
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
  const ip = getClientIp(req);
  const result = checkSearchRateLimit(`search:${ip}`);
  if (!result.allowed) return rateLimitResponse(result.retryAfter, "search");
  return null;
}

export function enforceAiRateLimit(req: NextRequest): NextResponse | null {
  if (process.env.RATE_LIMIT_DISABLED === "true") return null;
  const ip = getClientIp(req);
  const result = checkAiRateLimit(`ai:${ip}`);
  if (!result.allowed) return rateLimitResponse(result.retryAfter, "ai");
  return null;
}

/** Visible to tests so limits can be reset between cases. */
export function resetRateLimitStore() {
  windowBuckets.clear();
  intervalBuckets.clear();
}
