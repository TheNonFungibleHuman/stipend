/**
 * MCP conformance and fault-injection harness.
 *
 * Proves the two things that keep breaking:
 *   1. The tool layer never throws, never leaks an internal error, and never
 *      describes a fault as a policy refusal.
 *   2. The stdio bridge survives every framing and lifecycle a real client can
 *      produce, including the two that used to kill the process.
 *
 * Cost: nothing. It uses a stub API and a stub MCP server, so no devnet, no
 * money and no app needed for the default run.
 *
 *   pnpm mcp:verify        tool layer + bridge, no server required
 *   pnpm mcp:verify --http  also probe the hosted route on 127.0.0.1:4310
 */
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createServer, type Server } from 'node:http';
import { dispatch, TOOLS, type ApiFn, type ApiResult } from '../lib/mcp';
import type { PurchaseMemo } from '../lib/purchase-memo';
import type { SessionStore } from '../lib/mcp-session';

const BASE = process.env.STIPEND_TEST_URL ?? 'http://127.0.0.1:4310';
const wantHttp = process.argv.includes('--http');
const bridgePath = new URL('../mcp/stipend-mcp.mjs', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

/* ------------------------------------------------------------------- harness */

let passed = 0;
const failures: string[] = [];

function ok(name: string, condition: boolean, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`  ok   ${name}`);
  } else {
    failures.push(`${name}${detail ? `: ${detail}` : ''}`);
    console.log(`  FAIL ${name}${detail ? `: ${detail}` : ''}`);
  }
}

function section(title: string) {
  console.log(`\n${title}`);
}

const textOf = (result: any): string =>
  Array.isArray(result?.content)
    ? result.content.filter((part: any) => part?.type === 'text').map((part: any) => part.text).join('\n')
    : '';

const isError = (result: any): boolean => result?.isError === true || result?.isError === 'true';

const neverSays = (text: string, phrase: string) => !text.toLowerCase().includes(phrase.toLowerCase());

/* ------------------------------------------------------------ A. tool layer */

type Stub = (path: string, body?: unknown, extra?: Record<string, string>) => ApiResult;

const stub = (handler: Stub): ApiFn => async (path, body, extra) => handler(path, body, extra);

const QUOTE = {
  scheme: 'exact',
  network: 'solana:devnet',
  serviceId: 'market-intel',
  price: 40000,
  payee: 'PAYEE',
  mint: 'MINT',
};

const SIGNALS_OK = {
  output: {
    source: 'live',
    signals: [{ title: 'Thread one', points: 42, comments: 7, date: '2026-01-01', discussion: 'https://news.ycombinator.com/item?id=1' }],
  },
  engine: 'fetch',
};

/** In-memory memo, so the harness never writes to the real store. */
function memoryMemo(): PurchaseMemo {
  const rows = new Map<string, any>();
  return {
    async find(key: string) {
      return rows.get(key) ?? null;
    },
    async remember(entry: any) {
      rows.set(entry.key, entry);
    },
  };
}

/** In-memory session store, so the harness never writes to the real store. */
function memorySession(): SessionStore {
  const rows = new Map<string, unknown>();
  return {
    async get(agentId: string, kind: string) {
      return rows.get(`${agentId}|${kind}`) ?? null;
    },
    async set(agentId: string, kind: string, value: unknown) {
      rows.set(`${agentId}|${kind}`, value);
    },
  } as SessionStore;
}

const context = (
  api: ApiFn,
  memo: PurchaseMemo = memoryMemo(),
  session: SessionStore = memorySession(),
  cache: Map<string, unknown> = new Map(),
) => ({
  agentId: 'agent1',
  token: 'stp_test',
  api,
  memo,
  session,
  cache,
});

async function callToolA(
  name: string,
  args: Record<string, unknown>,
  api: ApiFn,
  memo: PurchaseMemo = memoryMemo(),
  session: SessionStore = memorySession(),
  cache: Map<string, unknown> = new Map(),
) {
  const message = await dispatch(
    { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } },
    context(api, memo, session, cache),
  );
  return message as any;
}

