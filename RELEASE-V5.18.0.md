# EliteOdds V5.18.0 — NBA Historical Intelligence + Prediction Data Collection

- Added NBA Historical Game Lab with ESPN current-season completed-game import, event-ID deduplication, and up to 20 latest games per team.
- Added team W-L, win rate, points for/against, average margin, and home/away comparisons. Historical profiles are visible for analysis but do not yet alter live NBA model probabilities.
- Added prediction origin, validation eligibility, and source metadata columns.
- Automatic opportunity scans now persist model-favored-side prediction observations and timestamped no-vig sportsbook consensus snapshots when the required inputs exist.
- Manual and unverified prediction records are excluded from validation screening; the report remains a settled-record screen, not a walk-forward backtest.
- Validation metrics deduplicate repeated scans to one earliest pregame prediction per event/model/market, preventing repeat scans from inflating the 100-game review floor.
- Manual opportunity scans remain default. Configured injury-feed data is snapshotted for NBA/NFL scans; no lineup provider is integrated.
- Paper trading only. Real-money execution remains hard-locked.

Required database migration: `009_nba_historical_and_prediction_provenance.sql`.
