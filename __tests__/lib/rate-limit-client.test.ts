import {
  formatRateLimitMessage,
  rateLimitUserMessage,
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
});
