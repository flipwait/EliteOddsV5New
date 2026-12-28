# Deploy V5.17.0

1. Extract this ZIP. Its contents are at the archive root.
2. Upload/replace the extracted files in the root of the existing GitHub repository.
3. Commit and push; Vercel should deploy from the connected repository.
4. No Neon migration is required.
5. After deployment, verify `/api/system-check` reports `5.17.0` and `/api/engine` reports version `5.17.0` with build ID `v5.17.0-five-sport-audit-hardening-20261228`.
6. Run the normal health check. Do not interpret synthetic self-tests as model-accuracy evidence.

Do not delete unrelated repository files. Replace matching files from this archive.
