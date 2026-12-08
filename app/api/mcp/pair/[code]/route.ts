import { NextResponse } from 'next/server';
import { consumePairing, getPairing } from '@/lib/pairing';

export const dynamic = 'force-dynamic';

/**
 * Checks the status of a pairing PIN.
 * Passing `?consume=1` (used by MCP clients) claims the approved `stp_` agent
 * token exactly once and wipes it from the pairing store.
 */
export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const consume = new URL(request.url).searchParams.get('consume') === '1';

  if (consume) {
    const result = await consumePairing(code);
    if (result.status === 'not_found') {
      return NextResponse.json({ status: 'not_found', error: 'pairing PIN not found' }, { status: 404 });
    }
    return NextResponse.json(result, { headers: { 'cache-control': 'no-store' } });
  }

  const record = await getPairing(code);
  if (!record) {
    return NextResponse.json({ status: 'not_found', error: 'pairing PIN not found' }, { status: 404 });
  }

  return NextResponse.json(
    {
      code: record.code,
      status: record.status,
      expiresAt: record.expiresAt,
      agentId: record.agentId,
      agentName: record.agentName,
    },
    { headers: { 'cache-control': 'no-store' } },
  );
}
