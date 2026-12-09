## Project Configuration

- **Language**: TypeScript
- **Package Manager**: pnpm
- **Add-ons**: vitest, playwright, enhanced-img, devtools, sveltekit-adapter, mdsvex, ai-tools, experimental
- **UI Primitives**: `bits-ui` (headless Svelte 5 components)

## UI Components (Bits UI)

- Prefer **`bits-ui`** primitives as the base for interactive UI components (dialogs, command palettes, popovers, dropdown menus, selects, alert dialogs, collapsibles, tooltips, tabs, switches, etc.) rather than hand-rolling accessibility, focus trapping, and keyboard behavior.
- Style Bits UI primitives with our existing CSS custom properties in `src/lib/styles/theme.css` (and `data-*` state attributes such as `[data-selected]`, `[data-state="open"]`, `[data-highlighted]`).
- When implementing or updating a Bits UI component, consult the LLM-friendly docs index at `https://www.bits-ui.com/llms.txt` and fetch the specific component's markdown doc (e.g., `https://bits-ui.com/docs/components/dialog/llms.txt` or `https://bits-ui.com/docs/components/command/llms.txt`) for exact Svelte 5 APIs and props.

---

You are able to use the Svelte MCP server, where you have access to comprehensive Svelte 5 and SvelteKit documentation. Here's how to use the available tools effectively:

## Available Svelte MCP Tools:

### 1. list-sections

Use this FIRST to discover all available documentation sections. Returns a structured list with titles, use_cases, and paths.
When asked about Svelte or SvelteKit topics, ALWAYS use this tool at the start of the chat to find relevant sections.

### 2. get-documentation

Retrieves full documentation content for specific sections. Accepts single or multiple sections.
After calling the list-sections tool, you MUST analyze the returned documentation sections (especially the use_cases field) and then use the get-documentation tool to fetch ALL documentation sections that are relevant for the user's task.

### 3. svelte-autofixer

Analyzes Svelte code and returns issues and suggestions.
You MUST use this tool whenever writing Svelte code before sending it to the user. Keep calling it until no issues or suggestions are returned.

### 4. playground-link

Generates a Svelte Playground link with the provided code.
After completing the code, ask the user if they want a playground link. Only call this tool after user confirmation and NEVER if code was written to files in their project.
