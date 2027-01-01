# EliteOdds V5.21.1 — Player Prop Discovery Repair

- Repairs player-prop discovery by querying The Odds API's quota-free event-markets endpoint first.
- Requests only player-prop market keys actually listed by bookmakers for each event.
- Separates alternate-line requests from player-prop requests so an unsupported alternate market cannot suppress player props.
- Scans the three nearest upcoming events per sport to keep event-level odds usage bounded.
- Shows specific diagnostics for market-discovery failures, unavailable prop keys, and empty/unparseable provider outcomes.
- Player props remain limited to configured NBA, NFL, and NHL markets. CBB/CFB player props are explicitly marked not configured; no fake picks are generated.
- Existing projection baselines remain experimental and unvalidated; all generated opportunities remain REVIEW.
- Paper trading only; live execution remains locked.

No database migration required.
