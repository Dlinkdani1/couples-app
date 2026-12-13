# Board (status as of 13 Dec 2026)

## Done
- MKT-1, MKT-2: idea research (files still on Sulfur, to be copied into marketing/research/)
- Spec section 1 (overview, goals): approved (file on Sulfur, to be copied into hq/specs/design_draft.md)
- Spec section 2 (technical plan): approved, hq/specs/design_draft_section2_technical_plan.md
- DEV-1/DEV-2: scope + estimates, API contract v0 (dev/API-contract-v0.md)
- SEC-1: Phase-1 security requirements (security/SEC-1-requirements.md)
- MKT-3: 14 puzzles, 30 dates, consent, privacy notice + Impressum drafts: owner-approved (content/, marketing/)

## Next
| ID | Owner | Task | Due |
|---|---|---|---|
| ~~DEV-3~~ | Dev Lead | API contract v1 locked (PR #1, merged 13 Dec) | done |
| — | Owner | Confirm scope freeze | 18 Dec |
| — | Owner | Azure subscription with MFA | 18 Dec |
| — | Owner | Legal check, fill in name/address/email | 23 Dec |
| — | Owner | Send recruiting WhatsApps, target 30 yeses | 5 Jan |
| SEC-2 | Security Lead | Review on staging | 4–6 Jan |
| — | All | Test start | 9 Jan |
| — | Owner | Go/stop | 24 Jan |

## DEV-6 scratch cards + memory book (merged 13 Dec, PR #4)
- Verified by CoS: `npm test` 15/15 pass; backend review (cards hidden until reveal, per-couple keys, cardId checks); frontend has no innerHTML (memory text cannot inject HTML).
- Unverified: real Functions host routing (two functions on `memories`, `{id}` params), finger scratch on a real phone, screen reader.

## DEV-5 local test environment (merged 13 Dec, PR #3)
- Verified by CoS: `npm test` 7/7 pass; code review of token/cookie/consent/purge/admin CLI.
- Unverified: `npm run dev` (Functions Core Tools + SWA CLI could not be installed in the cloud sessions). Owner's first run on Sulfur is the real test.
- For SEC-2: rate limiter keys on the first X-Forwarded-For entry (client-controllable) and is per instance. Low risk with 128-bit tokens; fix before public launch.

## Verification log (Chief of Staff, 13 Dec, via web search of learn.microsoft.com)
- DEV-4 #3 Cosmos DB free tier: VERIFIED. 1000 RU/s + 25 GB free for the account's lifetime; opt in at creation; usage above is billed. https://learn.microsoft.com/en-us/azure/cosmos-db/free-tier
- DEV-4 #2 SWA region: PARTLY VERIFIED. Official FAQ: managed Functions run in the region chosen at creation; no official region list found. Community Q&A (2021 and 2026) lists 5 regions incl. West Europe, not Germany West Central. Check in the portal at creation.
- DEV-4 #4 Cosmos periodic backup retention: UNVERIFIED. Read it in the portal at creation and put it in the privacy notice.
- DEV-4 #1, #6, #7: UNVERIFIED (not searched). Budget alert is the safety net.

## Open decisions
- Adults-only intimacy game: parked, owner decides later.
