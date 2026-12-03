import { NextResponse } from 'next/server';
import { PublicKey } from '@solana/web3.js';
import { addressOf, pickAgent } from '@/lib/agents';
import { spentToday } from '@/lib/agent';
import { tokenBalanceOf } from '@/lib/bootstrap';
import { evaluate } from '@/lib/policy';
import { getLedger, getState } from '@/lib/store';

export const dynamic = 'force-dynamic';

/**
 * The landing dial's decision, answered by the same function the wallet service
 * uses, against the demo agent's real per-call cap, real rolling spend and real
 * balance.
 *
 * It answers a question only. Nothing is signed and no money moves here, which is
 * why the dial no longer shows a fabricated "settled in 137ms" receipt with a
 * memo it never wrote. Showing the real decision is the honest version of the
 * same demo, and the refusal is the interesting half.
 */
export async function GET(request: Request) {
  const price = Number(new URL(request.url).searchParams.get('price') ?? '');
  if (!Number.isFinite(price) || price <= 0 || price > 100_000_000_000) {
    return NextResponse.json(
      { error: 'price must be a positive number of base units' },
      { status: 400 },
    );
  }

  const agent = await pickAgent(null);
  const ledger = await getLedger();
  const state = await getState();

  let balance = 0;
  if (state.mint) {
    balance = await tokenBalanceOf(new PublicKey(state.mint), new PublicKey(addressOf(agent)));
  }

  const spent = spentToday(ledger, agent.id);
  // The allowlist names payees, not prices, so it has nothing to say about a
  // hypothetical price. The three rules this preview is about are the cap, the
  // daily budget and the balance.
  const decision = evaluate({
    policy: { ...agent.policy, allowlist: [] },
    serviceId: 'preview',
    price,
    spentToday: spent,
    agentBalance: balance,
  });

  return NextResponse.json(
    {
      allowed: decision.allowed,
      code: decision.allowed ? null : decision.code,
      reason: decision.allowed ? null : decision.message,
      price,
      spentToday: spent,
      balance,
      agent: { id: agent.id, name: agent.name },
      policy: agent.policy,
    },
    { headers: { 'cache-control': 'no-store' } },
  );
}
