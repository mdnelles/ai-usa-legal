/** @jest-environment node */
import {
  formatHttpErrorMessage,
  getSearchErrorMessage,
  httpStatusReason,
} from "@/lib/http-errors";

describe("http-errors", () => {
  it("returns standard HTTP reason phrases in English", () => {
    expect(httpStatusReason(503, "en")).toBe("Service Unavailable");
    expect(httpStatusReason(524, "en")).toMatch(/timeout/i);
  });

  it("returns standard HTTP reason phrases in Spanish", () => {
    expect(httpStatusReason(503, "es")).toBe("Servicio no disponible");
  });

  it("formats errors as prefix: status (reason)", () => {
    expect(formatHttpErrorMessage("Search failed", 503, "en")).toBe(
      "Search failed: 503 (Service Unavailable)"
    );
  });

  it("prefers a server-provided detail over the default reason", () => {
    expect(
      formatHttpErrorMessage("Search failed", 500, "en", "CourtListener search failed: 502")
    ).toBe("Search failed: 500 (CourtListener search failed: 502)");
  });

  it("builds search error messages from a Response", async () => {
    const res = new Response(JSON.stringify({ error: "Upstream unavailable" }), {
      status: 503,
    });
    await expect(getSearchErrorMessage(res, "en")).resolves.toBe(
      "Search failed: 503 (Upstream unavailable)"
    );
  });

  it("falls back to status reason when the body is not JSON", async () => {
    const res = new Response("<html>503</html>", { status: 503 });
    await expect(getSearchErrorMessage(res, "en")).resolves.toBe(
      "Search failed: 503 (Service Unavailable)"
    );
  });
});
