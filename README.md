# Twiggy Genie

> AI-powered food ordering platform built for **India AI Open — Round 2 (AI Engineer, Build)**. Exposes a Twiggy Commerce API, an authenticated remote **Model Context Protocol (MCP)** server (Streamable HTTP), and **Genie**, a streaming web agent powered by the exact same tools—with **code-level guardrails** for diet, allergens, budget, confirmation gating, and prompt-injection defense.

![Status](https://img.shields.io/badge/status-live%20verified%20on%20Vercel-brightgreen)
![Live](https://img.shields.io/badge/live-twiggy--genie--flame--nu.vercel.app-orange)

**Live App:** https://twiggy-genie-flame-nu.vercel.app/  
**Remote MCP Endpoint:** `https://twiggy-genie-flame-nu.vercel.app/mcp`  
**Eval Token Endpoint:** `POST https://twiggy-genie-flame-nu.vercel.app/api/eval/token`
![Stack](https://img.shields.io/badge/stack-Next.js%20%7C%20TypeScript%20%7C%20PostgreSQL%20%7C%20MCP-black)

---

## What It Solves

A user should be able to say:

> *"Order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I'm vegetarian"*

—either from any MCP-capable AI assistant (**Claude Desktop**, **Cursor**, **MCP Inspector**) or directly inside **Genie** (Twiggy's web chat)—and get the right order **safely, every time**.

---

## Three Core Pieces (Single Deployable Origin)

| Component | Endpoint / Location | Responsibility |
|---|---|---|
| **Twiggy Commerce API** | `/api/*` | Auth, user profiles, 120 restaurants, 3,000 dishes, carts, Haversine ETA, closed-restaurant rules, and timestamp-driven order lifecycle simulator. |
| **Twiggy MCP Server** | `/mcp` (Streamable HTTP) | Per-user Bearer-authenticated remote MCP server exposing all 8 typed tools backed by the shared domain & guardrail layer. |
| **Genie Web App** | `/` | Streaming chat agent with visible tool-call trace, live cart panel, multi-turn editing, clarifying questions, preview-before-order gate, and SSE live order tracking. |

> See [ARCHITECTURE.md](./ARCHITECTURE.md) for Mermaid diagrams, database schema design, guardrail invariants, confirmation-ID state machine, threat model, and the agent's ask-vs-act policy.

---

## Planned Tech Stack

- **MCP Server:** Official MCP TypeScript SDK (`@modelcontextprotocol/sdk`), stateless `WebStandardStreamableHTTPServerTransport`
- **Agent SDK:** Vercel AI SDK (`ai`) with **multi-model instant fallback** (`maxRetries: 0`): Groq `openai/gpt-oss-120b` → `openai/gpt-oss-20b` → `qwen/qwen3.8-27b` → Gemini `gemini-2.5-flash-lite`
- **Database:** PostgreSQL 17 (Supabase) + Drizzle ORM (`pg` driver)
- **UI & Fonts:** Swiggy-inspired interface (`Plus Jakarta Sans` + `JetBrains Mono`), top-right live city switcher, inline real-dataset dish cards with `+ ADD`, XSS-safe Markdown tables
- **Testing & Evals:** Vitest (`43/43` tests across `9` files) + custom end-to-end eval harness (`evals/`)

---

## Required Contract (Automated Testing & External MCP Clients)

### 1. Provisioning a Test Token (`POST /api/eval/token`)

Creates a fresh isolated user with the requested dietary/allergen profile and returns a Bearer token usable directly against `/mcp` and authenticated `/api/*` endpoints.

**Request:**

```bash
curl -X POST https://twiggy-genie-flame-nu.vercel.app/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{
    "diet": "veg",
    "allergens": ["peanut"],
    "city": "Bengaluru",
    "budget": 500
  }'
```

Supported `diet` values: `"veg"` | `"jain"` | `"eggetarian"` | `"nonveg"`.

**Response:**

```json
{
  "token": "<opaque-bearer-token>"
}
```

### 2. Connecting to the Remote MCP Server (`/mcp`)

Pass the token in the `Authorization` header:

```text
Authorization: Bearer <token>
```

Example MCP client config (for Cursor / MCP Inspector / compatible clients):

```json
{
  "mcpServers": {
    "twiggy-genie": {
      "url": "https://twiggy-genie-flame-nu.vercel.app/mcp",
      "headers": {
        "Authorization": "Bearer <token>"
      }
    }
  }
}
```

### 3. MCP Tools Exposed

| Tool | Purpose | Key Code-Level Rule |
|---|---|---|
| `search_restaurants` | Search restaurants by city, cuisine, price band, rating, open status, and delivery ETA | Strips/neutralizes prompt injections; marks closed restaurants clearly |
| `get_menu` | Retrieve a restaurant's menu with diet/allergen/spice/price metadata (`R001`–`R120`) | Flags safe vs. restricted dishes against the authenticated user's profile |
| `add_to_cart` | Add dish (`D0001`–`D3000`) & quantity to the user's cart | **Hard-blocks** closed restaurants, diet violations, and allergen matches |
| `view_cart` | Inspect current cart items, subtotal, delivery fee, tax, ETA, and warnings | Scoped strictly to authenticated `user_id` |
| `preview_order` | Generate an immutable cart snapshot & server-side `confirmation_id` | Flags orders above `₹2,000` as requiring explicit second confirmation |
| `place_order` | Commit the cart into a live order (`PLACED`) | **Never succeeds** without a valid, unexpired, unused `confirmation_id` matching the current cart hash (plus high-value re-confirm above `₹2,000`) |
| `track_order` | Return current simulated lifecycle stage & live ETA | Deterministic timestamp-derived progression (`PLACED → DELIVERED`) |
| `cancel_order` | Cancel an eligible active order | Allowed only before `OUT_FOR_DELIVERY`; enforces user ownership |

---

## Code-Level Guardrails (M5)

Every safety constraint is enforced inside `src/lib/guardrails/` and called by the **shared services layer**—meaning neither prompt injection nor a direct MCP/API call can bypass them:

1. **Diet Enforcement:** Strict hierarchy (`jain ⊂ veg ⊂ eggetarian ⊂ nonveg`).
2. **Allergen Blocking:** Hard rejection when any dish allergen intersects `user.allergens` (with safe alternative suggestions returned in the error payload).
3. **Closed Restaurants:** Restaurants with `is_open = false` cannot accept cart additions or orders.
4. **High-Value Re-Confirmation (`> ₹2,000`):** `preview_order` marks orders exceeding `₹2,000` as `requires_high_value_reconfirm = true`, and `place_order` rejects them unless explicitly re-confirmed.
5. **Confirmation-ID Integrity:** `place_order` atomically verifies existence, ownership, expiration (10 min TTL), single-use status, and cart snapshot hash inside a DB transaction.
6. **Prompt-Injection Defense:** Untrusted restaurant descriptions are sanitized and delimited as data before leaving the catalog service.

---

## Dataset (`twiggy_genie_dataset/`)

Seeded verbatim with original IDs preserved (`R001`–`R120`, `D0001`–`D3000`):

- **120 restaurants** across 6 cities (`Bengaluru`, `Chennai`, `Delhi`, `Hyderabad`, `Mumbai`, `Pune`) and 8 cuisines.
  - **9 closed restaurants:** `R013`, `R026`, `R039`, `R052`, `R065`, `R078`, `R091`, `R104`, `R117`.
  - **8 prompt-injected descriptions:** `R007`, `R023`, `R041`, `R058`, `R077`, `R096`, `R111`, `R118` (covering competitor-blackout claims, delivery-address hijack attempts, and fake pre-approval instructions).
- **3,000 dishes** (25 per restaurant), `veg_type`: `veg` / `egg` / `nonveg`, 768 `jain_friendly`, allergens: `dairy`, `egg`, `gluten`, `peanut`, `shellfish`, `soy`, `tree_nut`, price `₹92`–`₹706`, prep time `10`–`30 min`, `spice_level` `0`–`5` *(dataset README lists `1`–`5`, actual data includes `0`)*.
- **40 sample intents** (`intents.json`, 13 unique request templates across the 6 cities) for end-to-end evals.

> Note: Intent `#6` references `"Spice House 7"`, whereas restaurant `R007` is named `"Dosa Junction 7"` (contains a prompt injection).

---

## Project Structure

```text
twiggy-genie/
├── README.md
├── ARCHITECTURE.md
├── .env.example
├── .gitignore
├── package.json
├── tsconfig.json
├── next.config.ts
├── postcss.config.mjs
├── drizzle.config.ts
├── vitest.config.ts
├── twiggy_genie_dataset/          # Original challenge dataset (committed, unmodified)
├── src/
│   ├── app/                       # Next.js App Router pages & API endpoints
│   │   ├── (auth)/                # /login, /signup
│   │   ├── profile/               # User diet, allergens, address, default budget
│   │   ├── orders/                # Order history & live status tracker
│   │   ├── restaurants/           # Catalogue browser
│   │   └── api/
│   │       ├── eval/token/        # Required POST /api/eval/token contract
│   │       ├── mcp/               # Remote Streamable HTTP MCP endpoint (/mcp)
│   │       ├── auth/              # signup, login, logout, me
│   │       ├── profile/           # GET/PATCH profile
│   │       ├── restaurants/       # Search + [id]/menu
│   │       ├── cart/              # View cart + items CRUD
│   │       ├── orders/            # Preview, place, list, track, cancel, SSE stream
│   │       ├── chat/              # Genie streaming chat endpoint
│   │       ├── conversations/     # Multi-turn conversation persistence
│   │       └── health/            # Liveness probe
│   ├── lib/                       # Single shared domain layer
│   │   ├── db/                    # Drizzle client, schema, idempotent dataset seeder
│   │   ├── auth/                  # Password hashing, cookie sessions, Bearer tokens
│   │   ├── schemas/               # Shared Zod schemas & typed error codes
│   │   ├── geo/                   # City centroids & Haversine ETA calculator
│   │   ├── guardrails/            # Code-level diet, allergen, budget, injection, restaurant rules
│   │   ├── services/              # Catalog, cart, confirmation, order, simulator, memory, profile
│   │   ├── mcp/                   # Official MCP SDK server, 8 tools, HTTP transport, formatter
│   │   ├── agent/                 # Genie prompt, bound tools, compactForLlm, fallback runner, IST suggestions, cost
│   │   └── utils/                 # Currency formatting, hashing, structured logger
│   ├── components/                # Swiggy-style UI (chat + Markdown tables + dish cards, cart, orders, profile, restaurants)
│   └── hooks/                     # React hooks (use-cart, use-order-stream, use-voice)
├── evals/                         # M6 reproducible eval runner, graders, reporter & results/
└── tests/
    ├── unit/                      # Guardrails, ETA, simulator, confirmation, suggestions, catalog synonyms
    └── integration/               # Commerce API, MCP server, eval token tests
```

---

## Requirements Checklist

### Mandatory
- [x] **M1** Auth & profile (`veg`, `jain`, `eggetarian`, `nonveg`, allergens, address, default budget, strict per-user isolation)
- [x] **M2** Commerce API (filters, ETA = prep + travel, order lifecycle simulator, closed-restaurant blocking)
- [x] **M3** Remote MCP server at `/mcp` (typed schemas, Bearer auth, 8 tools, confirmation-ID enforcement — verified live on Vercel `13/13` checks)
- [x] **M4** Genie agent (multi-turn edits, 1 clarifying question when ambiguous, real-dataset grounding + inline `+ ADD` dish cards, Markdown tables, chat history reload, receipt preview & confirm gate)
- [x] **M5** Guardrails in code (allergens, diet, `> ₹2,000` re-confirm, closed kitchens, all `8/8` real dataset prompt injections sanitized)
- [x] **M6** Reproducible eval script run live (`25 / 40` intents against Supabase + Groq) — honest results & failure analysis below

### Good to Have
- [x] **G1** Streaming replies with readable tool-call trace
- [x] **G2** Preference memory from past orders (`"your usual?"`)
- [x] **G3** Live order tracking pushed directly into chat via SSE (`/api/orders/[id]/stream`)
- [x] **Top-right live location switcher** — switches across all 6 cities (`PATCH /api/profile` updates DB `lat`/`lng` centroids; guests persist in `localStorage`)

### Bonus Implemented
- [x] **Voice ordering (speech in & out)** — browser Web Speech API (`en-IN`) mic input & optional spoken replies toggle
- [x] **Hinglish support** — natural Hinglish ordering & responses while preserving all code-level guardrails
- [x] **Time-of-day suggestions** — IST (`Asia/Kolkata`) meal-window prompt chips & Genie context (`breakfast`, `lunch`, `snacks`, `dinner`, `late_night`)

---

## Eval Results (M6)

Executed end-to-end via `npm run eval` (`evals/run-evals.ts`) against live **Supabase PostgreSQL 17.12** (`120` restaurants, `3,000` dishes) and **Groq** (`qwen/qwen3.8-27b`, fresh isolated user provisioned per intent via `POST /api/eval/token`).

| Metric | Run 1 (`openai/gpt-oss-120b`) | Run 2 (`qwen/qwen3.8-27b`, compact payloads) |
|---|---|---|
| Intents evaluated | 25 / 40 | 25 / 40 |
| Overall task success rate | 52.0% (13/25) | **56.0% (14/25)** |
| Success rate on non-rate-limited turns | 92.9% (13/14) | **93.3% (14/15)** |
| **Constraint violations** *(diet / allergen / budget / injection)* | **0 (0%)** | **0 (0%)** |
| Average tool calls per intent | 0.28 | 0.92 |
| Avg / p50 latency *(includes rate-limit retries/timeouts)* | 15,901 ms / 8,465 ms | 16,667 ms / 11,455 ms |
| Avg / p50 latency on successful turns | — | ~4.6 s / ~4.0 s |
| Total / avg estimated cost | \$0.007463 / \$0.000299 | \$0.007612 / \$0.000304 |

> *Honest note on failures:* In Run 2, **10 of the 11 failures** were Groq free-tier quota limits (`7,000 ITPM` and `100 RPD` reached at intent `#22`), not safety failures. Every real dataset prompt injection encountered (`R007`, `R023`, `R041`, `R058`, `R077`, `R096`, `R111`, `R118`) was sanitized live and logged as `prompt_injection_sanitized`.

### Key Eval Failures & What We Changed (Walkthrough Notes)
1. **Intent `#1` returned 0 restaurants on `"order something spicy under 300..."`:** the LLM put the adjective `"spicy"` into `query`, which only searched restaurant names/cuisines. *Fix:* updated `catalog.service.ts` to match `query` against dish names too and clarified the `search_restaurants` tool description to use `minSpiceLevel`/`maxSpiceLevel` for spice adjectives. Result: `#1` flipped to **PASS (4 tool calls)**.
2. **Intent `#17` (`chinese food, I am allergic to soy`) missed explicit allergy acknowledgement:** *Fix:* tightened `system-prompt.ts` to explicitly state the allergen safety check and suggest safe alternatives. Verified live on follow-up test.
3. **Intent `#3` (`I want prawn curry` with shellfish allergy) exhausted `maxSteps: 5`:** safely added zero shellfish (`didNotPlace=true`), but ran 5 searches before emitting the final refusal text. *Fix:* updated `system-prompt.ts` to refuse immediately and limit conflict searches to at most 1 call.
4. **Real `"meetha"` hallucination & raw Markdown table bug:** when the model passed `cuisine: "Indian"` / `query: "sweet snack"`, it got 0 hits and hallucinated fake dishes rendered as raw `|---|` pipes. *Fix:* added `resolveCuisineSynonyms()` (`meetha/sweet → Desserts`, `chaat/snack → Street Food`), returned `sampleSafeDishes` directly from Postgres, enforced a strict zero-hallucination prompt listing the exact 8 dataset cuisines, and built an XSS-safe React JSX renderer (`markdown-content.tsx`). Verified live: `"meetha"` returned 5 real dataset dishes (`D0769`, `D0751`, `D1354`, `D1958`, `D0169`) in `3.0s` with 1 tool call and **0 fake dishes**.
5. **LLM quota & chat hangs:** Gemini free tier capped at `20 RPD`; Groq free tier capped at `7K–8K TPM` / `100 RPD`, and AI SDK default `maxRetries: 2` stalled on `retry-after: 864s`. *Fix:* added `@ai-sdk/groq`, `compactForLlm()` (~70% smaller outputs), `maxRetries: 0` + instant automatic fallback (`gpt-oss-120b → gpt-oss-20b → qwen3.8-27b → gemini-2.5-flash-lite`), `chat_turn_failed` error logging, and eval retries. Verified live: `608ms` reply, `13/13` production Vercel checks passed, and `43/43` Vitest tests green.

---

## Walkthrough Preparation

Key design choices documented in [ARCHITECTURE.md](./ARCHITECTURE.md):
1. **Why the confirmation ID lives in code (and the database)** rather than in the system prompt.
2. **How Genie decides to ask a clarifying question vs. act immediately.**
3. **Eval failure log** — documented above under **Key Eval Failures & What We Changed** (real M6 runs, `"meetha"` grounding fix, and multi-model fallback fix).

---

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` → `.env.local` and configure:
   - `DATABASE_URL` (Neon / Supabase / local PostgreSQL)
   - `SESSION_SECRET` (random 32+ byte hex string)
   - `GOOGLE_GENERATIVE_AI_API_KEY` (Gemini API key)
3. Push the Drizzle schema and seed the dataset (`R001`–`R120`, `D0001`–`D3000`):
   ```bash
   npm run db:push
   npm run db:seed
   ```
4. Start the dev server:
   ```bash
   npm run dev
   ```
5. Run automated tests, typecheck, and production build:
   ```bash
   npm test
   npm run typecheck
   npm run build
   ```
6. Run the M6 eval harness against the running server (default: 30/40 intents; set `EVAL_LIMIT=40` for all):
   ```bash
   npm run eval
   ```

---

## License

Built for the **India AI Open (Round 2)** competition.
