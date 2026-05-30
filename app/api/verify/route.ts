import { NextRequest, NextResponse } from "next/server";
import { SignJWT } from "jose";

const SECRET = new TextEncoder().encode(
  process.env.TURNSTILE_SECRET_KEY ?? "fallback-dev-secret"
);

const COOKIE_NAME = "cf_verified";
const COOKIE_MAX_AGE = 60 * 60 * 8; // 8 hours

export async function POST(req: NextRequest) {
  const { token } = await req.json() as { token: string };

  if (!token) {
    return NextResponse.json({ error: "No token provided" }, { status: 400 });
  }

  // Verify with Cloudflare Turnstile
  const form = new FormData();
  form.append("secret", process.env.TURNSTILE_SECRET_KEY ?? "");
  form.append("response", token);
  form.append("remoteip", req.headers.get("x-forwarded-for") ?? "");

  const cfRes = await fetch(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    { method: "POST", body: form }
  );
  const cfData = await cfRes.json() as { success: boolean; "error-codes"?: string[] };

  if (!cfData.success) {
    return NextResponse.json(
      { error: "Verification failed", codes: cfData["error-codes"] },
      { status: 403 }
    );
  }

  // Issue a signed JWT stored in an httpOnly cookie
  const jwt = await new SignJWT({ verified: true })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(SECRET);

  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE_NAME, jwt, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: COOKIE_MAX_AGE,
    path: "/",
  });
  return res;
}
