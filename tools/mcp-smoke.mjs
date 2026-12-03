/**
 * End-to-end proof that the stdio MCP server works for a real client: spawn it
 * exactly as a client would, speak the protocol, and make two real purchases.
 *
 * This is the money-spending proof. It must fail loudly when a purchase fails,
 * which the previous version did not: it printed the error and still exited 0,
 * so a broken server passed its own smoke test.
 *
 *   node tools/mcp-smoke.mjs
 */
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

const BASE = process.env.STIPEND_TEST_URL ?? 'http://127.0.0.1:4310';
const failures = [];

function check(name, condition, detail = '') {
  if (condition) {
    console.log(`  ok   ${name}`);
  } else {
    failures.push(`${name}${detail ? `: ${detail}` : ''}`);
    console.log(`  FAIL ${name}${detail ? `: ${detail}` : ''}`);
  }
}

async function agentCredentials() {
  const state = await (await fetch(`${BASE}/api/state`)).json();
  const active = (state.agents ?? []).find((agent) => agent.id === state.activeAgentId);
  if (!active) throw new Error('no active agent from /api/state');
  if (!active.token) throw new Error('the active agent has no owner token in /api/state');
  return { agentId: active.id, token: active.token, name: active.name };
}

function client(env) {
  const child = spawn(process.execPath, ['mcp/stipend-mcp.mjs'], {
    env: { ...process.env, ...env },
    stdio: ['pipe', 'pipe', 'inherit'],
  });

  const pending = new Map();
  let nextId = 1;

  createInterface({ input: child.stdout }).on('line', (line) => {
    if (!line.trim()) return;
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      return;
    }
    const waiter = pending.get(message.id);
    if (!waiter) return;
    pending.delete(message.id);
    waiter(message);
  });

  const request = (method, params) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, resolve);
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
      setTimeout(() => {
        if (pending.delete(id)) reject(new Error(`${method} timed out`));
      }, 120_000);
    });

  const notify = (method, params) =>
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method, params })}\n`);

  return { child, request, notify };
}

const text = (result) =>
  (result?.content ?? []).filter((part) => part.type === 'text').map((part) => part.text).join('\n');

async function main() {
  const { agentId, token, name } = await agentCredentials();
  console.log(`→ agent ${name} (${agentId}) via ${BASE}`);

  const { child, request, notify } = client({
    STIPEND_URL: BASE,
    STIPEND_AGENT_ID: agentId,
    STIPEND_AGENT_TOKEN: token,
  });

  const init = await request('initialize', {
    protocolVersion: '2024-11-05',
    capabilities: {},
    clientInfo: { name: 'mcp-smoke', version: '1.0.0' },
  });
  check('initialize returns the server identity', init.result?.serverInfo?.name === 'stipend', JSON.stringify(init.result));

  notify('notifications/initialized');

  const list = await request('tools/list', {});
  const names = (list.result?.tools ?? []).map((tool) => tool.name);
  check('the four tools are advertised', ['agent_status', 'buy_signals', 'buy_notes', 'buy_brief'].every((n) => names.includes(n)), names.join(','));

  const status = await request('tools/call', { name: 'agent_status', arguments: {} });
  check('agent_status is not an error', !status.result?.isError, text(status.result).slice(0, 160));
  console.log('\n--- agent_status ---\n' + text(status.result));

  const signals = await request('tools/call', {
    name: 'buy_signals',
    arguments: { query: 'usage-based pricing for AI products' },
  });
  const signalsText = text(signals.result);
  check('buy_signals did not fail', !signals.result?.isError, signalsText.slice(0, 240));
  check('buy_signals carries a receipt', /explorer\.solana\.com\/tx\/\w+/.test(signalsText), signalsText.slice(-200));
  console.log('\n--- buy_signals ---\n' + signalsText.slice(0, 700));

  const notes = await request('tools/call', {
    name: 'buy_notes',
    arguments: { query: 'how should we price per call?' },
  });
  const notesText = text(notes.result);
  check('buy_notes did not fail', !notes.result?.isError, notesText.slice(0, 240));
  check('buy_notes carries a receipt', /explorer\.solana\.com\/tx\/\w+/.test(notesText), notesText.slice(-200));
  check('buy_notes names the engine', /written by|deterministically/.test(notesText), notesText.slice(0, 120));
  console.log('\n--- buy_notes ---\n' + notesText.slice(0, 700));

  child.kill();

  if (failures.length > 0) {
    console.error(`\nMCP SMOKE FAILED (${failures.length}):`);
    for (const failure of failures) console.error(`  - ${failure}`);
    process.exitCode = 1;
    return;
  }
  console.log('\nPASS: the stdio MCP server served a real agent and made two real purchases');
}

main().catch((error) => {
  console.error('MCP SMOKE FAILED:', error.message);
  process.exitCode = 1;
});
