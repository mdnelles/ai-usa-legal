import { NextResponse } from "next/server";
import { getCourts } from "@/lib/courtlistener";

export async function GET() {
  try {
    const courts = await getCourts();
    return NextResponse.json(courts);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to fetch courts" }, { status: 500 });
  }
}
