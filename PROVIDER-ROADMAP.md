# Provider rollout plan

## Primary: Polymarket US
Build the core market browser, sports-event mapping, market normalization, price history, BBO/order-book snapshots where available, timestamp/freshness checks, and settlement reconciliation around the official Polymarket US public data APIs. Authenticated market streaming is an optional later enhancement and requires credentials. Do not use Polymarket International trading endpoints for US users.

## Secondary: Kalshi
Keep the existing `lib/kalshi.js` and `lib/routes/kalshi-games.js` adapter intact. Add normalized market comparisons only after Polymarket US is stable and data/licensing checks are complete.

## Secondary: Novig
Keep the existing `lib/novig.js` and `lib/routes/novig-games.js` adapter intact. Keep its signing keys in server environment variables; never expose them to the browser. Add normalized odds comparisons after Polymarket US is stable and provider permissions are reviewed.

## Common provider requirements
- Normalize market/event identifiers without assuming cross-provider IDs match.
- Store source, retrieved-at timestamp, market status and raw source payload for auditability.
- Flag stale or missing prices rather than showing them as live.
- Keep provider-specific terms, commercial display permissions and geographic restrictions configurable.
- No custody or automated order placement in the initial analytics release.
