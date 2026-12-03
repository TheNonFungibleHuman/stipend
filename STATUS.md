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
  `dpl_4zfedxQ2uMCCmUqkgWUk8buzi4pq` (retry reuse) on top of
  `dpl_AQ5oTZH2529TbhPxixdMLDp8Pyij` (accessibility pass),
  `dpl_4g1pL9JjhnydpE3BjDUJaV5DJxiM` (dial keyboard, tab semantics, run error state),
  `dpl_8Pkz754vfcTJ66QkGZSLyUjq5R8k` (metadata) and
  `dpl_4CgPKfGPaDfTMgzTWfqchFazRARX` (the hardening batch).
- **A retry cannot pay twice.** Verified on production, not just locally: one purchase charged $0.04,
  an identical repeat call returned the same data with "reused the purchase from 1s ago", and spend
  did not move. `STIPEND_REUSE_PURCHASE_SECONDS` sets the window; `0` disables reuse.
- **The interface passes the house UI gate.** `impeccable detect` reports 0 anti-patterns and exits 0
  on both the landing and the console, locally and against the deployed build. It started at 40 and
  81 findings on those pages.
- **The key leak is closed in production.** Public `GET /api/state` used to return every agent with
  its owner key (13 agents, 12 personal). It now returns the public demo agent only, and
  `/api/agents` returns no key field at all.
- **Verified against the public URL**, not just locally: 82 of 82 MCP conformance checks, the
  reference SDK client over HTTP and stdio, 10 landing checks, 7 replay checks, and real devnet
  purchases through the hosted MCP.
- `pnpm verify` runs 13 + 73 checks offline; `pnpm verify:live` runs five suites against a running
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

1. **Push to origin.** The 18 commits are local; `git push origin master` publishes them.
2. Idempotency is in: an identical MCP purchase inside two minutes reuses the previous result, and
   `STIPEND_REUSE_PURCHASE_SECONDS=0` switches it off. If that window is wrong for the product, it is
   one env var.
3. Small UI gaps from the review: none known; the house UI gate is at zero findings on both pages.

`.audit/stipend.todo.md` holds the original build trail; `.audit/LESSONS.md` holds corrections.
