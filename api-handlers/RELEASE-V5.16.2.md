# V5.16.2
- Fixes release version consistency.
- Adds a Vercel API directory layout guard to detect stale standalone API files that can bypass the consolidated router.
- Requires api/index.js to be the only JavaScript entry point under /api.
- No database migration required.
