# Stipend: status

**Goal.** A budget-enforced Solana devnet wallet for AI agents, enforced between the price quote and the
signature, plus an MCP server that agents buy data through.

## Verify (this is the contract, run it before claiming anything)

```bash
pnpm verify        # typecheck + store/spend locks + ledger retention + MCP fault matrix. Free, offline.
pnpm start         # in one shell, then in another:
pnpm verify:live   # hosted MCP + reference SDK client + key exposure + landing dial + replay. Free.
```

Money-spending proofs, run deliberately: `node tools/mcp-smoke.mjs`, `node tools/mcp-http-check.mjs`,
`pnpm smoke`, `node tools/stream-check.mjs`, `STIPEND_ALLOW_SPEND=1 node tools/cap-race-check.mjs`.

## State

- **Deployed.** Production is `https://stipend-delta.vercel.app`, aliased from
  `dpl_A9p7zqParJzk58P1HLhC4XifG67z` (docs redirect + onboarding rail) on top of
  `dpl_BATXAFk1VABmA2DsTY6qhsPADRL8` (serverless chain + docs gate),
  `dpl_4zfedxQ2uMCCmUqkgWUk8buzi4pq` (retry reuse),
  `dpl_AQ5oTZH2529TbhPxixdMLDp8Pyij` (accessibility pass),
  `dpl_4g1pL9JjhnydpE3BjDUJaV5DJxiM` (dial keyboard, tab semantics, run error state),
  `dpl_8Pkz754vfcTJ66QkGZSLyUjq5R8k` (metadata) and
  `dpl_4CgPKfGPaDfTMgzTWfqchFazRARX` (the hardening batch).
- **The buy chain survives instances.** `buy_notes` reuses the threads `buy_signals` bought even when
  the calls land on different serverless instances: the last output per step is stored briefly, keyed
  by agent, with the in-process cache answering first on a warm instance. Proven on production: after
  buying AI-pricing signals, a notes call about intertidal anemone surveys reasoned from those
  threads and said the question was unanswered by them.
- **A retry cannot pay twice.** Verified on production, not just locally: one purchase charged $0.04,
  an identical repeat call returned the same data with "reused the purchase from 1s ago", and spend
  did not move. `STIPEND_REUSE_PURCHASE_SECONDS` sets the window; `0` disables reuse.
- **The interface passes the house UI gate.** `impeccable detect` reports 0 anti-patterns and exits 0
  on every page the app serves (landing, onboarding, console), locally and on the deployed build.
  The landing started at 40 findings and the console at 81. The docs content was gated in the in-app
  renderer before that copy was removed; the published site uses Docs7's own renderer.
- **The key leak is closed in production.** Public `GET /api/state` used to return every agent with
  its owner key (13 agents, 12 personal). It now returns the public demo agent only, and
  `/api/agents` returns no key field at all.
- **Verified against the public URL**, not just locally: the hosted MCP handshake, the 77-case fault
  matrix, the reference SDK client over HTTP and stdio, 10 landing checks, 7 replay checks, and real
  devnet purchases through the hosted MCP.
- `pnpm verify` runs 13 + 77 checks offline; `pnpm verify:live` runs five suites against a running
  server. `auth-check.mjs` asserts loopback behaviour, so it is a local check and is expected to fail
  when pointed at the deployment.
- MCP: one tool implementation in `lib/mcp.ts`; the hosted route is a thin adapter and the published
  stdio file is a bridge to it. Every failure path is classified and tested, including crashes that
  used to kill the server.
- Money: the decision, the signature and the spend record are one step per agent, on both the wallet
  service and the console pipeline. Spend history is kept by age so the 24h budget cannot undercount.
  A payment proof is recorded as redeemed, so it buys data once.
- Landing: the dial runs the real policy function and signs nothing; the on-page numbers match the code.

## Network note

Vercel publishes each name on two anycast pairs. From this machine one pair
(`216.198.79.67` / `64.29.17.67`) times out while the other
(`216.198.79.131` / `64.29.17.131`) answers in under a second, and DNS rotates which pair a name gets,
so the same URL can work one minute and time out the next. Confirmed that the pairs behave this way for
the app: pinning the working pair and sending the deployment hostname verified production end to end.
If a check times out locally, retry, or pin the working IP before suspecting the build.

## Next, and what it needs

1. **Published and pushed.** All commits are on `origin/master`
   (https://github.com/TheNonFungibleHuman/stipend) and the docs site is live at
   https://stipend.docs7.io. Re-run `npx @upstash/docs7 deploy` from `docs7/` after any MDX edit.
2. **Docs canonicality is settled.** The landing nav points at the published site
   (https://stipend.docs7.io), opens in a new tab, and was verified against the deployed landing
   HTML. The in-app `/docs` routes are removed; `next.config.mjs` permanently redirects `/docs`,
   `/docs/introduction` (to the site home) and `/docs/:slug` to the matching published page.
3. If the retry window is wrong for the product, `STIPEND_REUSE_PURCHASE_SECONDS=0` turns reuse off.
4. No known UI or MCP gaps: the house UI gate is zero on every route and the fault matrix is green.

`.audit/stipend.todo.md` holds the original build trail; `.audit/LESSONS.md` holds corrections.