async function toolLayer() {
  section('A. Tool layer (stub API, no network)');

  // A1 happy path
  try {
    const api = stub((path, _body, extra) => {
      if (path.endsWith('/authorize')) return { ok: true, status: 200, data: { header: 'PROOF', signature: 'SIG123', settleMs: 120 } };
      if (path.startsWith('/api/paid/market-intel')) {
        return extra?.['x-payment']
          ? { ok: true, status: 200, data: SIGNALS_OK }
          : { ok: false, status: 402, data: { error: 'payment required', accepts: QUOTE } };
      }
      return { ok: false, status: 404, data: { error: 'unexpected' } };
    });
    const result = (await callToolA('buy_signals', { query: 'pricing for ai tools' }, api)).result;
    const text = textOf(result);
    ok('happy path: not an error', !isError(result), text.slice(0, 120));
    ok('happy path: shows the signal', text.includes('Thread one'));
    ok('happy path: shows the price', text.includes('$0.04'), text);
    ok('happy path: links the receipt', text.includes('explorer.solana.com/tx/SIG123'), text);
  } catch (error) {
    ok('happy path: did not throw', false, String(error));
  }

  // A2 402 without accepts
  try {
    const api = stub(() => ({ ok: false, status: 402, data: { error: 'payment required' } }));
    const result = (await callToolA('buy_signals', { query: 'pricing' }, api)).result;
    const text = textOf(result);
    ok('402 without a price: isError', isError(result));
    ok('402 without a price: explains the handshake', text.includes('without a usable price'), text);
    ok('402 without a price: not called a policy refusal', neverSays(text, 'refused by policy'), text);
    ok('402 without a price: no internal error', neverSays(text, 'undefined'), text);
  } catch (error) {
    ok('402 without a price: did not throw', false, String(error));
  }

  // A3 policy refusal
  try {
    const api = stub((path) =>
      path.endsWith('/authorize')
        ? { ok: false, status: 403, data: { error: 'refused by policy', code: 'per-call', reason: '$0.06 is over the $0.05 per-call cap' } }
        : { ok: false, status: 402, data: { accepts: QUOTE } },
    );
    const result = (await callToolA('buy_signals', { query: 'pricing' }, api)).result;
    const text = textOf(result);
    ok('policy refusal: isError', isError(result));
    ok('policy refusal: says refused by policy', text.includes('refused by policy'), text);
    ok('policy refusal: carries the reason', text.includes('over the $0.05 per-call cap'), text);
  } catch (error) {
    ok('policy refusal: did not throw', false, String(error));
  }

  // A4 settlement failure must never look like a refusal
  try {
    const api = stub((path) =>
      path.endsWith('/authorize')
        ? { ok: false, status: 502, data: { error: 'settlement failed', detail: 'Blockhash not found' } }
        : { ok: false, status: 402, data: { accepts: QUOTE } },
    );
    const result = (await callToolA('buy_signals', { query: 'pricing' }, api)).result;
    const text = textOf(result);
    ok('settlement failure: isError', isError(result));
    ok('settlement failure: not called a policy refusal', neverSays(text, 'refused by policy'), text);
    ok('settlement failure: names the wallet fault', text.includes('wallet service failed to settle'), text);
    ok('settlement failure: warns against paying twice', text.includes('do not pay twice'), text);
  } catch (error) {
    ok('settlement failure: did not throw', false, String(error));
  }

  // A5 vendor unavailable before quoting
  try {
    const api = stub(() => ({ ok: false, status: 503, data: { error: 'service is not ready on devnet yet' } }));
    const result = (await callToolA('buy_signals', { query: 'pricing' }, api)).result;
    const text = textOf(result);
    ok('vendor 503: isError', isError(result));
    ok('vendor 503: says unavailable, not refused', text.includes('unavailable') && neverSays(text, 'refused by policy'), text);
  } catch (error) {
    ok('vendor 503: did not throw', false, String(error));
  }

  // A6 paid but vendor failed after settlement
  try {
    const api = stub((path, _body, extra) => {
      if (path.endsWith('/authorize')) return { ok: true, status: 200, data: { header: 'PROOF', signature: 'SIG_DONE', settleMs: 90 } };
      if (path.startsWith('/api/paid/')) {
        return extra?.['x-payment']
          ? { ok: false, status: 502, data: { error: 'vendor failed after settlement' } }
          : { ok: false, status: 402, data: { accepts: QUOTE } };
      }
      return { ok: false, status: 404, data: {} };
    });
    const result = (await callToolA('buy_signals', { query: 'pricing' }, api)).result;
    const text = textOf(result);
    ok('paid then vendor failed: isError', isError(result));
    ok('paid then vendor failed: admits the payment settled', text.includes('settled'), text);
    ok('paid then vendor failed: gives the receipt', text.includes('SIG_DONE'), text);
    ok('paid then vendor failed: forbids repaying', text.includes('do not pay again'), text);
  } catch (error) {
    ok('paid then vendor failed: did not throw', false, String(error));
  }

  // A7 rate limited
  try {
    const api = stub(() => ({ ok: false, status: 429, data: { error: 'rate limited', reason: 'too many calls' } }));
    const result = (await callToolA('buy_signals', { query: 'pricing' }, api)).result;
    const text = textOf(result);
    ok('rate limited: isError', isError(result));
    ok('rate limited: mentions the limit', text.includes('rate limited'), text);
  } catch (error) {
    ok('rate limited: did not throw', false, String(error));
  }

  // A8 non-JSON error body
  try {
    const api = stub(() => ({ ok: false, status: 500, data: { raw: '<html><body>Internal Server Error</body></html>' } }));
    const result = (await callToolA('buy_signals', { query: 'pricing' }, api)).result;
    ok('html 500: isError', isError(result));
    ok('html 500: no undefined in the message', neverSays(textOf(result), 'undefined'), textOf(result));
  } catch (error) {
    ok('html 500: did not throw', false, String(error));
  }

  // A9 unreachable
  try {
    const api = stub(() => ({ ok: false, status: 0, data: { error: 'fetch failed' } }));
    const result = (await callToolA('buy_signals', { query: 'pricing' }, api)).result;
    ok('unreachable: isError', isError(result));
    ok('unreachable: does not claim a refusal', neverSays(textOf(result), 'refused by policy'), textOf(result));
  } catch (error) {
    ok('unreachable: did not throw', false, String(error));
  }

  // A10 authorize returns no proof
  try {
    const api = stub((path) =>
      path.endsWith('/authorize')
        ? { ok: true, status: 200, data: { serviceId: 'market-intel' } }
        : { ok: false, status: 402, data: { accepts: QUOTE } },
    );
    const result = (await callToolA('buy_signals', { query: 'pricing' }, api)).result;
    ok('no payment proof: isError', isError(result));
    ok('no payment proof: says so', textOf(result).includes('no payment proof'), textOf(result));
  } catch (error) {
    ok('no payment proof: did not throw', false, String(error));
  }

  // A11 status success
  try {
    const api = stub(() => ({
      ok: true,
      status: 200,
      data: {
        agent: { id: 'agent1', name: 'Atlas', balance: 5_000_000, policy: { perCallCap: 1_000_000, dailyCap: 5_000_000, allowlist: [] } },
        spentToday: 40000,
        callsLeft: 4,
        services: [{ name: 'Signal Search', price: 40000, blurb: 'live discussion' }],
      },
    }));
    const result = (await callToolA('agent_status', {}, api)).result;
    ok('status: not an error', !isError(result), textOf(result));
    ok('status: shows the balance', textOf(result).includes('$5.00'), textOf(result));
  } catch (error) {
    ok('status: did not throw', false, String(error));
  }

  // A12 status payload without an agent (the funding gate shape)
  try {
    const api = stub(() => ({ ok: true, status: 200, data: { ok: false, needsFunding: true, treasuryAddress: 'X' } }));
    const result = (await callToolA('agent_status', {}, api)).result;
    ok('status without agent: isError', isError(result));
    ok('status without agent: no internal error', neverSays(textOf(result), 'reading'), textOf(result));
  } catch (error) {
    ok('status without agent: did not throw', false, String(error));
  }

  // A13 status 500
  try {
    const api = stub(() => ({ ok: false, status: 500, data: { error: 'bootstrap exploded' } }));
    const result = (await callToolA('agent_status', {}, api)).result;
    ok('status 500: isError with the reason', isError(result) && textOf(result).includes('bootstrap exploded'), textOf(result));
  } catch (error) {
    ok('status 500: did not throw', false, String(error));
  }

  // A14 missing token
  try {
    const api = stub(() => ({ ok: false, status: 401, data: {} }));
    const message = await dispatch(
      { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'agent_status', arguments: {} } },
      { api },
    );
    const result = (message as any).result;
    ok('no token: isError and asks for one', isError(result) && textOf(result).includes('agent token'), textOf(result));
  } catch (error) {
    ok('no token: did not throw', false, String(error));
  }

  // A15 unknown tool
  try {
    const api = stub(() => ({ ok: false, status: 404, data: {} }));
    const result = (await callToolA('buy_nothing', {}, api)).result;
    ok('unknown tool: isError', isError(result) && textOf(result).includes('unknown tool'), textOf(result));
  } catch (error) {
    ok('unknown tool: did not throw', false, String(error));
  }

  // A17 a transient vendor blip is absorbed instead of failing the purchase
  try {
    let quotes = 0;
    const api = stub((path, _body, extra) => {
      if (path.endsWith('/authorize')) return { ok: true, status: 200, data: { header: 'PROOF', signature: 'SIG_RETRY', settleMs: 80 } };
      if (path.startsWith('/api/paid/')) {
        if (extra?.['x-payment']) return { ok: true, status: 200, data: SIGNALS_OK };
        quotes += 1;
        if (quotes === 1) return { ok: false, status: 503, data: { error: 'vendor warming up' } };
        return { ok: false, status: 402, data: { accepts: QUOTE } };
      }
      return { ok: false, status: 404, data: {} };
    });
    const result = (await callToolA('buy_signals', { query: 'pricing' }, api)).result;
    ok('transient 503: retried and succeeded', !isError(result) && textOf(result).includes('Thread one'), textOf(result).slice(0, 160));
    ok('transient 503: retried exactly once more', quotes === 2, `quote attempts=${quotes}`);
  } catch (error) {
    ok('transient 503: did not throw', false, String(error));
  }

  // A19 an empty result is a paid call with no data, not a success
  try {
    const api = stub((path, _body, extra) => {
      if (path.endsWith('/authorize')) return { ok: true, status: 200, data: { header: 'PROOF', signature: 'SIG_EMPTY', settleMs: 70 } };
      if (path.startsWith('/api/paid/')) {
        return extra?.['x-payment']
          ? { ok: true, status: 200, data: { output: { signals: [], source: 'none' }, engine: 'fetch' } }
          : { ok: false, status: 402, data: { accepts: QUOTE } };
      }
      return { ok: false, status: 404, data: {} };
    });
    const result = (await callToolA('buy_signals', { query: 'whatsapp dispatcher' }, api)).result;
    const message = textOf(result);
    ok('empty signals: isError', isError(result), message.slice(0, 160));
    ok('empty signals: says the source found nothing', message.includes('found nothing'), message.slice(0, 160));
    ok('empty signals: admits the purchase settled', message.includes('settled'), message.slice(0, 160));
    ok('empty signals: still carries the receipt', message.includes('SIG_EMPTY'), message.slice(-160));
  } catch (error) {
    ok('empty signals: did not throw', false, String(error));
  }

  // A21 a retried call reuses the purchase instead of paying twice
  try {
    let authorizeCalls = 0;
    let paidCalls = 0;
    const memo = memoryMemo();
    const api = stub((path, _body, extra) => {
      if (path.endsWith('/authorize')) {
        authorizeCalls += 1;
        return { ok: true, status: 200, data: { header: 'PROOF', signature: `SIG_${authorizeCalls}`, settleMs: 90 } };
      }
      if (path.startsWith('/api/paid/')) {
        if (extra?.['x-payment']) {
          paidCalls += 1;
          return { ok: true, status: 200, data: SIGNALS_OK };
        }
        return { ok: false, status: 402, data: { accepts: QUOTE } };
      }
      return { ok: false, status: 404, data: {} };
    });

    const first = (await callToolA('buy_signals', { query: 'pricing for ai tools' }, api, memo)).result;
    const retry = (await callToolA('buy_signals', { query: 'pricing for ai tools' }, api, memo)).result;
    const retryText = textOf(retry);

    ok('a retried call still returns data', !isError(retry) && retryText.includes('Thread one'), retryText.slice(0, 120));
    ok('a retry settles nothing further', authorizeCalls === 1 && paidCalls === 1, `authorize=${authorizeCalls} paid=${paidCalls}`);
    ok('the retry says it was reused', retryText.includes('reused the purchase'), retryText.slice(-160));
    ok('the retry keeps the first receipt', retryText.includes('SIG_1'), retryText.slice(-160));

    await callToolA('buy_signals', { query: 'a different topic entirely' }, api, memo);
    ok('a different query is a new purchase', authorizeCalls === 2, `authorize=${authorizeCalls}`);
  } catch (error) {
    ok('purchase memo: did not throw', false, String(error));
  }

  // A22 the bought signals reach buy_notes even when the second call lands on
  // another instance, where the in-process cache is cold
  try {
    const memo = memoryMemo();
    const session = memorySession();
    const seen: Array<Record<string, unknown>> = [];
    const api = stub((path, body, extra) => {
      if (path.endsWith('/authorize')) {
        return { ok: true, status: 200, data: { header: 'PROOF', signature: 'SIG_CHAIN', settleMs: 42 } };
      }
      if (path.startsWith('/api/paid/')) {
        if (!extra?.['x-payment']) {
          const serviceId = path.slice('/api/paid/'.length);
          return { ok: false, status: 402, data: { accepts: { ...QUOTE, serviceId } } };
        }
        if (path.endsWith('market-intel')) return { ok: true, status: 200, data: SIGNALS_OK };
        seen.push((body ?? {}) as Record<string, unknown>);
        return {
          ok: true,
          status: 200,
          data: { output: { notes: ['first note', 'second note'], signalCount: 1 }, engine: 'model', model: 'test-model' },
        };
      }
      return { ok: false, status: 404, data: {} };
    });

    // Two calls, two cold caches, one session store: different instances.
    await callToolA('buy_signals', { query: 'pricing for ai tools' }, api, memo, session, new Map());
    const notes = (await callToolA('buy_notes', { query: 'pricing for ai tools' }, api, memo, session, new Map())).result;

    const carried = seen[0]?.context as any;
    ok('buy_notes got the earlier signals on a cold instance', carried !== null && carried !== undefined, JSON.stringify(carried ?? null).slice(0, 120));
    ok('the carried context is the threads that were bought', carried?.signals?.[0]?.title === 'Thread one', JSON.stringify(carried?.signals?.[0] ?? null).slice(0, 120));
    ok('the notes call still returns notes', !isError(notes) && textOf(notes).includes('first note'), textOf(notes).slice(0, 120));

    // The warm path must still work without any store read.
    const warmCache = new Map<string, unknown>();
    const warmSession = memorySession();
    const warmApi = stub((path, _body, extra) => {
      if (path.endsWith('/authorize')) return { ok: true, status: 200, data: { header: 'PROOF', signature: 'SIG_WARM', settleMs: 10 } };
      if (!extra?.['x-payment']) return { ok: false, status: 402, data: { accepts: { ...QUOTE } } };
      return path.endsWith('market-intel')
        ? { ok: true, status: 200, data: SIGNALS_OK }
        : { ok: true, status: 200, data: { output: { notes: ['warm note'] }, engine: 'deterministic' } };
    });
    await callToolA('buy_signals', { query: 'warm path' }, warmApi, memoryMemo(), warmSession, warmCache);
    let sessionReads = 0;
    const countingSession = {
      async get(agentId: string, kind: 'signals' | 'notes') {
        sessionReads += 1;
        return warmSession.get(agentId, kind);
      },
      async set(agentId: string, kind: 'signals' | 'notes', value: unknown) {
        return warmSession.set(agentId, kind, value);
      },
    };
    await callToolA('buy_notes', { query: 'warm path' }, warmApi, memoryMemo(), countingSession, warmCache);
    ok('a warm instance reuses the cache instead of reading the store', sessionReads === 0, `reads=${sessionReads}`);
  } catch (error) {
    ok('session context: did not throw', false, String(error));
  }

  // A23 protocol methods
  try {
    const api = stub(() => ({ ok: false, status: 404, data: {} }));
    const init = (await dispatch({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } }, context(api))) as any;
    ok('initialize: echoes the client version', init?.result?.protocolVersion === '2024-11-05', JSON.stringify(init?.result?.protocolVersion));
    const list = (await dispatch({ jsonrpc: '2.0', id: 2, method: 'tools/list' }, context(api))) as any;
    const names = (list?.result?.tools ?? []).map((tool: any) => tool.name);
    ok('tools/list: five tools (including stipend_auth)', names.length === 5 && names.includes('stipend_auth'), names.join(','));
    ok(
      'tools/list: the expected names',
      ['agent_status', 'buy_signals', 'buy_notes', 'buy_brief'].every((name) => names.includes(name)),
      names.join(','),
    );
    const ping = (await dispatch({ jsonrpc: '2.0', id: 3, method: 'ping' }, context(api))) as any;
    ok('ping: empty result', ping?.result && Object.keys(ping.result).length === 0);
    const note = await dispatch({ jsonrpc: '2.0', method: 'notifications/initialized' }, context(api));
    ok('notification: no reply', note === null);
    const unknown = (await dispatch({ jsonrpc: '2.0', id: 4, method: 'resources/list' }, context(api))) as any;
    ok('unknown method: method-not-found error', unknown?.error?.code === -32601, JSON.stringify(unknown?.error));
    ok('tool catalogue matches the exported constant', TOOLS.length === 5);
  } catch (error) {
    ok('protocol methods: did not throw', false, String(error));
  }
}

