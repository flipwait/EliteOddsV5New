# EliteOdds 4.4

EliteOdds 4.4 extends the preserved v3.16.6 codebase and 4.3 baseline with an auditable opportunity feed, lifecycle tracking, performance transparency, and model-health diagnostics. Earlier milestones are documented below. EliteOdds 4.1 was an upgrade of the existing v3.16.6 project. The original application is preserved at `/legacy-v3.html`; the new dashboard is served at `/`.

## Included in this upgrade

- New responsive dark dashboard at `public/v4.html`.
- Existing Polymarket US and ESPN/player-prop integrations retained.
- New transparent baseline prediction module at `lib/modelEngine.js`.
- New `POST /api/models` endpoint for game-rating and player-prop probability calculations.
- Original v3 interface preserved as `public/legacy-v3.html`.

## Prediction API

### Player prop baseline

POST `/api/models` with JSON:

```json
{
  "type": "prop",
  "line": 24.5,
  "samples": [21, 28, 19, 31, 26, 24, 29, 18, 27, 25],
  "seasonAverage": 24.8
}
```

Requires at least 8 valid observations by default. Returns projection, over/under probabilities, confidence estimate, sample size, assumptions and a warning.

### Game baseline

```json
{
  "type": "game",
  "homeRating": 1580,
  "awayRating": 1540,
  "homeAdvantage": 35,
  "restDiff": 1,
  "formDiff": 3
}
```

Returns Elo-style win probabilities. Ratings and adjustments must be supplied from verified inputs.

## Important model limitations

These are transparent statistical baselines, not a trained or validated production ML system. The endpoint does not invent data or scrape hidden stats. It requires input samples/ratings. The confidence field is a heuristic, not a calibrated probability of correctness. Do not market outputs as proven picks until out-of-sample backtesting, calibration and settlement reconciliation are implemented.

## Remaining production work

1. Durable database for market snapshots, model inputs/outputs, prediction records and settlements.
2. Scheduled collection and freshness monitoring for sports, injury, lineup and market data.
3. Sport/prop-specific models with out-of-sample validation and calibration.
4. Authentication, role-based access and subscription entitlements.
5. Billing integration, privacy/security review and commercial data-license review.
6. Full regression testing of the legacy app and API integrations.

## Deploy

Deploy from the repository root to Vercel as before. The root URL now serves EliteOdds 4.1. Visit `/legacy-v3.html` to access the preserved v3 interface.

## EliteOdds 4.1 — persistence and model analytics

### New model endpoints
- `POST /api/models` supports `prop`, `game`, `nba-game`, `nfl-game`, `nba-prop`, and `nfl-prop`.
- A successful prediction is saved automatically when `DATABASE_URL` is configured. Pass `save:false` to calculate without saving.
- `GET /api/predictions?limit=50&sport=nba&status=open` reads prediction history.
- `GET /api/backtest?sport=nfl` reports settled prediction counts, win rate and Brier score.
- `POST /api/settle-prediction` settles a prediction. Requires `ELITEODDS_ADMIN_KEY` in the `x-admin-key` header.

### PostgreSQL setup
1. Provision a PostgreSQL database (Neon or Supabase are suitable managed options).
2. Set `DATABASE_URL` in your Vercel project environment variables. Use a pooled connection string for serverless traffic.
3. Run `db/migrations/001_initial.sql` against that database once.
4. Set `ELITEODDS_ADMIN_KEY` to a long random secret.
5. Redeploy, then check `GET /api/database-health`.

Without `DATABASE_URL`, the existing app and prediction calculations continue to work, but history and backtesting endpoints return a setup-required response. No database credentials are included in this repository.

### Model limitations
The NBA/NFL functions are transparent rating/statistical baselines, not trained machine-learning systems. They do not fetch injury, lineup, quarterback, pace or usage feeds themselves; those inputs must be provided by verified integrations. Record enough out-of-sample results before using model outputs as betting recommendations.


## v4.2 additions

- Injury-feed adapter for NBA/NFL with optional PostgreSQL snapshots.
- Data health endpoint and freshness visibility.
- Stored-market movement alerts.
- Cross-model probability comparison endpoint.
- Conservative no-bet / watch / review filtering in prediction responses.
- Membership feature blueprint in the dashboard (not yet enforced billing tiers).

See `DEPLOY.md` for migration 002, environment variables and endpoints.


## EliteOdds 4.3 — NHL + tier walkthrough

- Added an NHL rating-baseline game model with optional goalie, special-teams, rest/form and injury inputs.
- Added NHL prop baseline support using the shared sample-based prop engine (e.g. shots on goal, saves, points), subject to sufficient valid historical samples.
- `POST /api/models` now accepts `nhl-game` and `nhl-prop`.
- Added `/demo.html`, an interactive Free / Pro / Elite tier walkthrough. All figures and research cards on that page are illustrative demo data, not live market prices or current recommendations.
- Added a Tier Demo link to the dashboard.

### NHL game model example

```json
{
  "type": "nhl-game",
  "homeRating": 1510,
  "awayRating": 1490,
  "goalieRatingDiff": 18,
  "specialTeamsDiff": 5,
  "injuryRatingDiff": -3,
  "restDiff": 1,
  "formDiff": 2
}
```

### NHL prop model example

```json
{
  "type": "nhl-prop",
  "sport": "nhl",
  "line": 2.5,
  "samples": [2, 3, 1, 4, 2, 3, 3, 1, 2, 4],
  "seasonAverage": 2.6,
  "roleAdjustment": 0.02
}
```

