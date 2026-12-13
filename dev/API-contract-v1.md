# API contract v1 (LOCKED, Dev Lead, DEV-3). Changes only via PR approved by Dev Lead + CoS.
Supersedes v0. JSON under /api/*, same-origin only (no CORS). German texts come from the server. Content (content/*.json) is bundled in Functions, never served as static files. Times are ISO-8601 UTC; the UI formats them in Europe/Berlin.

## Auth and session
- Admin CLI creates a couple and prints two links `https://<host>/c#{token}` (A and B); the token sits in the URL fragment, so it is never sent to the server, never in access logs or Referer. Token = 128-bit CSPRNG, base64url, stored only as SHA-256 hash.
- `/c` serves the static app shell. The app reads `location.hash`, calls POST /api/session {token}, then calls history.replaceState right after the POST returns. The fragment never goes into an API URL, error reporting or telemetry.
- Success sets cookie `s` (value = token; HttpOnly, Secure, SameSite=Strict, Path=/api, Max-Age 90 days). Every request re-hashes it, so revoke/rotate takes effect at once. Cookie is never logged.
- All non-GET requests need header `X-App: 1` (else 403 {}).
- Rate limit on POST /api/session: 10 failed tries per IP per 15 min → 429 {} + Retry-After: 900. Other endpoints: 60 req/min per session.

## Errors (body always JSON)
404 {} invalid or revoked token (identical for both) · 401 {} no/invalid cookie · 403 {code:"consent_required"} · 400 {code:"invalid"} validation / body > 8 KB · 409 {code:"conflict"} · 429 {}.

## Consent gate
Only endpoints 1, 2, 3, 11 work before consent. All others return 403 consent_required until BOTH partners have accepted. Server holds the current consent text version.

| # | Endpoint | Request | Response |
|---|---|---|---|
| 1 | POST /api/session | {token} | 204 + cookie |
| 2 | GET /api/me | | {role:"A"\|"B", consent:{me:bool, partner:bool}, today:"YYYY-MM-DD" (Berlin), puzzleDay:1..14} |
| 3 | POST /api/consent | {accepted:true, adult:true} | 204 (stores time + textVersion; repeat = 204) |
| 4 | GET /api/puzzle/today | | {day, title, clue (my half only), hint, myAnswer:str\|null, partnerAnswered:bool, solved:bool\|null, solution:str\|null} |
| 5 | POST /api/puzzle/today/answer | {text: 1..200 chars} | same as 4; second submit = 409 |
| 6 | GET /api/cards | | [{id, revealed:bool, done:bool, title:str\|null, text:str\|null, cost, place, minutes}] all 30, order by id; title/text null until revealed |
| 7 | POST /api/cards/{id}/reveal | | card (idempotent) |
| 8 | POST /api/cards/{id}/done | | card; 409 if not revealed; idempotent |
| 9 | GET /api/memories | | [{id, text, author:"me"\|"partner", at, cardId:int\|null}] newest first |
| 10 | POST /api/memories | {text: 1..2000 chars, cardId?: int} | memory, 201; cardId must be a revealed card else 400 |
| 11 | DELETE /api/data | {confirm:true} | 204: purges all couple data, revokes both tokens, clears cookie; allowed before consent; UI warns it deletes for both |

## Rules both sides rely on
- **Day:** Berlin calendar day. startDate = day the couple was created. puzzleDay = (daysSinceStart mod 14) + 1. Only today's puzzle exists; no catch-up of missed days.
- **Puzzle:** role A gets clueA, role B gets clueB. One answer per partner per day (second = 409), no edit. Match: Unicode NFC, trim, case-insensitive, spaces/hyphens removed, leading article (der/die/das/ein/eine) ignored, compared with `acceptedAnswers`. `solved` and `solution` stay null until BOTH have answered; then solved = both match, and solution is always shown. `hint` is static text from content (no state).
- **Cards and dates are shared per couple:** either partner may reveal or mark done; both see it. No undo.
- **Memories:** add-only in Phase 1; the only removal is DELETE /api/data.
- **No push:** the UI refetches on page focus and every 30 s while the puzzle waits for the partner.
- **Every response:** Referrer-Policy: no-referrer · Cache-Control: no-store · X-Robots-Tag: noindex · CSP default-src 'self'; frame-ancestors 'none' · X-Content-Type-Options: nosniff · HSTS. No third-party scripts, fonts, analytics.
- **Logs:** route template, status, time only; never cookie or body (token is only in the fragment). Staging check (Security Lead): no Cookie header appears in any log.; retention 30 days (Log Analytics, free allowance; see dev/IaC-notes.md).

## Data (Azure Cosmos DB for Table, free tier, West Europe or Germany West Central per dev/IaC-notes.md; encryption at rest; same Azure.Data.Tables SDK and table design)
Partner(tokenHash, coupleId, role, status) · Couple(coupleId, startDate, createdAt) · Answer(coupleId, day, role, text, at) · Scratch(coupleId, cardId, revealedAt, doneAt) · Memory(coupleId, id, text, author, at) · Consent(coupleId, role, at, textVersion). Every Function authorizes by coupleId taken from the cookie, never from the request.

## Admin (CLI only, Danial, MFA): create-couple, list (no tokens), revoke, rotate (new token, old hash dead), purge, purge-all (end of test). Links are never printed to the terminal: the CLI writes them to a local file with mode 600, which Danial deletes after sending.
**Backups:** Cosmos DB periodic backup only (no continuous), shortest retention; purge removes live data at once, backup copies expire per dev/IaC-notes.md (to be stated in the privacy notice).
## Go/stop counters (Phase 1) are derived from Answer/Scratch timestamps, no extra table. Estimates unchanged: backend 15 pd, frontend 15 pd. Cut order: counters, animations.