/* -------------------------------------------------------------- B. bridge */

/** A stand-in for the hosted endpoint, so bridge behaviour is deterministic. */
function startStubMcp(): Promise<{ server: Server; port: number; mode: { current: string } }> {
  const mode = { current: 'echo' };
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      if (mode.current === 'html') {
        res.writeHead(500, { 'content-type': 'text/html' });
        res.end('<html><body>gateway error</body></html>');
        return;
      }
      if (mode.current === 'empty') {
        res.writeHead(204);
        res.end();
        return;
      }
      let message: any = null;
      try {
        message = JSON.parse(body);
      } catch {
        message = null;
      }
      const isNotification = !Array.isArray(message) && message && message.id === undefined;
      if (isNotification) {
        res.writeHead(202);
        res.end();
        return;
      }
      const reply = Array.isArray(message)
        ? message.map((item: any) => ({ jsonrpc: '2.0', id: item.id ?? null, result: { echoed: item.method } }))
        : { jsonrpc: '2.0', id: message?.id ?? null, result: { echoed: message?.method ?? null, auth: req.headers.authorization ?? null } };
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(reply));
    });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: (server.address() as any).port, mode });
    });
  });
}

interface Bridge {
  child: ChildProcessWithoutNullStreams;
  out: () => string;
  err: () => string;
  exited: () => number | null;
  send: (value: unknown) => void;
  waitFor: (predicate: (out: string) => boolean, ms?: number) => Promise<boolean>;
  kill: () => void;
}

