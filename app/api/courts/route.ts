import { NextResponse } from "next/server";
import { getCourts } from "@/lib/courtlistener";

export async function GET() {
  try {
    const courts = await getCourts();
    return NextResponse.json(courts);
  } catch (err) {
    console.error(err);
    const message = err instanceof Error ? err.message : "Failed to fetch courts";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
