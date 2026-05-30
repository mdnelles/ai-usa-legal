"use client";

import { useState, useCallback, useRef } from "react";
import SearchForm from "@/components/SearchForm";
import VoiceSearch from "@/components/VoiceSearch";
import ResultCard from "@/components/ResultCard";
import DetailPanel from "@/components/DetailPanel";
import SearchProgressOverlay from "@/components/SearchProgressOverlay";
import { useDarkMode, useLang } from "@/components/Providers";
import { fetchWithRateLimitRetry, rateLimitUserMessage } from "@/lib/rate-limit-client";
import { getSearchErrorMessage } from "@/lib/http-errors";
import type { SearchParams, SearchResult, SearchHit, SearchType } from "@/lib/types";

function isAbortError(e: unknown): boolean {
  return e instanceof DOMException && e.name === "AbortError";
}

export default function Home() {
  const { dark, toggle: toggleDark } = useDarkMode();
  const { t, toggleLang, lang } = useLang();

  const [searchParams, setSearchParams] = useState<Partial<SearchParams>>({
    stat_Published: true,
    stat_Unpublished: true,
  });
  const [searchType, setSearchType] = useState<SearchType>("o");
  const [results, setResults] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [searchExpanded, setSearchExpanded] = useState(true);
  const [selectedHit, setSelectedHit] = useState<SearchHit | null>(null);
  const [pageSize, setPageSize] = useState(5);
  const searchAbortRef = useRef<AbortController | null>(null);

  const cancelSearch = useCallback(() => {
    searchAbortRef.current?.abort();
  }, []);

  const fetchSearchResults = useCallback(
    async (searchUrl: string, options?: { scrollTop?: boolean }) => {
      searchAbortRef.current?.abort();
      const controller = new AbortController();
      searchAbortRef.current = controller;

      setLoading(true);
      setLoadingMessage(t.searching);
      setError(null);

      try {
        const res = await fetchWithRateLimitRetry(
          searchUrl,
          { signal: controller.signal },
          lang,
          "search",
          (seconds) => setLoadingMessage(rateLimitUserMessage(lang, "search", seconds)),
          controller.signal
        );
        if (!res.ok) throw new Error(await getSearchErrorMessage(res, lang));
        const data: SearchResult = await res.json();
        data.results = filterResults(data.results);
        setResults(data);
        setSearchExpanded(false);

        if (data.count && typeof data.count === "string") {
          fetch(data.count)
            .then((r) => r.json())
            .then((d) => setTotalCount(d.count))
            .catch(() => null);
        }

        if (options?.scrollTop) {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      } catch (e) {
        if (isAbortError(e)) return;
        setError(e instanceof Error ? e.message : t.searchFailedPrefix);
      } finally {
        if (searchAbortRef.current === controller) {
          searchAbortRef.current = null;
          setLoading(false);
          setLoadingMessage(null);
        }
      }
    },
    [lang, t.searching, t.searchFailedPrefix]
  );

  /** Filter out results with no usable title. */
  const filterResults = (hits: SearchHit[]) =>
    hits.filter((h) => (h.caseName?.trim() || h.caseNameFull?.trim() || h.case_name?.trim() || h.case_name_full?.trim()));

  const runSearch = useCallback(async (params: SearchParams) => {
    setResults(null);
    setTotalCount(null);
    setSelectedHit(null);
    setSearchParams(params);

    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== "" && v !== false) {
        qs.append(k, v === true ? "on" : String(v));
      }
    });
    qs.append("page_size", String(pageSize));

    await fetchSearchResults(`/api/search?${qs.toString()}`);
  }, [pageSize, fetchSearchResults]);

  const handleVoiceResult = useCallback(
    (params: Partial<SearchParams>) => {
      const merged = { ...searchParams, ...params, type: searchType };
      setSearchParams(merged);
      runSearch(merged as SearchParams);
    },
    [searchParams, searchType, runSearch]
  );

  const loadPage = async (url: string) => {
    setSelectedHit(null);
    const parsed = new URL(url);
    await fetchSearchResults(`/api/search?${parsed.searchParams.toString()}`, { scrollTop: true });
  };

  const hasResults = !!results && !loading;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      {/* Header */}
      <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">{t.appTitle}</h1>
            {/* <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              {t.poweredBy}{" "}
              <a href="https://www.courtlistener.com" target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 hover:underline">
                CourtListener
              </a>
            </p> */}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleLang}
              className="px-3 py-1.5 text-sm font-medium border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              title="Toggle language"
            >
              {t.language}
            </button>
            <button
              onClick={toggleDark}
              className="p-1.5 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              title="Toggle dark mode"
            >
              {dark ? <SunIcon /> : <MoonIcon />}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-4">

        {/* Search panel — collapses when results are present */}
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden">

          {/* Collapse toggle bar — only shows when collapsed */}
          {hasResults && (
            <button
              onClick={() => setSearchExpanded((v) => !v)}
              className="w-full flex items-center justify-between px-5 py-3 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors border-b border-gray-200 dark:border-gray-700"
            >
              <span className="font-medium">
                {searchExpanded ? "▾ Hide Search" : "▸ Show Search"}
              </span>
              <span className="text-xs text-gray-400 dark:text-gray-500">
                {totalCount != null
                  ? `${totalCount.toLocaleString()} ${t.results}`
                  : results
                  ? `${results.results.length} ${t.results}`
                  : ""}
              </span>
            </button>
          )}

          {/* Animated body */}
          <div
            className="transition-all duration-300 ease-in-out overflow-hidden"
            style={{
              maxHeight: searchExpanded ? "2000px" : "0px",
              opacity: searchExpanded ? 1 : 0,
            }}
          >
            <div className="p-5 space-y-5">
              <div>
                <h2 className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-2 uppercase tracking-widest">
                  🎙 {t.voiceSearch}
                </h2>
                <VoiceSearch onResult={handleVoiceResult} />
              </div>
              <hr className="border-gray-100 dark:border-gray-700" />
              <SearchForm
                initialParams={searchParams}
                onSearch={runSearch}
                searchType={searchType}
                onSearchTypeChange={(type) => {
                  setSearchType(type);
                  setSearchParams((p) => ({ ...p, type }));
                }}
              />
            </div>
          </div>
        </div>

        {/* Error */}
        {error && !loading && (
          <div className="border border-red-200 bg-red-50 dark:bg-red-900/20 dark:border-red-800 p-4 text-sm text-red-700 dark:text-red-400">
            {error}
          </div>
        )}

        {/* Results */}
        {hasResults && (
          <div className="space-y-3">
            {/* Results meta bar: count + per-page + pagination */}
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {totalCount != null
                  ? `${totalCount.toLocaleString()} ${t.results}`
                  : `${results!.results.length} ${t.results}`}
              </span>
              <div className="flex items-center gap-3">
                {/* Per-page */}
                <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                  <span>Per page:</span>
                  {[5, 10, 20].map((n) => (
                    <button
                      key={n}
                      onClick={() => {
                        setPageSize(n);
                        runSearch({ ...searchParams, type: searchType, page_size: n } as SearchParams);
                      }}
                      className={`px-2 py-0.5 border transition-colors ${
                        pageSize === n
                          ? "bg-blue-600 text-white border-blue-600"
                          : "bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                {/* Pagination */}
                {results!.previous && (
                  <button onClick={() => loadPage(results!.previous!)} className="px-3 py-1 text-xs bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700">
                    {t.previous}
                  </button>
                )}
                {results!.next && (
                  <button onClick={() => loadPage(results!.next!)} className="px-3 py-1 text-xs bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700">
                    {t.next}
                  </button>
                )}
              </div>
            </div>

            {results!.results.length === 0 ? (
              <div className="text-center py-12 text-gray-400 dark:text-gray-500">
                {t.noResults}
              </div>
            ) : (
              results!.results.map((hit) => (
                <ResultCard
                  key={hit.absolute_url}
                  hit={hit}
                  type={searchType === "oa" ? "oa" : "o"}
                  selected={selectedHit?.absolute_url === hit.absolute_url}
                  onClick={() => setSelectedHit(
                    selectedHit?.absolute_url === hit.absolute_url ? null : hit
                  )}
                />
              ))
            )}

            {/* Pagination bottom */}
            {(results!.previous || results!.next) && (
              <div className="flex justify-center gap-3 pt-2">
                {results!.previous && (
                  <button onClick={() => loadPage(results!.previous!)} className="px-4 py-2 text-sm bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700">
                    {t.previous}
                  </button>
                )}
                {results!.next && (
                  <button onClick={() => loadPage(results!.next!)} className="px-4 py-2 text-sm bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700">
                    {t.next}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Detail drawer */}
      <DetailPanel hit={selectedHit} onClose={() => setSelectedHit(null)} />

      {loading && loadingMessage && (
        <SearchProgressOverlay
          message={loadingMessage}
          cancelLabel={t.cancelSearch}
          onCancel={cancelSearch}
        />
      )}
    </div>
  );
}

function SunIcon() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="5" />
      <line x1="12" y1="1" x2="12" y2="3" />
      <line x1="12" y1="21" x2="12" y2="23" />
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
      <line x1="1" y1="12" x2="3" y2="12" />
      <line x1="21" y1="12" x2="23" y2="12" />
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
    </svg>
  );
}
