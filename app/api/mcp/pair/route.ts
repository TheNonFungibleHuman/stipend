import { NextResponse } from 'next/server';
import { allowVendorCall, callerIdentity } from '@/lib/guard';
import { createPairing } from '@/lib/pairing';

export const dynamic = 'force-dynamic';

/** Starts a 10-minute MCP pairing session and returns a PIN + browser approval link. */
export async function POST(request: Request) {
  const allowed = await allowVendorCall(`pair:${callerIdentity(request)}`);
  if (!allowed) {
    return NextResponse.json({ error: 'too many pairing requests; try again shortly' }, { status: 429 });
  }

  const record = await createPairing();
  const origin = new URL(request.url).origin;
  const authorizeUrl = `${origin}/app/authorize?code=${encodeURIComponent(record.code)}`;

  return NextResponse.json({
    code: record.code,
    authorizeUrl,
    expiresAt: record.expiresAt,
  });
}