function bridge(url: string, token = ''): Bridge {
  const child = spawn(process.execPath, [bridgePath], {
    env: { ...process.env, STIPEND_URL: url, STIPEND_AGENT_TOKEN: token },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  let out = '';
  let err = '';
  let code: number | null = null;
  child.stdout.on('data', (chunk) => {
    out += chunk.toString();
  });
  child.stderr.on('data', (chunk) => {
    err += chunk.toString();
  });
  child.on('exit', (exitCode) => {
    code = exitCode ?? 0;
  });
  // These waits are liveness guards, not assertions about speed. A machine that
  // is mid-build, or running several suites at once, can take seconds to start a
  // child process; a false failure in the gate is worse than a slow pass.
  const waitFor = async (predicate: (text: string) => boolean, ms = 15_000) => {
    const started = Date.now();
    while (Date.now() - started < ms) {
      if (predicate(out)) return true;
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    return false;
  };
  return {
    child,
    out: () => out,
    err: () => err,
    exited: () => code,
    send: (value) => {
      child.stdin.write(`${typeof value === 'string' ? value : JSON.stringify(value)}\n`);
    },
    waitFor,
    kill: () => {
      try {
        child.kill();
      } catch {
        /* already gone */
      }
    },
  };
}

async function bridgeSuite() {
  section('B. stdio bridge (stub endpoint, no devnet)');
  const { server, port, mode } = await startStubMcp();
  const url = `http://127.0.0.1:${port}`;

  // B1 normal newline request
  {
    const b = bridge(url, 'stp_token');
    b.send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } });
    const got = await b.waitFor((out) => out.includes('"id":1'));
    ok('newline request: answered', got, b.err() || b.out());
    ok('newline request: token forwarded', b.out().includes('Bearer stp_token'), b.out());
    b.kill();
  }

  // B2 Content-Length framing with a second header (this used to crash)
  {
    const b = bridge(url, '');
    const body = JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    b.send(`Content-Length: ${Buffer.byteLength(body)}\r\nContent-Type: application/json\r\n\r\n${body}`);
    const got = await b.waitFor((out) => out.includes('"id":2'), 10_000);
    ok('content-length + extra header: answered', got, b.err() || b.out());
    ok('content-length + extra header: process alive', b.exited() === null, `exit=${b.exited()}`);
    ok('content-length + extra header: no stack overflow', !b.err().includes('Maximum call stack'), b.err());
    b.kill();
  }

  // B3 Content-Length alone
  {
    const b = bridge(url, '');
    const body = JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'ping' });
    b.send(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
    ok('content-length alone: answered', await b.waitFor((out) => out.includes('"id":3'), 4000), b.err() || b.out());
    b.kill();
  }

  // B4 garbage then a real message
  {
    const b = bridge(url, '');
    b.send('this is not json');
    b.send({ jsonrpc: '2.0', id: 4, method: 'ping' });
    ok('garbage line: ignored, next message answered', await b.waitFor((out) => out.includes('"id":4'), 4000), b.err() || b.out());
    b.kill();
  }

  // B5 notification gets no reply and does not crash
  {
    const b = bridge(url, '');
    b.send({ jsonrpc: '2.0', method: 'notifications/initialized' });
    await new Promise((resolve) => setTimeout(resolve, 400));
    ok('notification: no reply, still alive', b.out() === '' && b.exited() === null, b.out() || b.err());
    b.kill();
  }

  // B6 batch array forwarded
  {
    const b = bridge(url, '');
    b.send([{ jsonrpc: '2.0', id: 6, method: 'ping' }]);
    ok('batch: answered', await b.waitFor((out) => out.includes('"id":6'), 4000), b.err() || b.out());
    b.kill();
  }

  // B7 three concurrent requests all answered
  {
    const b = bridge(url, '');
    for (let id = 10; id < 13; id += 1) b.send({ jsonrpc: '2.0', id, method: 'ping' });
    const got = await b.waitFor((out) => ['10', '11', '12'].every((id) => out.includes(`"id":${id}`)), 5000);
    ok('concurrent: all three answered', got, b.out());
    b.kill();
  }

  // B8 endpoint returns HTML
  {
    mode.current = 'html';
    const b = bridge(url, '');
    b.send({ jsonrpc: '2.0', id: 8, method: 'ping' });
    const got = await b.waitFor((out) => out.includes('"id":8'), 10_000);
    ok('html error page: answered in the protocol', got, b.out());
    ok('html error page: no crash', b.exited() === null, `exit=${b.exited()}`);
    mode.current = 'echo';
    b.kill();
  }

  // B9 endpoint unreachable
  {
    const b = bridge('http://127.0.0.1:9', '');
    b.send({ jsonrpc: '2.0', id: 9, method: 'ping' });
    const got = await b.waitFor((out) => out.includes('"id":9'), 15_000);
    ok('unreachable: answered with an error', got && b.out().includes('could not reach'), b.out() || b.err());
    ok('unreachable: gives the fix', b.out().includes('pnpm start'), b.out());
    b.kill();
  }

  // B10 stdout closed by the client, then the server writes (a real teardown)
  {
    const b = bridge(url, '');
    b.send({ jsonrpc: '2.0', id: 11, method: 'ping' });
    await b.waitFor((out) => out.includes('"id":11'));
    b.child.stdout.destroy();
    await new Promise((resolve) => setTimeout(resolve, 200));
    try {
      b.send({ jsonrpc: '2.0', id: 12, method: 'ping' });
    } catch {
      /* the pipe may already be gone; that is the point */
    }
    await b.waitFor(() => b.exited() !== null, 10_000);
    ok('stdout closed: exits cleanly', b.exited() === 0, `exit=${b.exited()} stderr=${b.err().slice(0, 160)}`);
    ok('stdout closed: no abort', !b.err().includes('Assertion failed'), b.err().slice(0, 200));
    ok('stdout closed: no unhandled stream error', !b.err().includes("Unhandled 'error' event"), b.err().slice(0, 200));
    b.kill();
  }

  // B11 stdin closes while a request is in flight
  {
    const b = bridge(url, '');
    b.send({ jsonrpc: '2.0', id: 13, method: 'ping' });
    await b.waitFor((out) => out.includes('"id":13'));
    b.child.stdin.end();
    const exitedAt = Date.now();
    await b.waitFor(() => b.exited() !== null, 10_000);
    ok('stdin closed after work: exits', b.exited() !== null, `exit=${b.exited()}`);
    ok('stdin closed after work: exits promptly', Date.now() - exitedAt < 3000);
    b.kill();
  }

  await new Promise((resolve) => server.close(resolve));
}

