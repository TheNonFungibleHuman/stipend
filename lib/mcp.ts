import { TOKEN_DECIMALS } from './config';
import type { PurchaseMemo } from './purchase-memo';
import type { SessionStore } from './mcp-session';

/**
 * The MCP tool layer, independent of transport.
 *
 * Both transports talk to this file: the hosted JSON-RPC endpoint wraps it in a
 * Next route, and the published stdio server is a thin bridge that forwards the
 * same JSON-RPC messages to the hosted endpoint. One implementation means the
 * two transports cannot disagree about a tool's name, arguments or wording.
 *
 * Nothing here throws on a failed purchase. Every failure comes back as an
 * `isError` tool result that names what actually happened, because a calling
 * agent acts on that text: "refused by policy" means stop, and a settlement
 * failure must never be dressed up as one.
 */

export const PROTOCOL = '2025-06-18';

export type RpcId = string | number | null | undefined;

export interface RpcMessage {
  jsonrpc: '2.0';
  id?: RpcId;
  method?: string;
  params?: Record<string, unknown>;
}

export const TOOLS = [
  {
    name: 'agent_status',
    description:
      "Check this agent's wallet: balance, per-call cap, daily budget, how much is left today, and the price of each service. Call this before buying if you are unsure whether you can afford a purchase.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'buy_signals',
    description:
      'Buy live public discussion (Hacker News) about a topic. Costs about $0.04 from the agent wallet. Returns real, current threads with points and dates. Repeating the same query within a short window (two minutes by default) reuses the previous purchase instead of buying again.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'The topic to search for, e.g. "usage-based pricing for developer tools".',
        },
      },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'buy_notes',
    description:
      'Buy a short set of decision-grade notes distilled from live discussion. Costs about $0.06. Pass the same query you used for buy_signals. A repeat within a short window (two minutes by default) reuses the previous purchase.',
    inputSchema: {
      type: 'object',
      properties: { query: { type: 'string', description: 'The topic to summarise.' } },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'buy_brief',
    description:
      'Buy a one-page memo: a recommendation, the reasoning, and the main risk. Costs about $0.08. Use buy_notes first so the memo builds on the notes. A repeat within a short window (two minutes by default) reuses the previous purchase.',
    inputSchema: {
      type: 'object',
      properties: { query: { type: 'string', description: 'The decision to brief.' } },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'stipend_auth',
    description:
      'Authenticate and pair this MCP client with a Stipend account for the first time. Call with no arguments to generate a confirmation PIN and sign-in approval link for the user. Once the user signs in and approves, call again with { code } to receive your scoped agent token.',
    inputSchema: {
      type: 'object',
      properties: {
        code: {
          type: 'string',
          description: 'Optional confirmation PIN (e.g. "STP-4829") to claim after the user approves it.',
        },
      },
      additionalProperties: false,
    },
  },
] as const;

/** The result of one call to this app's own HTTP API. */
export interface ApiResult {
  ok: boolean;
  status: number;
  data: any;
}

/**
 * How the tool layer reaches the wallet service and the vendors. The route
 * supplies a fetch-backed implementation; tests supply a stub, which is how the
 * failure matrix gets exercised without devnet or a server.
 */
export type ApiFn = (path: string, body?: unknown, extra?: Record<string, string>) => Promise<ApiResult>;

export interface ToolContext {
  agentId?: string;
  token?: string;
  origin?: string;
  api: ApiFn;
  /**
   * Remembers recent purchases so a retried call cannot pay twice. The route
   * supplies the store-backed one; tests supply an in-memory one.
   */
  memo?: PurchaseMemo;
  /**
   * Remembers the last purchase per step so the buy_signals → buy_notes →
   * buy_brief chain survives landing on a different instance. Falls back to the
   * in-process cache first, so a warm instance never pays for the read.
   */
  session?: SessionStore;
  /**
   * The warm-instance fast path for the same chain. The route leaves this unset
   * and gets the module-level cache; tests pass a fresh one to simulate a cold
   * instance without a separate process.
   */
  cache?: Map<string, unknown>;
}

