# LinkLens API contract

Base path: `/api`. JSON in, JSON out. Authenticated routes need `Authorization: Bearer <token>`.
Errors always look like `{ "error": { "code": "VALIDATION", "message": "…", "details": [{ "field", "message" }] } }`.

| Method | Path | Body / query | Success |
|---|---|---|---|
| GET | `/health` | | `{ status, time }` |
| GET | `/integrations` | | Which optional providers are configured (booleans only, never keys) |
| POST | `/auth/register` | `{ name, email, password (min 10) }` | `201 { token, user }` |
| POST | `/auth/login` | `{ email, password }` | `{ token, user }` |
| GET | `/auth/me` | | `{ user }` |
| PATCH | `/auth/me` | `{ name }` | `{ user }` |
| POST | `/auth/password` | `{ currentPassword, newPassword }` | `{ ok: true }` |
| POST | `/investigations/url` | `{ url, activeChecks? }` | `201 { investigation }` |
| POST | `/investigations/domain` | `{ domain, activeChecks? }` | `201 { investigation }` |
| POST | `/investigations/email` | `{ raw }` (max 500 KB) | `201 { investigation }` |
| GET | `/investigations` | `type, level, reviewStatus, q, page, limit` | `{ items, total, page, limit }` (no evidence payload) |
| GET | `/investigations/:id` | | `{ investigation }` (full evidence) |
| PATCH | `/investigations/:id` | `{ reviewStatus?, notes? }` | `{ investigation }` |
| DELETE | `/investigations/:id` | | `204` |
| DELETE | `/investigations` | | `{ deleted }` |
| GET | `/dashboard` | | totals, byLevel, byType, 14-day trend, recentActivity, recentDomains, alerts |
| GET | `/reports/summary` | `days (1-365), format=json|md` | summary JSON or Markdown |
| GET | `/reports/investigations/:id` | `format=md|json` | Markdown (default) or JSON download |
| GET | `/lab/scenarios` | | list with the caller's progress |
| GET | `/lab/scenarios/:id` | | scenario without answers |
| POST | `/lab/scenarios/:id/submit` | `{ verdict: "phishing"|"legitimate", flagged: [hotspotId] }` | `{ result, progress }` |

## URL investigation object

```jsonc
{
  "id": "…", "type": "url", "target": "https://…", "host": "…", "createdAt": "…",
  "reviewStatus": "unreviewed|reviewed|escalated|dismissed", "notes": "",
  "assessment": {
    "score": 0-100, "level": "low|moderate|high|critical", "label": "…", "summary": "…",
    "confidence": "limited|partial|broad", "caveat": "…", "scoringModel": "…",
    "coverage": { "ran": [{ "id", "label" }], "notRun": [{ "id", "label", "reason" }] }
  },
  "stages": [ // always in this order
    { "id": "submitted|structure|domain|reputation|findings|assessment",
      "label": "…", "status": "completed|warning|failed|unavailable", "summary": "…", "durationMs": 0, "details": {} }
  ],
  "findings": [{ "id", "stage", "severity": "info|low|medium|high|critical", "points", "title", "explanation", "evidence": {} }],
  "recommendations": [{ "id", "priority", "text" }],
  "threatIntel": [{ "provider", "label", "status": "checked|not_configured|failed", "verdict": "flagged|no_match|no_record|null", "detail" }]
}
```

Stage statuses are produced by the server from checks that actually ran. `unavailable` means the check could not run
(for example no API key); `failed` means it ran and errored. Neither is ever reported as `completed`.
The client adds two transient display states, `waiting` and `analyzing`, which never come from the server.

## Domain investigation object
Same `assessment`, `findings`, `recommendations`, `threatIntel`, plus `structure`, `dns`, `registration`, `tls`
(each `{ status: ok|none|unavailable|failed|not_run, … }`) and `graph: { nodes: [{ id, label, kind, detail }], edges: [{ source, target, label }] }`.
Every graph node is built from a returned record. Nothing is inferred.

## Email investigation object
`headers`, `comparison { from, replyTo, returnPath, mismatches }`, `auth { supplied, spf, dkim, dmarc, note }`,
`body { text, truncated }`, `highlights [{ id, start, end, text, category, severity, title, explanation, ruleId }]`
(offsets index into `body.text`), `links`, `attachments`, plus the shared fields above.
