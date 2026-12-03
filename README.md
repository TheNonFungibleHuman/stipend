# Stipend

**A budget for your AI agent, enforced before it signs anything.**

An agent that buys data with your card is an agent you cannot audit. Stipend gives it its own Solana
wallet, a spending policy checked between the price quote and the signature, and a receipt for every
purchase that settles in about a tenth of a second.

**[Live deployment](https://stipend-delta.vercel.app)** · **[Docs](https://stipend.docs7.io)** ·
**[Create an agent](https://stipend-delta.vercel.app/start)** · **[Console](https://stipend-delta.vercel.app/app)**

![The console](assets/console.jpg)

---

## The problem

Your agent needs four small things from four different vendors to write one launch memo — live
search, a rendered page, an OCR pass, and the memo itself. Three of them normally want an account, a
card on file and a monthly plan, and **none of them will sell you a single page for three cents**.

Cards cannot fix this: $0.30 + 2.9% per charge means a four-cent sale loses twenty-six cents. Solana
charges ~5,000 lamports for the same sale, which is the only reason per-call buying exists at all.

## The two guarantees

1. **A refused purchase is a signature that was never produced.** The policy runs before the
   transaction is built, so a blocked call moves no money and leaves a record saying why.
2. **Settlement is the authorisation.** The vendor re-reads the payee's balance on chain before it
   returns a byte. No account, no API key, no billing table to reconcile.

## How a payment works

```text
agent                       vendor                       wallet service
  │  POST /api/paid/X ────────▶ │                              │
  │ ◀──── 402 + price ───────── │                              │
  │  POST /api/agents/:id/authorize ─────────────────────────▶ │
  │        (owner key)                                         │  1 allowlist
  │                                                            │  2 per-call cap
  │                                                            │  3 daily budget
  │ ◀──── payment header ───────────────────────────────────── │  sign + confirm
  │  POST /api/paid/X  (x-payment) ─▶ │                        │
  │                                    │ verify balance delta │
  │ ◀──── 200 + output + receipt ───── │                      │
```

Every settlement carries a memo receipt — `stipend:v1:svc=market-intel:amt=40000:run=49ae9fa6` — so
the transaction explains itself on any explorer.

---

## Run it on your own machine

You need **Node 20+** and **pnpm**. Nothing else — no Rust, no Solana CLI, no Anchor.

```bash
git clone https://github.com/TheNonFungibleHuman/stipend.git
cd stipend
pnpm install
cp .env.example .env          # optional: add DEEPSEEK_API_KEY for model reasoning
pnpm build && pnpm start      # http://127.0.0.1:4310
```

> **Use `pnpm build && pnpm start`, not `pnpm dev`.** On machines behind a proxy that blocks Next's
> HMR websocket, dev mode never hydrates and the page sits on "Connecting to devnet".

### First run: fund the fee wallet once

The devnet RPC faucet is closed (`410 Gone`), so nothing can airdrop itself. On first load the app
shows a funding gate with a treasury address:

1. Copy the address it shows.
2. Get devnet SOL from [faucet.solana.com](https://faucet.solana.com) (GitHub login).
3. Send ~0.5 SOL, press **check again**.

The mint, agent accounts and receipts build themselves from there. The treasury sponsors every
transaction fee so the agent only ever holds stablecoin.

### Then, in the console

There are two kinds of agent, and the console behaves differently for each.

**Your own agent** — this is the real path:

1. **Create it** at `/start` — name, per-call cap, daily budget. Defaults are $1.00 a call and
   $5.00 a day, and you can type any amount you are willing to lose. It starts with 25 dUSD of
   test money.
2. **Fund it** — *Add 25 dUSD* mints demo stablecoin into its wallet. On a real deployment you would
   send it USDC instead.
3. **Give your agent access** — the page hands you one block of text carrying that agent's own key.
   Paste it into Claude Code, Cursor, opencode, or any agent that can add tools.
4. **Ask it for something** — every purchase it makes lands in the ledger with the price and a link
   to the transaction.

**The demo agent** — a shared sandbox for seeing the flow with nothing set up:

1. Press **Run pipeline**: it buys three services it does not control, one real 402 handshake each.
2. Press **Test refusal**: it asks a $5.00 vendor, which the policy refuses.
3. **Prove the cap** — set the per-call cap to $0.05 and run again: the $0.04 call settles, the
   $0.06 and $0.08 calls are refused with the reason and no signature.

> Everything here runs on Solana devnet. The stablecoin is minted for the demo and is worth nothing,
> and the SOL is test SOL. No card and no bank account is involved.


### Useful commands

| Command | What it does |
| --- | --- |
| `pnpm typecheck` | TypeScript, no emit |
| `pnpm verify` | typecheck plus the MCP conformance sweep (no devnet, no spend) |
| `pnpm verify:live` | the sweep plus the reference-client and auth checks, with the app running |
| `pnpm mcp:verify` | the MCP protocol and fault-injection matrix on its own |
| `pnpm mcp:verify:live` | the same sweep plus the hosted route, with the app running |
| `pnpm mcp:sdk-check` | drives both transports with the official MCP client SDK |
| `pnpm build` | production build |
| `pnpm smoke` | one real transfer + memo on devnet, outside the UI |
| `node tools/mcp-smoke.mjs` | stdio transport, two real purchases |
| `node tools/mcp-http-check.mjs` | hosted transport, one real purchase |
| `npx tsx tools/gate-check.mts` | what the vendor guard accepts, and what it refuses |

---

## The demo pipeline

| Step | Vendor | Price | What it returns |
| --- | --- | --- | --- |
| 1 | **Signal Search** | $0.04 | live public discussion fetched at call time |
| 2 | **Summariser** | $0.06 | decision-grade notes, written by the model |
| 3 | **Brief Writer** | $0.08 | a one-page memo: recommendation, reasoning, risk |
| — | **Premium Intel** (hostile) | $5.00 | a vendor that always gets refused — this is the demo |

A card processor would charge **$0.91** to collect that $0.18. Solana charges about **$0.0000028**.

## Connect your own agent

The four tools are a remote MCP server on the deployment itself, at `/api/mcp`, so there is nothing to
download: register the URL with the agent's owner token and the tools appear. A dependency-free stdio
bridge ships for clients that cannot speak HTTP (`mcp/stipend-mcp.mjs`), and it exposes the same
tools, prices and wording because it forwards to the same endpoint. The console prints a pre-filled
prompt you can paste into Claude Code, Cursor, opencode or any tool-capable agent:

```json
{
  "mcpServers": {
    "stipend": {
      "url": "https://stipend-delta.vercel.app/api/mcp",
      "headers": {
        "Authorization": "Bearer <owner token>"
      }
    }
  }
}
```

Full guide: [docs/MCP.md](docs/MCP.md).

## Two keys per agent

| Key | Opens | Can it spend? |
| --- | --- | --- |
| **Owner** `stp_…` | `/app?token=…` | yes — the agent presents it to buy, and it opens your console with full control |
| **View** `stp_view_…` | `/app?view=…` | no — read-only dashboard, safe to share |

A keyed link sees only its own agent. Mutations require the owner key; a view key gets `403`.

On a deployment, the unscoped console shows only the public demo agent. A personal agent is reachable
through its own keyed link and nowhere else: no endpoint lists another agent's owner or view key, and
the only way to read an agent's own record is to present that agent's key. On the operator's own
machine, where the console is the development tool, every agent is still listed with its keys, and a
request that arrives through a proxy never counts as local.

A shared link opens a **Shared view**: what the agent bought, what it cost, how much is left today,
and nothing else. No keys, no controls, no way to spend.

## Payees

An agent starts able to pay any vendor in the catalogue. You can narrow that to a list — one entry
per line, either a vendor id or a **wallet address**:

```
market-intel
6zWb61QQ4b3Av5eMRvHh6dTyYxyr2J1WKKq8zU1ESM6F
```

The list is checked in the policy, next to the caps, before anything is signed. Empty means no
restriction. Because an entry can be an address, the same list works for vendors you run yourself,
not just the ones in this repo.

## Landing page

The hero is the product rather than a picture of it: drag the dial to pick a price, press pay, and
the same decision function the wallet service uses runs in front of you. Under the cap you get a
receipt; over it you get a refusal and nothing moves.

## Guardrails and key safety

The model key is server-only and worth protecting, so there are four layers:

| Layer | Behaviour |
| --- | --- |
| **Not in the browser** | Read only inside route handlers. No `NEXT_PUBLIC_` prefix; the production build is grepped for it and contains it in zero client bundles |
| **Paid by default** | Every model-backed call is a purchase. Abuse is not free, so the caps are the protection: $1.00 per call and $5.00 per day on the demo agent, enforced before the signature |
| **Rate limits** | 60 model calls/hour per caller, 240 vendor calls/hour, counted in Redis so the budget is shared across serverless instances |
| **Per-run cap** | At most 3 model calls in a run, so a loop cannot drain the key |
| **One signature at a time** | A per-agent lock wraps the budget check and the signature, so two simultaneous purchases cannot both pass the same cap. An in-process queue covers one instance; a Redis lease covers several |
| **A retry is not a second purchase** | An identical MCP purchase (same agent, service and query) inside a short window reuses the previous result and charges nothing, so a lost response cannot be paid for twice. `STIPEND_REUSE_PURCHASE_SECONDS` sets the window, `0` disables it |
| **The chain survives instances** | `buy_notes` reuses the threads `buy_signals` bought even when a serverless host runs the two calls on different instances; the last output per step is stored briefly by agent |

There is deliberately **no topic screen**. An earlier version refused anything that was not market
research; it produced false refusals for reasonable questions while adding nothing to cost control,
because the caller already pays for every call. The guard that matters is economic, not semantic.

## Architecture

```
app/
  page.tsx                     landing
  start/page.tsx               onboarding: name → limits → wallet + token
  app/page.tsx                 console: status, job, runs, limits, agent, ledger
  api/paid/[serviceId]         vendors: 402 without proof, 200 after verification
  api/agents/[id]/authorize    the wallet service — the only place a signature exists
  api/agents/[id]/status       token-authed budget check for agents and MCP
  api/state                    one poll for the whole console
lib/
  policy.ts                    pure decision function (allowlist, per-call cap, daily budget, balance)
  pay.ts                       quote → policy → sign → retry with proof
  verify.ts                    reads the chain, checks the payee's balance actually grew
  guard.ts                     rate limits and per-caller identity
  persist.ts                   storage seam: Upstash Redis when configured, files otherwise
  mcp.ts                       the MCP tool layer both transports share
  vendors/signals.ts           live signal fetch; an honest empty result when the source has nothing
  agents.ts                    agent records: keypair, two tokens, policy
mcp/stipend-mcp.mjs            MCP stdio bridge: forwards JSON-RPC to /api/mcp
docs7/                         the public docs site source (Docs7)
```

## What is real

| Real | Not real |
| --- | --- |
| Every settlement, signature, balance change and refusal on devnet | The demo stablecoin (`dUSD`), minted by the treasury |
| Live signals fetched from the source at call time | A cached fallback: when the source is unreachable or has nothing, the vendor returns nothing and says so |
| Model-written notes and memos | |
| The refusals, which produce no signature at all | |

The console prints which engine ran on every step: `fetched from the live source`,
`computed by DeepSeek V4.1 Flash`, or `computed deterministically`. It never claims more than it did.

## Documentation

| Where | What |
| --- | --- |
| [stipend.docs7.io](https://stipend.docs7.io) | the docs: introduction, get started, how payments work, integration, use cases, best practices, tools, HTTP API, policy, troubleshooting, FAQ |
| `/docs` | permanent redirect to the published site; the in-app copy is removed so the two cannot drift |
| [docs/MCP.md](docs/MCP.md) | the MCP server: install, tools, verification |
| [DEPLOY.md](DEPLOY.md) | hosting: the storage seam, env vars, why serverless needs Redis |
| [docs7/](docs7/README.md) | the Docs7 site source and how to publish it |
| [PRODUCT.md](PRODUCT.md) | product truth: users, positioning, principles |
| [.audit/](.audit/) | the build trail: spec, tickets, decisions and evidence |

## Where this goes next

**Mainnet.** The mechanism does not change — the token does. `dUSD` becomes USDC on Solana, the
treasury stops minting, and funding an agent becomes "send USDC to this address". Fees either come
from a little SOL in the agent's wallet or from a relayer that pays as fee-payer, so the agent only
ever holds stablecoin.

**Real vendors.** The three services in this repo are ours, written to demonstrate a $0.04 → $0.06 →
$0.08 chain and a $5.00 refusal. The product only becomes useful with vendors that exist: search,
page rendering, OCR and document parsing, market and filings data, image generation, transcription,
email and SMS. Each is one endpoint that answers with a 402 and one wallet address; the payee list
already accepts an arbitrary address, so a vendor can be added without touching the policy code.

**Vendor-side tooling.** A small package a vendor drops in front of an existing API: it issues the
402, verifies the balance delta on chain, and returns the response. Today we wrote that by hand three
times.

**Publishing the MCP server.** One file today, served from the deployment. A published package means
`npx` fetches it, so an agent can install it without anyone downloading anything.

**Key custody.** The instance holds agent keypairs so the flow works without a browser extension.
Next is the agent holding its own key and presenting only a policy-scoped signing request — the same
policy function, moved into the agent's process.

**Per-vendor limits.** Caps are global today. Per-payee budgets are the obvious next step once the
catalogue is real: $2/day to this vendor, $10/day to that one.

## License

MIT — see [LICENSE](LICENSE).

Built for the [MLH × Solana Hackathon](https://www.mlh.com/events/solana-hackathon), November 2026.
