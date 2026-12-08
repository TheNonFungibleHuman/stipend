import { NextResponse } from 'next/server';
import { z } from 'zod';
import { agentByToken, canMutate, deleteAgent, getAgent, setPolicy, toPublicRedacted } from '@/lib/agents';
import { invalidateSnapshot } from '@/lib/bootstrap';
import { verifyPrivyRequest } from '@/lib/privy';

export const dynamic = 'force-dynamic';

const schema = z.object({
  perCallCap: z.number().int().min(1_000).max(1_000_000_000_000).optional(),
  dailyCap: z.number().int().min(10_000).max(1_000_000_000_000).optional(),
  allowlist: z.array(z.string()).max(10).optional(),
});

/**
 * An agent may be read by its authenticated Privy owner or by its own MCP token.
 * The demo agent is readable by any authenticated user.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const agent = await getAgent(id);
  if (!agent) return NextResponse.json({ error: 'no such agent' }, { status: 404 });

  if (!agent.demo) {
    const auth = await verifyPrivyRequest(request);
    const isPrivyOwner = Boolean(auth && agent.ownerUserId === auth.userId);
    const token = request.headers.get('x-agent-token');
    const tokenOwner = token ? await agentByToken(token) : undefined;
    const isTokenOwner = Boolean(tokenOwner && tokenOwner.id === id);

    if (!isPrivyOwner && !isTokenOwner) {
      return NextResponse.json({ error: 'unauthorized for this agent' }, { status: 403 });
    }
  }

  return NextResponse.json({ agent: toPublicRedacted(agent) });
}

/** Policy edits apply to the next purchase, never to one already signed. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await canMutate(request, id))) {
    return NextResponse.json({ error: 'unauthorized for this agent' }, { status: 403 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'invalid policy' }, { status: 400 });

  const policy = await setPolicy(id, parsed.data);
  if (!policy) return NextResponse.json({ error: 'no such agent' }, { status: 404 });

  invalidateSnapshot();
  return NextResponse.json({ policy });
}

/** Deletes a personal agent owned by the signed-in user. Demo agents cannot be deleted. */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await canMutate(request, id))) {
    return NextResponse.json({ error: 'unauthorized for this agent' }, { status: 403 });
  }
  const removed = await deleteAgent(id);
  if (!removed) {
    return NextResponse.json({ error: 'agent not found or cannot be deleted' }, { status: 400 });
  }
  invalidateSnapshot();
  return NextResponse.json({ ok: true });
}
