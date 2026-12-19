# LinkLens

**A phishing and scam investigation workspace with a spatial interface.**
Paste a suspicious link, email or domain. LinkLens breaks it into evidence you can inspect, explains every point of its score, and states plainly which checks did *not* run.

- **Frontend:** React 18, Vite, Tailwind CSS, Framer Motion, React Flow, Recharts, Lucide, Axios
- **Backend:** Node.js 18.18+, Express 5, Mongoose (MongoDB), Zod, JWT
- **No mock data.** Every figure and finding comes from the backend. Unavailable intelligence is shown as unavailable.

---

## Contents
1. [What it does](#what-it-does) · 2. [How the score works](#how-the-score-works) · 3. [Security model](#security-model)
4. [Quick start on Windows](#quick-start-on-windows) · 5. [MongoDB setup](#mongodb-setup) · 6. [Environment variables](#environment-variables)
7. [Optional API keys](#optional-api-keys) · 8. [Tests](#tests) · 9. [Deployment](#deployment-render--vercel--mongodb-atlas)
10. [Project layout](#project-layout) · 11. [Known limitations](#known-limitations) · 12. [Troubleshooting](#troubleshooting)

API reference: [`docs/API.md`](docs/API.md)

---

## What it does

| Area | Behaviour |
|---|---|
| **Spatial shell** | Floating navigation dock (icon rail with expandable labels, bottom bar on phones), floating command bar (quick URL, search with `Ctrl+K`, quick actions, notifications, theme, account), perspective floor and layered translucent panels. |
| **URL investigation** | Six-stage map: Submitted URL → URL structure → Domain intelligence → Threat reputation → Security findings → Final assessment. Click or use arrow keys to inspect any stage; its evidence opens in a contextual panel. Reduced motion or a small screen swaps the map for a linear stage list. |
| **Email investigation** | Parses pasted source with `mailparser`, shows the body as plain text with clickable phrase highlights, compares From / Reply-To / Return-Path, reports SPF / DKIM / DMARC *only if present in supplied headers*, analyses links by structure (never opened), reviews attachment names. |
| **Domain intelligence** | DNS (A, AAAA, NS, MX, TXT, CAA, SPF, DMARC), RDAP registration, optional TLS certificate, optional reputation. The relationship graph is built only from records that came back. |
| **Phishing lab** | Five missions on fictional organisations, graded server-side (answers never reach the browser). Includes a legitimate message so learners are rewarded for *not* over-flagging. |
| **History, review, reports** | Search/filter saved investigations, set review status and notes, export Markdown/JSON, print to PDF from the browser. |
| **Dashboard** | Totals, high-risk count, items needing review, risk distribution, 14-day trend, recent domains, activity timeline, all computed from stored investigations. A new account sees an empty state. |

### What "honest" means here
- **Never "safe".** The lowest label is *Few indicators*, and every result carries a caveat.
- **No silent passes.** A provider without a key is `not_configured`, a provider error is `failed`. Neither counts as a clean result.
- **DNS failures are not "domain missing".** The server only claims a domain does not exist after a control lookup proves its resolver works.
- **Animations mirror results.** While a request runs, all stages pulse as *analyzing* (the server reports nothing until it finishes). When it returns, each node takes the status the server reported.

## How the score works
The score is the **sum of points** awarded by individual findings (cap 100). Each finding lists its points, explanation and evidence. Thresholds: **20** moderate, **45** high, **70** critical. A confirmed hit from a threat-intelligence provider sets a floor of 75 (90 for two or more). The radial gauge plots this exact number with tick marks at the thresholds. *Coverage* (`limited` / `partial` / `broad`) says how many independent checks ran, not how safe the target is.

## Security model
- **Submitted URLs are never opened by default.** Structure analysis is pure string/DNS-suffix logic.
- **Live checks are opt-in per request** and can be disabled server-wide (`ALLOW_ACTIVE_CHECKS=false`). They are: a redirect trace (headers only, body never read, max 5 hops) and a TLS handshake (no HTTP request).
- **SSRF protection** (`server/src/security/ssrf.js`, `safeFetch.js`): http/https only; no embedded credentials; port allow-list (80, 443, 8080, 8443); internal names refused; IPv4 *and* IPv6 private, loopback, link-local, CGNAT, multicast, 6to4, NAT64, documentation and IPv4-mapped ranges refused (fails closed on anything unparsable); decimal/hex IP forms are normalised before checking; **every resolved address must be public**; the socket is **pinned to the validated IP** (defeats DNS rebinding); **every redirect hop is re-validated**.
- **Email content is data, not markup.** The server extracts text; the client renders it through React text nodes and `<mark>` buttons. No `dangerouslySetInnerHTML` anywhere.
- **Auth:** bcrypt (cost 12), JWT (HS256, 7 d default), constant-time-ish login (dummy hash for unknown users), per-route rate limits, generic credential errors.
- **Validation:** Zod on every body and query; ObjectId format check on `:id`; 600 KB body cap; per-user data isolation (every query is scoped by `userId`).
- **Transport/headers:** Helmet on the API, strict CORS allow-list, CSP and security headers for the frontend in `client/vercel.json`.
- **Token storage:** the JWT lives in `localStorage` so the static frontend and API can be hosted on different domains. This trades some XSS exposure for deploy simplicity; the strict CSP and absence of raw-HTML rendering mitigate it. If you host both under one domain, switching to an httpOnly cookie is a worthwhile hardening.

---

## Quick start on Windows

**Prerequisites**
1. **Node.js 18.18 or newer (20 LTS recommended).** Download from <https://nodejs.org>, then verify in PowerShell: `node -v` and `npm -v`.
2. **MongoDB**, either local (Community Server) or free Atlas. See [MongoDB setup](#mongodb-setup).
3. Optional: Git.

**Install**
```powershell
cd LinkLens
npm run install:all          # installs server/ and client/ dependencies
copy server\.env.example server\.env
copy client\.env.example client\.env   # optional for local dev
```

**Configure `server\.env`** (open in Notepad):
1. `MONGODB_URI`: leave the local default if you installed MongoDB locally, or paste your Atlas string.
2. `JWT_SECRET`: generate one and paste it:
   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

**Run**
```powershell
.\start-dev.bat
```
(In PowerShell the leading `.\` is required. In Command Prompt you can type `start-dev.bat`.) This opens two windows (API on <http://localhost:5000>, web app on <http://localhost:5173>) and your browser. Or manually in two terminals: `npm run dev:server` and `npm run dev:client`.

Create an account on the sign-in screen, then investigate a link.

> If PowerShell blocks scripts, use **Command Prompt** instead, or run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

## MongoDB setup

### Option A: local (Windows)
1. Download **MongoDB Community Server** (MSI) from <https://www.mongodb.com/try/download/community>.
2. In the installer choose **Complete**, keep **Install MongoDB as a Service**. (MongoDB Compass is optional.)
3. Verify the service is running: open *Services* → `MongoDB Server` → *Running*, or in PowerShell `Get-Service MongoDB`.
4. Use `MONGODB_URI=mongodb://127.0.0.1:27017/linklens`. The database and collections are created automatically on first use.

### Option B: MongoDB Atlas (free, also used for production)
1. Sign up at <https://www.mongodb.com/atlas> and create a free **M0** cluster.
2. **Database Access** → *Add New Database User* (username + strong password; "Read and write to any database").
3. **Network Access** → *Add IP Address*. For local development use *Add Current IP Address*. For Render's free tier use `0.0.0.0/0` (Render's free instances have no fixed IP). If you do, rely on a strong database password.
4. **Database** → *Connect* → *Drivers* → copy the string and add the database name:
   `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/linklens?retryWrites=true&w=majority`
   URL-encode special characters in the password (`@` → `%40`).

## Environment variables

`server/.env` (see `server/.env.example`)

| Variable | Required | Purpose |
|---|---|---|
| `MONGODB_URI` | yes | MongoDB connection string |
| `JWT_SECRET` | yes | 32+ random characters. The server refuses to start without it |
| `JWT_EXPIRES_IN` | no | Default `7d` |
| `PORT` | no | Default `5000` (Render sets this itself) |
| `CLIENT_ORIGIN` | yes in production | Comma-separated allowed browser origins, e.g. `https://linklens.vercel.app` |
| `ALLOW_ACTIVE_CHECKS` | no | `true` (default) lets users opt in to redirect/TLS checks |
| `RDAP_ENABLED` | no | `true` (default) looks up registration data via `rdap.org` |
| `GOOGLE_SAFE_BROWSING_API_KEY`, `VIRUSTOTAL_API_KEY`, `URLHAUS_AUTH_KEY` | no | See below |

`client/.env` (see `client/.env.example`)

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Leave blank locally (Vite proxies `/api` to `localhost:5000`). In production set to `https://<your-render-service>.onrender.com/api` |

Real `.env` files are git-ignored and excluded from the release ZIP.

## Optional API keys
LinkLens works with **none** of these. Without them the *Threat reputation* stage shows **Not run** and the report lists the missing providers under "checks that did not run".

| Provider | Key | Notes |
|---|---|---|
| Google Safe Browsing v4 | `GOOGLE_SAFE_BROWSING_API_KEY` | Free API key from Google Cloud Console (enable "Safe Browsing API"). Checks the URL against Google's lists. |
| VirusTotal v3 | `VIRUSTOTAL_API_KEY` | Free community key has low rate limits. LinkLens only **looks up** existing analyses and never submits URLs. |
| abuse.ch URLhaus | `URLHAUS_AUTH_KEY` | Free Auth-Key from <https://auth.abuse.ch>. |

RDAP registration lookups need no key but do need outbound internet access to `rdap.org`.

## Tests
```powershell
npm run test            # runs server and client suites
npm --prefix server test
npm --prefix client test
npm run build           # production build of the frontend
```
- **Server (Vitest + Supertest, 82 tests):** SSRF guard (IPv4/IPv6/obfuscated/rebinding), redirect tracer, URL analyzer, scoring, threat-intel honesty, DNS honesty, email parsing and highlight offsets, lab grading and answer secrecy, and full API flows (auth, validation, isolation, history, dashboard, reports, headers, CORS).
- **Client (Vitest + Testing Library, 21 tests):** stage-state derivation (nothing "completed" without a server result), flow edges, keyboard navigation, risk gauge wording, URL and email pages including validation and API-failure behaviour.
- The API tests use an in-memory repository so they run without MongoDB. Production always uses MongoDB.

## Deployment: Render + Vercel + MongoDB Atlas

**1. Atlas:** follow [Option B](#option-b-mongodb-atlas-free-also-used-for-production) and keep the connection string.

**2. API on Render**
1. Push the repository to GitHub.
2. Render → *New* → *Blueprint* → select the repo (it reads `render.yaml`), or *New Web Service* with **Root Directory** `server`, **Build** `npm ci`, **Start** `npm start`, **Health check** `/api/health`.
3. Set environment variables: `MONGODB_URI`, `CLIENT_ORIGIN` (fill in after step 3; you can edit it later), keep the generated `JWT_SECRET`, plus any optional keys.
4. Deploy and note the URL, e.g. `https://linklens-api.onrender.com`. Check `https://…/api/health`.
   *Free instances sleep after inactivity, so the first request can take about a minute.*

**3. Frontend on Vercel**
1. Vercel → *Add New Project* → import the repo, set **Root Directory** to `client` (framework preset: Vite).
2. Environment variable: `VITE_API_URL = https://linklens-api.onrender.com/api`.
3. Deploy. `client/vercel.json` already provides SPA routing and security headers.
4. Copy the Vercel URL back into Render's `CLIENT_ORIGIN` (no trailing slash) and redeploy the API.

**4. Verify:** open the Vercel URL, register, run a URL investigation, then check *Settings → Detection coverage*.

Outbound DNS, RDAP and TLS checks run from Render's network, so results reflect what Render's servers can see.

## Project layout
```
LinkLens/
├─ server/                    Express API
│  ├─ src/security/           ssrf.js (guard), safeFetch.js (pinned redirect trace and TLS handshake)
│  ├─ src/services/           urlAnalyzer, emailAnalyzer, domainIntel, threatIntel, scoring,
│  │                          investigate (orchestration), dashboard, report, labScenarios, brands
│  ├─ src/routes/             auth, investigations, misc (dashboard, reports, lab, system)
│  ├─ src/repos/              mongoRepo (production), memoryRepo (tests only)
│  ├─ src/db/                 Mongoose models and connection
│  └─ tests/
├─ client/                    React + Vite app
│  └─ src/
│     ├─ services/            http.js and api.js: the only place that talks to the backend
│     ├─ components/layout/   SpatialShell, FloatingDock, CommandBar, AmbientBackground
│     ├─ components/graph/    InvestigationMap/Graph/StageNode/StageList, RelationGraph, graphUtils
│     ├─ components/findings/ FindingsList, StageDetails, Coverage, Recommendations, ReviewBar
│     ├─ components/ui/       primitives, RiskGauge, Popover
│     ├─ components/charts/   RiskDonut, TrendArea (lazy)
│     ├─ pages/               Overview, URL, Email, Domain, Lab, History, Reports, Settings, Auth
│     └─ test/
├─ docs/API.md                API contract
├─ render.yaml                Render blueprint
└─ start-dev.bat              Windows launcher
```

## Known limitations
- **Heuristics, not verdicts.** Lexical analysis can miss novel attacks and can flag legitimate sites. The brand list is finite and English/India/US-centric.
- **Reputation depends on your keys.** With none configured, coverage is `limited` at best.
- **Email authentication is not re-verified.** SPF/DKIM/DMARC are read from headers the receiving server added. Headers inserted by an attacker cannot be distinguished from genuine ones.
- **Dashboard aggregates use the latest 500 investigations** per account (the UI says so when truncated).
- **No page content analysis.** LinkLens never downloads or renders the destination page, so cloned-page and kit-signature detection are out of scope.
- **Provider integrations** (Safe Browsing, VirusTotal, URLhaus) follow the public API documentation and are covered by mocked-response tests, but were not exercised against the live services in the development environment.
- **Decorative WebGL/Three.js was deliberately not used.** Depth is achieved with CSS and SVG, which keeps mobile performance and battery use low.
- JWT in `localStorage` (see Security model). No email verification or password reset flow is included.

## Troubleshooting
| Symptom | Fix |
|---|---|
| Register or sign-in returns an error | Open <http://localhost:5000/api/health>. `"db":"down"` means MongoDB is unreachable. The API window prints a `[database]` line with the exact MongoDB error and a hint (e.g. Atlas user lacks write access, wrong password, IP not allowed) |
| API exits with "Invalid configuration" | `server\.env` is missing or `JWT_SECRET` is shorter than 32 characters |
| `MongooseServerSelectionError` | MongoDB service not running (local), or your IP is not allow-listed / password not URL-encoded (Atlas) |
| Browser shows "Cannot reach the LinkLens API" | API not running; in production, check `VITE_API_URL` ends with `/api` |
| CORS error in production | `CLIENT_ORIGIN` must exactly match the Vercel URL (scheme + host, no trailing slash) |
| DNS or RDAP shown as unavailable | The server has no outbound DNS or internet access. The UI says so instead of guessing |
| Port 5000 or 5173 in use | Change `PORT` in `server\.env`; set `VITE_PROXY_TARGET` for the client |
#   L i n k - L e n s  
 