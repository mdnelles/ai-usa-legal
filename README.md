# Legal Opinion Search

**Live site:** [https://ai-legal.mikenelles.com/](https://ai-legal.mikenelles.com/)

A Next.js web app for searching U.S. court opinions and oral arguments. Results come from the [CourtListener](https://www.courtlistener.com) API. Voice search uses Claude (Anthropic) to turn spoken queries into structured search parameters.

## Features

- **Opinion and oral argument search** — Full-text and field-based queries (case name, citation, docket number, judge, court, date range, precedential status)
- **Voice search** — Browser speech recognition plus Claude to map natural language into CourtListener params, with multi-turn clarification when a query is too vague
- **Result detail panel** — Slide-out drawer with cluster metadata, citations, judges, opinion text, PDF export, and read-aloud
- **Court filtering** — Searchable court picker grouped by jurisdiction (federal appellate, district, bankruptcy, state courts, and more)
- **English and Spanish UI** — Toggle between languages at runtime
- **Dark mode** — Light/dark theme toggle with persistence
- **Search progress overlay** — Full-screen modal with spinner during searches; cancel in-flight requests with the close button
- **API rate limiting** — Per-visitor limits on CourtListener and AI calls, with automatic retry after cooldown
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
- A [CourtListener API token](https://www.courtlistener.com/help/api/rest/#authentication) — free tier is **125 requests/day** per token (shared across dev and production if you use the same token)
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

Rate limiting is disabled automatically in tests (`RATE_LIMIT_DISABLED=true` in `jest.setup.ts`). For local development you can set `RATE_LIMIT_DISABLED=true` in `.env.local` to skip limits entirely.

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
| `RATE_LIMIT_SEARCH_SECONDS` | No | Minimum seconds between CourtListener API calls per visitor (default: `30`) |
| `RATE_LIMIT_AI_PER_MINUTE` | No | Maximum voice/AI requests per visitor per minute (default: `30`) |
| `RATE_LIMIT_DISABLED` | No | Set to `true` to disable API rate limiting (development only) |
| `PORT` | No | HTTP port for production (`3000` locally; `3006` on the live server) |

## Project structure

```
app/
  page.tsx                    # Main search UI
  verify/page.tsx             # Turnstile verification page
  api/
    search/route.ts           # Opinion and oral-argument search
    voice/route.ts            # Voice query → search params via Claude
    courts/route.ts           # Court list (not rate-limited)
    cluster/[id]/route.ts     # Cluster and opinion detail
    verify/route.ts           # Turnstile token validation
components/
  SearchForm.tsx              # Advanced search form
  VoiceSearch.tsx             # Voice input and clarification flow
  SearchProgressOverlay.tsx   # Full-screen search progress modal
  ResultCard.tsx              # Search result card
  DetailPanel.tsx             # Opinion cluster detail drawer
  Providers.tsx               # Dark mode and i18n context
lib/
  courtlistener.ts            # CourtListener API client
  rate-limit.ts               # Server-side rate limiting
  rate-limit-client.ts        # Client fetch helpers and auto-retry
  types.ts                    # Shared TypeScript types
  i18n.ts                     # English/Spanish translations
deploy/apache/                # Apache reverse-proxy config for production
.github/workflows/deploy.yml  # CI test + SSH deploy on push to main
__tests__/                    # Jest unit and integration tests
```

## API routes

| Route | Method | Description |
|-------|--------|-------------|
| `/api/search` | GET | Search opinions (`type=o`) or oral arguments (`type=oa`) |
| `/api/voice` | POST | Accepts transcript or message history; returns mapped search params or a clarification question |
| `/api/courts` | GET | Returns all in-use courts from CourtListener |
| `/api/cluster/[id]` | GET | Returns cluster metadata and associated opinions |
| `/api/verify` | POST | Validates a Cloudflare Turnstile token and sets a verification cookie |

## Production

The live site runs on Ubuntu behind Apache, which reverse-proxies to a Next.js process managed by pm2 on port **3006**.

```bash
npm run build
PORT=3006 npm run start
```

### Server layout

| Item | Value |
|------|-------|
| Domain | `ai-legal.mikenelles.com` |
| App path | `/var/www/ai-legal.mikenelles.com/app` |
| Process name | `ai-legal` (pm2) |
| App port | `3006` |
| Apache config | `deploy/apache/ai-legal.mikenelles.com.conf` |

First-time server setup:

```bash
sudo mkdir -p /var/www/ai-legal.mikenelles.com/app
sudo chown -R $USER:$USER /var/www/ai-legal.mikenelles.com/app
git clone https://github.com/mdnelles/ai-usa-legal.git /var/www/ai-legal.mikenelles.com/app
cd /var/www/ai-legal.mikenelles.com/app
# create .env.local with production API keys
npm ci && npm run build
PORT=3006 pm2 start npm --name ai-legal -- start
pm2 save
```

Install the Apache vhost, enable `proxy`, `proxy_http`, and `rewrite`, then run Certbot for TLS. See comments in `deploy/apache/ai-legal.mikenelles.com.conf` for full steps.

### Continuous deployment

Pushes to `main` trigger `.github/workflows/deploy.yml`:

1. **Test** — `npm ci` and `npm test`
2. **Deploy** — SSH to the server, `git pull`, `npm ci`, `npm run build`, `pm2 restart ai-legal`

Required GitHub Actions secrets: `SERVER_HOST`, `SERVER_USER`, `SSH_KEY`.

## Bot protection (optional)

The `/verify` page and `middleware.ts` support Cloudflare Turnstile gating. In the current codebase, the middleware matcher is empty and all traffic is allowed through. To enable verification, configure the Turnstile env vars and update `middleware.ts` to protect the routes you want gated.

## Data source

Search results and court metadata are fetched from CourtListener. This app does not host legal documents; it provides a search interface on top of CourtListener's public API.

## License

Private project.
