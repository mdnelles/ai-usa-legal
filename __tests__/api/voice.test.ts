/** @jest-environment node */
// Tests for POST /api/voice route — mocks the Anthropic SDK.
import { NextRequest } from "next/server";

process.env.ANTHROPIC_API_KEY = "test-key";

// Shared spy so we can inspect calls across tests
const createSpy = jest.fn();

jest.mock("@anthropic-ai/sdk", () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({
    messages: { create: createSpy },
  })),
}));

import { POST } from "@/app/api/voice/route";

function makeRequest(body: unknown) {
  return new NextRequest("http://localhost/api/voice", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function respondWith(json: object) {
  createSpy.mockResolvedValueOnce({
    content: [{ type: "text", text: JSON.stringify(json) }],
  });
}

function respondWithText(text: string) {
  createSpy.mockResolvedValueOnce({
    content: [{ type: "text", text }],
  });
}

describe("POST /api/voice", () => {
  afterEach(() => createSpy.mockReset());

  it("returns 400 when messages array is empty", async () => {
    const res = await POST(makeRequest({ messages: [] }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when message content is blank", async () => {
    const res = await POST(makeRequest({ messages: [{ role: "user", content: "   " }] }));
    expect(res.status).toBe(400);
  });

  it("returns mapped params when Claude returns status=mapped", async () => {
    respondWith({ status: "mapped", params: { q: "wire fraud", court: "scotus" } });
    const res = await POST(makeRequest({ messages: [{ role: "user", content: "wire fraud supreme court" }] }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("mapped");
    expect(body.params.q).toBe("wire fraud");
    expect(body.params.court).toBe("scotus");
  });

  it("returns clarification when Claude returns status=clarify", async () => {
    respondWith({ status: "clarify", clarification: "Which court?" });
    const res = await POST(makeRequest({ messages: [{ role: "user", content: "Supreme Court" }] }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("clarify");
    expect(body.clarification).toBe("Which court?");
  });

  it("strips markdown fences from Claude JSON response", async () => {
    respondWithText("```json\n{\"status\":\"mapped\",\"params\":{\"q\":\"test\"}}\n```");
    const res = await POST(makeRequest({ messages: [{ role: "user", content: "test query" }] }));
    const body = await res.json();
    expect(body.status).toBe("mapped");
  });

  it("sends full multi-turn conversation to Claude", async () => {
    respondWith({ status: "mapped", params: { q: "grand theft", court: "cal" } });
    const messages = [
      { role: "user", content: "California" },
      { role: "assistant", content: "What topic?" },
      { role: "user", content: "grand theft" },
    ];
    await POST(makeRequest({ messages }));
    const callArgs = createSpy.mock.calls[0][0];
    expect(callArgs.messages).toHaveLength(3);
    expect(callArgs.messages[0].content).toBe("California");
    expect(callArgs.messages[2].content).toBe("grand theft");
  });

  it("falls back to legacy transcript field", async () => {
    respondWith({ status: "mapped", params: { q: "fraud" } });
    const res = await POST(makeRequest({ transcript: "fraud case" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("mapped");
  });

  it("returns 500 when Claude returns invalid JSON", async () => {
    respondWithText("not json at all");
    const res = await POST(makeRequest({ messages: [{ role: "user", content: "query" }] }));
    expect(res.status).toBe(500);
  });

  it("returns 500 when ANTHROPIC_API_KEY is missing", async () => {
    const savedKey = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    const res = await POST(makeRequest({ messages: [{ role: "user", content: "query" }] }));
    expect(res.status).toBe(500);
    process.env.ANTHROPIC_API_KEY = savedKey;
  });
});
