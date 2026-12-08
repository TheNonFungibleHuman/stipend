# Stipend

**One prepaid key for every agent tool — built on Solana.**

Stop juggling five API keys, separate billing dashboards, and expiring monthly credits every time your coding agent needs search, web scraping, or PDF parsing. Fund one balance, set per-call and daily spending caps, and connect Stipend over MCP in **any AI agent harness** — Claude Code, Cursor, Antigravity, OpenCode, DeepSeek Harness, or your own custom runtime.

> **Live on Solana devnet today — Mainnet (USDC) coming soon.**

**[Live app](https://stipend-delta.vercel.app)** · **[Create an allowance](https://stipend-delta.vercel.app/start)** · **[Console](https://stipend-delta.vercel.app/app)** · **[Docs](https://stipend.docs7.io)**

---

## Why Stipend

When an AI agent runs a real workflow — searching the web, reading a JS pricing page, pulling numbers from a PDF — builders hit two walls:

1. **Account & key sprawl:** Every specialized tool means another signup, another `.env` API key, another billing dashboard, and unused monthly credits expiring at the end of the month.
2. **Uncapped spend:** Once an API key sits in an agent's config, a runaway loop or an unexpectedly expensive endpoint can burn through credits with no shared per-call cap, daily limit, or kill switch.

Stipend puts **one capped allowance** in front of paid agent tools:

- **One MCP server, one balance:** Connect Stipend once. Your agent pays a few cents per call out of a single prepaid allowance — nothing expires and nothing auto-renews.
- **Hard caps before any cent moves:** Per-call cap, daily budget, vendor allowlist, and a 120-second duplicate-retry guard run *before* any payment is signed. A refused call stops at `$0`.
- **Why Solana:** Credit cards charge `$0.30 + 2.9%` per swipe, forcing tool makers into monthly plans. Settling on Solana costs ~`5,000 lamports` (~0.1¢ — roughly **318× cheaper**), making true pay-per-call down to a penny work.
- **Your LLM bill stays untouched:** Keep using your own Claude, OpenAI, or DeepSeek account as usual. Stipend only sits in front of the paid tools your agent calls along the way.

---

## Connect in 2 minutes

Create an allowance at [`/start`](https://stipend-delta.vercel.app/start), set your per-call and daily limits, and add Stipend to your MCP config (works in **Claude Code, Cursor, Antigravity, OpenCode, DeepSeek Harness**, or any MCP-ready harness):

```json
{
  "mcpServers": {
    "stipend": {
      "url": "https://stipend-delta.vercel.app/api/mcp",
      "headers": {
        "Authorization": "Bearer <your_owner_token>"
      }
    }
  }
}
```

- **Zero install:** Remote HTTP MCP served directly at `/api/mcp`.
- **Stdio fallback:** A dependency-free bridge ships at `mcp/stipend-mcp.mjs` for clients that only speak stdio.
- **Direct HTTP:** Prefer raw `fetch`? The Console's **Connect** view prints ready-to-run HTTP snippets alongside the MCP JSON and pasteable agent prompt.

Full integration guide: [docs/MCP.md](docs/MCP.md).

---

## The Console (`/app`)

Built as a calm, 5-view operator workspace with a built-in guided tour (`Take a tour` in the sidebar):

- **Overview:** Daily spend bar, remaining budget, wallet balance, one-click **Pause spending** kill switch, and latest receipts.
- **Playground:** Safely run a multi-step demo task, trigger a blocked `$5.00` refusal, or send a test HTTP `402` check without risking real funds.
- **Limits:** Adjust per-call cap, rolling 24-hour daily budget, and instant pause (`$0.001` freeze).
- **Connect:** Manage your agent's wallet, API token, payee allowlist, shareable read-only link, and copy-ready MCP/HTTP snippets.
- **Ledger:** Full receipt history with exact amounts, settlement latency, refusal reasons, and Solana explorer links.

### Two keys per agent

| Key | Access | Can it spend? |
| --- | --- | --- |
| **Owner** `stp_…` | `/app?token=…` & MCP `Authorization` | Yes — full console control and spending within caps |
| **View** `stp_view_…` | `/app?view=…` | No — read-only audit dashboard safe to share (`403` on mutations) |

---

## How enforcement works

```text
agent                       paid tool                    stipend wallet service
  │  POST /api/paid/X ────────▶ │                              │
  │ ◀──── 402 + exact price ─── │                              │
  │  POST /api/agents/:id/authorize ─────────────────────────▶ │
  │        (owner token)                                       │  1 payee allowlist
  │                                                            │  2 per-call cap
  │                                                            │  3 daily budget
  │                                                            │  4 spend lock + retry memo
  │ ◀──── payment proof ────────────────────────────────────── │  sign + settle (~0.1s)
  │  POST /api/paid/X (x-payment) ──▶ │                        │
  │                                    │ verify balance delta │
  │ ◀──── 200 + output + receipt ───── │                      │
```

Every settlement carries an on-chain memo receipt (`stipend:v1:svc=...:amt=...:run=...`) so every charge is independently verifiable.

---

## Guardrails & reliability

- **Pure-function policy (`lib/policy.ts`):** Runs between the `402` quote and signing — blocked calls never produce a signature.
- **Serialized spend lock (`lib/locks.ts`):** One agent never signs two concurrent purchases past the same cap (in-process queue locally, Redis lease in serverless).
- **Duplicate-call protection (`lib/purchase-memo.ts`):** Identical retries (`agent + service + query`) inside `STIPEND_REUSE_PURCHASE_SECONDS` (default `120s`) reuse the first result at `$0` additional cost.
- **Rate & per-run ceilings (`lib/guard.ts`):** Server-only model keys (zero `NEXT_PUBLIC_` exposure), Redis-backed hourly rate limits, and per-run caps.

---

## Run locally

Requires **Node 20+** and **pnpm** (no Rust, Solana CLI, or Anchor needed).

```bash
git clone https://github.com/TheNonFungibleHuman/stipend.git
cd stipend
pnpm install
cp .env.example .env          # optional: add DEEPSEEK_API_KEY for live model steps
pnpm build && pnpm start      # http://127.0.0.1:4310
```

> **Preview the Console with zero devnet setup:** Run `STIPEND_FIXTURE=1 pnpm start` to load the recorded fixture session immediately without `.devnet/` keys or RPC calls.

### Funding devnet locally (optional)
On first live devnet boot, the app shows a treasury address: send ~`0.5` devnet SOL from [faucet.solana.com](https://faucet.solana.com) and click **Check again**. The treasury sponsors transaction fees so agents only hold stablecoin (`dUSD` on devnet).

### Useful commands

| Command | What it does |
| --- | --- |
| `pnpm typecheck` | TypeScript check (`tsc --noEmit`) |
| `pnpm verify` | Typecheck + core lock/ledger tests + 77-case MCP conformance matrix (no devnet required) |
| `pnpm verify:live` | Full live check suite (`mcp:verify:live`, SDK check, auth, landing, replay) against running server |
| `pnpm build` | Sync MCP bundle and build production Next.js app |
| `pnpm smoke` | One real devnet transfer + memo outside the UI |

---

## Architecture

```text
app/
  page.tsx                     landing page (animated isometric figures + builder copy)
  start/page.tsx               3-step onboarding: Identity → Policy → Wallet
  app/page.tsx                 5-view operator console (Overview, Playground, Limits, Connect, Ledger)
  api/paid/[serviceId]         paid endpoints (402 quote → on-chain verification → 200)
  api/agents/[id]/authorize    policy gate + signing service
  api/mcp                      hosted HTTP MCP server
  api/state                    console state & STIPEND_FIXTURE=1 mode
lib/
  policy.ts                    pure decision function (allowlist, per-call, daily, balance)
  locks.ts                     per-agent spend serialization
  purchase-memo.ts             120s duplicate-retry idempotency cache
  pay.ts / verify.ts           402 handshake, settlement, and on-chain balance-delta check
  mcp.ts                       shared MCP tool layer (HTTP + stdio)
  persist.ts                   Upstash Redis (production) / local JSON (dev)
mcp/stipend-mcp.mjs            dependency-free stdio MCP bridge
docs7/                         public documentation source (https://stipend.docs7.io)
```

---

## Roadmap

- **Solana Mainnet (USDC):** Swap devnet `dUSD` for native USDC with fee-relayer sponsorship so agents only ever hold USDC.
- **Real upstream tool integrations:** Wire first-class pay-per-call search, JS scraping, and PDF extraction providers (e.g., Exa, Firecrawl, Tavily) directly behind `/api/mcp`.
- **Per-vendor budgets:** Granular caps per tool or payee address (`$2/day` for search, `$5/day` for scraping).
- **Published `npx` MCP package & vendor SDK:** Drop-in middleware for any API builder to monetize endpoints over HTTP `402`.

## Documentation

- **Public docs:** [stipend.docs7.io](https://stipend.docs7.io)
- **MCP setup:** [docs/MCP.md](docs/MCP.md)
- **Deployment guide:** [DEPLOY.md](DEPLOY.md)

## License

MIT — see [LICENSE](LICENSE).
