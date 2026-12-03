import { NextResponse } from 'next/server';
import { z } from 'zod';
import { agentByToken, canMutate, getAgent, setPolicy, toPublicRedacted } from '@/lib/agents';
import { invalidateSnapshot } from '@/lib/bootstrap';

export const dynamic = 'force-dynamic';

const schema = z.object({
  perCallCap: z.number().int().min(1_000).max(1_000_000_000_000).optional(),
  dailyCap: z.number().int().min(10_000).max(1_000_000_000_000).optional(),
  allowlist: z.array(z.string()).max(10).optional(),
});

/**
 * An agent may read its own record with its own key. The demo agent is the
 * public sandbox. Everyone else is somebody's private agent, and this endpoint
 * never returns a key at all.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const agent = await getAgent(id);
  if (!agent) return NextResponse.json({ error: 'no such agent' }, { status: 404 });

  if (!agent.demo) {
    const token = request.headers.get('x-agent-token');
    const owner = token ? await agentByToken(token) : undefined;
    if (!owner || owner.id !== id) {
      return NextResponse.json({ error: 'that key does not belong to this agent' }, { status: 403 });
    }
  }

  return NextResponse.json({ agent: toPublicRedacted(agent) });
}

/** Policy edits apply to the next purchase, never to one already signed. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await canMutate(request, id))) {
    return NextResponse.json({ error: 'that key does not belong to this agent' }, { status: 403 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'invalid policy' }, { status: 400 });

  const policy = await setPolicy(id, parsed.data);
  if (!policy) return NextResponse.json({ error: 'no such agent' }, { status: 404 });

  invalidateSnapshot();
  return NextResponse.json({ policy });
}
