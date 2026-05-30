"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import type { SearchHit, OpinionCluster, Opinion } from "@/lib/types";
import { useLang } from "@/components/Providers";
import { getRateLimitErrorMessage } from "@/lib/rate-limit-client";

interface Props {
  hit: SearchHit | null;
  onClose: () => void;
}

interface ClusterDetail {
  cluster: OpinionCluster;
  opinions: Opinion[];
}

const STATUS_COLORS: Record<string, string> = {
  Published: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30",
  Unpublished: "bg-gray-500/20 text-gray-300 border border-gray-500/30",
  Errata: "bg-yellow-500/20 text-yellow-300 border border-yellow-500/30",
  Separate: "bg-purple-500/20 text-purple-300 border border-purple-500/30",
  "In-chambers": "bg-blue-500/20 text-blue-300 border border-blue-500/30",
  "Relating-to": "bg-orange-500/20 text-orange-300 border border-orange-500/30",
  Unknown: "bg-gray-500/20 text-gray-400 border border-gray-500/30",
};

const OPINION_TYPE_LABELS: Record<string, string> = {
  "010combined": "Combined",
  "015unamimous": "Unanimous",
  "020lead": "Lead Opinion",
  "025plurality": "Plurality",
  "030concurrence": "Concurrence",
  "035concurrenceinpart": "Concurrence in Part",
  "040dissent": "Dissent",
  "050addendum": "Addendum",
  "060remittitur": "Remittitur",
  "070rehearing": "Rehearing",
  "080onthemerits": "On the Merits",
  "090onmotiontostrike": "On Motion to Strike",
};

