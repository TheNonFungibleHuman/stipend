import { NextResponse } from 'next/server';
import { PublicKey } from '@solana/web3.js';
import { z } from 'zod';
import { agentByToken, keypairFor } from '@/lib/agents';
import { spentToday } from '@/lib/agent';
import { tokenBalanceOf } from '@/lib/bootstrap';
import { serviceById } from '@/lib/config';
import { SpendBusyError, withSpendLock } from '@/lib/locks';
import { settle } from '@/lib/pay';
import { cardFeeFor, evaluate } from '@/lib/policy';
import { appendLedger, getLedger, getState } from '@/lib/store';
import { wallets } from '@/lib/wallets';

export const dynamic = 'force-dynamic';
// Model-backed vendors can take ~10s; give the function room on serverless.
export const maxDuration = 60;

const schema = z.object({
  serviceId: z.string().min(1).max(64),
  runId: z.string().max(64).optional(),
  query: z.string().max(400).optional(),
});

type Outcome =
  | { kind: 'refused'; code: string; reason: string }
  | { kind: 'settled'; header: string; signature: string; settleMs: number; balance: number };

/**
 * The wallet service. A caller presents its agent token, names a service, and
 * this endpoint does the only thing an agent is not allowed to do for itself:
 * sign a transfer that the policy has already approved.
 *
 * If the policy says no, no signature is produced and the caller gets the
 * reason. That refusal is the product.
 *
 * The check and the signature happen inside one per-agent lock. Without it the
 * check is advisory: three concurrent purchases each read the same "spent so
 * far", each passed, and together they crossed the daily cap. Measured, not
 * assumed, before the lock existed.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const token = request.headers.get('x-agent-token');
  if (!token) return NextResponse.json({ error: 'missing x-agent-token' }, { status: 401 });

  const caller = await agentByToken(token);
  if (!caller || caller.id !== id) {
    return NextResponse.json({ error: 'token does not belong to this agent' }, { status: 403 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'serviceId is required' }, { status: 400 });
  }

  const definition = serviceById(parsed.data.serviceId);
  if (!definition) return NextResponse.json({ error: 'no such service' }, { status: 404 });

  const state = await getState();
  if (!state.mint) return NextResponse.json({ error: 'devnet is not ready' }, { status: 503 });

  const { treasury, providers } = await wallets();
  const provider = providers.get(definition.id);
  if (!provider) return NextResponse.json({ error: 'vendor has no wallet' }, { status: 503 });

  const mint = new PublicKey(state.mint);
  const agentKeypair = keypairFor(caller);

  try {
    const outcome = await withSpendLock(caller.id, async (): Promise<Outcome> => {
      const [balance, ledger] = await Promise.all([
        tokenBalanceOf(mint, agentKeypair.publicKey),
        getLedger(),
      ]);

      const decision = evaluate({
        policy: caller.policy,
        serviceId: definition.id,
        price: definition.price,
        spentToday: spentToday(ledger, caller.id),
        agentBalance: balance,
      });

      if (!decision.allowed) {
        await appendLedger({
          id: `${caller.id}-${Date.now()}`,
          runId: parsed.data.runId ?? 'external',
          agentId: caller.id,
          at: new Date().toISOString(),
          serviceId: definition.id,
          serviceName: definition.name,
          price: definition.price,
          decision: 'refused',
          reason: decision.message,
          agentBalanceAfter: balance,
        });
        return { kind: 'refused', code: decision.code, reason: decision.message };
      }

      // Each external purchase is its own record, not one growing "external" run.
      const runId = parsed.data.runId ?? `ext-${Date.now().toString(36)}`;
      const { signature, settleMs } = await settle({
        serviceId: definition.id,
        price: definition.price,
        runId,
        agent: agentKeypair,
        treasury,
        mint,
        payee: provider.publicKey,
      });

      const header = Buffer.from(
        JSON.stringify({
          v: 1,
          serviceId: definition.id,
          signature,
          amount: definition.price,
          runId,
        }),
        'utf8',
      ).toString('base64');

      // A settled purchase has to be recorded, or the console shows nothing and
      // the daily budget never counts it. This route is the path every external
      // agent and the MCP server use, so it is the one that must not forget.
      await appendLedger({
        id: `${caller.id}-${Date.now()}`,
        runId,
        agentId: caller.id,
        at: new Date().toISOString(),
        serviceId: definition.id,
        serviceName: definition.name,
        price: definition.price,
        decision: 'settled',
        signature,
        settleMs,
        agentBalanceAfter: balance - definition.price,
        cardFee: cardFeeFor(definition.price),
      });

      return { kind: 'settled', header, signature, settleMs, balance };
    });

    if (outcome.kind === 'refused') {
      return NextResponse.json(
        { error: 'refused by policy', code: outcome.code, reason: outcome.reason },
        { status: 403 },
      );
    }

    return NextResponse.json({
      header: outcome.header,
      signature: outcome.signature,
      settleMs: outcome.settleMs,
      serviceId: definition.id,
      price: definition.price,
      agentBalanceAfter: outcome.balance - definition.price,
    });
  } catch (error) {
    if (error instanceof SpendBusyError) {
      // Nothing was signed, so this is safe to retry. Say that plainly instead
      // of returning a settlement error the caller would have to interpret.
      return NextResponse.json(
        { error: 'busy', retryable: true, reason: error.message },
        { status: 429, headers: { 'retry-after': '1' } },
      );
    }
    return NextResponse.json(
      { error: 'settlement failed', detail: error instanceof Error ? error.message : String(error) },
      { status: 502 },
    );
  }
}
