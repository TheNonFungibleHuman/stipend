import { NextResponse } from 'next/server';
import { z } from 'zod';
import { agentsForUser, allAgents, createAgent, toPublic, toPublicRedacted } from '@/lib/agents';
import { bootstrap, invalidateSnapshot, provisionAgent } from '@/lib/bootstrap';
import { privyConfigured, verifyPrivyRequest } from '@/lib/privy';
import { getState } from '@/lib/store';
import { PublicKey } from '@solana/web3.js';

export const dynamic = 'force-dynamic';

const schema = z.object({
  name: z.string().min(1).max(40),
  perCallCap: z.number().int().min(1_000).max(1_000_000_000_000).optional(),
  dailyCap: z.number().int().min(10_000).max(1_000_000_000_000).optional(),
  allowlist: z.array(z.string()).max(10).optional(),
});

/** Lists the signed-in user's agents (plus the demo sandbox), without exposing MCP keys. */
export async function GET(request: Request) {
  const auth = await verifyPrivyRequest(request);
  if (privyConfigured() && !auth) {
    return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
  }

  const agents = auth ? await agentsForUser(auth.userId) : (await allAgents()).filter((a) => a.demo);
  return NextResponse.json({
    agents: agents.map((agent) => toPublicRedacted(agent)),
  });
}

/**
 * Creating an agent ties a fresh Solana keypair, spending policy, and MCP Bearer
 * token to the authenticated user's Privy identity.
 */
export async function POST(request: Request) {
  const auth = await verifyPrivyRequest(request);
  if (privyConfigured() && !auth) {
    return NextResponse.json({ error: 'Sign in required to create an agent' }, { status: 401 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'a name between 1 and 40 characters is required' }, { status: 400 });
  }

  const record = await createAgent({
    name: parsed.data.name,
    ownerUserId: auth?.userId,
    policy: {
      perCallCap: parsed.data.perCallCap,
      dailyCap: parsed.data.dailyCap,
      allowlist: parsed.data.allowlist,
    },
  });

  // Devnet may not be commissioned yet; the agent record still exists and can
  // be funded later, so onboarding never dead-ends.
  let tokensRaw: number | undefined;
  try {
    await bootstrap();
    const state = await getState();
    if (state.mint) tokensRaw = await provisionAgent(record, new PublicKey(state.mint));
  } catch {
    tokensRaw = undefined;
  }

  invalidateSnapshot();
  return NextResponse.json({ agent: toPublic(record, tokensRaw) });
}
