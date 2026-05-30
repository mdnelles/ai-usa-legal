/** @jest-environment node */
import { NextRequest } from "next/server";
import {
  checkAiRateLimit,
  checkSearchRateLimit,
  commitAiRateLimit,
  commitSearchRateLimit,
  enforceAiRateLimit,
  enforceSearchRateLimit,
  getClientIp,
  peekAiRateLimit,
  peekSearchRateLimit,
  rateLimitMessage,
  resetRateLimitStore,
  SEARCH_MIN_INTERVAL_SEC,
  AI_MAX_PER_MINUTE,
} from "@/lib/rate-limit";

function makeRequest(headers: Record<string, string> = {}): NextRequest {
  return new NextRequest("http://localhost/api/search", { headers });
}

describe("rate-limit", () => {
  beforeEach(() => {
    delete process.env.RATE_LIMIT_DISABLED;
    resetRateLimitStore();
  });

  afterEach(() => {
    process.env.RATE_LIMIT_DISABLED = "true";
    resetRateLimitStore();
  });

  it("reads Cloudflare client IP header", () => {
    const req = makeRequest({ "cf-connecting-ip": "203.0.113.10" });
    expect(getClientIp(req)).toBe("203.0.113.10");
  });

  it("allows the first search request", () => {
    expect(peekSearchRateLimit("search:1.2.3.4").allowed).toBe(true);
  });

  it("blocks a second search request inside the interval after commit", () => {
    const key = "search:1.2.3.4";
    expect(peekSearchRateLimit(key).allowed).toBe(true);
    commitSearchRateLimit(key);
    const second = peekSearchRateLimit(key);
    expect(second.allowed).toBe(false);
    expect(second.retryAfter).toBeGreaterThan(0);
    expect(second.retryAfter).toBeLessThanOrEqual(SEARCH_MIN_INTERVAL_SEC);
  });

  it("does not consume search quota on peek alone", () => {
    const key = "search:1.2.3.4";
    expect(peekSearchRateLimit(key).allowed).toBe(true);
    expect(peekSearchRateLimit(key).allowed).toBe(true);
  });

  it("wipes the search slate after the interval elapses", () => {
    const key = "search:1.2.3.4";
    commitSearchRateLimit(key);
    jest.spyOn(Date, "now").mockReturnValue(Date.now() + SEARCH_MIN_INTERVAL_SEC * 1000);
    expect(peekSearchRateLimit(key).allowed).toBe(true);
    expect(checkSearchRateLimit(key).allowed).toBe(true);
    jest.restoreAllMocks();
  });

  it("allows search again after the interval elapses", () => {
    const key = "search:1.2.3.4";
    checkSearchRateLimit(key);
    jest.spyOn(Date, "now").mockReturnValue(Date.now() + SEARCH_MIN_INTERVAL_SEC * 1000);
    expect(checkSearchRateLimit(key).allowed).toBe(true);
    jest.restoreAllMocks();
  });

  it("limits AI requests to the configured per-minute maximum", () => {
    const key = "ai:1.2.3.4";
    for (let i = 0; i < AI_MAX_PER_MINUTE; i++) {
      expect(peekAiRateLimit(key).allowed).toBe(true);
      commitAiRateLimit(key);
    }
    const blocked = peekAiRateLimit(key);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfter).toBeGreaterThan(0);
  });

  it("returns a friendly search message with remaining seconds", () => {
    expect(rateLimitMessage(6, "search")).toBe(
      "Please wait 6 more seconds before your next search."
    );
  });

  it("returns a friendly voice message with remaining seconds", () => {
    expect(rateLimitMessage(1, "ai")).toBe(
      "Please wait 1 more second before your next voice query."
    );
  });

  it("enforceSearchRateLimit returns 429 only after a successful commit", async () => {
    const req = makeRequest({ "x-forwarded-for": "198.51.100.4" });
    expect(enforceSearchRateLimit(req)).toBeNull();
    expect(enforceSearchRateLimit(req)).toBeNull();
    commitSearchRateLimit("search:198.51.100.4");
    const blocked = enforceSearchRateLimit(req);
    expect(blocked?.status).toBe(429);
    const body = await blocked!.json();
    expect(body.error).toBe("rate_limit_exceeded");
    expect(body.retryAfter).toBeGreaterThan(0);
    expect(body.message).toMatch(/before your next search/i);
  });

  it("enforceAiRateLimit returns 429 response when blocked", async () => {
    const req = makeRequest({ "x-forwarded-for": "198.51.100.5" });
    for (let i = 0; i < AI_MAX_PER_MINUTE; i++) {
      expect(enforceAiRateLimit(req)).toBeNull();
      commitAiRateLimit("ai:198.51.100.5");
    }
    const blocked = enforceAiRateLimit(req);
    expect(blocked?.status).toBe(429);
    const body = await blocked!.json();
    expect(body.message).toMatch(/before your next voice query/i);
  });
});