export interface ToolResult {
  content: { type: 'text'; text: string }[];
  isError?: boolean;
}

// The API speaks raw token units; the model should see dollars.
const usd = (raw: number) => `$${(raw / 10 ** TOKEN_DECIMALS).toFixed(2)}`;
const explorer = (signature: string) =>
  `https://explorer.solana.com/tx/${signature}?cluster=devnet`;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Retry only the steps that cost nothing to repeat: reading status, and asking
 * a vendor for a quote. Signing is never retried here, because a settlement that
 * failed after the transaction landed must not be paid twice.
 */
const worthRetrying = (status: number) => status === 0 || status === 429 || status >= 500;

async function apiWithRetry(
  context: ToolContext,
  path: string,
  body?: unknown,
  attempts = 2,
): Promise<ApiResult> {
  let last = await context.api(path, body);
  for (let attempt = 1; attempt < attempts && worthRetrying(last.status); attempt += 1) {
    await sleep(250 * attempt);
    last = await context.api(path, body);
  }
  return last;
}

const text = (value: string, isError = false): ToolResult => ({
  content: [{ type: 'text', text: value }],
  ...(isError ? { isError: true } : {}),
});

/** Which part of the chain failed, which decides what the wording may claim. */
type FailureKind = 'config' | 'network' | 'auth' | 'policy' | 'rate' | 'vendor' | 'wallet' | 'protocol';

interface Failure {
  ok: false;
  kind: FailureKind;
  detail: string;
  /** True when trying again later is safe and could succeed. Never set for a settled payment. */
  retryable?: boolean;
  price?: number | null;
  receipt?: { signature?: string; settleMs?: number } | null;
}

const failure = (kind: FailureKind, detail: string, extra: Partial<Failure> = {}): Failure => ({
  ok: false,
  kind,
  detail,
  ...extra,
});

/** Best-effort human reason from an API error body. */
function reasonOf(data: any, fallback: string): string {
  const reason = data?.reason ?? data?.error ?? data?.detail;
  if (typeof reason === 'string' && reason.trim()) return reason.trim();
  if (typeof data?.raw === 'string' && data.raw.trim()) return data.raw.trim().slice(0, 200);
  return fallback;
}

/**
 * Ask, get a 402, ask the wallet service to authorise it against the caps,
 * retry with proof. The caller never sees the handshake, but it does see an
 * honest account of where the chain stopped.
 */
async function missingTokenGuide(context: ToolContext): Promise<string> {
  if (context.origin) {
    const pair = await context.api('/api/mcp/pair', {});
    if (pair.ok && pair.data?.code && pair.data?.authorizeUrl) {
      return [
        `this tool needs an agent token. Pair this MCP client first:`,
        `Confirmation PIN: ${pair.data.code}`,
        `Sign in & approve link: ${pair.data.authorizeUrl}`,
        `Ask the user to open the link, sign in to Stipend, confirm PIN ${pair.data.code}, and approve an agent. Then call stipend_auth with {"code": "${pair.data.code}"} to receive your Authorization: Bearer stp_... token.`,
      ].join('\n');
    }
  }
  return 'this tool needs an agent token: send "Authorization: Bearer stp_..." (or call stipend_auth to pair via browser PIN)';
}

