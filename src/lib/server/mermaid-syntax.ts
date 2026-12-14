import { detectType, render as renderPele } from 'pele';

export type MermaidCategory = 'flow' | 'architecture' | 'data' | 'strategy';

export interface MermaidSyntaxEntry {
  id: string;
  keywords: string[];
  category: MermaidCategory;
  summary: string;
  example: string;
  notes?: string;
}

export interface MermaidValidationWarning {
  block: number;
  line: number;
  diagram_type: string | null;
  message: string;
}

export const MERMAID_SYNTAX_ENTRIES: readonly MermaidSyntaxEntry[] = [
  {
    id: 'agentflow',
    keywords: ['agentflow-beta'],
    category: 'flow',
    summary: 'Multi-stage AI/agent workflow with grouped flows and typed nodes',
    example: `agentflow-beta TB
  flow intake["Intake"]
    receive["Receive request"]@{ shape: input }
  end

  flow processing["Processing"]
    validate["Validate"]@{ shape: task }
    enrich["Enrich"]@{ shape: task }
    validate --> enrich
  end

  flow output["Output"]
    publish["Publish"]@{ shape: action }
  end

  receive --> validate
  enrich --> publish`
  },
  {
    id: 'swimlane',
    keywords: ['swimlane-beta'],
    category: 'flow',
    summary: 'Cross-functional process flow organized into horizontal/vertical lanes',
    example: `swimlane-beta LR
  subgraph Customer
    request[Request service]
    receive[Receive update]
  end

  subgraph Support
    triage[Triage request]
    answer[Send answer]
  end

  subgraph Engineering
    investigate[Investigate issue]
    fix[Prepare fix]
  end

  request --> triage
  triage -->|Known issue| answer
  triage -->|Needs fix| investigate
  investigate --> fix --> answer
  answer --> receive`
  },
  {
    id: 'architecture',
    keywords: ['architecture-beta'],
    category: 'architecture',
    summary: 'Cloud/system architecture with built-in icons, groups, and directional ports (L/R/T/B)',
    notes: 'Built-in icons include cloud, database, disk, internet, server.',
    example: `architecture-beta
  group api(cloud)[API Layer]

  service gateway(internet)[Gateway] in api
  service app(server)[App Server] in api
  service db(database)[Primary DB] in api
  service cache(disk)[Cache] in api

  gateway:R -- L:app
  app:R -- L:db
  app:B -- T:cache`
  },
  {
    id: 'c4',
    keywords: ['C4Context', 'C4Container', 'C4Component', 'C4Dynamic', 'C4Deployment'],
    category: 'architecture',
    summary: 'C4 model software architecture diagrams (Context, Container, Component)',
    example: `C4Container
  title Web App Container Diagram

  Person(user, "User", "Uses the web app")
  System_Boundary(sys, "Application") {
    Container(web, "Web UI", "SvelteKit", "Serves pages and API")
    ContainerDb(db, "Database", "SQLite/D1", "Stores records")
  }
  System_Ext(ext, "External API", "Third-party service")

  Rel(user, web, "Visits", "HTTPS")
  Rel(web, db, "Reads/writes", "SQL")
  Rel(web, ext, "Fetches data", "HTTPS")`
  },
  {
    id: 'block',
    keywords: ['block', 'block-beta'],
    category: 'architecture',
    summary: 'Grid-based block diagrams with column spans and nested groups',
    example: `block
  columns 3
  a["Frontend"]:3
  block:services:2
    columns 2
    auth["Auth"] billing["Billing"]
    search["Search"] notify["Notify"]
  end
  db[("Database")]`
  },
  {
    id: 'eventmodeling',
    keywords: ['eventmodeling'],
    category: 'architecture',
    summary: 'Event Modeling timeline of UI screens, commands, events, and data schemas',
    example: `eventmodeling

timeframe 01 ui CartUI
timeframe 02 command AddItem [[AddItemCmd]]
timeframe 03 event ItemAdded [[ItemAddedEvt]]

data AddItemCmd {
  sku: 'SKU-42'
  qty: 2
}

data ItemAddedEvt {
  sku: string
  qty: number
}`
  },
  {
    id: 'packet',
    keywords: ['packet', 'packet-beta'],
    category: 'architecture',
    summary: 'Bit-level network packet or binary format layout',
    example: `---
title: "Header Layout"
---
packet
0-15: "Source Port"
16-31: "Destination Port"
32-63: "Sequence Number"
64-79: "Flags"
80-95: "Checksum"`
  },
  {
    id: 'treeview',
    keywords: ['treeView-beta'],
    category: 'architecture',
    summary: 'Hierarchical file/directory tree diagram',
    example: `treeView-beta
  src/
    lib/
      server/
        mcp.ts
    routes/
      +page.svelte
  package.json`
  },
  {
    id: 'railroad',
    keywords: [
      'railroad-beta',
      'railroad-ebnf-beta',
      'railroad-abnf-beta',
      'railroad-peg-beta'
    ],
    category: 'architecture',
    summary: 'Syntax railroad diagrams from EBNF, ABNF, or PEG grammars',
    example: `railroad-ebnf-beta
title "Arithmetic Expression"

expression = term ( ( "+" | "-" ) term )* ;
term = factor ( ( "*" | "/" ) factor )* ;
factor = number | "(" expression ")" ;`
  },
  {
    id: 'usecase',
    keywords: ['usecase-beta'],
    category: 'architecture',
    summary: 'UML use-case diagram with actors and interactions',
    example: `usecase-beta
direction LR
actor Customer
actor Admin
Browse("Browse catalog")
Checkout("Checkout")
Manage("Manage inventory")
Customer --> Browse
Customer --> Checkout
Admin --> Manage`
  },
  {
    id: 'xychart',
    keywords: ['xychart', 'xychart-beta'],
    category: 'data',
    summary: 'Bar and line charts with labeled X/Y axes',
    example: `xychart
  title "Monthly Active Users"
  x-axis [Jan, Feb, Mar, Apr, May, Jun]
  y-axis "Users (k)" 0 --> 120
  bar [42, 55, 61, 78, 92, 108]
  line [40, 52, 65, 76, 90, 110]`
  },
  {
    id: 'sankey',
    keywords: ['sankey', 'sankey-beta'],
    category: 'data',
    summary: 'Flow quantity diagram (CSV rows: source,target,value)',
    notes: 'Pele supports Unicode node names in Sankey CSV.',
    example: `sankey

Organic,Signup,420
Referral,Signup,180
Signup,Activated,450
Signup,Dropped,150
Activated,Paid,190`
  },
  {
    id: 'radar',
    keywords: ['radar-beta'],
    category: 'data',
    summary: 'Multi-axis spider/radar comparison chart',
    example: `radar-beta
  title Framework Comparison
  axis speed["Speed"], dx["DX"], eco["Ecosystem"], size["Bundle Size"]

  curve a["Option A"]{5, 4, 3, 5}
  curve b["Option B"]{3, 5, 5, 3}

  graticule polygon
  max 5`
  },
  {
    id: 'treemap',
    keywords: ['treemap', 'treemap-beta'],
    category: 'data',
    summary: 'Proportional hierarchical treemap',
    example: `---
config:
  treemap:
    valueFormat: '$0,0'
---
treemap-beta
"Budget"
  "Engineering"
    "Infra": 320000
    "Tooling": 80000
  "Product"
    "Design": 150000
    "Research": 90000`
  },
  {
    id: 'quadrant',
    keywords: ['quadrantChart'],
    category: 'data',
    summary: '2x2 quadrant scatter plot with normalized [x, y] coordinates in 0..1',
    example: `quadrantChart
  title Effort vs Impact
  x-axis Low Effort --> High Effort
  y-axis Low Impact --> High Impact
  quadrant-1 Strategic bets
  quadrant-2 Quick wins
  quadrant-3 Low priority
  quadrant-4 Time sinks
  Caching: [0.25, 0.85]
  Migration: [0.80, 0.78]
  Cleanup: [0.30, 0.30]`
  },
  {
    id: 'venn',
    keywords: ['venn-beta'],
    category: 'data',
    summary: 'Overlapping set / Venn diagram',
    example: `venn-beta
  title Product Sweet Spot
  set Desirable
  set Feasible
  set Viable
  union Desirable,Feasible["Buildable"]
  union Feasible,Viable["Sustainable"]
  union Desirable,Viable["Marketable"]
  union Desirable,Feasible,Viable["Ship it"]`
  },
  {
    id: 'kanban',
    keywords: ['kanban'],
    category: 'strategy',
    summary: 'Kanban board columns with task cards and metadata',
    example: `kanban
  todo[Todo]
    t1[Design schema]@{ ticket: ART-12, priority: 'High' }
  doing[In Progress]
    t2[Build API]@{ ticket: ART-13, assigned: 'alex' }
  done[Done]
    t3[Write spec]`
  },
  {
    id: 'timeline',
    keywords: ['timeline'],
    category: 'strategy',
    summary: 'Chronological milestones grouped into sections',
    example: `timeline
  title Release Roadmap
  section Q1
    Jan : Architecture RFC
    Feb : Prototype, Internal dogfood
  section Q2
    Apr : Public beta
    Jun : General availability`
  },
  {
    id: 'wardley',
    keywords: ['wardley-beta'],
    category: 'strategy',
    summary: 'Wardley value-chain map with [visibility, evolution] coordinates (0..1)',
    example: `wardley-beta
title Service Value Chain

anchor User [0.95, 0.65]
component Web App [0.78, 0.55]
component Auth [0.55, 0.75]
component Compute [0.25, 0.85]

User -> Web App
Web App -> Auth
Web App -> Compute
Auth -> Compute

evolve Web App 0.72`
  },
  {
    id: 'cynefin',
    keywords: ['cynefin-beta'],
    category: 'strategy',
    summary: 'Cynefin decision-making framework (clear, complicated, complex, chaotic)',
    example: `cynefin-beta
  title Problem Domains

  complex
    "New market discovery"

  complicated
    "Performance tuning"

  clear
    "Standard deployment"

  chaotic
    "Active outage"

  complex --> complicated : "Pattern emerges"
  complicated --> clear : "Best practice"`
  },
  {
    id: 'ishikawa',
    keywords: ['ishikawa', 'ishikawa-beta'],
    category: 'strategy',
    summary: 'Fishbone (Ishikawa) root-cause analysis diagram',
    example: `ishikawa-beta
  High P99 Latency
  Database
    Missing index
    Lock contention
  Network
    Cold TLS handshake
    Cross-region hop
  Application
    N+1 queries
    Unbounded cache`
  }
];

function normalizeKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/-beta$/, '')
    .replace(/[\s_-]+/g, '');
}

export function getMermaidSyntaxCatalog() {
  return MERMAID_SYNTAX_ENTRIES.map(({ id, keywords, category, summary }) => ({
    id,
    keywords,
    category,
    summary
  }));
}

export function lookupMermaidSyntax(type: string): MermaidSyntaxEntry | null {
  const target = normalizeKey(type);
  if (!target) return null;

  for (const entry of MERMAID_SYNTAX_ENTRIES) {
    if (normalizeKey(entry.id) === target) return entry;
    if (entry.keywords.some((kw) => normalizeKey(kw) === target)) return entry;
  }
  return null;
}

interface ExtractedMermaidBlock {
  source: string;
  line: number;
}

/**
 * Extract fenced ```mermaid or ~~~mermaid code blocks from Markdown,
 * preserving the 1-based line number of each opening fence.
 */
export function extractMermaidBlocks(markdown: string): ExtractedMermaidBlock[] {
  const lines = markdown.split(/\r?\n/);
  const blocks: ExtractedMermaidBlock[] = [];

  let fenceChar: '`' | '~' | null = null;
  let fenceLen = 0;
  let isMermaid = false;
  let startLine = 0;
  let buffer: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (fenceChar === null) {
      const openMatch = line.match(/^[ ]{0,3}(`{3,}|~{3,})([^\n]*)$/);
      if (openMatch) {
        const fence = openMatch[1];
        const info = openMatch[2].trim();
        // CommonMark: backtick info strings cannot contain backticks
        if (fence[0] === '`' && info.includes('`')) continue;
        fenceChar = fence[0] as '`' | '~';
        fenceLen = fence.length;
        const lang = info.split(/\s+/)[0]?.toLowerCase() ?? '';
        isMermaid = lang === 'mermaid';
        startLine = i + 1;
        buffer = [];
      }
      continue;
    }

    const closeRe = new RegExp(`^[ ]{0,3}${fenceChar}{${fenceLen},}[ \\t]*$`);
    if (closeRe.test(line)) {
      if (isMermaid) {
        const source = buffer.join('\n').trim();
        if (source) {
          blocks.push({ source, line: startLine });
        }
      }
      fenceChar = null;
      fenceLen = 0;
      isMermaid = false;
      buffer = [];
      continue;
    }

    if (isMermaid) {
      buffer.push(line);
    }
  }

  return blocks;
}

/**
 * Validate all ```mermaid blocks in a Markdown document using Pele's renderer.
 * Returns warnings for any block that fails to parse or render.
 */
export function validateMermaidBlocks(markdown: string): MermaidValidationWarning[] {
  const blocks = extractMermaidBlocks(markdown);
  const warnings: MermaidValidationWarning[] = [];

  for (let i = 0; i < blocks.length; i++) {
    const { source, line } = blocks[i];
    try {
      renderPele(source);
    } catch (err) {
      let diagramType: string | null = null;
      try {
        diagramType = detectType(source) ?? null;
      } catch {
        diagramType = null;
      }
      warnings.push({
        block: i + 1,
        line,
        diagram_type: diagramType,
        message: err instanceof Error ? err.message : String(err)
      });
    }
  }

  return warnings;
}
