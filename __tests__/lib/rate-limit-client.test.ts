/** @jest-environment node */
import {
  fetchWithRateLimitRetry,
  formatRateLimitMessage,
  rateLimitUserMessage,
  sleep,
} from "@/lib/rate-limit-client";

describe("rate-limit-client", () => {
  it("formats templates with the remaining seconds", () => {
    expect(formatRateLimitMessage("Wait {seconds} sec", 6)).toBe("Wait 6 sec");
  });

  it("builds localized search messages", () => {
    expect(rateLimitUserMessage("en", "search", 6)).toBe(
      "Please wait 6 more seconds before your next search."
    );
    expect(rateLimitUserMessage("es", "search", 6)).toBe(
      "Espere 6 segundos más antes de su próxima búsqueda."
    );
  });

  it("builds localized voice messages", () => {
    expect(rateLimitUserMessage("en", "ai", 3)).toBe(
      "Please wait 3 more seconds before your next voice query."
    );
  });

  it("retries after waiting out a 429 cooldown", async () => {
    jest.useFakeTimers();
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ retryAfter: 2 }), { status: 429 })
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    global.fetch = fetchMock as typeof fetch;
    const countdowns: number[] = [];

    const promise = fetchWithRateLimitRetry("/api/search?q=test", undefined, "en", "search", (s) => {
      countdowns.push(s);
    });

    await jest.advanceTimersByTimeAsync(2000);
    const res = await promise;

    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(countdowns).toEqual([2, 1]);
    jest.useRealTimers();
  });

  it("sleep resolves after the given delay", async () => {
    jest.useFakeTimers();
    const done = sleep(500).then(() => "ok");
    await jest.advanceTimersByTimeAsync(500);
    await expect(done).resolves.toBe("ok");
    jest.useRealTimers();
  });

  it("sleep rejects when aborted", async () => {
    const controller = new AbortController();
    const done = sleep(5000, controller.signal);
    controller.abort();
    await expect(done).rejects.toMatchObject({ name: "AbortError" });
  });
});
