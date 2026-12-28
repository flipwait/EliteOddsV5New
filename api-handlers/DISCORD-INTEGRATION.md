# EliteOdds V5 Discord Integration

- Adds a Discord Integration navigation page.
- Each authenticated user can save their own channel webhook.
- Webhook URL is encrypted at rest using `ELITEODDS_CREDENTIALS_KEY` (same key used for exchange credential encryption).
- Supports connection status, test message, disconnect, and authenticated manual publishing for A / ELITE and B / GOOD picks.
- Does not automatically publish scan results yet: connect the verified opportunity publisher before enabling that workflow.

## Setup
1. Apply `db/migrations/005_discord_connections.sql`.
2. Ensure `ELITEODDS_CREDENTIALS_KEY` is configured as 64 hex characters.
3. In Discord, create a channel webhook and paste it into EliteOdds → Discord Integration.
4. Send a test message. Never share or commit the webhook URL.