These remain transparent statistical baselines, not trained/validated production models. NHL goalie confirmation, line combinations, player role, market rules (including regulation vs overtime and 3-way vs 2-way outcomes), historical coverage and calibration must be validated before these are presented as reliable betting signals.

## Venue priority

Polymarket US is the primary product focus for the first release. Existing `lib/kalshi.js`, `lib/novig.js` and their routes are retained as secondary provider integrations for a later comparison rollout. The demo describes this roadmap; it does not claim all three providers are currently fully connected, licensed for commercial redistribution, or enabled in the dashboard. Polymarket US public market data is read-only; authenticated streaming and trading capabilities have separate credentials and permissions. No live order placement is enabled by this upgrade.

## EliteOdds 4.4 — analytics and opportunity lifecycle

The 4.4 analytics workspace is available at `/analytics.html` and linked from the main dashboard. It adds:

- **Performance transparency** from settled records only: wins/losses, win rate, Brier score, available net units, and A/ELITE vs B/GOOD grade breakdowns. ROI is intentionally not inferred when stake and net-return records are absent.
- **Opportunity Explorer** with filters for sport and lifecycle status. Empty database states remain empty; the interface does not fabricate picks or historical wins.
- **Opportunity lifecycle audit trail** for publication, grade/price/probability changes and settlement.
- **Model Health Monitor** for database connectivity, prediction sample size/calibration availability, and market/injury snapshot freshness.

### Migration 003

Apply `db/migrations/003_analytics.sql` after migrations 001 and 002. It adds opportunity records, immutable lifecycle events, grade/closing-probability/net-return metadata, and indexes.

### New endpoints

- `GET /api/performance?sport=nba` — settled performance and grade breakdown.
- `GET /api/opportunities?status=active&sport=nba&limit=100` — opportunity feed (`status=all` includes all lifecycle states).
- `POST /api/opportunities` — authenticated publish/update/settle operations; requires `x-admin-key` matching `ELITEODDS_ADMIN_KEY`.
- `GET /api/opportunity-history?id=123` — audit trail for one opportunity.
- `GET /api/model-health` — database, prediction sample/calibration, recent-vs-prior Brier drift, and data snapshot freshness checks.

Example publish request:

```json
{
  "action": "publish",
  "opportunityKey": "nba-game-2026-12-23-market-123",
  "sport": "nba",
  "marketType": "player_prop",
  "eventName": "Example Team A vs Example Team B",
  "subject": "Example Player",
  "selection": "Over 24.5 points",
  "grade": "A / ELITE",
  "score": 88,
  "modelProbability": 0.64,
  "marketProbability": 0.55,
  "marketPrice": 0.55,
  "stakeUnits": 1,
  "smartMoney": "CONFIRMS",
  "dataQuality": "verified",
  "source": "licensed-provider-name",
  "explanation": {"reasons": ["Documented reason"], "risks": ["Documented risk"]}
}
```

Use decimal probabilities from 0 to 1. The API records research opportunities only; it does not place trades. Protect the admin key and call the publisher from a trusted server, never browser code. Grade assignment is supplied by the publishing process; do not treat a numerical score as a validated probability. The existing prediction models remain statistical baselines until they have sufficient out-of-sample validation.

### Still required before public paid launch

Configure and test PostgreSQL, provider credentials, commercial data rights, authentication, payment processing, server-side subscription enforcement, notification delivery, monitoring, backups, and deployment secrets. This release adds the analytics surfaces and database/API foundations; it does not silently activate billing or live execution.

See `QUICKSTART-4.4.md` for local setup, environment configuration, migration order, and the current integration gaps.


## V5.7.1 — Admin Login Foundation
- Added server-verified admin-key login using ELITEODDS_ADMIN_KEY.
- Added HttpOnly session-cookie login gate and sign-out control to the V5 interface.
- Reuses existing eo_users and user_sessions tables; no new migration required.
- Discord OAuth is not included in this release; it remains the next authentication phase.


## EliteOdds V5.9.0 — five-sport prediction lab

- The main dashboard includes a **Prediction Lab** for NBA, NFL, NHL, CBB and CFB matchup baselines, plus NBA/NFL/NHL player-prop baselines using user-supplied game-log samples.
- CBB/CFB matchup runs use the existing provider-backed college team data adapter. NBA/NFL/NHL matchup runs require comparable numeric ratings and sourced optional adjustments (rest/form, pace, QB, goalie, special teams, injuries where relevant).
- The engine derives the selected probability from its model output; a caller cannot override that probability with an arbitrary `modelProbability` field.
- A matching Odds API moneyline is used when an exact upcoming event is found. Otherwise market probability remains unavailable unless the operator enters a no-vig probability. No market is invented.
- The Prediction Lab saves runs to prediction history when authenticated and the existing database is configured. It displays the generation timestamp, source note, inputs, provider context, model output, grade and grade reasons. It can transfer a selected result into the existing paper ledger; odds and stake must still be entered manually.
- **A / ELITE and B / GOOD remain disabled.** The present models are transparent baselines, not trained and independently validated betting models. Grades are REVIEW or NO BET until a separate validation/calibration process supports stronger grades. Manual paper results do not automatically count as validated model outcomes.
- No new database migration or environment variable is required. Existing migrations 001–007 and current environment variables are retained. Live trading remains hard-locked.

See `V5.9.0-CHANGELOG.md` for details. Regression suite: `npm test`.
