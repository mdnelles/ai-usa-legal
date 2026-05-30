/**
 * Tests for courtlistener.ts
 * We test the exported search functions by mocking global fetch.
 */

const MOCK_TOKEN = "test-token-123";

// Set env before importing the module
process.env.COURTLISTENER_API_TOKEN = MOCK_TOKEN;

import { searchOpinions, searchAudio, getCourts, getAudio } from "@/lib/courtlistener";
import type { SearchResult, Court } from "@/lib/types";

const mockResult: SearchResult = {
  count: "https://example.com/count",
  next: null,
  previous: null,
  results: [],
};

function mockFetch(data: unknown, status = 200) {
  return jest.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => null },
    json: () => Promise.resolve(data),
  });
}

describe("searchOpinions", () => {
  afterEach(() => jest.restoreAllMocks());

  it("calls the correct endpoint with auth header", async () => {
    global.fetch = mockFetch(mockResult);
    await searchOpinions({ type: "o", q: "wire fraud" });

    const [url, opts] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).toContain("/search/");
    expect(url).toContain("type=o");
    expect(url).toContain("q=wire+fraud");
    expect((opts as RequestInit).headers).toMatchObject({
      Authorization: `Token ${MOCK_TOKEN}`,
    });
  });

  it("includes court param when provided", async () => {
    global.fetch = mockFetch(mockResult);
    await searchOpinions({ type: "o", court: "scotus" });
    const [url] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).toContain("court=scotus");
  });

  it("omits empty/undefined params", async () => {
    global.fetch = mockFetch(mockResult);
    await searchOpinions({ type: "o", q: "", judge: undefined });
    const [url] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).not.toContain("q=");
    expect(url).not.toContain("judge=");
  });

  it("includes stat flags when true", async () => {
    global.fetch = mockFetch(mockResult);
    await searchOpinions({ type: "o", stat_Published: true, stat_Unpublished: true });
    const [url] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).toContain("stat_Published=on");
    expect(url).toContain("stat_Unpublished=on");
  });

  it("includes page_size when provided", async () => {
    global.fetch = mockFetch(mockResult);
    await searchOpinions({ type: "o", page_size: 5 });
    const [url] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).toContain("page_size=5");
  });

  it("throws a friendly message on 429 after retries", async () => {
    const payload = {
      detail: "Request was throttled. Rate limit exceeded: 125/day.",
    };
    const response = {
      ok: false,
      status: 429,
      headers: { get: () => "0" },
      json: () => Promise.resolve(payload),
      clone() {
        return this;
      },
    };
    global.fetch = jest.fn().mockResolvedValue(response);

    await expect(searchOpinions({ type: "o" })).rejects.toThrow(/125\/day/);
  });

  it("throws on non-200 non-429 error", async () => {
    global.fetch = mockFetch({}, 500);
    await expect(searchOpinions({ type: "o" })).rejects.toThrow(
      /CourtListener search failed: 500/
    );
  });
});

describe("searchAudio", () => {
  afterEach(() => jest.restoreAllMocks());

  it("forces type=oa regardless of param", async () => {
    global.fetch = mockFetch(mockResult);
    await searchAudio({ type: "o" }); // intentionally wrong type
    const [url] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).toContain("type=oa");
    expect(url).not.toContain("type=o&");
  });
});

describe("getCourts", () => {
  afterEach(() => jest.restoreAllMocks());

  it("returns courts from a single page", async () => {
    const courts: Partial<Court>[] = [{ id: "scotus" }, { id: "ca9" }];
    global.fetch = mockFetch({ results: courts, next: null });
    const result = await getCourts();
    expect(result).toHaveLength(2);
    expect(result[0].id).toBe("scotus");
  });

  it("follows pagination to collect all courts", async () => {
    const page1 = { results: [{ id: "scotus" }], next: "https://example.com/page2" };
    const page2 = { results: [{ id: "ca9" }], next: null };

    let call = 0;
    global.fetch = jest.fn().mockImplementation(() => {
      const data = call++ === 0 ? page1 : page2;
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve(data),
      });
    });

    const result = await getCourts();
    expect(result).toHaveLength(2);
    expect(result.map((c) => c.id)).toEqual(["scotus", "ca9"]);
  });
});

describe("getAudio", () => {
  afterEach(() => jest.restoreAllMocks());

  it("fetches audio detail by id", async () => {
    const audio = { id: 42, case_name: "Oral Arg Test", duration: 3600 };
    global.fetch = mockFetch(audio);
    const result = await getAudio(42);

    const [url, opts] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).toContain("/audio/42/");
    expect((opts as RequestInit).headers).toMatchObject({
      Authorization: `Token ${MOCK_TOKEN}`,
    });
    expect(result.case_name).toBe("Oral Arg Test");
  });

  it("throws when audio fetch fails", async () => {
    global.fetch = mockFetch({}, 404);
    await expect(getAudio(99)).rejects.toThrow(/Failed to fetch audio 99: 404/);
  });
});

describe("auth", () => {
  afterEach(() => {
    jest.restoreAllMocks();
    process.env.COURTLISTENER_API_TOKEN = MOCK_TOKEN;
  });

  it("throws when COURTLISTENER_API_TOKEN is not set", async () => {
    delete process.env.COURTLISTENER_API_TOKEN;
    global.fetch = mockFetch(mockResult);
    await expect(searchOpinions({ type: "o" })).rejects.toThrow(
      /COURTLISTENER_API_TOKEN is not set/
    );
  });
});
