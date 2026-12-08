import { NextResponse } from 'next/server';
import { PublicKey } from '@solana/web3.js';
import { canMutate, getAgent, markInitialFunded, publicKeyOf } from '@/lib/agents';
import { bootstrap, fundAgent, invalidateSnapshot, tokenBalanceOf } from '@/lib/bootstrap';
import { AGENT_TOKEN_GRANT } from '@/lib/config';
import { appendLedger, getState } from '@/lib/store';

export const dynamic = 'force-dynamic';

const LOW_BALANCE_THRESHOLD = 1_000_000; // $1.00

/**
 * Low-balance devnet refill only: brings an agent back up to the $25.00 starter
 * ceiling only if its balance has fallen below $1.00. Never stacks arbitrary grants.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await canMutate(request, id))) {
    return NextResponse.json({ error: 'unauthorized for this agent' }, { status: 403 });
  }
  const agent = await getAgent(id);
  if (!agent) return NextResponse.json({ error: 'no such agent' }, { status: 404 });

  try {
    await bootstrap();
    const state = await getState();
    if (!state.mint) throw new Error('devnet is not ready');
    const mint = new PublicKey(state.mint);
    const owner = publicKeyOf(agent);

    const current = await tokenBalanceOf(mint, owner);
    if (current >= LOW_BALANCE_THRESHOLD) {
      return NextResponse.json(
        {
          error: 'This wallet already has funds. Devnet refills are only available once balance drops below $1.00.',
          tokensRaw: current,
        },
        { status: 400 },
      );
    }

    const amount = Math.max(0, AGENT_TOKEN_GRANT - current);
    await fundAgent(mint, owner, amount);
    await markInitialFunded(agent.id);
    const tokensRaw = await tokenBalanceOf(mint, owner);
    await appendLedger({
      id: `fund-${agent.id}-${Date.now()}`,
      runId: 'funding',
      agentId: agent.id,
      at: new Date().toISOString(),
      serviceId: 'treasury',
      serviceName: 'Devnet refill',
      price: amount,
      decision: 'funded',
      reason: 'low-balance devnet refill',
      agentBalanceAfter: tokensRaw,
    });
    invalidateSnapshot();
    return NextResponse.json({ ok: true, tokensRaw });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
