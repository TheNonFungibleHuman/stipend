import { NextResponse } from 'next/server';
import { PublicKey } from '@solana/web3.js';
import { z } from 'zod';
import { agentsForUser, createAgent } from '@/lib/agents';
import { bootstrap, invalidateSnapshot, provisionAgent } from '@/lib/bootstrap';
import { approvePairing } from '@/lib/pairing';
import { privyConfigured, verifyPrivyRequest } from '@/lib/privy';
import { getState } from '@/lib/store';

export const dynamic = 'force-dynamic';

const schema = z.object({
  agentId: z.string().min(1).max(64).optional(),
  createName: z.string().min(1).max(40).optional(),
});

/**
 * Approves a pending MCP pairing PIN on behalf of the authenticated Privy user,
 * binding the PIN to either an existing owned agent or a newly created agent.
 */
export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const auth = await verifyPrivyRequest(request);
  if (privyConfigured() && !auth) {
    return NextResponse.json({ error: 'Sign in required to approve an agent' }, { status: 401 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'choose an existing agent or enter a new agent name' }, { status: 400 });
  }

  const userId = auth?.userId ?? 'local';
  const userAgents = await agentsForUser(userId);

  let target = parsed.data.agentId
    ? userAgents.find((agent) => agent.id === parsed.data.agentId)
    : undefined;

  if (!target && parsed.data.createName) {
    target = await createAgent({
      name: parsed.data.createName,
      ownerUserId: auth?.userId,
    });
    try {
      await bootstrap();
      const state = await getState();
      if (state.mint) await provisionAgent(target, new PublicKey(state.mint));
    } catch {
      /* agent can still be funded later */
    }
    invalidateSnapshot();
  }

  if (!target) {
    return NextResponse.json({ error: 'selected agent was not found in your account' }, { status: 404 });
  }

  const approved = await approvePairing(code, {
    userId,
    agentId: target.id,
    agentName: target.name,
    agentToken: target.token,
  });

  if (!approved.ok) {
    return NextResponse.json({ error: approved.error }, { status: approved.status });
  }

  return NextResponse.json({
    ok: true,
    code: approved.record.code,
    agentId: target.id,
    agentName: target.name,
  });
}
