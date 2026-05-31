"use client";

import { useState, useEffect } from "react";
import type { SearchParams, Court, SearchType } from "@/lib/types";
import { useLang } from "@/components/Providers";

const PRECEDENTIAL_STATUSES = [
  { key: "stat_Published", label: "Published" },
  { key: "stat_Unpublished", label: "Unpublished" },
  { key: "stat_Errata", label: "Errata" },
  { key: "stat_Separate", label: "Separate" },
  { key: "stat_In_chambers", label: "In-chambers" },
  { key: "stat_Relating_to", label: "Relating-to" },
  { key: "stat_Unknown", label: "Unknown" },
] as const;

const ORDER_OPTIONS_EN = [
  { value: "score desc", label: "Relevance" },
  { value: "dateFiled desc", label: "Date Filed (newest)" },
  { value: "dateFiled asc", label: "Date Filed (oldest)" },
  { value: "citeCount desc", label: "Citation Count (most)" },
  { value: "citeCount asc", label: "Citation Count (least)" },
] as const;

const ORDER_OPTIONS_ES = [
  { value: "score desc", label: "Relevancia" },
  { value: "dateFiled desc", label: "Fecha (más reciente)" },
  { value: "dateFiled asc", label: "Fecha (más antigua)" },
  { value: "citeCount desc", label: "Citas (más)" },
  { value: "citeCount asc", label: "Citas (menos)" },
] as const;

const JURISDICTION_GROUPS = [
  { label: "Federal Appellate", labelEs: "Federal Apelación", value: "F" },
  { label: "Federal District", labelEs: "Federal Distrito", value: "FD" },
  { label: "Federal Bankruptcy", labelEs: "Federal Quiebra", value: "FB" },
  { label: "State Supreme", labelEs: "Supremo Estatal", value: "S" },
  { label: "State Appellate", labelEs: "Apelación Estatal", value: "SA" },
  { label: "State Trial", labelEs: "Juicio Estatal", value: "ST" },
];

const input =
  "w-full border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500";

const select =
  "border border-gray-300 dark:border-gray-600 px-2 py-1.5 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500";

interface Props {
  initialParams?: Partial<SearchParams>;
  onSearch: (params: SearchParams) => void;
  searchType: SearchType;
  onSearchTypeChange: (t: SearchType) => void;
}

