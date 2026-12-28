# EliteOdds V5.19.0 — Unified Opportunity Center

## Included
- Opportunity Center now requests `marketType=all` from Polymarket US and Kalshi for NBA, NFL, NHL, CBB and CFB.
- Board filters by sport, venue, market family, model-data availability, search text and liquidity/time sorting.
- Market rows show both available sides/prices, event time, provider liquidity/volume when returned, model-data status and a validated HTTPS market link.
- Polymarket and Kalshi player-prop contract rows retain distinct market identities rather than being collapsed into one event/type row.
- System diagnostics are embedded inside Opportunity Center; the standalone System & Model Check navigation/page is removed.
- Existing NBA Historical Game Lab and V5.18.0 migration remain included.
- Existing paper-trading safeguards remain; real-money order execution remains locked.

## Important boundaries
- This is broad read-only market discovery. It does not mean every provider lists every sport/market at all times.
- The automated Odds API prediction scan still models moneylines only. Spread, total, period and player-prop markets can appear in the venue board without a validated EliteOdds projection.
- A market-derived signal, if returned by a venue adapter, is labeled unvalidated. A/B grades remain validation-controlled.
- Player-prop projections are not newly certified by this release. Missing projections stay unavailable/REVIEW.
- Kalshi integration in this release is public read-only discovery/pricing and links; no Kalshi order placement is implemented or enabled.
- Scheduled and continuous scans remain inactive without a real server scheduler.
- No new database migration is required for V5.19.0. The prior V5.18.0 migration 009 remains required for the NBA Historical Lab.

## Verification
See deployment notes for the exact automated test commands and deployment checks. Live provider feeds must still be verified after deployment; unit tests do not guarantee current provider availability.