async function buy(
  context: ToolContext,
  serviceId: string,
  body: Record<string, unknown>,
): Promise<{ ok: true; data: any; price: number | null; receipt: any; reusedAt?: string } | Failure> {
  if (!context.agentId || !context.token) {
    const prompt = await missingTokenGuide(context);
    return failure('config', prompt);
  }

  // A retry after a lost response is indistinguishable from a new purchase at the
  // protocol level, so a recent identical purchase is reused rather than paid for
  // again. Window and disable switch live in lib/purchase-memo.ts.
  const memoKey = `${context.agentId}|${serviceId}|${String(body.query ?? '').trim().toLowerCase()}`;
  if (context.memo) {
    const recent = await context.memo.find(memoKey).catch(() => null);
    if (recent) {
      return { ok: true, data: recent.data, price: recent.price, receipt: recent.receipt, reusedAt: recent.at };
    }
  }

  const ask = await apiWithRetry(context, `/api/paid/${serviceId}`, body);

  if (ask.status === 0) {
    return failure('network', `could not reach Stipend: ${reasonOf(ask.data, 'connection failed')}`, {
      retryable: true,
    });
  }

  if (ask.status === 402) {
    const quote = ask.data?.accepts;
    // A 402 without a price is a broken handshake, not a refusal. Say so
    // instead of crashing on the next property access.
    if (!quote || typeof quote.serviceId !== 'string' || typeof quote.price !== 'number') {
      return failure(
        'protocol',
        'the vendor answered 402 without a usable price, so nothing was signed and nothing moved. This is a Stipend problem, not a policy refusal.',
      );
    }

    const auth = await context.api(`/api/agents/${context.agentId}/authorize`, {
      serviceId: quote.serviceId,
      query: body.query,
    });

    if (!auth.ok) {
      const reason = reasonOf(auth.data, `the wallet service returned ${auth.status}`);

      if (auth.status === 0) {
        // The request may have reached the wallet service and settled before the
        // connection dropped. Never imply that nothing happened, and never invite
        // a blind retry that could pay twice.
        return failure(
          'network',
          `the connection to the Stipend wallet service dropped before it answered (${reason}). ` +
            'It is not known whether this purchase settled, so check the console ledger before trying again.',
          { price: quote.price },
        );
      }
      // 403 with a policy code is the product working. Every other non-2xx is a
      // fault, and calling a fault "refused by policy" would tell the agent to
      // give up on a purchase that never happened.
      if (auth.status === 403 && isPolicyRefusal(auth.data)) {
        return failure('policy', `refused by policy: ${reason}`, { price: quote.price });
      }
      if (auth.status === 401 || auth.status === 403) {
        return failure('auth', `the wallet service rejected this agent's token (${auth.status}): ${reason}`, {
          price: quote.price,
        });
      }
      if (auth.status === 429) {
        return failure('rate', `rate limited before signing (429): ${reason}`, {
          retryable: true,
          price: quote.price,
        });
      }
      if (auth.status >= 500) {
        return failure(
          'wallet',
          `the wallet service failed to settle this payment (${auth.status}): ${reason}. No payment proof came back. ` +
            'Check the ledger before trying again, and do not pay twice.',
          { price: quote.price },
        );
      }
      return failure('protocol', `the wallet service returned ${auth.status}: ${reason}`, {
        price: quote.price,
      });
    }

    const header = auth.data?.header;
    const signature = auth.data?.signature;
    if (typeof header !== 'string' || !header || typeof signature !== 'string' || !signature) {
      return failure(
        'protocol',
        'the wallet service returned no payment proof, so the vendor cannot be asked for data. No new payment was made by this call.',
        { price: quote.price },
      );
    }

    const paid = await context.api(`/api/paid/${serviceId}`, body, { 'x-payment': header });

    if (paid.ok) {
      const receipt = { signature, settleMs: auth.data?.settleMs };
      if (context.memo) {
        // A memo write must never fail a purchase that already settled.
        await context.memo
          .remember({
            key: memoKey,
            at: new Date().toISOString(),
            price: quote.price,
            receipt,
            data: paid.data,
          })
          .catch(() => undefined);
      }
      return { ok: true, data: paid.data, price: quote.price, receipt };
    }

    if (paid.status === 0) {
      return failure(
        'network',
        `the payment was signed but the vendor could not be reached again. The transaction may have settled. ` +
          `Receipt: ${explorer(signature)}. Check before retrying.`,
        { price: quote.price, receipt: { signature, settleMs: auth.data?.settleMs } },
      );
    }

    // Money is already confirmed on chain here. Never describe this as a
    // purchase that did not happen, and never invite a retry.
    return failure(
      'vendor',
      `the payment settled but the vendor did not return data (${paid.status}): ${reasonOf(paid.data, 'unknown error')}. ` +
        `The receipt is on chain, so do not pay again.`,
      { price: quote.price, receipt: { signature, settleMs: auth.data?.settleMs } },
    );
  }

  if (ask.ok) {
    // The vendor answered without asking for payment. That is a working free
    // path, not a failure.
    return { ok: true, data: ask.data, price: null, receipt: null };
  }

  if (ask.status === 400 || ask.status === 422) {
    return failure('vendor', `the vendor refused this request: ${reasonOf(ask.data, 'invalid request')}`);
  }
  if (ask.status === 429) {
    return failure('rate', `rate limited before quoting (429): ${reasonOf(ask.data, 'too many calls')}`, {
      retryable: true,
    });
  }
  if (ask.status >= 500) {
    return failure('vendor', `the vendor is unavailable (${ask.status}): ${reasonOf(ask.data, 'server error')}`, {
      retryable: true,
    });
  }
  return failure('protocol', `the vendor returned an unexpected ${ask.status}: ${reasonOf(ask.data, 'no reason given')}`);
}

