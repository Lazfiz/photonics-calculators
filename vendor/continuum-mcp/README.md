# Continuum MCP server (vendored build)

Built from the Continuum simulator (`Lazfiz/continuum-sim`, at the commit in `MANIFEST.json`) with
`pnpm --filter @continuum/mcp bundle` (esbuild bundle plus the WASM kernel) and copied byte for byte; `MANIFEST.json`
holds each file's size and SHA-256. Rebuild in continuum-sim and replace all files together; don't edit them here.

## Licence

These files are published under this repository's MIT licence (`LICENSE`, Copyright (c) 2026 Marius
Rutkauskas), by the owner's decision of 22 Dec 2026. The continuum-sim repository itself stays private.
