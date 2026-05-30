import { NextRequest, NextResponse } from "next/server";
import { searchOpinions, searchAudio } from "@/lib/courtlistener";
import { commitSearchRateLimit, enforceSearchRateLimit, searchRateLimitKey } from "@/lib/rate-limit";
import type { SearchParams, SearchType } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const limited = enforceSearchRateLimit(req);
  if (limited) return limited;

  const sp = req.nextUrl.searchParams;

  const type = (sp.get("type") ?? "o") as SearchType;

  const params: SearchParams = {
    type,
    q: sp.get("q") ?? undefined,
    case_name: sp.get("case_name") ?? undefined,
    citation: sp.get("citation") ?? undefined,
    docket_number: sp.get("docket_number") ?? undefined,
    court: sp.get("court") ?? undefined,
    judge: sp.get("judge") ?? undefined,
    filed_after: sp.get("filed_after") ?? undefined,
    filed_before: sp.get("filed_before") ?? undefined,
    argued_after: sp.get("argued_after") ?? undefined,
    argued_before: sp.get("argued_before") ?? undefined,
    neutral_cite: sp.get("neutral_cite") ?? undefined,
    order_by: (sp.get("order_by") as SearchParams["order_by"]) ?? undefined,
    cursor: sp.get("cursor") ?? undefined,
    page_size: Math.min(sp.get("page_size") ? Number(sp.get("page_size")) : 10, 10),
    stat_Published: sp.get("stat_Published") === "on" ? true : undefined,
    stat_Unpublished: sp.get("stat_Unpublished") === "on" ? true : undefined,
    stat_Errata: sp.get("stat_Errata") === "on" ? true : undefined,
    stat_Separate: sp.get("stat_Separate") === "on" ? true : undefined,
    stat_In_chambers: sp.get("stat_In_chambers") === "on" ? true : undefined,
    stat_Relating_to: sp.get("stat_Relating_to") === "on" ? true : undefined,
    stat_Unknown: sp.get("stat_Unknown") === "on" ? true : undefined,
  };

  try {
    const data = type === "oa"
      ? await searchAudio(params)
      : await searchOpinions(params);
    commitSearchRateLimit(searchRateLimitKey(req));
    return NextResponse.json(data);
  } catch (err) {
    console.error(err);
    const message = err instanceof Error ? err.message : "Search failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
