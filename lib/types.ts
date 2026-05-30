// Types derived from law-db-structure.png (CourtListener DB schema)

// ── Courts ──────────────────────────────────────────────────────────────────

export interface Court {
  id: string;
  pacer_court_id?: number;
  full_name: string;
  short_name: string;
  citation_string: string;
  jurisdiction: CourtJurisdiction;
  has_opinion_scraper: boolean;
  has_oral_argument_scraper: boolean;
  in_use: boolean;
  position: number;
  date_modified: string;
}

export type CourtJurisdiction =
  | "F"   // Federal Appellate
  | "FD"  // Federal District
  | "FB"  // Federal Bankruptcy
  | "FBP" // Federal Bankruptcy Panel
  | "FS"  // Federal Special
  | "S"   // State Supreme
  | "SA"  // State Appellate
  | "ST"  // State Trial
  | "SS"  // State Special
  | "C"   // Committee
  | "T"   // Testing
  | "I"   // International
  | "R";  // Regional

// ── Docket ───────────────────────────────────────────────────────────────────

export interface Docket {
  id: number;
  resource_uri: string;
  court: string; // court id
  court_id: string;
  docket_number: string;
  docket_number_core?: string;
  case_name: string;
  case_name_short: string;
  case_name_full: string;
  date_created: string;
  date_modified: string;
  date_filed?: string;
  date_terminated?: string;
  date_last_filing?: string;
  source: number;
  appeal_from?: string;
  assigned_to?: string;
  referred_to?: string;
  cause?: string;
  nature_of_suit?: string;
  jury_demand?: string;
  jurisdiction_type?: string;
  pacer_case_id?: string;
  slug: string;
  absolute_url: string;
}

// ── Opinion Cluster ──────────────────────────────────────────────────────────

export type PrecedentialStatus =
  | "Published"
  | "Unpublished"
  | "Errata"
  | "Separate"
  | "In-chambers"
  | "Relating-to"
  | "Unknown";

export interface OpinionCluster {
  id: number;
  resource_uri: string;
  absolute_url: string;
  docket: string; // docket resource URI
  docket_id: number;
  sub_opinions: string[];
  citations: Citation[];
  judges: string;
  date_created: string;
  date_modified: string;
  date_filed: string;
  date_filed_is_approximate: boolean;
  slug: string;
  case_name: string;
  case_name_short: string;
  case_name_full: string;
  attorneys: string;
  nature_of_suit: string;
  posture: string;
  syllabus: string;
  headnotes: string;
  summary: string;
  disposition: string;
  history: string;
  other_dates: string;
  cross_reference: string;
  correction: string;
  citation_count: number;
  precedential_status: PrecedentialStatus;
  procedural_history: string;
  arguments: string;
  headmatter: string;
  blocked: boolean;
  date_blocked?: string;
  source: string;
  court_id: string;
  court: string;
  court_citation_string: string;
}

// ── Opinion ──────────────────────────────────────────────────────────────────

export type OpinionType =
  | "010combined"
  | "015unamimous"
  | "020lead"
  | "025plurality"
  | "030concurrence"
  | "035concurrenceinpart"
  | "040dissent"
  | "050addendum"
  | "060remittitur"
  | "070rehearing"
  | "080onthemerits"
  | "090onmotiontostrike";

export interface Opinion {
  id: number;
  resource_uri: string;
  absolute_url: string;
  cluster: string; // cluster resource URI
  cluster_id: number;
  author: string | null;
  author_id: number | null;
  joined_by: string[];
  type: OpinionType;
  sha1: string;
  page_count?: number;
  download_url?: string;
  local_path?: string;
  plain_text: string;
  html: string;
  html_lawbox: string;
  html_columbia: string;
  html_anon_2020: string;
  xml_harvard: string;
  html_with_citations: string;
  extracted_by_ocr: boolean;
  per_curiam: boolean;
  date_created: string;
  date_modified: string;
}

// ── Citation ─────────────────────────────────────────────────────────────────

export type CitationType =
  | "federal"
  | "state"
  | "scotus_early"
  | "lexis"
  | "neutral"
  | "west";

export interface Citation {
  volume: number;
  reporter: string;
  page: string;
  type: CitationType;
}

// ── Audio (Oral Arguments) ────────────────────────────────────────────────────

export interface Audio {
  id: number;
  resource_uri: string;
  absolute_url: string;
  docket: string;
  docket_id: number;
  source: string;
  case_name: string;
  case_name_short: string;
  case_name_full: string;
  panel: string[];
  judges: string;
  date_created: string;
  date_modified: string;
  date_argued?: string;
  date_reargued?: string;
  date_reargument_denied?: string;
  download_url?: string;
  local_path_mp3?: string;
  local_path_original_file?: string;
  duration?: number;
  processing_complete: boolean;
  blocked: boolean;
  date_blocked?: string;
  stt_status: number;
  stt_google_response?: string;
}

// ── Person (Judge) ────────────────────────────────────────────────────────────

export interface Person {
  id: number;
  resource_uri: string;
  name_first: string;
  name_middle: string;
  name_last: string;
  name_suffix: string;
  date_dob?: string;
  date_dod?: string;
  gender: string;
  race: string[];
  religion: string;
  slug: string;
  absolute_url: string;
}

// ── Search ────────────────────────────────────────────────────────────────────

export type SearchType = "o" | "r" | "rd" | "oa" | "p";

export interface SearchParams {
  // Full-text
  q?: string;
  // Case
  case_name?: string;
  // Citation
  citation?: string;
  // Docket
  docket_number?: string;
  // Court
  court?: string; // space-separated court IDs
  // Judge
  judge?: string;
  // Dates
  filed_after?: string;  // YYYY-MM-DD
  filed_before?: string;
  // Status
  stat_Published?: boolean;
  stat_Unpublished?: boolean;
  stat_Errata?: boolean;
  stat_Separate?: boolean;
  stat_In_chambers?: boolean;
  stat_Relating_to?: boolean;
  stat_Unknown?: boolean;
  // Neutral citation
  neutral_cite?: string;
  // Order
  order_by?: "score desc" | "dateArgued desc" | "dateArgued asc" | "dateFiled desc" | "dateFiled asc" | "citeCount desc" | "citeCount asc";
  // Pagination
  cursor?: string;
  page_size?: number;
  // Type
  type?: SearchType;
  // Oral arg specific
  argued_after?: string;
  argued_before?: string;
}

export interface SearchResult {
  count: string; // URL to count endpoint
  next: string | null;
  previous: string | null;
  results: SearchHit[];
}

export interface SearchHit {
  id: number;
  absolute_url: string;
  // CourtListener returns camelCase
  caseName: string;
  caseNameFull: string;
  // keep snake_case aliases for any legacy references
  case_name?: string;
  case_name_full?: string;
  citation: string[];
  court_id: string;
  court_citation_string: string;
  dateFiled: string;
  date_filed?: string;
  docket_id: number;
  docketNumber: string;
  docket_number?: string;
  judges: string;
  judge?: string;
  precedential_status: PrecedentialStatus;
  snippet: string;
  status: string;
  suitNature: string;
  citeCount: number;
  cluster_id: number;
  // Oral arg fields
  dateArgued?: string;
  duration?: number;
  panel_ids?: number[];
}

// ── Voice Query ───────────────────────────────────────────────────────────────

export interface VoiceQueryResult {
  status: "mapped" | "clarify";
  params?: Partial<SearchParams>;
  clarification?: string;
  transcript: string;
}
