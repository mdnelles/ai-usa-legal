import { NextRequest, NextResponse } from "next/server";
import { commitSearchRateLimit, enforceSearchRateLimit, searchRateLimitKey } from "@/lib/rate-limit";

const BASE = "https://www.courtlistener.com/api/rest/v4";

function authHeaders() {
  return { Authorization: `Token ${process.env.COURTLISTENER_API_TOKEN}` };
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const limited = enforceSearchRateLimit(req);
  if (limited) return limited;

  const { id } = await params;
  const [clusterRes, opinionsRes] = await Promise.all([
    fetch(`${BASE}/clusters/${id}/`, { headers: authHeaders(), next: { revalidate: 300 } }),
    fetch(`${BASE}/opinions/?cluster=${id}&fields=id,type,author_str,per_curiam,plain_text,html_with_citations,html,page_count,download_url,extracted_by_ocr`, {
      headers: authHeaders(),
      next: { revalidate: 300 },
    }),
  ]);

  if (!clusterRes.ok) {
    return NextResponse.json({ error: "Cluster not found" }, { status: clusterRes.status });
  }

  const cluster = await clusterRes.json();
  const opinions = opinionsRes.ok ? await opinionsRes.json() : { results: [] };

  commitSearchRateLimit(searchRateLimitKey(req));
  return NextResponse.json({ cluster, opinions: opinions.results });
}
