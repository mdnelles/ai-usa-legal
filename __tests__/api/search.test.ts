/** @jest-environment node */
// Tests for GET /api/search route — mocks the courtlistener lib.
import { NextRequest } from "next/server";

// Mock the lib before importing the route
jest.mock("@/lib/courtlistener", () => ({
  searchOpinions: jest.fn(),
  searchAudio: jest.fn(),
}));

import { GET } from "@/app/api/search/route";
import { searchOpinions, searchAudio } from "@/lib/courtlistener";

const mockOpinions = searchOpinions as jest.Mock;
const mockAudio = searchAudio as jest.Mock;

const fakeResult = { count: null, next: null, previous: null, results: [] };

function makeRequest(params: Record<string, string>) {
  const url = new URL("http://localhost/api/search");
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  return new NextRequest(url.toString());
}

describe("GET /api/search", () => {
  beforeEach(() => {
    mockOpinions.mockResolvedValue(fakeResult);
    mockAudio.mockResolvedValue(fakeResult);
  });

  afterEach(() => jest.clearAllMocks());

  it("calls searchOpinions for type=o", async () => {
    await GET(makeRequest({ type: "o", q: "fraud" }));
    expect(mockOpinions).toHaveBeenCalledTimes(1);
    expect(mockAudio).not.toHaveBeenCalled();
  });

  it("calls searchAudio for type=oa", async () => {
    await GET(makeRequest({ type: "oa" }));
    expect(mockAudio).toHaveBeenCalledTimes(1);
    expect(mockOpinions).not.toHaveBeenCalled();
  });

  it("defaults to type=o when type is missing", async () => {
    await GET(makeRequest({ q: "test" }));
    expect(mockOpinions).toHaveBeenCalledTimes(1);
  });

  it("caps page_size at 10", async () => {
    await GET(makeRequest({ page_size: "50" }));
    const params = mockOpinions.mock.calls[0][0];
    expect(params.page_size).toBeLessThanOrEqual(10);
  });

  it("passes q, case_name, judge, court to the lib", async () => {
    await GET(makeRequest({ q: "fraud", case_name: "Roe v Wade", judge: "Blackmun", court: "scotus" }));
    const params = mockOpinions.mock.calls[0][0];
    expect(params.q).toBe("fraud");
    expect(params.case_name).toBe("Roe v Wade");
    expect(params.judge).toBe("Blackmun");
    expect(params.court).toBe("scotus");
  });

  it("maps stat_Published=on to true", async () => {
    await GET(makeRequest({ stat_Published: "on" }));
    const params = mockOpinions.mock.calls[0][0];
    expect(params.stat_Published).toBe(true);
  });

  it("returns 500 when the lib throws", async () => {
    mockOpinions.mockRejectedValue(new Error("network fail"));
    const res = await GET(makeRequest({ type: "o" }));
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBe("Search failed");
  });

  it.each([
    ["stat_Unpublished", "stat_Unpublished"],
    ["stat_Errata", "stat_Errata"],
    ["stat_Separate", "stat_Separate"],
    ["stat_In_chambers", "stat_In_chambers"],
    ["stat_Relating_to", "stat_Relating_to"],
    ["stat_Unknown", "stat_Unknown"],
  ] as const)("maps %s=on to true", async (queryKey, paramKey) => {
    await GET(makeRequest({ [queryKey]: "on" }));
    const params = mockOpinions.mock.calls[0][0];
    expect(params[paramKey]).toBe(true);
  });

  it("returns JSON with results from lib", async () => {
    const data = { ...fakeResult, results: [{ caseName: "Test v State" }] };
    mockOpinions.mockResolvedValue(data);
    const res = await GET(makeRequest({ type: "o" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.results[0].caseName).toBe("Test v State");
  });
});
