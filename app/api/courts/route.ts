import { NextRequest, NextResponse } from "next/server";
import { getCourts } from "@/lib/courtlistener";
import { enforceSearchRateLimit } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  const limited = enforceSearchRateLimit(req);
  if (limited) return limited;

  try {
    const courts = await getCourts();
    return NextResponse.json(courts);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to fetch courts" }, { status: 500 });
  }
}