/* ------------------------------------------------------- C. hosted endpoint */

async function hostedSuite() {
  section(`C. Hosted route over HTTP (${BASE})`);

  const rpc = async (body: unknown, headers: Record<string, string> = {}) => {
    const response = await fetch(`${BASE}/api/mcp`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    const text = await response.text();
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { status: response.status, text, json };
  };

  try {
    const init = await rpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'verify', version: '1' } } });
    ok('initialize: 200 with a result', init.status === 200 && Boolean(init.json?.result), `${init.status} ${init.text.slice(0, 120)}`);
    ok('initialize: names the server', init.json?.result?.serverInfo?.name === 'stipend', init.text.slice(0, 160));

    const list = await rpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    const names = (list.json?.result?.tools ?? []).map((tool: any) => tool.name);
    ok('tools/list: at least the four tools', names.length >= 4, names.join(','));
    ok('tools/list: expected names present', ['agent_status', 'buy_signals', 'buy_notes', 'buy_brief'].every((name) => names.includes(name)), names.join(','));

    const ping = await rpc({ jsonrpc: '2.0', id: 3, method: 'ping' });
    ok('ping: empty result', ping.status === 200 && Object.keys(ping.json?.result ?? {}).length === 0, ping.text.slice(0, 120));

    const notification = await rpc({ jsonrpc: '2.0', method: 'notifications/initialized' });
    ok('notification: 202 with no body', notification.status === 202 && notification.text === '', `${notification.status} ${notification.text.slice(0, 80)}`);

    const batch = await rpc([{ jsonrpc: '2.0', id: 4, method: 'ping' }]);
    ok('batch: array reply', batch.status === 200 && Array.isArray(batch.json), batch.text.slice(0, 120));

    const unknown = await rpc({ jsonrpc: '2.0', id: 5, method: 'resources/list' });
    ok('unknown method: -32601', unknown.json?.error?.code === -32601, unknown.text.slice(0, 120));

    const parse = await fetch(`${BASE}/api/mcp`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{not json',
    });
    ok('parse error: 400 with a JSON-RPC error', parse.status === 400 && (await parse.text()).includes('-32700'));

    const get = await fetch(`${BASE}/api/mcp`);
    ok('GET: 405 with allow POST', get.status === 405 && (get.headers.get('allow') ?? '').includes('POST'), String(get.status));

    const badToken = await rpc(
      { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'agent_status', arguments: {} } },
      { authorization: 'Bearer stp_definitely_not_a_real_token' },
    );
    const badText = textOf(badToken.json?.result);
    ok('bad token: a tool error, not an internal error', Boolean(badToken.json?.result?.isError), badToken.text.slice(0, 160));
    ok('bad token: no leaked TypeError', !badToken.text.includes('undefined'), badToken.text.slice(0, 160));
    ok('bad token: asks for a token', badText.includes('agent token'), badText.slice(0, 160));

    const badBuy = await rpc(
      { jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'buy_signals', arguments: { query: 'pricing' } } },
      { authorization: 'Bearer stp_definitely_not_a_real_token' },
    );
    ok('bad token buy: isError with a config message', Boolean(badBuy.json?.result?.isError) && textOf(badBuy.json?.result).includes('agent token'), badBuy.text.slice(0, 160));
  } catch (error) {
    failures.push(`hosted endpoint unreachable at ${BASE}: ${error instanceof Error ? error.message : String(error)}`);
    console.log(`  FAIL hosted endpoint unreachable at ${BASE}. Start it with "pnpm start", or run without --http.`);
  }
}

/* --------------------------------------------------------------- D. summary */

await toolLayer();
await bridgeSuite();
if (wantHttp) await hostedSuite();
else console.log('\nC. Hosted route: skipped (pass --http with the app running)');

console.log(`\n${passed} checks passed, ${failures.length} failed`);
if (failures.length > 0) {
  console.log('\nFailures:');
  for (const failure of failures) console.log(`  - ${failure}`);
  process.exit(1);
}
console.log('PASS: the MCP layer and bridge survived every case in the matrix');
