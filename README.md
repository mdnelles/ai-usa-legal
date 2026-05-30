# Legal Opinion Search

A Next.js web app for searching U.S. court opinions and oral arguments. Data comes from the [CourtListener](https://www.courtlistener.com) API, with optional AI-powered voice search that turns spoken queries into structured search parameters.

## Features

- **Opinion and oral argument search** — Full-text and field-based queries (case name, citation, docket number, judge, court, date range, precedential status)
- **Voice search** — Browser speech recognition plus Claude (Anthropic) to map natural language into CourtListener search params, with multi-turn clarification when a query is too vague
- **Result detail panel** — Slide-out view with cluster metadata, citations, judges, and opinion text
- **Court filtering** — Searchable court picker grouped by jurisdiction (federal appellate, district, bankruptcy, state courts, and more)
- **English and Spanish UI** — Toggle between languages at runtime
- **Dark mode** — Light/dark theme toggle
- **Optional bot protection** — Cloudflare Turnstile verification page and middleware (currently disabled)

## Tech stack

- [Next.js 16](https://nextjs.org) (App Router)
- React 19
- TypeScript
- Tailwind CSS 4
- [CourtListener REST API v4](https://www.courtlistener.com/help/api/rest/)
- [Anthropic SDK](https://docs.anthropic.com) (voice query mapping)
- Jest + React Testing Library

## Prerequisites

- Node.js 20+
- A [CourtListener API token](https://www.courtlistener.com/help/api/rest/#authentication)
- An [Anthropic API key](https://console.anthropic.com/) (required for voice search)

## Getting started

1. Clone the repository and install dependencies:

```bash
npm install
```

2. Create a `.env.local` file in the project root:

```env
COURTLISTENER_API_TOKEN=your_courtlistener_token
ANTHROPIC_API_KEY=your_anthropic_api_key

# Optional — only needed if Turnstile verification is enabled
NEXT_PUBLIC_TURNSTILE_SITE_KEY=your_turnstile_site_key
TURNSTILE_SECRET_KEY=your_turnstile_secret_key
```

3. Start the development server:

```bash
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npm test` | Run the test suite |
| `npm run test:watch` | Run tests in watch mode |
| `npm run test:coverage` | Run tests with coverage |

## Environment variables

| Variable | Required | Description |
|----------|----------|-------------|
| `COURTLISTENER_API_TOKEN` | Yes | API token for CourtListener |
| `ANTHROPIC_API_KEY` | Yes (voice search) | Anthropic API key used by `/api/voice` |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | No | Cloudflare Turnstile site key for `/verify` |
| `TURNSTILE_SECRET_KEY` | No | Cloudflare Turnstile secret for `/api/verify` |
| `RATE_LIMIT_SEARCH_SECONDS` | No | Minimum seconds between CourtListener API calls per visitor (default: `10`) |
| `RATE_LIMIT_AI_PER_MINUTE` | No | Maximum voice/AI requests per visitor per minute (default: `10`) |
| `RATE_LIMIT_DISABLED` | No | Set to `true` to disable API rate limiting (development only) |

## Project structure

```
app/
  page.tsx              # Main search UI
  verify/page.tsx       # Turnstile verification page
  api/
    search/route.ts     # Proxies opinion and oral-argument searches
    voice/route.ts      # Maps spoken queries to search params via Claude
    courts/route.ts     # Returns the court list
    cluster/[id]/route.ts  # Fetches cluster and opinion detail
    verify/route.ts     # Validates Turnstile tokens
components/
  SearchForm.tsx        # Advanced search form
  VoiceSearch.tsx       # Voice input and clarification flow
  ResultCard.tsx        # Search result card
  DetailPanel.tsx       # Opinion cluster detail drawer
  Providers.tsx         # Dark mode and i18n context
lib/
  courtlistener.ts      # CourtListener API client
  types.ts              # Shared TypeScript types
  i18n.ts               # English/Spanish translations
__tests__/              # Jest unit and integration tests
```

## API routes

| Route | Method | Description |
|-------|--------|-------------|
| `/api/search` | GET | Search opinions (`type=o`) or oral arguments (`type=oa`) |
| `/api/voice` | POST | Accepts a transcript or message history; returns mapped search params or a clarification question |
| `/api/courts` | GET | Returns all in-use courts from CourtListener |
| `/api/cluster/[id]` | GET | Returns cluster metadata and associated opinions |
| `/api/verify` | POST | Validates a Cloudflare Turnstile token and sets a verification cookie |

## Production build

```bash
npm run build
npm run start
```

The app listens on port 3000 by default. Set `PORT` to use a different port.

## Bot protection (optional)

The `/verify` page and `middleware.ts` support Cloudflare Turnstile gating. In the current codebase, the middleware matcher is empty and all traffic is allowed through. To enable verification, configure the Turnstile env vars and update `middleware.ts` to protect the routes you want gated.

## Data source

Search results and court metadata are fetched from CourtListener. This app does not host legal documents itself; it provides a search interface on top of CourtListener's public API.

## License

Private project.