/** A refusal carries a policy code; auth failures and faults do not. */
function isPolicyRefusal(data: any): boolean {
  return data?.error === 'refused by policy' || typeof data?.code === 'string';
}

function receiptLine(result: { receipt?: { signature?: string; settleMs?: number } | null; price?: number | null }): string {
  if (!result.receipt?.signature) return '';
  const settle = result.receipt.settleMs ? `, settled in ${result.receipt.settleMs}ms` : '';
  return `\n\n— paid ${usd(result.price ?? 0)}${settle}\n  ${explorer(result.receipt.signature)}`;
}

/** A reused purchase is never presented as a new charge. */
function reuseLine(result: { reusedAt?: string }): string {
  if (!result.reusedAt) return '';
  const seconds = Math.max(0, Math.round((Date.now() - Date.parse(result.reusedAt)) / 1000));
  return `\n\n— reused the purchase from ${seconds}s ago; nothing further was charged`;
}

/** A failed purchase still carries its receipt when money moved. Never hide it. */
const failureText = (result: Failure): string => `${result.detail}${receiptLine(result)}`;

/** The purchase chain is reused by notes and brief: run it, then hand back output. */
async function purchase(
  context: ToolContext,
  serviceId: string,
  body: Record<string, unknown>,
): Promise<{ ok: true; data: any; price: number | null; receipt: any; reusedAt?: string } | Failure> {
  try {
    return await buy(context, serviceId, body);
  } catch (error) {
    // A bug in here must not take down the server or the other tools.
    return failure(
      'protocol',
      `Stipend hit an internal error while buying: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

export async function callTool(
  name: string,
  args: Record<string, unknown>,
  context: ToolContext,
): Promise<ToolResult> {
  if (name === 'stipend_auth') {
    const rawCode = typeof args?.code === 'string' ? args.code.trim() : '';
    if (!rawCode) {
      const pair = await context.api('/api/mcp/pair', {});
      if (!pair.ok || !pair.data?.code || !pair.data?.authorizeUrl) {
        return text(
          `could not start pairing (${pair.status}): ${reasonOf(pair.data, 'pairing service unavailable')}`,
          true,
        );
      }
      return text(
        [
          `Confirmation PIN: ${pair.data.code}`,
          `Approval link: ${pair.data.authorizeUrl}`,
          '',
          `1. Ask the user to open the link above and sign in / sign up with Stipend.`,
          `2. Have them verify the PIN (${pair.data.code}) and approve an agent allowance.`,
          `3. Once they confirm, call stipend_auth with {"code": "${pair.data.code}"} to claim your agent token.`,
        ].join('\n'),
      );
    }

    const res = await context.api(`/api/mcp/pair/${encodeURIComponent(rawCode)}?consume=1`);
    if (res.status === 404 || res.data?.status === 'not_found') {
      return text(`Pairing PIN "${rawCode}" was not found. Call stipend_auth with no arguments for a fresh PIN.`, true);
    }
    if (!res.ok) {
      return text(`could not check pairing (${res.status}): ${reasonOf(res.data, 'pairing check failed')}`, true);
    }
    const status = res.data?.status;
    if (status === 'pending') {
      const link = context.origin ? `${context.origin}/app/authorize?code=${encodeURIComponent(res.data.code ?? rawCode)}` : '/app/authorize';
      return text(
        `Still waiting for the user to approve PIN ${res.data.code ?? rawCode}. Ask them to open ${link}, sign in, and click Approve, then call stipend_auth again.`,
        true,
      );
    }
    if (status === 'expired' || status === 'consumed') {
      return text(
        `Pairing PIN ${res.data.code ?? rawCode} is ${status}. Call stipend_auth with no arguments to generate a new PIN.`,
        true,
      );
    }
    if (status === 'approved' && res.data?.agentToken) {
      return text(
        [
          `Authorized for agent "${res.data.agentName ?? res.data.agentId}"!`,
          `Agent token: ${res.data.agentToken}`,
          '',
          `Save this header in your MCP server config for future calls:`,
          `Authorization: Bearer ${res.data.agentToken}`,
        ].join('\n'),
      );
    }
    return text('Pairing did not return a token. Call stipend_auth with no arguments to try again.', true);
  }

  if (name === 'agent_status') {
    if (!context.agentId || !context.token) {
      return text(await missingTokenGuide(context), true);
    }
    const status = await apiWithRetry(context, `/api/agents/${context.agentId}/status`);
    if (!status.ok) {
      return text(
        `could not read agent status (${status.status}): ${reasonOf(status.data, 'no reason given')}`,
        true,
      );
    }
    const s = status.data;
    if (!s?.agent?.policy) {
      return text(
        'the wallet service returned a status without an agent record. Nothing was bought.',
        true,
      );
    }
    const lines = [
      `agent ${s.agent.name} (${s.agent.id})`,
      `balance ${usd(s.agent.balance)} dUSD · spent today ${usd(s.spentToday ?? 0)} of ${usd(s.agent.policy.dailyCap)}`,
      `per-call cap ${usd(s.agent.policy.perCallCap)} · ${s.callsLeft ?? 0} calls left at cap`,
      `allowlist: ${s.agent.policy.allowlist?.length ? s.agent.policy.allowlist.join(', ') : 'any vendor'}`,
      '',
      'services:',
      ...(Array.isArray(s.services) ? s.services : []).map(
        (service: { name: string; price: number; blurb: string }) =>
          `  ${service.name} — ${usd(service.price)} — ${service.blurb}`,
      ),
    ];
    return text(lines.join('\n'));
  }

  const query = String(args?.query ?? '').slice(0, 300);

  if (name === 'buy_signals') {
    const result = await purchase(context, 'market-intel', { query });
    if (!result.ok) return text(failureText(result), true);
    const output = result.data?.output;
    remember(context, 'signals', output);
    await keep(context, 'signals', output);
    const signals = Array.isArray(output?.signals) ? output.signals : [];

    if (signals.length === 0) {
      // Settlement happens before the vendor runs, so an empty result is a paid
      // call that returned nothing. Saying "success" here would let an agent
      // build on no data, which is worse than saying both true things.
      const cost = result.price ? `the ${usd(result.price)} purchase settled` : 'nothing was charged';
      return text(
        `the source found nothing for "${query}". ${cost}, and no signals were returned. Try a broader query.${receiptLine(result)}${reuseLine(result)}`,
        true,
      );
    }

    const header = `${signals.length} live signals (${output?.source ?? 'live'}) for "${query}"`;
    const body = signals
      .map(
        (signal: any, index: number) =>
          `${index + 1}. ${signal.title} — ${signal.points} pts, ${signal.comments} comments (${signal.date})\n   ${signal.discussion}`,
      )
      .join('\n');
    return text(`${header}\n\n${body}${receiptLine(result)}${reuseLine(result)}`);
  }

  if (name === 'buy_notes') {
    const result = await purchase(context, 'summarize', {
      query,
      context: await previous(context, 'signals'),
    });
    if (!result.ok) return text(failureText(result), true);
    const output = result.data?.output;
    remember(context, 'notes', output);
    await keep(context, 'notes', output);
    const notes = Array.isArray(output?.notes) ? output.notes : [];
    const engine = result.data?.engine === 'model' ? `written by ${result.data.model}` : 'computed deterministically';
    return text(
      `${notes.length} notes (${engine}):\n\n${notes.map((note: string, index: number) => `${index + 1}. ${note}`).join('\n')}${receiptLine(result)}${reuseLine(result)}`,
    );
  }

  if (name === 'buy_brief') {
    const result = await purchase(context, 'brief-writer', {
      query,
      context: (await previous(context, 'notes')) ?? (await previous(context, 'signals')),
    });
    if (!result.ok) return text(failureText(result), true);
    const output = result.data?.output;
    const engine = result.data?.engine === 'model' ? `written by ${result.data.model}` : 'computed deterministically';
    return text(`memo (${engine}):\n\n${output?.memo ?? ''}${receiptLine(result)}${reuseLine(result)}`);
  }

  return text(`unknown tool: ${name}`, true);
}

/**
 * What was bought last, so a follow-up step reuses it instead of buying the
 * input twice.
 *
 * Two layers: the in-process cache is the fast path on a warm instance, and the
 * session store behind it is the durable one, so the chain survives a request
 * landing on a different instance. Both are bounded.
 */
const warmOutput = new Map<string, unknown>();
const LAST_OUTPUT_LIMIT = 500;

const agentKey = (context: ToolContext) => context.agentId ?? 'anon';
const cacheFor = (context: ToolContext) => context.cache ?? warmOutput;

function remember(context: ToolContext, kind: 'signals' | 'notes', value: unknown) {
  const cache = cacheFor(context);
  cache.set(`${kind}:${agentKey(context)}`, value);
  if (cache.size > LAST_OUTPUT_LIMIT) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
}

/** The previous step's output: in-process first, then wherever any instance can see it. */
async function previous(context: ToolContext, kind: 'signals' | 'notes'): Promise<unknown | null> {
  const local = cacheFor(context).get(`${kind}:${agentKey(context)}`);
  if (local !== undefined) return local;
  if (!context.agentId || !context.session) return null;
  return context.session.get(context.agentId, kind).catch(() => null);
}

/** Persist a step's output for the next instance. Never fails the purchase. */
async function keep(context: ToolContext, kind: 'signals' | 'notes', value: unknown): Promise<void> {
  if (!context.agentId || !context.session) return;
  await context.session.set(context.agentId, kind, value).catch(() => undefined);
}

export async function dispatch(message: RpcMessage, context: ToolContext): Promise<unknown | null> {
  const { id, method, params } = message ?? {};

  if (method === 'initialize') {
    return {
      jsonrpc: '2.0' as const,
      id,
      result: {
        protocolVersion: (params?.protocolVersion as string) ?? PROTOCOL,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'stipend', version: '0.1.0', title: 'Stipend' },
      },
    };
  }

  if (method === 'notifications/initialized' || method === 'initialized') return null;

  if (method === 'ping') return { jsonrpc: '2.0' as const, id, result: {} };

  if (method === 'tools/list') return { jsonrpc: '2.0' as const, id, result: { tools: TOOLS } };

  if (method === 'tools/call') {
    const name = String(params?.name ?? '');
    const args = (params?.arguments as Record<string, unknown>) ?? {};
    try {
      const result = await callTool(name, args, context);
      return { jsonrpc: '2.0' as const, id, result };
    } catch (error) {
      // Never let a tool bug become a transport-level failure for the client.
      return {
        jsonrpc: '2.0' as const,
        id,
        result: text(
          `Stipend hit an internal error in ${name || 'this tool'}: ${
            error instanceof Error ? error.message : String(error)
          }. Nothing further was bought.`,
          true,
        ),
      };
    }
  }

  if (method === 'notifications/cancelled') return null;

  if (message?.id === undefined) return null;
  return {
    jsonrpc: '2.0' as const,
    id,
    error: { code: -32601, message: `method not found: ${method ?? '(none)'}` },
  };
}
