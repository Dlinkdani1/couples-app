# API contract v0 (Dev Lead, DEV-2). Lock by 16 Dec.
JSON under /api/*. German texts come from the server. Puzzle and date content is bundled in Functions, never public static files.

**Auth:** link /c/{token} → page calls POST /api/session; the token leaves the URL at once (history.replace).
Session = HttpOnly + Secure + SameSite=Strict cookie. All writes need header `X-App: 1`.
**Errors:** 404 {} for any invalid/revoked token (uniform) · 401 {} no session · 403 {code:"consent_required"} · 429 {} rate limit.

| # | Endpoint | Request | Response |
|---|---|---|---|
| 1 | POST /api/session | {token} | 204 + cookie |
| 2 | GET /api/me | | {role:"A\|B", consent:{me,partner}, day, startDate} |
| 3 | POST /api/consent | {accepted:true, adult:true} | 204 (stores timestamp + text version) |
| 4 | GET /api/puzzle/today | | {day, clue, hint, myAnswer\|null, partnerAnswered, solved\|null, solution\|null} (solution only once both answered) |
| 5 | POST /api/puzzle/today/answer | {text ≤200} | same as 4; second submit = 409 |
| 6 | GET /api/cards | | [{id, revealed, done, title\|null, text\|null}] |
| 7 | POST /api/cards/{id}/reveal | | card (idempotent) |
| 8 | POST /api/cards/{id}/done | | card |
| 9 | GET /api/memories | | [{id, text, author:"me\|partner", at, cardId\|null}] newest first |
| 10 | POST /api/memories | {text ≤2000, cardId?} | memory, 201 |
| 11 | DELETE /api/data | {confirm:true} | 204: purges the couple, revokes both tokens, clears cookie; UI warns it deletes for both |

**Every response:** Referrer-Policy: no-referrer · Cache-Control: no-store · CSP default-src 'self'.
**Logs:** route template only, never URL or cookie; retention 30 days.
**Day:** Berlin calendar day; puzzle = (daysSinceStart mod 14) + 1. Answer match ignores case, articles and spaces.
**Data (Table Storage, Germany West Central):** Partner(tokenHash, coupleId, role, status) · Couple(coupleId, startDate, createdAt) ·
Answer(coupleId, day, role, text, at) · Scratch(coupleId, cardId, revealedAt, doneAt) · Memory(coupleId, id, text, author, at) · Consent(coupleId, role, at, textVersion).
**Estimates:** backend 15 pd, frontend 15 pd, in parallel. Cut order if late: counters, animations, memory edit/delete.
