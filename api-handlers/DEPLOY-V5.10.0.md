# Deploy EliteOdds V5.10.0

1. Use the contents of `eo510_work` as the project root in the existing Vercel project.
2. Keep all existing Vercel environment variables unchanged.
3. In Neon SQL Editor, run `db/migrations/008_opportunity_automation_audit.sql` once. Do not rerun migrations 001–007.
4. Deploy to Production.
5. Verify `GET /api/engine` reports `5.10.0`.
6. Sign in, open Opportunity Center, and press **Scan all five sports now**.
7. Open Auto Execution Center and use **Check verified final scores** to check eligible open moneyline paper trades.

Manual scanning is the only active scan mode. Scheduled and continuous modes are preference controls only until a server-side scheduler is configured. Real-money execution remains locked.
