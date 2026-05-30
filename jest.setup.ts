import "@testing-library/jest-dom";

// Keep the full test suite from tripping per-IP rate limits in API route tests.
process.env.RATE_LIMIT_DISABLED = "true";

class MockSpeechSynthesisUtterance {
  text: string;
  lang = "";
  rate = 1;
  pitch = 1;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(text = "") {
    this.text = text;
  }
}

global.SpeechSynthesisUtterance =
  MockSpeechSynthesisUtterance as unknown as typeof SpeechSynthesisUtterance;

if (typeof Element !== "undefined") {
  Element.prototype.scrollIntoView = function scrollIntoView() {};
}
