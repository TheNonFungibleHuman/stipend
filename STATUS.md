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

- 10 commits of hardening this session, latest `70c4800`. `pnpm verify` 13 + 68 checks, `verify:live`
  green across 5 check suites.
- MCP: one tool implementation in `lib/mcp.ts`; the hosted route is a thin adapter and the published
  stdio file is a bridge to it. Every failure path is classified and tested, including crashes that
  used to kill the server.
- Money: the decision, the signature and the spend record are one step per agent, on both the wallet
  service and the console pipeline. Spend history is kept by age so the 24h budget cannot undercount.
  A payment proof is recorded as redeemed, so it buys data once.
- Landing: the dial runs the real policy function and signs nothing; the on-page numbers match the code.

## Next, and what it needs

1. **Deploy.** The live deployment still runs the old build and still exposes every agent's owner key.
   Needs the operator's go-ahead; nothing above protects anyone in public until it ships.
2. **Idempotency** for a purchase whose response is lost. Needs a product call: a dedupe window changes
   what a repeat purchase means. Not implemented.
3. Small UI gaps from the review: run status `error` has no branch in `RunSteps`, a few a11y details.

`.audit/stipend.todo.md` holds the original build trail; `.audit/LESSONS.md` holds corrections.
