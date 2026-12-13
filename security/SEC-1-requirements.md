# SEC-1: Phase-1 security requirements (Security Lead)
Gate: sign-off after items 1–11 are verified on staging. Photos are out of scope for Phase 1, so item 6 applies only if they return.

1. MUST: link token = 128-bit+ CSPRNG, stored only as a hash; no guessable IDs.
2. MUST: Referrer-Policy no-referrer, noindex, no third-party scripts/fonts/analytics; token never in logs.
3. MUST: HTTPS only, HSTS, CSP, rate limiting + lockout on token guessing, uniform 404 for invalid tokens.
4. MUST: all resources and backups in Germany West Central; encryption at rest.
5. MUST: per-couple authorization on every Function; server-side input validation and size limits.
6. MUST (if photos): private blob storage, short-lived SAS or proxy, type checks, EXIF/GPS stripped.
7. MUST: "delete our data" with full purge and token revoke; retention statement.
8. MUST: German privacy notice + Impressum; no names/emails collected; Microsoft DPA confirmed.
9. MUST: consent from both partners before first use, 18+, keep-link-private warning.
10. MUST: secrets in Key Vault/app settings; least-privilege managed identity; dependency + secret scan in CI.
11. MUST: limited retention (logs 30 days); admin access only Danial, with MFA.
12. LATER (before public launch): records of processing, DPIA check, 72h breach runbook, external pentest, data export, token expiry/re-issue, cookie banner if needed, signed DPA on file.
