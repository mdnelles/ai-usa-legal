"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import type { SearchParams, VoiceQueryResult } from "@/lib/types";
import { useLang } from "@/components/Providers";
import { fetchWithRateLimitRetry, rateLimitUserMessage } from "@/lib/rate-limit-client";

interface Props {
  onResult: (params: Partial<SearchParams>) => void;
}

type State = "idle" | "listening" | "processing" | "clarifying" | "error";

interface HistoryEntry {
  role: "user" | "assistant";
  text: string;
}

type SpeechRecognitionCtor = new () => SpeechRecognition;
declare global {
  interface Window {
    SpeechRecognition: SpeechRecognitionCtor;
    webkitSpeechRecognition: SpeechRecognitionCtor;
  }
}

function speak(text: string, lang: string) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const utt = new SpeechSynthesisUtterance(text);
  utt.lang = lang;
  utt.rate = 1.05;
  window.speechSynthesis.speak(utt);
}

/** Render the mapped params as a readable summary */
function summariseParams(params: Partial<SearchParams>): string {
  const parts: string[] = [];
  if (params.q)             parts.push(`Keywords: "${params.q}"`);
  if (params.case_name)     parts.push(`Case: ${params.case_name}`);
  if (params.citation)      parts.push(`Citation: ${params.citation}`);
  if (params.judge)         parts.push(`Judge: ${params.judge}`);
  if (params.court)         parts.push(`Court: ${params.court}`);
  if (params.docket_number) parts.push(`Docket: ${params.docket_number}`);
  if (params.filed_after)   parts.push(`After: ${params.filed_after}`);
  if (params.filed_before)  parts.push(`Before: ${params.filed_before}`);
  return parts.join(" · ") || "General search";
}

