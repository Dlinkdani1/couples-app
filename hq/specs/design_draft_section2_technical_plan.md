# Spec section 2: Technical plan (Phase 1, 20-couple test)
Status: decisions approved by the owner on 13 Dec 2026. Merge into hq/specs/design_draft.md on Sulfur / in the repo.

## Decisions (owner-approved)
- Test couples: owner's own circle plus referrals, no public posting. Target 30 yeses for 20 active couples.
- Language: German. Cloud: Azure Static Web Apps + Functions + Table Storage, region Germany West Central.
- Access: 2 private links per couple (partner A/B), no accounts. Admin = CLI run by Danial (Azure MFA).
- Content: 14 split-clue puzzles, 30 scratch-card dates (marketing/MKT-3-content-draft.md), bundled server-side.
- Scope freeze: no photos. Cut order if late: counters, animations, memory edit/delete.

## Features
Daily puzzle (day = (days since start mod 14)+1, Berlin calendar day), scratch cards (reveal/done), memory book (text),
consent page (both partners, 18+), "delete our data" (purge + revoke both links), privacy notice + Impressum pages,
privacy-safe counters for the 24 Jan go/stop.

## API contract v0 (lock by 16 Dec)
POST /api/session, GET /api/me, POST /api/consent, GET /api/puzzle/today, POST /api/puzzle/today/answer,
GET /api/cards, POST /api/cards/{id}/reveal, POST /api/cards/{id}/done, GET/POST /api/memories, DELETE /api/data.
Errors: uniform 404 invalid token, 401 no session, 403 consent_required, 429 rate limit.

## Security gate (Security Lead SEC-1, items 1-11 MUST before first link)
128-bit tokens stored as hash; token moves from URL to HttpOnly cookie; no-referrer, CSP, HSTS, no-store; no tokens in logs;
logs kept max 30 days; rate limiting; per-couple authorization; EU region only; secrets in Key Vault; CI dependency + secret scan;
consent record; delete flow. Sign-off after verification on staging.

## Effort and dates
backend-dev 15 pd, frontend-dev 15 pd, in parallel, + Security review.
16 Dec API lock · 18 Dec scope freeze · 23 Dec content (done 13 Dec) · 4-6 Jan security review · 9 Jan test start · 24 Jan go/stop · 7 Feb launch.

## Owner to-dos (blocking)
1. Private GitHub repo + Claude GitHub App access. 2. Azure subscription with MFA. 3. Legal check + fill in [NAME]/[ADRESSE]/[EMAIL]. 4. Send recruitment WhatsApps.
