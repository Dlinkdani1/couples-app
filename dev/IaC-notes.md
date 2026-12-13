# IaC notes, zero-cost hosting (DEV-4, Dev Lead)
**Status of claims:** the docs host learn.microsoft.com was blocked in this session (network policy), so NOTHING below is verified. Every claim is from memory = UNVERIFIED. Before IaC is written, someone with docs access must check each line (doc pages named in brackets).

| # | Choice | Claim | Status |
|---|---|---|---|
| 1 | Static Web Apps, Free plan, managed Functions | Free plan: 0 EUR, ~100 GB bandwidth/month, 250 MB app size, no SLA, managed Functions only (HTTP triggers) [learn: static-web-apps/plans] | UNVERIFIED |
| 2 | Region | SWA regions are West US 2, Central US, East US 2, West Europe, East Asia, so Germany West Central is NOT offered for SWA; use **West Europe** (allowed by SEC-1 #4) [learn: static-web-apps/overview] | UNVERIFIED |
| 3 | Data | Cosmos DB for Table, free tier (1000 RU/s + 25 GB, one account per subscription) in the same region as SWA; the same table design works [learn: cosmos-db/free-tier] | UNVERIFIED |
| 4 | Backups vs purge | Choose **periodic** backup (default about every 4 h, 2 copies kept, so about 8 h), set to the minimum allowed; no continuous backup (it keeps 7 or 30 days and would delay "really deleted"). After "delete our data" live data is gone at once; backup copies disappear within the retention. Privacy notice wording needs this value after verification [learn: cosmos-db/online-backup-and-restore] | UNVERIFIED |
| 5 | Secrets | SWA application settings, no Key Vault; the Cosmos key lives only there; never in the repo | design choice |
| 6 | Logs | Log Analytics workspace, retention 30 days, daily cap set (about 5 GB/month free allowance claimed) [learn: azure-monitor/logs/cost-logs] | UNVERIFIED |
| 7 | Cost guard | Budget resource, EUR 1/month, alerts at 50% and 100% actual to `<DANIAL_EMAIL_PLACEHOLDER>` (set at deploy, not committed) [learn: cost-management-billing/costs/tutorial-acm-create-budgets] | UNVERIFIED |
| 8 | Headers | CSP, HSTS, Referrer-Policy, nosniff via `staticwebapp.config.json` globalHeaders for static files; Functions set the same headers in code | design choice |

Side effects to watch: Free plan has no private endpoint and no SLA (fine for a 20-couple test); Cosmos free tier is lost if the account is deleted and recreated in a different subscription; if the free allowance is exceeded Cosmos bills, so the budget alert matters.
