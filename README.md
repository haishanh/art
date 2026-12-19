<img width="2400" height="1452" alt="Screenshot of art" src="https://github.com/user-attachments/assets/884008d2-6c63-488f-bf06-621315bc38a9" />

<img src="static/favicon.svg" alt="art" width="48" height="48" />

> art - artifact store for you and your agents.

A personal, single-owner Markdown & HTML artifact store and Streamable HTTP **MCP server** built with SvelteKit and deployed on Cloudflare Workers (D1 + private R2).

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

3. Open `http://localhost:5173/login` to sign in (unauthenticated page visits intentionally return `404`).

## Commands

```sh
pnpm format            # Format with rsvelte
pnpm lint              # Lint with rsvelte
pnpm check             # SvelteKit sync + typecheck
pnpm vitest run        # Run unit/server tests (in-memory node:sqlite)
pnpm db:migrate:remote # Apply D1 migrations to Cloudflare
pnpm deploy            # Build and deploy Worker to Cloudflare with cf
```

Set the production password once via `pnpm exec cf workers secrets update ADMIN_PASSWORD --worker art`.