function formatDate(d?: string | null) {
  if (!d) return null;
  return new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

function stripHtml(html: string) {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function getExcerpt(op: Opinion, maxLen = 2000) {
  const raw = op.plain_text || stripHtml(op.html_with_citations || op.html || "");
  return raw.slice(0, maxLen);
}

function Pill({ label, color }: { label: string; color?: string }) {
  return (
    <span className={`inline-block px-2 py-0.5 text-xs font-medium ${color ?? "bg-blue-500/20 text-blue-300 border border-blue-500/30"}`}>
      {label}
    </span>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="px-6 py-5">
      <h3 className="text-[10px] font-bold uppercase tracking-[0.15em] text-gray-500 dark:text-gray-500 mb-4">{title}</h3>
      {children}
    </section>
  );
}

function Field({ label, value }: { label: string; value?: React.ReactNode }) {
  if (!value) return null;
  return (
    <div className="grid grid-cols-[140px_1fr] gap-2 py-2 border-b border-gray-100 dark:border-white/5 last:border-0">
      <span className="text-xs text-gray-400 dark:text-gray-500 pt-0.5">{label}</span>
      <span className="text-sm text-gray-700 dark:text-gray-200 leading-snug">{value}</span>
    </div>
  );
}

/** Build an ordered list of {label, value} pairs to speak aloud. */
function buildReadScript(
  hit: SearchHit,
  cluster: OpinionCluster | undefined,
  opinions: Opinion[]
): { label: string; value: string }[] {
  const items: { label: string; value: string }[] = [];

  const add = (label: string, value?: string | null | number) => {
    if (value) items.push({ label, value: String(value) });
  };

  const caseName = hit.caseName || hit.case_name || cluster?.case_name || "";
  add("Case", caseName);

  const citations = hit.citation ?? [];
  if (citations.length) add("Citation", citations.join(", "));

  add("Court", hit.court_citation_string || hit.court_id);
  add("Date Filed", formatDate(hit.dateFiled || hit.date_filed || cluster?.date_filed));
  add("Docket Number", hit.docketNumber || hit.docket_number);
  add("Judge", hit.judges || hit.judge || cluster?.judges);
  add("Attorneys", cluster?.attorneys);
  add("Status", hit.precedential_status || cluster?.precedential_status);
  add("Nature of Suit", hit.suitNature || cluster?.nature_of_suit);
  add("Citations received", hit.citeCount > 0 ? `Cited ${hit.citeCount} times` : null);
  add("Posture", cluster?.posture);
  add("Disposition", cluster?.disposition);
  add("Procedural history", cluster?.procedural_history);
  add("Summary", cluster?.summary);

  // First ~400 chars of the lead opinion
  const lead = opinions[0];
  if (lead) {
    const text = getExcerpt(lead, 400);
    if (text) add("Opinion excerpt", text);
  }

  return items;
}

export default function DetailPanel({ hit, onClose }: Props) {
  const { lang, t } = useLang();
  const [detail, setDetail] = useState<ClusterDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [activeOpinionIdx, setActiveOpinionIdx] = useState(0);
  const [excerptExpanded, setExcerptExpanded] = useState(false);
  const [reading, setReading] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!hit) { setDetail(null); setFetchError(null); return; }
    setDetail(null);
    setFetchError(null);
    setActiveOpinionIdx(0);
    setExcerptExpanded(false);
    window.speechSynthesis?.cancel();
    setReading(false);
    setLoading(true);
    fetch(`/api/cluster/${hit.cluster_id}`)
      .then(async (r) => {
        if (r.status === 429) {
          const msg = await getRateLimitErrorMessage(r, lang, "search");
          throw new Error(msg ?? t.rateLimitSearch.replace("{seconds}", "10"));
        }
        if (!r.ok) throw new Error("Failed to load case details");
        return r.json();
      })
      .then(setDetail)
      .catch((e) => setFetchError(e instanceof Error ? e.message : "Failed to load case details"))
      .finally(() => setLoading(false));
  }, [hit?.cluster_id, lang, t.rateLimitSearch]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Stop speech when panel closes
  useEffect(() => {
    if (!hit) {
      window.speechSynthesis?.cancel();
      setReading(false);
    }
  }, [hit]);

  const stopReading = useCallback(() => {
    window.speechSynthesis?.cancel();
    setReading(false);
  }, []);

  const handleSavePDF = useCallback(() => {
    if (!hit) return;
    const cluster = detail?.cluster;
    const opinions = detail?.opinions ?? [];
    const caseName = hit.caseName || hit.case_name || cluster?.case_name || "";
    const citations = (hit.citation ?? []).join(" · ");
    const status = hit.precedential_status || cluster?.precedential_status || "";

    const field = (label: string, value?: string | null | number) =>
      value
        ? `<tr><td class="label">${label}</td><td class="value">${value}</td></tr>`
        : "";

    const section = (title: string, rows: string) =>
      rows.trim()
        ? `<div class="section"><div class="section-title">${title}</div><table>${rows}</table></div>`
        : "";

    const partiesRows = [
      field("Judge(s)", hit.judges || hit.judge || cluster?.judges),
      field("Attorneys", cluster?.attorneys),
      field("Nature of Suit", hit.suitNature || cluster?.nature_of_suit),
    ].join("");

    const proceduralRows = [
      field("Posture", cluster?.posture),
      field("Procedural History", cluster?.procedural_history),
      field("History", cluster?.history),
      field("Disposition", cluster?.disposition),
    ].join("");

    const identityRows = [
      field("Full Case Name", cluster?.case_name_full || hit.caseNameFull),
      field("Short Name", cluster?.case_name_short),
      field("Court", hit.court_citation_string || hit.court_id),
      field("Docket No.", hit.docketNumber || hit.docket_number),
      field("Date Filed", formatDate(hit.dateFiled || hit.date_filed || cluster?.date_filed)),
      field("Other Dates", cluster?.other_dates),
      field("Precedential Status", status),
      field("Citations", citations || null),
      field("Cited By", hit.citeCount > 0 ? `${hit.citeCount.toLocaleString()} cases` : null),
    ].join("");

    const summaryParts: string[] = [];
    if (cluster?.summary) summaryParts.push(`<p><strong>Summary:</strong> ${cluster.summary}</p>`);
    if (cluster?.syllabus) summaryParts.push(`<p><strong>Syllabus:</strong> ${cluster.syllabus}</p>`);
    if (cluster?.headnotes) summaryParts.push(`<p><strong>Headnotes:</strong> ${cluster.headnotes}</p>`);
    if (cluster?.arguments) summaryParts.push(`<p><strong>Arguments:</strong> ${cluster.arguments}</p>`);

    const opinionParts: string[] = [];
    for (const op of opinions) {
      const text = getExcerpt(op, 4000);
      if (text) {
        const label = OPINION_TYPE_LABELS[op.type] ?? op.type;
        const ocrNote = op.extracted_by_ocr ? " (OCR extracted)" : "";
        opinionParts.push(`<p><strong>${label}${ocrNote}:</strong></p><p class="opinion-text">${text}</p>`);
      }
    }

    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>${caseName}</title>
<style>
  body { font-family: Georgia, serif; font-size: 12px; color: #111; margin: 40px; line-height: 1.5; }
  h1 { font-size: 18px; margin-bottom: 4px; }
  .citations { font-family: monospace; font-size: 11px; color: #555; margin-bottom: 16px; }
  .section { margin-bottom: 24px; }
  .section-title { font-size: 9px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.15em; color: #888; margin-bottom: 8px; border-bottom: 1px solid #ddd; padding-bottom: 4px; }
  table { width: 100%; border-collapse: collapse; }
  td { padding: 5px 8px 5px 0; vertical-align: top; border-bottom: 1px solid #f0f0f0; }
  td.label { width: 140px; color: #666; font-size: 11px; }
  td.value { font-size: 12px; }
  .opinion-text { font-size: 11px; color: #333; white-space: pre-wrap; background: #f9f9f9; padding: 12px; border: 1px solid #eee; margin-top: 4px; }
  p { margin: 0 0 8px; }
  @media print { body { margin: 20px; } }
</style>
</head>
<body>
<h1>${caseName}</h1>
${citations ? `<div class="citations">${citations}</div>` : ""}
${section("Case Identity", identityRows)}
${partiesRows.trim() ? section("Parties & Counsel", partiesRows) : ""}
${proceduralRows.trim() ? section("Procedural History", proceduralRows) : ""}
${summaryParts.length ? `<div class="section"><div class="section-title">Summary & Analysis</div>${summaryParts.join("")}</div>` : ""}
${opinionParts.length ? `<div class="section"><div class="section-title">Opinion Text (${opinions.length} opinion${opinions.length > 1 ? "s" : ""})</div>${opinionParts.join("<hr style='margin:12px 0;border:none;border-top:1px solid #eee'>")}</div>` : ""}
</body>
</html>`;

    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); }, 400);
  }, [hit, detail]);

  const startReading = useCallback(() => {
    if (!hit || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();

    const script = buildReadScript(hit, detail?.cluster, detail?.opinions ?? []);
    if (!script.length) return;

    setReading(true);

    // Speak each label+value as its own utterance so the browser
    // pauses naturally between them (browsers clip long single utterances).
    let idx = 0;

    const speakNext = () => {
      if (idx >= script.length) {
        setReading(false);
        return;
      }
      const { label, value } = script[idx++];
      const utt = new SpeechSynthesisUtterance(`${label}: ${value}`);
      utt.rate = 0.95;
      utt.pitch = 1;
      utt.onend = () => {
        // small gap between items
        setTimeout(speakNext, 300);
      };
      utt.onerror = () => setReading(false);
      window.speechSynthesis.speak(utt);
    };

    speakNext();
  }, [hit, detail]);

  const open = !!hit;
  const cluster = detail?.cluster;
  const opinions = detail?.opinions ?? [];
  const activeOpinion = opinions[activeOpinionIdx];
  const caseName = hit?.caseName || hit?.case_name || cluster?.case_name || "";
  const citations = hit?.citation ?? [];
  const status = hit?.precedential_status || cluster?.precedential_status;

  const excerpt = activeOpinion ? getExcerpt(activeOpinion, excerptExpanded ? 6000 : 2000) : "";
  const excerptFull = activeOpinion ? getExcerpt(activeOpinion, 6000) : "";

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-black/40 backdrop-blur-sm transition-opacity duration-300 ${open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"}`}
      />

      {/* Drawer */}
      <div
        ref={panelRef}
        className={`fixed top-0 right-0 z-50 h-full w-full max-w-2xl bg-white dark:bg-gray-950 shadow-2xl border-l border-gray-200 dark:border-white/10 flex flex-col transition-transform duration-300 ease-in-out ${open ? "translate-x-0" : "translate-x-full"}`}
      >
        {/* Header band */}
        <div className="shrink-0 bg-gray-900 dark:bg-black border-b border-white/10 px-6 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0 space-y-1.5">
              <h2 className="text-lg font-bold text-white leading-snug">{caseName}</h2>
              {citations.length > 0 && (
                <p className="text-xs font-mono text-gray-400 leading-relaxed">{citations.join(" · ")}</p>
              )}
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {status && <Pill label={status} color={STATUS_COLORS[status]} />}
                {hit?.court_citation_string && (
                  <Pill label={hit.court_citation_string} color="bg-white/10 text-gray-300 border border-white/20" />
                )}
                {(hit?.citeCount ?? 0) > 0 && (
                  <Pill label={`Cited ${hit!.citeCount.toLocaleString()}×`} color="bg-white/10 text-gray-300 border border-white/20" />
                )}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0 mt-0.5">
              {/* Save as PDF button */}
              {!loading && hit && (
                <button
                  onClick={handleSavePDF}
                  title="Save as PDF"
                  className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border border-white/20 bg-white/10 text-gray-300 hover:bg-white/20 transition-colors"
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="square" strokeLinejoin="miter" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5 5-5M12 15V3" />
                  </svg>
                  Save as PDF
                </button>
              )}
              {/* Read page button */}
              {!loading && (
                <button
                  onClick={reading ? stopReading : startReading}
                  title={reading ? "Stop reading" : "Read page aloud"}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border transition-colors ${
                    reading
                      ? "border-red-400/50 bg-red-500/20 text-red-300 hover:bg-red-500/30"
                      : "border-white/20 bg-white/10 text-gray-300 hover:bg-white/20"
                  }`}
                >
                  {reading ? (
                    <>
                      <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                        <rect x="6" y="6" width="12" height="12" />
                      </svg>
                      Stop
                    </>
                  ) : (
                    <>
                      <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77 0-4.28-2.99-7.86-7-8.77z"/>
                      </svg>
                      Read Page
                    </>
                  )}
                </button>
              )}
              <button
                onClick={onClose}
                className="p-1.5 text-gray-400 hover:text-white transition-colors"
                aria-label="Close"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="square" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto divide-y divide-gray-100 dark:divide-white/5">
          {loading && (
            <div className="flex items-center justify-center py-24 text-gray-400">
              <svg className="animate-spin h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
              Loading case details…
            </div>
          )}

          {!loading && fetchError && (
            <div className="px-6 py-8 text-sm text-red-600 dark:text-red-400">
              {fetchError}
            </div>
          )}

          {!loading && !fetchError && hit && (
            <>
              {/* ── Case Identity ── */}
              <Section title="Case Identity">
                <Field label="Full Case Name" value={cluster?.case_name_full || hit.caseNameFull || null} />
                <Field label="Short Name" value={cluster?.case_name_short || null} />
                <Field label="Court" value={hit.court_citation_string || hit.court_id} />
                <Field label="Docket No." value={hit.docketNumber || hit.docket_number || null} />
                <Field label="Date Filed" value={formatDate(hit.dateFiled || hit.date_filed || cluster?.date_filed)} />
                <Field label="Other Dates" value={cluster?.other_dates || null} />
                <Field label="Precedential Status" value={
                  status ? <span className={`inline-block px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[status] ?? ""}`}>{status}</span> : null
                } />
                <Field label="Citations" value={citations.length > 0 ? citations.join(" · ") : null} />
                <Field label="Cited By" value={hit.citeCount > 0 ? `${hit.citeCount.toLocaleString()} cases` : null} />
                <Field label="Citation Count" value={cluster?.citation_count ? `${cluster.citation_count.toLocaleString()} total` : null} />
              </Section>

              {/* ── Parties & Counsel ── */}
              {(hit.judges || hit.judge || cluster?.judges || cluster?.attorneys) && (
                <Section title="Parties & Counsel">
                  <Field label="Judge(s)" value={hit.judges || hit.judge || cluster?.judges || null} />
                  <Field label="Attorneys" value={cluster?.attorneys || null} />
                  <Field label="Nature of Suit" value={hit.suitNature || cluster?.nature_of_suit || null} />
                </Section>
              )}

              {/* ── Procedural History ── */}
              {(cluster?.posture || cluster?.procedural_history || cluster?.history || cluster?.disposition) && (
                <Section title="Procedural History">
                  <Field label="Posture" value={cluster?.posture || null} />
                  <Field label="Procedural History" value={cluster?.procedural_history || null} />
                  <Field label="History" value={cluster?.history || null} />
                  <Field label="Disposition" value={cluster?.disposition || null} />
                  <Field label="Cross-Reference" value={cluster?.cross_reference || null} />
                  <Field label="Correction" value={cluster?.correction || null} />
                </Section>
              )}

              {/* ── Summary & Analysis ── */}
              {(cluster?.summary || cluster?.syllabus || cluster?.headnotes || cluster?.arguments || cluster?.headmatter) && (
                <Section title="Summary & Analysis">
                  {cluster?.summary && (
                    <div className="mb-4">
                      <p className="text-xs text-gray-400 mb-1.5">Summary</p>
                      <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">{cluster.summary}</p>
                    </div>
                  )}
                  {cluster?.syllabus && (
                    <div className="mb-4">
                      <p className="text-xs text-gray-400 mb-1.5">Syllabus</p>
                      <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">{cluster.syllabus}</p>
                    </div>
                  )}
                  {cluster?.headnotes && (
                    <div className="mb-4">
                      <p className="text-xs text-gray-400 mb-1.5">Headnotes</p>
                      <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-line">{cluster.headnotes}</p>
                    </div>
                  )}
                  {cluster?.arguments && (
                    <div className="mb-4">
                      <p className="text-xs text-gray-400 mb-1.5">Arguments</p>
                      <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">{cluster.arguments}</p>
                    </div>
                  )}
                </Section>
              )}

              {/* ── Opinions ── */}
              {opinions.length > 0 && (
                <Section title={`Opinion Text (${opinions.length} opinion${opinions.length > 1 ? "s" : ""})`}>
                  {opinions.length > 1 && (
                    <div className="flex gap-1.5 mb-4 flex-wrap">
                      {opinions.map((op, i) => (
                        <button
                          key={op.id}
                          onClick={() => { setActiveOpinionIdx(i); setExcerptExpanded(false); }}
                          className={`px-3 py-1 text-xs font-medium border transition-colors ${
                            activeOpinionIdx === i
                              ? "bg-blue-600 text-white border-blue-600"
                              : "bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-400 border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700"
                          }`}
                        >
                          {OPINION_TYPE_LABELS[op.type] ?? op.type}
                          {op.per_curiam ? " (Per Curiam)" : ""}
                        </button>
                      ))}
                    </div>
                  )}

                  {activeOpinion && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-3 text-xs text-gray-400">
                        {activeOpinion.per_curiam && <span className="italic">Per Curiam</span>}
                        {activeOpinion.page_count && <span>{activeOpinion.page_count} pages</span>}
                        {activeOpinion.extracted_by_ocr && <span className="text-amber-500">OCR extracted</span>}
                      </div>

                      {excerpt ? (
                        <>
                          <div className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap font-serif bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 p-4 max-h-96 overflow-y-auto">
                            {excerpt}
                            {!excerptExpanded && excerptFull.length > 2000 && (
                              <span className="text-gray-400"> […]</span>
                            )}
                          </div>
                          {excerptFull.length > 2000 && (
                            <button
                              onClick={() => setExcerptExpanded((v) => !v)}
                              className="text-xs text-blue-500 hover:text-blue-400 underline"
                            >
                              {excerptExpanded ? "Show less" : "Show more text"}
                            </button>
                          )}
                        </>
                      ) : (
                        <p className="text-sm italic text-gray-400 dark:text-gray-500">No text preview available for this opinion.</p>
                      )}
                    </div>
                  )}
                </Section>
              )}

              {/* ── External Links ── */}
              <Section title="External Links">
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`https://www.courtlistener.com${hit.absolute_url}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors"
                  >
                    Read Full Opinion ↗
                  </a>
                  <a
                    href={`https://www.courtlistener.com/docket/${hit.docket_id}/`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 border border-gray-300 dark:border-white/20 text-gray-700 dark:text-gray-300 text-sm font-medium hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                  >
                    View Docket ↗
                  </a>
                  <a
                    href={`https://www.courtlistener.com/?q=${encodeURIComponent(`cites:(${hit.cluster_id})`)}&type=o&order_by=score+desc`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 border border-gray-300 dark:border-white/20 text-gray-700 dark:text-gray-300 text-sm font-medium hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                  >
                    Cases Citing This ↗
                  </a>
                  {activeOpinion?.download_url && (
                    <a
                      href={activeOpinion.download_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 border border-gray-300 dark:border-white/20 text-gray-700 dark:text-gray-300 text-sm font-medium hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                    >
                      Download PDF ↗
                    </a>
                  )}
                </div>
              </Section>
            </>
          )}
        </div>
      </div>
    </>
  );
}
