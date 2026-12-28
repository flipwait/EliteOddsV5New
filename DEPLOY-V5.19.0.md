# Deploy EliteOdds V5.19.0

1. Extract the ZIP at the root of your existing GitHub repository (files and folders should appear directly at repository root).
2. Replace existing files with the V5.19.0 files and commit/push.
3. Vercel should deploy from the connected GitHub repository.
4. No new Neon migration is required for V5.19.0. Keep migration 009 from V5.18.0 applied for the NBA Historical Lab. Do not rerun migration 007.
5. After deployment, confirm `/api/system-check` returns version `5.19.0`.
6. Open Opportunity Center and press **Refresh markets**. Check the venue, market-family filters and Open market links.
7. Press **RUN DIAGNOSTICS** inside Opportunity Center. This runs the existing read-only system checks and synthetic model self-tests.

## What to verify
- Both Polymarket US and Kalshi feed requests return or display a clear provider error.
- Market board includes more than moneylines when the providers list spreads, totals, periods or player props.
- Market links open the corresponding provider page.
- Player-prop rows remain distinct by contract.
- Markets without verified model projections show UNRATED / REVIEW.
- The separate System & Model Check navigation item is gone; diagnostics are inside Opportunity Center.
- Paper trading remains the only trading mode; no live orders are possible.

## Limits
The automated Odds API model scan remains moneyline-only. The unified board displays all returned read-only provider markets, but does not create validated predictions for every market family. ESPN public endpoints remain unofficial and may change.
