import { createTransferInstruction, getAssociatedTokenAddressSync } from '@solana/spl-token';
import { Keypair, PublicKey, Transaction, sendAndConfirmTransaction } from '@solana/web3.js';
import { PAYMENT_HEADER, type Policy } from './config';
import { confirmSignature, connection, withRetry } from './devnet';
import { evaluate } from './policy';
import { MEMO_PROGRAM_ID, memoFor } from './receipt';

export interface Quote {
  scheme: 'exact';
  network: string;
  serviceId: string;
  price: number;
  payee: string;
  mint: string;
}

export type PaidCallResult =
  | {
      status: 'settled';
      quote: Quote;
      data: unknown;
      signature: string;
      settleMs: number;
      verifyMs: number;
      agentBalanceAfter: number;
    }
  | { status: 'refused'; quote: Quote; code: string; reason: string; agentBalance: number | null }
  | {
      status: 'error';
      reason: string;
      quote?: Quote;
      agentBalance: number | null;
      /** Present when the money moved but the response did not arrive. */
      signature?: string;
    };

export interface PaidCallInput {
  baseUrl: string;
  serviceId: string;
  query: string;
  runId: string;
  /** Output of the previous step, so the chain is a pipeline and not three parallel calls. */
  context?: unknown;
  /** The agent's own token, presented so the vendor can attribute the call. */
  agentToken?: string;
  policy: Policy;
  /** Fallbacks used only when `refresh` is not supplied. */
  spentToday: number;
  agentBalance: number;
  agent: Keypair;
  treasury: Keypair;
  mint: PublicKey;
  /**
   * Re-reads the two numbers the policy needs, called immediately before signing
   * and inside the caller's lock. A run reads spend once at the start otherwise,
   * so two steps that overlap both pass the same budget check.
   */
  refresh?: () => Promise<{ spentToday: number; agentBalance: number }>;
  /**
   * Serialises the decision, the signature and the record with every other
   * purchase by this agent. Pass `withSpendLock(agentId, fn)` from lib/locks.
   */
  aroundSign?: <T>(fn: () => Promise<T>) => Promise<T>;
  /**
   * Runs inside the lock the moment the signature exists. The spend must be
   * recorded here, before the lock is released, or the next reader sees a ledger
   * that does not know about this purchase.
   */
  onSigned?: (signed: {
    signature: string;
    settleMs: number;
    price: number;
    agentBalanceAfter: number;
  }) => Promise<void>;
}

const paymentHeader = (payload: Record<string, unknown>): string =>
  Buffer.from(JSON.stringify({ v: 1, ...payload }), 'utf8').toString('base64');

function paidUrl(input: PaidCallInput): URL {
  return new URL(`/api/paid/${input.serviceId}`, input.baseUrl);
}

function bodyFor(input: PaidCallInput): string {
  return JSON.stringify({ query: input.query, runId: input.runId, context: input.context ?? null });
}

function headersFor(input: PaidCallInput, extra: Record<string, string> = {}): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    ...(input.agentToken ? { 'x-agent-token': input.agentToken } : {}),
    ...extra,
  };
}

/** Step one of the dance: ask, and read the price off a real 402. */
async function requestQuote(input: PaidCallInput): Promise<{ response: Response; quote?: Quote }> {
  const response = await fetch(paidUrl(input), {
    method: 'POST',
    cache: 'no-store',
    headers: headersFor(input),
    body: bodyFor(input),
  });
  if (response.status !== 402) return { response };
  const body = (await response.json()) as { accepts?: Quote };
  return { response, quote: body.accepts };
}

/**
 * Step two: sign. The policy check sits immediately before this call, so a
 * refusal here means the transaction was never built at all.
 *
 * The treasury sponsors the fee and the agent only ever holds the stablecoin,
 * which is what makes a per-2-cent payment economic.
 */
export async function settle(input: {
  serviceId: string;
  price: number;
  runId: string;
  agent: Keypair;
  treasury: Keypair;
  mint: PublicKey;
  payee: PublicKey;
}): Promise<{ signature: string; settleMs: number }> {
  const { agent, treasury, mint, payee } = input;
  const source = getAssociatedTokenAddressSync(mint, agent.publicKey, true);
  const destination = getAssociatedTokenAddressSync(mint, payee, true);

  const transaction = new Transaction().add(
    createTransferInstruction(source, destination, agent.publicKey, input.price),
    {
      keys: [{ pubkey: agent.publicKey, isSigner: true, isWritable: false }],
      programId: MEMO_PROGRAM_ID,
      data: Buffer.from(
        memoFor({ serviceId: input.serviceId, amount: input.price, runId: input.runId }),
        'utf8',
      ),
    },
  );

  transaction.feePayer = treasury.publicKey;
  const { blockhash, lastValidBlockHeight } = await withRetry('getLatestBlockhash', () =>
    connection().getLatestBlockhash('confirmed'),
  );
  transaction.recentBlockhash = blockhash;
  transaction.lastValidBlockHeight = lastValidBlockHeight;

  const started = Date.now();
  const signature = await withRetry('sendAndConfirmTransaction', () =>
    sendAndConfirmTransaction(connection(), transaction, [treasury, agent], {
      commitment: 'confirmed',
      skipPreflight: false,
    }),
  );
  const confirmation = await confirmSignature(signature);
  return { signature, settleMs: confirmation.elapsedMs || Date.now() - started };
}

