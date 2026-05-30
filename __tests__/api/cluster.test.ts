/** @jest-environment node */
import { NextRequest } from "next/server";

process.env.COURTLISTENER_API_TOKEN = "test-token";

import { GET } from "@/app/api/cluster/[id]/route";

function mockFetch(responses: Record<string, { ok: boolean; status?: number; data: unknown }>) {
  global.fetch = jest.fn((url: string | URL | Request) => {
    const href = typeof url === "string" ? url : url.toString();
    const key = Object.keys(responses).find((k) => href.includes(k));
    const resp = key ? responses[key] : { ok: false, status: 404, data: {} };
    return Promise.resolve({
      ok: resp.ok,
      status: resp.status ?? (resp.ok ? 200 : 404),
      json: () => Promise.resolve(resp.data),
    });
  }) as jest.Mock;
}

describe("GET /api/cluster/[id]", () => {
  afterEach(() => jest.restoreAllMocks());

  it("returns cluster and opinions on success", async () => {
    mockFetch({
      "/clusters/999/": { ok: true, data: { id: 999, case_name: "Test v State" } },
      "opinions/?cluster=999": {
        ok: true,
        data: { results: [{ id: 1, type: "020lead", plain_text: "Opinion text" }] },
      },
    });

    const req = new NextRequest("http://localhost/api/cluster/999");
    const res = await GET(req, { params: Promise.resolve({ id: "999" }) });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.cluster.case_name).toBe("Test v State");
    expect(body.opinions).toHaveLength(1);
    expect(body.opinions[0].plain_text).toBe("Opinion text");
  });

  it("sends auth header to CourtListener", async () => {
    mockFetch({
      "/clusters/1/": { ok: true, data: { id: 1 } },
      "opinions/?cluster=1": { ok: true, data: { results: [] } },
    });

    const req = new NextRequest("http://localhost/api/cluster/1");
    await GET(req, { params: Promise.resolve({ id: "1" }) });

    const [, opts] = (global.fetch as jest.Mock).mock.calls[0];
    expect((opts as RequestInit).headers).toMatchObject({
      Authorization: "Token test-token",
    });
  });

  it("returns cluster error status when cluster fetch fails", async () => {
    mockFetch({
      "/clusters/404/": { ok: false, status: 404, data: {} },
      "opinions/?cluster=404": { ok: true, data: { results: [] } },
    });

    const req = new NextRequest("http://localhost/api/cluster/404");
    const res = await GET(req, { params: Promise.resolve({ id: "404" }) });

    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error).toBe("Cluster not found");
  });

  it("returns empty opinions when opinions fetch fails", async () => {
    mockFetch({
      "/clusters/5/": { ok: true, data: { id: 5, case_name: "Solo" } },
      "opinions/?cluster=5": { ok: false, status: 500, data: {} },
    });

    const req = new NextRequest("http://localhost/api/cluster/5");
    const res = await GET(req, { params: Promise.resolve({ id: "5" }) });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.opinions).toEqual([]);
  });
});
