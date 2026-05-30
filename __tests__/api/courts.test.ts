/** @jest-environment node */

jest.mock("@/lib/courtlistener", () => ({
  getCourts: jest.fn(),
}));

import { GET } from "@/app/api/courts/route";
import { getCourts } from "@/lib/courtlistener";

const mockGetCourts = getCourts as jest.Mock;

describe("GET /api/courts", () => {
  afterEach(() => jest.clearAllMocks());

  it("returns courts from the lib", async () => {
    mockGetCourts.mockResolvedValue([{ id: "scotus" }, { id: "ca9" }]);
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toHaveLength(2);
    expect(body[0].id).toBe("scotus");
  });

  it("returns 500 when the lib throws", async () => {
    mockGetCourts.mockRejectedValue(new Error("upstream fail"));
    const res = await GET();
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBe("Failed to fetch courts");
  });
});