/**
 * The whole loop: quote → policy → settle → retry with proof of payment.
 * Returns a result the ledger can store without further interpretation.
 */
export async function paidCall(input: PaidCallInput): Promise<PaidCallResult> {
  const { response, quote } = await requestQuote(input);
  if (!quote) {
    // The vendor screens scope before it quotes a price. That is a refusal the
    // caller should see as a refusal — nothing was signed, nothing moved — not
    // an error that reads like the payment rail broke.
    if (response.status === 400 || response.status === 422) {
      const body = (await response.json().catch(() => ({}))) as { error?: string; reason?: string; code?: string };
      return {
        status: 'refused',
        code: body.code ?? 'off-topic',
        reason: body.reason ?? body.error ?? 'the vendor refused this request',
        quote: { serviceId: input.serviceId, price: 0 } as Quote,
        agentBalance: null,
      };
    }
    return {
      status: 'error',
      reason: `expected a 402 from ${input.serviceId}, got ${response.status}`,
      agentBalance: null,
    };
  }

  const decideAndSign = async () => {
    const fresh = input.refresh
      ? await input.refresh()
      : { spentToday: input.spentToday, agentBalance: input.agentBalance };

    const decision = evaluate({
      policy: input.policy,
      serviceId: quote.serviceId,
      price: quote.price,
      spentToday: fresh.spentToday,
      agentBalance: fresh.agentBalance,
      payee: quote.payee,
    });
    if (!decision.allowed) {
      return { kind: 'refused' as const, decision, agentBalance: fresh.agentBalance };
    }

    const { signature, settleMs } = await settle({
      serviceId: quote.serviceId,
      price: quote.price,
      runId: input.runId,
      agent: input.agent,
      treasury: input.treasury,
      mint: input.mint,
      payee: new PublicKey(quote.payee),
    });

    const agentBalanceAfter = fresh.agentBalance - quote.price;
    if (input.onSigned) {
      await input.onSigned({ signature, settleMs, price: quote.price, agentBalanceAfter });
    }
    return { kind: 'settled' as const, signature, settleMs, agentBalanceAfter };
  };

  let signed: Awaited<ReturnType<typeof decideAndSign>>;
  try {
    signed = input.aroundSign ? await input.aroundSign(decideAndSign) : await decideAndSign();
  } catch (error) {
    return {
      status: 'error',
      reason: error instanceof Error ? error.message : String(error),
      quote,
      agentBalance: null,
    };
  }

  if (signed.kind === 'refused') {
    return {
      status: 'refused',
      quote,
      code: signed.decision.code,
      reason: signed.decision.message,
      agentBalance: signed.agentBalance,
    };
  }

  const paidUrlWithProof = paidUrl(input);
  const verifyStarted = Date.now();
  const paid = await fetch(paidUrlWithProof, {
    method: 'POST',
    cache: 'no-store',
    headers: headersFor(input, {
      [PAYMENT_HEADER]: paymentHeader({
        serviceId: quote.serviceId,
        signature: signed.signature,
        amount: quote.price,
        runId: input.runId,
      }),
    }),
    body: bodyFor(input),
  });

  if (!paid.ok) {
    const detail = await paid.text();
    return {
      status: 'error',
      quote,
      reason: `service rejected payment: ${paid.status} ${detail.slice(0, 160)}`,
      agentBalance: signed.agentBalanceAfter,
      signature: signed.signature,
    };
  }

  let data: unknown;
  try {
    data = await paid.json();
  } catch {
    return {
      status: 'error',
      quote,
      reason: 'the vendor returned a malformed response after settlement',
      agentBalance: signed.agentBalanceAfter,
      signature: signed.signature,
    };
  }

  return {
    status: 'settled',
    quote,
    data,
    signature: signed.signature,
    settleMs: signed.settleMs,
    verifyMs: Date.now() - verifyStarted,
    agentBalanceAfter: signed.agentBalanceAfter,
  };
}
