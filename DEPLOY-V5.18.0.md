# Deploy EliteOdds V5.18.0

## Database migration (required once)

Run `db/migrations/009_nba_historical_and_prediction_provenance.sql` in Neon after V5.17.0 is deployed and before opening the new Historical Lab. Do not rerun migration 007. Migration 009 adds prediction provenance fields and the separate `historical_games` table.

## Deploy

1. Extract this ZIP and upload its root contents to the existing EliteOdds GitHub repository.
2. Commit and push; Vercel should deploy from the repository.
3. Confirm `/api/system-check` reports version `5.18.0` and `/api/engine` reports build ID `v5.18.0-nba-historical-intelligence-20261228`.
4. Open **NBA Historical Lab**. Use **Import NBA history from ESPN** and enter the existing `ELITEODDS_ADMIN_KEY` in the local prompt. The key is sent to your deployment in the request header and is not stored by the page.
5. Refresh the history and confirm teams and game counts populate.

## What this release does

- Adds an ESPN NBA completed-game importer for the current season. It fetches month buckets because the ESPN Site scoreboard date-range form may reject a multi-day range; the importer deduplicates by ESPN event ID.
- Stores up to the union of each team's latest 20 completed games, once per game. Each team's profile uses its own latest 20 stored games and reports W-L, points for/against, average margin, and home/away splits.
- Adds prediction provenance (`record_origin`, `validation_eligible`, `source_metadata`). Automatic opportunity scans now save a model-favored-side prediction record when a usable model probability exists and store a no-vig sportsbook consensus snapshot when odds are available. Repeated scans create timestamped observations.
- Opportunity scans also request the configured NBA/NFL injury feed; the existing injury adapter persists returned snapshots. If no injury feed is configured, no injury data is fabricated. No lineup provider is currently integrated.
- Validation screening, backtest summaries and prediction-record performance metrics now exclude manual records and require `record_origin='automated_scan'` plus `validation_eligible=true`. They deduplicate repeated scans to the earliest pregame record per event/model/market, so repeatedly scanning one event cannot inflate the 100-event review floor. This is still a settled-record screen, not historical replay or walk-forward validation.

## Important limitations

- ESPN is an unofficial public endpoint, may change, and has no service-level guarantee.
- Historical import stores scoreboard-level results and metadata, not full player box scores, play-by-play, or historical sportsbook odds.
- 20 games per team is a descriptive sample, not proof of predictive skill. The games can overlap between teams. The initial Historical Lab displays these team profiles but does not yet retrain or change the live NBA model probabilities; that requires a separate walk-forward test before promotion.
- NBA first. Other sports are not yet included in the Historical Lab.
- Lineups are not imported because no lineup provider is configured.
- Scheduled scans remain off; manual scans remain the default. Live execution remains hard-locked; paper trading only.
