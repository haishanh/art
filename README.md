# art

A personal, single-owner markdown artifact store and Streamable HTTP **MCP server** built with SvelteKit and deployed on Cloudflare Workers (D1 + private R2).

## Features

- **Markdown viewer (`/e/[id]`):** SSR GFM, Shiki dual-theme syntax highlighting, Pele SSR Mermaid diagrams, KaTeX math, GitHub callouts, sticky TOC, and one-click copy/download `.md`.
- **Search & navigation:** Bilingual English + Chinese FTS5 search, tag filtering, `/` to search, and `Cmd/Ctrl+K` quick switcher.
- **Web editor & images:** Create/edit artifacts with `Cmd+V` paste and drag-and-drop R2 image upload, plus an `/images` gallery with orphan cleanup.
- **Public snapshot shares (`/s/[token]`):** Immutable fixed-version share links with optional expiry, instant revocation, and allowlisted image access.
- **Auth & MCP (`/mcp`):** Single-owner password login (with D1 rate limiting), OAuth 2.1 (PKCE `S256`, DCR/CIMD, opaque rotating tokens), and `/settings` token/session/share management.

## Local Development

1. Install dependencies and configure a local password:

   ```sh
   pnpm install
   echo 'ADMIN_PASSWORD=your-local-password' > .dev.vars
   ```

2. Apply D1 migrations locally and start the dev server:

   ```sh
   pnpm db:migrate:local
   pnpm dev
   ```

## Commands

```sh
pnpm format            # Format with rsvelte
pnpm lint              # Lint with rsvelte
pnpm check             # Wrangler types + SvelteKit sync + typecheck
pnpm vitest run        # Run unit/server tests (in-memory node:sqlite)
pnpm db:migrate:remote # Apply D1 migrations to Cloudflare
pnpm deploy            # Build and deploy Worker to Cloudflare
```

Set the production password once via `pnpm exec wrangler secret put ADMIN_PASSWORD`.
