"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

declare global {
  interface Window {
    turnstile: {
      render: (
        container: string | HTMLElement,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          "error-callback": () => void;
          theme: "light" | "dark" | "auto";
        }
      ) => string;
      reset: (widgetId: string) => void;
    };
  }
}

export default function VerifyPage() {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [status, setStatus] = useState<"idle" | "verifying" | "error">("idle");
  const [scriptReady, setScriptReady] = useState(false);

  // Load the Turnstile script once
  useEffect(() => {
    if (document.getElementById("cf-turnstile-script")) {
      setScriptReady(true);
      return;
    }
    const script = document.createElement("script");
    script.id = "cf-turnstile-script";
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
    script.async = true;
    script.defer = true;
    script.onload = () => setScriptReady(true);
    document.head.appendChild(script);
  }, []);

  // Render widget once script is ready
  useEffect(() => {
    if (!scriptReady || !containerRef.current || !window.turnstile) return;

    widgetIdRef.current = window.turnstile.render(containerRef.current, {
      sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "",
      theme: "auto",
      callback: async (token) => {
        setStatus("verifying");
        try {
          const res = await fetch("/api/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token }),
          });
          if (res.ok) {
            router.replace("/");
          } else {
            setStatus("error");
            if (widgetIdRef.current) window.turnstile.reset(widgetIdRef.current);
          }
        } catch {
          setStatus("error");
          if (widgetIdRef.current) window.turnstile.reset(widgetIdRef.current);
        }
      },
      "error-callback": () => setStatus("error"),
    });
  }, [scriptReady, router]);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 shadow-sm p-8 text-center space-y-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">
            Legal Opinion Search
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Please verify you&apos;re human to continue.
          </p>
        </div>

        {/* Turnstile widget mounts here */}
        <div ref={containerRef} className="flex justify-center" />

        {status === "verifying" && (
          <div className="flex items-center justify-center gap-2 text-sm text-blue-600 dark:text-blue-400">
            <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
            </svg>
            Verifying…
          </div>
        )}

        {status === "error" && (
          <p className="text-sm text-red-600 dark:text-red-400">
            Verification failed. Please try again.
          </p>
        )}

        <p className="text-xs text-gray-400 dark:text-gray-500">
          Protected by{" "}
          <a
            href="https://www.cloudflare.com/products/turnstile/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-gray-600 dark:hover:text-gray-300"
          >
            Cloudflare Turnstile
          </a>
        </p>
      </div>
    </div>
  );
}