export default function VoiceSearch({ onResult }: Props) {
  const { t, lang } = useLang();
  const speechLang = lang === "es" ? "es-US" : "en-US";

  const [state, setState] = useState<State>("idle");
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [clarificationInput, setClarificationInput] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [mappedSummary, setMappedSummary] = useState<string | null>(null);

  // Full multi-turn conversation sent to the API
  const conversationRef = useRef<{ role: "user" | "assistant"; content: string }[]>([]);

  const historyEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll history as it grows
  useEffect(() => {
    historyEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history]);

  const recognitionRef = useRef<SpeechRecognition | null>(null);

  const addHistory = (entry: HistoryEntry) =>
    setHistory((h) => [...h, entry]);

  const processTranscript = useCallback(
    async (userText: string) => {
      // Append user turn to the running conversation
      conversationRef.current = [
        ...conversationRef.current,
        { role: "user", content: userText },
      ];
      addHistory({ role: "user", text: userText });
      setState("processing");

      try {
        const res = await fetchWithRateLimitRetry(
          "/api/voice",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ messages: conversationRef.current }),
          },
          lang,
          "ai",
          (seconds) => {
            const msg = rateLimitUserMessage(lang, "ai", seconds);
            setErrorMsg(msg);
          }
        );

        if (res.status === 429) {
          const msg = rateLimitUserMessage(lang, "ai", 30);
          speak(msg, speechLang);
          setErrorMsg(msg);
          setState("error");
          return;
        }

        const data: VoiceQueryResult = await res.json();

        if (data.status === "mapped" && data.params) {
          const summary = summariseParams(data.params);
          setMappedSummary(summary);
          addHistory({ role: "assistant", text: `✓ ${t.voiceSearchApplied}` });
          speak(t.voiceSearchApplied, speechLang);
          onResult(data.params);
          setState("idle");
        } else if (data.status === "clarify" && data.clarification) {
          // Append assistant clarification to conversation so next user turn has full context
          conversationRef.current = [
            ...conversationRef.current,
            { role: "assistant", content: data.clarification },
          ];
          addHistory({ role: "assistant", text: data.clarification });
          speak(data.clarification, speechLang);
          setState("clarifying");
        } else {
          speak(t.voiceSearchError, speechLang);
          setErrorMsg(t.voiceSearchError);
          setState("error");
        }
      } catch {
        speak(t.voiceSearchFailed, speechLang);
        setErrorMsg(t.voiceSearchFailed);
        setState("error");
      }
    },
    [onResult, t, speechLang, lang]
  );

  const startListening = useCallback(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      const msg = t.voiceSearchUnsupported;
      speak(msg, speechLang);
      setErrorMsg(msg);
      setState("error");
      return;
    }
    // Reset for a fresh search
    setHistory([]);
    setMappedSummary(null);
    setClarificationInput("");
    conversationRef.current = [];

    const recognition = new SpeechRecognition();
    recognition.lang = speechLang;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;
    recognition.onstart = () => setState("listening");
    recognition.onresult = (event: SpeechRecognitionEvent) => {
      const spoken = event.results[0][0].transcript;
      processTranscript(spoken);
    };
    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      const msg = `Speech error: ${event.error}`;
      speak(msg, speechLang);
      setErrorMsg(msg);
      setState("error");
    };
    recognition.start();
  }, [processTranscript, speechLang, t]);

  const stopListening = () => {
    recognitionRef.current?.stop();
    setState("idle");
  };

  const listenForClarification = useCallback(() => {
    window.speechSynthesis?.cancel();
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.lang = speechLang;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;
    recognition.onstart = () => setState("listening");
    recognition.onresult = (event: SpeechRecognitionEvent) => {
      const spoken = event.results[0][0].transcript;
      setClarificationInput(spoken);
      setState("clarifying");
      // auto-submit after brief delay so user can see what was heard
      setTimeout(() => processTranscript(spoken), 400);
    };
    recognition.onerror = () => setState("clarifying");
    recognition.start();
  }, [processTranscript, speechLang]);

  const handleClarificationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const answer = clarificationInput.trim();
    if (!answer) return;
    setClarificationInput("");
    processTranscript(answer);
  };

  const reset = () => {
    window.speechSynthesis?.cancel();
    recognitionRef.current?.stop();
    setState("idle");
    setHistory([]);
    setMappedSummary(null);
    setClarificationInput("");
    setErrorMsg("");
    conversationRef.current = [];
  };

  const isActive = state !== "idle" || history.length > 0;

  return (
    <div className="flex flex-col gap-3">
      {/* Mic row */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={state === "listening" ? stopListening : startListening}
          disabled={state === "processing"}
          className={`relative flex items-center justify-center w-12 h-12 rounded-full transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 shrink-0 ${
            state === "listening"
              ? "bg-red-500 hover:bg-red-600 focus:ring-red-500 animate-pulse"
              : state === "processing"
              ? "bg-gray-300 dark:bg-gray-600 cursor-not-allowed"
              : "bg-blue-600 hover:bg-blue-700 focus:ring-blue-500"
          }`}
          aria-label={state === "listening" ? "Stop" : "Start voice search"}
        >
          {state === "processing" ? (
            <svg className="animate-spin h-5 w-5 text-gray-600 dark:text-gray-300" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
            </svg>
          ) : (
            <MicIcon />
          )}
        </button>

        <div className="text-sm text-gray-600 dark:text-gray-400 flex-1">
          {state === "idle" && !isActive && t.micIdle}
          {state === "listening" && (
            <span className="text-red-600 dark:text-red-400 font-medium">{t.micListening}</span>
          )}
          {state === "processing" && (
            <span className="text-blue-600 dark:text-blue-400">{t.micProcessing}</span>
          )}
          {state === "clarifying" && (
            <span className="text-amber-600 dark:text-amber-400 text-xs font-medium uppercase tracking-wide">
              Needs clarification
            </span>
          )}
          {state === "error" && (
            <span className="text-red-600 dark:text-red-400">{errorMsg}</span>
          )}
        </div>

        {isActive && (
          <button
            type="button"
            onClick={reset}
            className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 underline shrink-0"
          >
            {t.micReset}
          </button>
        )}
      </div>

      {/* Conversation history — always visible once started */}
      {history.length > 0 && (
        <div className="border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 divide-y divide-gray-100 dark:divide-gray-700 max-h-52 overflow-y-auto">
          {history.map((entry, i) => (
            <div
              key={i}
              className={`flex gap-2 px-3 py-2 text-sm ${
                entry.role === "user"
                  ? "bg-white dark:bg-gray-800"
                  : "bg-amber-50 dark:bg-amber-900/20"
              }`}
            >
              <span className={`shrink-0 font-mono text-xs pt-0.5 w-5 ${
                entry.role === "user"
                  ? "text-blue-500"
                  : "text-amber-500"
              }`}>
                {entry.role === "user" ? "›" : "?"}
              </span>
              <p className={`${
                entry.role === "user"
                  ? "text-gray-800 dark:text-gray-200"
                  : "text-amber-800 dark:text-amber-300 font-medium"
              }`}>
                {entry.text}
              </p>
            </div>
          ))}

          {/* Applied search summary */}
          {mappedSummary && (
            <div className="flex gap-2 px-3 py-2 bg-green-50 dark:bg-green-900/20 text-xs text-green-700 dark:text-green-400">
              <span className="shrink-0 font-mono pt-0.5">✓</span>
              <span className="font-medium">{mappedSummary}</span>
            </div>
          )}

          <div ref={historyEndRef} />
        </div>
      )}

      {/* Clarification input */}
      {(state === "clarifying" || state === "listening") && (
        <form onSubmit={handleClarificationSubmit} className="flex gap-2">
          <input
            autoFocus
            type="text"
            value={clarificationInput}
            onChange={(e) => setClarificationInput(e.target.value)}
            placeholder={state === "listening" ? "Listening…" : t.clarificationPlaceholder}
            disabled={state === "listening"}
            className="flex-1 border border-amber-300 dark:border-amber-600 px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-60"
          />
          {/* Voice answer button */}
          <button
            type="button"
            onClick={listenForClarification}
            disabled={state === "listening"}
            title="Answer by voice"
            className={`flex items-center justify-center w-10 h-10 shrink-0 transition-colors ${
              state === "listening"
                ? "bg-red-500 animate-pulse"
                : "bg-amber-400 hover:bg-amber-500"
            }`}
          >
            <MicIcon />
          </button>
          <button
            type="submit"
            disabled={state === "listening"}
            className="px-4 py-2 bg-amber-500 text-white text-sm font-medium hover:bg-amber-600 transition-colors disabled:opacity-50"
          >
            {t.clarificationOk}
          </button>
        </form>
      )}
    </div>
  );
}

function MicIcon() {
  return (
    <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
      <path d="M12 14a3 3 0 003-3V5a3 3 0 00-6 0v6a3 3 0 003 3zm5-3a5 5 0 01-10 0H5a7 7 0 0014 0h-2zm-5 9v-2.07A7.001 7.001 0 0019 11h-2a5 5 0 01-10 0H5a7.001 7.001 0 006 6.93V20H8v2h8v-2h-4z" />
    </svg>
  );
}