export default function SearchForm({
  initialParams = {},
  onSearch,
  searchType,
  onSearchTypeChange,
}: Props) {
  const { t, lang } = useLang();
  const orderOptions = lang === "es" ? ORDER_OPTIONS_ES : ORDER_OPTIONS_EN;

  const [q, setQ] = useState(initialParams.q ?? "");
  const [caseName, setCaseName] = useState(initialParams.case_name ?? "");
  const [citation, setCitation] = useState(initialParams.citation ?? "");
  const [docketNumber, setDocketNumber] = useState(initialParams.docket_number ?? "");
  const [judge, setJudge] = useState(initialParams.judge ?? "");
  const [filedAfter, setFiledAfter] = useState(initialParams.filed_after ?? "");
  const [filedBefore, setFiledBefore] = useState(initialParams.filed_before ?? "");
  const [arguedAfter, setArguedAfter] = useState(initialParams.argued_after ?? "");
  const [arguedBefore, setArguedBefore] = useState(initialParams.argued_before ?? "");
  const [orderBy, setOrderBy] = useState<SearchParams["order_by"]>(initialParams.order_by ?? "score desc");
  const [neutralCite, setNeutralCite] = useState(initialParams.neutral_cite ?? "");
  const [selectedCourts, setSelectedCourts] = useState<string[]>(
    initialParams.court ? initialParams.court.split(" ") : []
  );
  const [statuses, setStatuses] = useState<Record<string, boolean>>({
    stat_Published: initialParams.stat_Published ?? true,
    stat_Unpublished: initialParams.stat_Unpublished ?? true,
    stat_Errata: initialParams.stat_Errata ?? false,
    stat_Separate: initialParams.stat_Separate ?? false,
    stat_In_chambers: initialParams.stat_In_chambers ?? false,
    stat_Relating_to: initialParams.stat_Relating_to ?? false,
    stat_Unknown: initialParams.stat_Unknown ?? false,
  });
  const [courts, setCourts] = useState<Court[]>([]);
  const [jurisdictionFilter, setJurisdictionFilter] = useState<string>("");
  const [courtSearch, setCourtSearch] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    fetch("/api/courts")
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok || !Array.isArray(data)) return;
        setCourts(data);
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (initialParams.q !== undefined) setQ(initialParams.q);
    if (initialParams.case_name !== undefined) setCaseName(initialParams.case_name);
    if (initialParams.citation !== undefined) setCitation(initialParams.citation);
    if (initialParams.docket_number !== undefined) setDocketNumber(initialParams.docket_number);
    if (initialParams.judge !== undefined) setJudge(initialParams.judge);
    if (initialParams.filed_after !== undefined) setFiledAfter(initialParams.filed_after);
    if (initialParams.filed_before !== undefined) setFiledBefore(initialParams.filed_before);
    if (initialParams.court !== undefined)
      setSelectedCourts(initialParams.court ? initialParams.court.split(" ") : []);
    if (initialParams.stat_Published !== undefined)
      setStatuses((s) => ({ ...s, stat_Published: initialParams.stat_Published! }));
    if (initialParams.stat_Unpublished !== undefined)
      setStatuses((s) => ({ ...s, stat_Unpublished: initialParams.stat_Unpublished! }));
  }, [initialParams]);

  const filteredCourts = courts.filter((c) => {
    const matchesJurisdiction = jurisdictionFilter ? c.jurisdiction === jurisdictionFilter : true;
    const matchesSearch = courtSearch
      ? c.full_name.toLowerCase().includes(courtSearch.toLowerCase()) ||
        c.id.toLowerCase().includes(courtSearch.toLowerCase())
      : true;
    return matchesJurisdiction && matchesSearch;
  });

  const toggleCourt = (id: string) =>
    setSelectedCourts((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch({
      type: searchType,
      q: q || undefined,
      case_name: caseName || undefined,
      citation: citation || undefined,
      docket_number: docketNumber || undefined,
      judge: judge || undefined,
      filed_after: filedAfter || undefined,
      filed_before: filedBefore || undefined,
      argued_after: arguedAfter || undefined,
      argued_before: arguedBefore || undefined,
      neutral_cite: neutralCite || undefined,
      order_by: orderBy,
      court: selectedCourts.length > 0 ? selectedCourts.join(" ") : undefined,
      ...Object.fromEntries(Object.entries(statuses).map(([k, v]) => [k, v || undefined])),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Type tabs */}
      <div className="flex gap-1 border-b border-gray-200 dark:border-gray-700">
        {(["o", "oa"] as SearchType[]).map((t2) => (
          <button
            key={t2}
            type="button"
            onClick={() => onSearchTypeChange(t2)}
            className={`px-4 py-2 text-sm font-medium transition-colors ${
              searchType === t2
                ? "bg-blue-600 text-white"
                : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
            }`}
          >
            {t2 === "o" ? t.opinions : t.oralArguments}
          </button>
        ))}
      </div>

      {/* Main query */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          {t.searchQuery}
        </label>
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={lang === "es" ? 'ej. "primera enmienda" AND escuela' : 'e.g. "first amendment" AND school'}
          className={input}
        />
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
          {t.searchQueryHint}{" "}
          <code className="bg-gray-100 dark:bg-gray-700 px-1 rounded">citation:(410 U.S. 113)</code>
        </p>
      </div>

      {/* Advanced toggle */}
      <button
        type="button"
        onClick={() => setShowAdvanced(!showAdvanced)}
        className="text-sm text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
      >
        {showAdvanced ? "▾" : "▸"} {t.advancedOptions}
      </button>

      {showAdvanced && (
        <div className="space-y-5 border border-gray-200 dark:border-gray-700 p-4 bg-gray-50 dark:bg-gray-800/50">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.caseName}</label>
              <input type="text" value={caseName} onChange={(e) => setCaseName(e.target.value)} placeholder={t.caseNamePlaceholder} className={input} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.citation}</label>
              <input type="text" value={citation} onChange={(e) => setCitation(e.target.value)} placeholder={t.citationPlaceholder} className={input} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.docketNumber}</label>
              <input type="text" value={docketNumber} onChange={(e) => setDocketNumber(e.target.value)} placeholder={t.docketNumberPlaceholder} className={input} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.judge}</label>
              <input type="text" value={judge} onChange={(e) => setJudge(e.target.value)} placeholder={t.judgePlaceholder} className={input} />
            </div>
          </div>

          {searchType === "o" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.filedAfter}</label>
                <input type="date" value={filedAfter} onChange={(e) => setFiledAfter(e.target.value)} className={input} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.filedBefore}</label>
                <input type="date" value={filedBefore} onChange={(e) => setFiledBefore(e.target.value)} className={input} />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.arguedAfter}</label>
                <input type="date" value={arguedAfter} onChange={(e) => setArguedAfter(e.target.value)} className={input} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.arguedBefore}</label>
                <input type="date" value={arguedBefore} onChange={(e) => setArguedBefore(e.target.value)} className={input} />
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t.neutralCite}</label>
            <input type="text" value={neutralCite} onChange={(e) => setNeutralCite(e.target.value)} placeholder={t.neutralCitePlaceholder} className={input} />
          </div>

          {searchType === "o" && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">{t.precedentialStatus}</label>
              <div className="flex flex-wrap gap-3">
                {PRECEDENTIAL_STATUSES.map(({ key, label }) => (
                  <label key={key} className="flex items-center gap-1.5 text-sm cursor-pointer text-gray-700 dark:text-gray-300">
                    <input
                      type="checkbox"
                      checked={statuses[key] ?? false}
                      onChange={(e) => setStatuses((s) => ({ ...s, [key]: e.target.checked }))}
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    {label}
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Court selector */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              {t.courts}{" "}
              {selectedCourts.length > 0 && (
                <span className="text-blue-600 dark:text-blue-400">({selectedCourts.length} {t.courtsSelected})</span>
              )}
            </label>
            <div className="flex gap-2 mb-2 flex-wrap">
              <input
                type="text"
                value={courtSearch}
                onChange={(e) => setCourtSearch(e.target.value)}
                placeholder={t.searchCourts}
                className={`flex-1 min-w-[180px] ${input}`}
              />
              <select
                value={jurisdictionFilter}
                onChange={(e) => setJurisdictionFilter(e.target.value)}
                className={select}
              >
                <option value="">{t.allJurisdictions}</option>
                {JURISDICTION_GROUPS.map((j) => (
                  <option key={j.value} value={j.value}>
                    {lang === "es" ? j.labelEs : j.label}
                  </option>
                ))}
              </select>
              {selectedCourts.length > 0 && (
                <button type="button" onClick={() => setSelectedCourts([])} className="text-xs text-red-500 hover:underline">
                  {t.clearSelection}
                </button>
              )}
            </div>
            <div className="border border-gray-200 dark:border-gray-600 max-h-48 overflow-y-auto bg-white dark:bg-gray-800">
              {filteredCourts.length === 0 ? (
                <p className="p-3 text-sm text-gray-400 dark:text-gray-500">{t.noCourtsFound}</p>
              ) : (
                filteredCourts.slice(0, 100).map((court) => (
                  <label
                    key={court.id}
                    className={`flex items-center gap-2 px-3 py-1.5 text-sm cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700 ${
                      selectedCourts.includes(court.id) ? "bg-blue-50 dark:bg-blue-900/30" : ""
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selectedCourts.includes(court.id)}
                      onChange={() => toggleCourt(court.id)}
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="font-mono text-xs text-gray-400 dark:text-gray-500 w-16 shrink-0">{court.id}</span>
                    <span className="truncate text-gray-800 dark:text-gray-200">{court.full_name}</span>
                  </label>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Order + Submit */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">{t.sortBy}</label>
          <select value={orderBy} onChange={(e) => setOrderBy(e.target.value as SearchParams["order_by"])} className={select}>
            {orderOptions.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          className="ml-auto px-6 py-2 bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {t.search}
        </button>
      </div>
    </form>
  );
}
