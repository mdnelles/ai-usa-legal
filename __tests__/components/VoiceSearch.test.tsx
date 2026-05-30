import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import VoiceSearch from "@/components/VoiceSearch";
import { translations } from "@/lib/i18n";

jest.mock("@/components/Providers", () => ({
  useLang: () => ({ t: translations.en, lang: "en" }),
}));

let lastRecognition: MockSpeechRecognition | null = null;

class MockSpeechRecognition {
  lang = "";
  interimResults = false;
  maxAlternatives = 1;
  onstart: (() => void) | null = null;
  onresult: ((event: SpeechRecognitionEvent) => void) | null = null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null = null;

  constructor() {
    lastRecognition = this;
  }

  start() {
    this.onstart?.();
  }

  stop() {}
}

function mockSpeechResult(transcript: string): SpeechRecognitionEvent {
  return {
    results: [[{ transcript } as SpeechRecognitionAlternative]],
  } as SpeechRecognitionEvent;
}

async function startAndSpeak(transcript: string) {
  await userEvent.click(screen.getByLabelText("Start voice search"));
  await waitFor(() => expect(lastRecognition).not.toBeNull());
  lastRecognition!.onresult?.(mockSpeechResult(transcript));
}

describe("VoiceSearch", () => {
  beforeEach(() => {
    lastRecognition = null;
    window.SpeechRecognition = MockSpeechRecognition as unknown as typeof window.SpeechRecognition;
    window.webkitSpeechRecognition = MockSpeechRecognition as unknown as typeof window.webkitSpeechRecognition;

    window.speechSynthesis = {
      cancel: jest.fn(),
      speak: jest.fn(),
    } as unknown as SpeechSynthesis;

    global.fetch = jest.fn();
  });

  afterEach(() => {
    jest.clearAllMocks();
    jest.useRealTimers();
  });

  it("shows idle prompt initially", () => {
    render(<VoiceSearch onResult={jest.fn()} />);
    expect(screen.getByText(translations.en.micIdle)).toBeInTheDocument();
  });

  it("shows unsupported error when SpeechRecognition is unavailable", async () => {
    // @ts-expect-error testing missing API
    delete window.SpeechRecognition;
    // @ts-expect-error testing missing API
    delete window.webkitSpeechRecognition;

    render(<VoiceSearch onResult={jest.fn()} />);
    await userEvent.click(screen.getByLabelText("Start voice search"));

    expect(screen.getByText(translations.en.voiceSearchUnsupported)).toBeInTheDocument();
  });

  it("calls onResult when API returns mapped params", async () => {
    const onResult = jest.fn();
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          status: "mapped",
          params: { q: "wire fraud", court: "scotus" },
        }),
    });

    render(<VoiceSearch onResult={onResult} />);
    await startAndSpeak("wire fraud supreme court");

    await waitFor(() => expect(onResult).toHaveBeenCalledWith({ q: "wire fraud", court: "scotus" }));
    expect(screen.getByText(/Keywords: "wire fraud"/)).toBeInTheDocument();
  });

  it("enters clarifying state when API asks for clarification", async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          status: "clarify",
          clarification: "Which court are you interested in?",
        }),
    });

    render(<VoiceSearch onResult={jest.fn()} />);
    await startAndSpeak("Supreme Court");

    await waitFor(() =>
      expect(screen.getByText("Which court are you interested in?")).toBeInTheDocument()
    );
    expect(screen.getByPlaceholderText(translations.en.clarificationPlaceholder)).toBeInTheDocument();
  });

  it("submits clarification answer and maps on follow-up", async () => {
    const onResult = jest.fn();
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            status: "clarify",
            clarification: "What topic?",
          }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            status: "mapped",
            params: { q: "grand theft", court: "cal" },
          }),
      });

    render(<VoiceSearch onResult={onResult} />);
    await startAndSpeak("California");

    await waitFor(() => expect(screen.getByPlaceholderText(translations.en.clarificationPlaceholder)).toBeInTheDocument());

    await userEvent.type(screen.getByPlaceholderText(translations.en.clarificationPlaceholder), "grand theft");
    await userEvent.click(screen.getByRole("button", { name: translations.en.clarificationOk }));

    await waitFor(() =>
      expect(onResult).toHaveBeenCalledWith({ q: "grand theft", court: "cal" })
    );
  });

  it("shows error when API returns unexpected status", async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ status: "unknown" }),
    });

    render(<VoiceSearch onResult={jest.fn()} />);
    await startAndSpeak("something vague");

    await waitFor(() => expect(screen.getByText(translations.en.voiceSearchError)).toBeInTheDocument());
  });

  it("shows error when fetch fails", async () => {
    (global.fetch as jest.Mock).mockRejectedValue(new Error("network"));

    render(<VoiceSearch onResult={jest.fn()} />);
    await startAndSpeak("query");

    await waitFor(() => expect(screen.getByText(translations.en.voiceSearchFailed)).toBeInTheDocument());
  });

  it("resets conversation when reset is clicked", async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          status: "clarify",
          clarification: "Which court?",
        }),
    });

    render(<VoiceSearch onResult={jest.fn()} />);
    await startAndSpeak("California");

    await waitFor(() => expect(screen.getByText("Which court?")).toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: translations.en.micReset }));

    expect(screen.queryByText("Which court?")).not.toBeInTheDocument();
    expect(screen.getByText(translations.en.micIdle)).toBeInTheDocument();
  });
});
