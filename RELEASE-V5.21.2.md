# EliteOdds V5.21.2 — Player-prop discovery response fix

- Fixed The Odds API event-market discovery parsing for the documented snapshot-wrapped `data` array response.
- Kept compatibility with direct event objects and flattened market arrays.
- Added regression coverage for wrapped response data containing player-prop keys and alternate markets.
- No database migration required.
- NBA/NFL injury-feed warnings are separate from player-prop market discovery; this release does not add an injury provider.
- Player props still depend on the provider listing markets for an upcoming event and remain unvalidated REVIEW baselines.
# EliteOdds V5.21.2 — Player Prop Discovery Repair

- Repairs player-prop discovery by querying The Odds API's quota-free event-markets endpoint first.
- Requests only player-prop market keys actually listed by bookmakers for each event.
- Separates alternate-line requests from player-prop requests so an unsupported alternate market cannot suppress player props.
- Scans the three nearest upcoming events per sport to keep event-level odds usage bounded.
- Shows specific diagnostics for market-discovery failures, unavailable prop keys, and empty/unparseable provider outcomes.
- Player props remain limited to configured NBA, NFL, and NHL markets. CBB/CFB player props are explicitly marked not configured; no fake picks are generated.
- Existing projection baselines remain experimental and unvalidated; all generated opportunities remain REVIEW.
- Paper trading only; live execution remains locked.

No database migration required.
