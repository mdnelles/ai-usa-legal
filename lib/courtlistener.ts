import type { SearchParams, SearchResult, Court, Audio } from "./types";

const BASE = "https://www.courtlistener.com/api/rest/v4";
const SEARCH_TIMEOUT_MS = 45_000;

function authHeaders() {
  const token = process.env.COURTLISTENER_API_TOKEN;
  if (!token) throw new Error("COURTLISTENER_API_TOKEN is not set");
  return { Authorization: `Token ${token}` };
}

async function courtListenerErrorMessage(res: Response): Promise<string> {
  try {
    const body = (await res.clone().json()) as { detail?: string };
    if (body.detail) return body.detail;
  } catch {
    // non-JSON body
  }
  return `CourtListener request failed: ${res.status}`;
}

/** Daily quota 429s should not be retried — wait hours, not seconds. */
function isExtendedThrottle(res: Response, detail: string | null): boolean {
  if (detail?.includes("/day")) return true;
  const retryAfter = Number(res.headers.get("Retry-After") ?? 0);
  return retryAfter > 60;
}

async function readThrottleDetail(res: Response): Promise<string | null> {
  try {
    const body = (await res.clone().json()) as { detail?: string };
    return body.detail ?? null;
  } catch {
    return null;
  }
}

async function fetchWithRetry(
  url: string,
  options: Parameters<typeof fetch>[1] & { next?: { revalidate: number } },
  retries = 3,
  timeoutMs?: number
): Promise<Response> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetchWithOptionalTimeout(url, options, timeoutMs);
    if (res.status !== 429) return res;

    const detail = await readThrottleDetail(res);
    if (isExtendedThrottle(res, detail)) return res;

    if (attempt < retries) {
      const retryAfter = Number(res.headers.get("Retry-After") ?? 2) || 2;
      await new Promise((r) => setTimeout(r, retryAfter * 1000));
    } else {
      return res;
    }
  }
  throw new Error("Unreachable");
}

async function fetchWithOptionalTimeout(
  url: string,
  options: Parameters<typeof fetch>[1],
  timeoutMs?: number
): Promise<Response> {
  if (!timeoutMs) return fetch(url, options);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(
        "CourtListener search timed out — try a narrower query or try again in a moment."
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

// ── Search ────────────────────────────────────────────────────────────────────

export async function searchOpinions(params: SearchParams): Promise<SearchResult> {
  const qs = buildSearchQS({ ...params, type: params.type ?? "o" });
  const res = await fetchWithRetry(
    `${BASE}/search/?${qs}`,
    {
      headers: authHeaders(),
      cache: "no-store",
    },
    3,
    SEARCH_TIMEOUT_MS
  );
  if (res.status === 429) throw new Error(await courtListenerErrorMessage(res));
  if (!res.ok) throw new Error(`CourtListener search failed: ${res.status}`);
  return res.json();
}

export async function searchAudio(params: SearchParams): Promise<SearchResult> {
  const qs = buildSearchQS({ ...params, type: "oa" });
  const res = await fetchWithRetry(
    `${BASE}/search/?${qs}`,
    {
      headers: authHeaders(),
      cache: "no-store",
    },
    3,
    SEARCH_TIMEOUT_MS
  );
  if (res.status === 429) throw new Error(await courtListenerErrorMessage(res));
  if (!res.ok) throw new Error(`CourtListener audio search failed: ${res.status}`);
  return res.json();
}

// ── Courts ────────────────────────────────────────────────────────────────────

const COURTS_CACHE_MS = 24 * 60 * 60 * 1000;
let courtsCache: { data: Court[]; expiresAt: number } | null = null;

export async function getCourts(): Promise<Court[]> {
  const now = Date.now();
  if (courtsCache && courtsCache.expiresAt > now) {
    return courtsCache.data;
  }

  const res = await fetch(`${BASE}/courts/?in_use=true&order_by=position`, {
    headers: authHeaders(),
    next: { revalidate: 3600 },
  });
  if (res.status === 429) throw new Error(await courtListenerErrorMessage(res));
  if (!res.ok) throw new Error(`Failed to fetch courts: ${res.status}`);
  const data = await res.json();
  let results: Court[] = data.results;
  let next: string | null = data.next;
  while (next) {
    const r = await fetch(next, { headers: authHeaders(), next: { revalidate: 3600 } });
    if (r.status === 429) throw new Error(await courtListenerErrorMessage(r));
    if (!r.ok) throw new Error(`Failed to fetch courts: ${r.status}`);
    const d = await r.json();
    results = results.concat(d.results);
    next = d.next;
  }

  courtsCache = { data: results, expiresAt: now + COURTS_CACHE_MS };
  return results;
}

// ── Audio detail ─────────────────────────────────────────────────────────────

export async function getAudio(id: number): Promise<Audio> {
  const res = await fetch(`${BASE}/audio/${id}/`, {
    headers: authHeaders(),
    next: { revalidate: 300 },
  });
  if (!res.ok) throw new Error(`Failed to fetch audio ${id}: ${res.status}`);
  return res.json();
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function buildSearchQS(params: SearchParams): string {
  const p = new URLSearchParams();

  const append = (k: string, v: string | undefined) => {
    if (v !== undefined && v !== "") p.append(k, v);
  };

  append("type", params.type);
  append("q", params.q);
  append("case_name", params.case_name);
  append("citation", params.citation);
  append("docket_number", params.docket_number);
  append("judge", params.judge);
  append("court", params.court);
  append("filed_after", params.filed_after);
  append("filed_before", params.filed_before);
  append("argued_after", params.argued_after);
  append("argued_before", params.argued_before);
  append("neutral_cite", params.neutral_cite);
  append("order_by", params.order_by);
  append("cursor", params.cursor);
  if (params.page_size) p.append("page_size", String(params.page_size));

  const statMap: Record<string, keyof SearchParams> = {
    stat_Published: "stat_Published",
    stat_Unpublished: "stat_Unpublished",
    stat_Errata: "stat_Errata",
    stat_Separate: "stat_Separate",
    "stat_In-chambers": "stat_In_chambers",
    "stat_Relating-to": "stat_Relating_to",
    stat_Unknown: "stat_Unknown",
  };
  for (const [apiKey, paramKey] of Object.entries(statMap)) {
    if (params[paramKey as keyof SearchParams] === true) p.append(apiKey, "on");
  }

  return p.toString();
}
