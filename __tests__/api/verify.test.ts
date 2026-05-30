/** @jest-environment node */
import { NextRequest } from "next/server";

process.env.TURNSTILE_SECRET_KEY = "test-turnstile-secret";

jest.mock("jose", () => ({
  SignJWT: jest.fn().mockImplementation(() => ({
    setProtectedHeader: jest.fn().mockReturnThis(),
    setIssuedAt: jest.fn().mockReturnThis(),
    setExpirationTime: jest.fn().mockReturnThis(),
    sign: jest.fn().mockResolvedValue("mock-jwt-token"),
  })),
}));

import { POST } from "@/app/api/verify/route";

function makeRequest(body: unknown, headers?: Record<string, string>) {
  return new NextRequest("http://localhost/api/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

describe("POST /api/verify", () => {
  afterEach(() => jest.restoreAllMocks());

  it("returns 400 when token is missing", async () => {
    const res = await POST(makeRequest({}));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe("No token provided");
  });

  it("returns 403 when Turnstile verification fails", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      json: () => Promise.resolve({ success: false, "error-codes": ["invalid-input-response"] }),
    });

    const res = await POST(makeRequest({ token: "bad-token" }));
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toBe("Verification failed");
    expect(body.codes).toContain("invalid-input-response");
  });

  it("sets verification cookie on success", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      json: () => Promise.resolve({ success: true }),
    });

    const res = await POST(
      makeRequest({ token: "good-token" }, { "x-forwarded-for": "203.0.113.1" })
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);

    const cookie = res.cookies.get("cf_verified");
    expect(cookie?.value).toBeTruthy();
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.path).toBe("/");
  });
});
