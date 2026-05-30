"use client";

import type { SearchHit } from "@/lib/types";
import { useLang } from "@/components/Providers";

type DisplayType = "o" | "oa";

interface Props {
  hit: SearchHit;
  type: DisplayType;
  onClick: () => void;
  selected?: boolean;
}

const STATUS_COLORS: Record<string, string> = {
  Published: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
  Unpublished: "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300",
  Errata: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300",
  Separate: "bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300",
  "In-chambers": "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
  "Relating-to": "bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300",
  Unknown: "bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400",
};

function formatDate(d?: string | null) {
  if (!d) return null;
  return new Date(d).toLocaleDateString("en-US", {
    year: "numeric", month: "short", day: "numeric",
  });
}

function formatDuration(seconds?: number) {
  if (!seconds) return null;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/** Best available title — falls back gracefully when caseName is empty. */
function resolveTitle(hit: SearchHit): string {
  const name = hit.caseName || hit.case_name;
  const nameFull = hit.caseNameFull || hit.case_name_full;
  if (name?.trim()) return name.trim();
  if (nameFull?.trim()) return nameFull.trim();
  const docket = hit.docketNumber || hit.docket_number;
  if (docket) return `Docket No. ${docket}`;
  if (hit.citation?.length) return hit.citation[0];
  return "Untitled Opinion";
}

export default function ResultCard({ hit, type, onClick, selected = false }: Props) {
  const { t } = useLang();
  const isAudio = type === "oa";
  const date = isAudio ? hit.dateArgued : (hit.dateFiled || hit.date_filed);
  const dateLabel = isAudio ? t.argued : t.filed;
  const judgeLabel = (hit.judges || hit.judge)?.includes(",") ? t.judgesPlural : t.judges;
  const title = resolveTitle(hit);
  const isTitleFallback = !(hit.caseName?.trim() || hit.case_name?.trim());

  return (
    <article
      onClick={onClick}
      className={`border cursor-pointer transition-all bg-white dark:bg-gray-800 ${
        selected
          ? "border-blue-500 dark:border-blue-400 shadow-md border-l-4"
          : "border-gray-200 dark:border-gray-700 hover:border-blue-300 dark:hover:border-blue-600 hover:shadow-sm border-l-4 border-l-transparent"
      }`}
    >
      <div className="p-4 flex items-start gap-3">
        {/* Left: all text content */}
        <div className="flex-1 min-w-0 space-y-1.5">

          {/* Title */}
          <p className={`font-semibold text-base leading-snug ${
            isTitleFallback
              ? "text-gray-500 dark:text-gray-400 italic"
              : "text-blue-700 dark:text-blue-400"
          }`}>
            {title}
          </p>

          {/* Primary meta row: citations + court + date */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
            {hit.citation?.length > 0 && (
              <span className="font-mono text-gray-600 dark:text-gray-300">
                {hit.citation.join(" · ")}
              </span>
            )}
            {(hit.court_citation_string || hit.court_id) && (
              <span className="font-semibold text-gray-700 dark:text-gray-200">
                {hit.court_citation_string || hit.court_id}
              </span>
            )}
            {date && (
              <span className="text-gray-500 dark:text-gray-400">
                {dateLabel}: {formatDate(date)}
              </span>
            )}
            {(hit.docketNumber || hit.docket_number) && !isTitleFallback && (
              <span className="text-gray-400 dark:text-gray-500">No. {hit.docketNumber || hit.docket_number}</span>
            )}
          </div>

          {/* Secondary meta row: judges + nature of suit + cite count + duration */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-gray-500 dark:text-gray-400">
            {(hit.judges || hit.judge) && (
              <span>
                <span className="font-medium text-gray-600 dark:text-gray-300">{judgeLabel}:</span>{" "}
                {hit.judges || hit.judge}
              </span>
            )}
            {hit.suitNature && (
              <span className="text-gray-400 dark:text-gray-500 italic">{hit.suitNature}</span>
            )}
            {!isAudio && hit.citeCount > 0 && (
              <span className="text-gray-400 dark:text-gray-500">
                {hit.citeCount.toLocaleString()} {t.citations}
              </span>
            )}
            {isAudio && hit.duration && (
              <span>⏱ {formatDuration(hit.duration)}</span>
            )}
          </div>

          {/* Snippet — highlighted text from the opinion (only present when there's a text query) */}
          {hit.snippet && (
            <p
              className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed line-clamp-2 pt-0.5 border-t border-gray-100 dark:border-gray-700"
              dangerouslySetInnerHTML={{ __html: hit.snippet }}
            />
          )}
        </div>

        {/* Right: badge + chevron */}
        <div className="flex flex-col items-end gap-2 shrink-0 pt-0.5">
          {!isAudio && hit.precedential_status && (
            <span className={`inline-block px-2 py-0.5 text-xs font-medium whitespace-nowrap ${
              STATUS_COLORS[hit.precedential_status] ?? "bg-gray-100 text-gray-600"
            }`}>
              {hit.precedential_status}
            </span>
          )}
          {isAudio && <span className="text-xl" title="Oral Argument Audio">🎙</span>}
          <svg className="w-4 h-4 text-gray-300 dark:text-gray-600 mt-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="square" d="M9 5l7 7-7 7" />
          </svg>
        </div>
      </div>
    </article>
  );
}
