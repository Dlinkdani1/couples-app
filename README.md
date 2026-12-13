# couples-app
Private couples web app: a daily split-clue puzzle for two, scratch-card dates and a memory book.
Phase 1 is a closed test with 20 couples from 9 Jan 2027. See `hq/BOARD.md` for status.

| Folder | Owner | Content |
|---|---|---|
| `hq/` | Chief of Staff | Protocol, board, product, specs |
| `dev/` | Dev Lead | API contract, later the code |
| `security/` | Security Lead | Requirements, reviews, sign-offs |
| `marketing/` | Marketing Lead | Research, copy, recruiting |
| `content/` | Marketing (approved by owner) | Puzzles and dates as JSON |

## Run locally (DEV-5, zero cost, no Azure account)
Needs Node.js LTS (20 or newer) and internet for the first `npm install`. Same steps on Windows (PowerShell) and Linux.
```
npm install
npm run dev                          # Azurite (local tables) + Functions + static app on http://localhost:4280
npm run admin -- create-couple       # in a 2nd terminal: writes out/links-<id>.txt (mode 600, links are not printed)
```
Open Partner A's link in one browser, Partner B's in another (or a private window). Then: consent (both) → puzzle → result. "Unsere Daten löschen" purges the couple.
- Delete `out/links-*.txt` after use. `npm run admin -- list | purge <coupleId> | purge-all`.
- Time travel for testing: set `DEV_TODAY=2026-12-20` (only honoured when `APP_ENV=dev`, which `api/local.settings.json` sets locally).
- Tests: `npm test` (node:test, no Azure needed).
- Cloud container: same commands; forward port 4280. Windows may ask once to allow Functions/Azurite through the firewall (local only is fine).
- Layout: `app/` static German UI + `staticwebapp.config.json` (headers); `api/` Azure Functions v4 (`src/lib/handlers.js` = contract v1 logic); `admin/cli.js`; `content/` owner-approved, copied to `api/content` by `scripts/prepare.js`.
- Later on Azure: set `TABLES_CONNECTION` to the Cosmos DB for Table connection string; the code stays the same.
- Scope of this slice: session, me, consent, puzzle, answer, delete data. Cards and memories come later. Rate limiting is per Function instance only (fine locally; revisit before staging).
