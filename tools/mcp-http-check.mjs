/**
 * Exercises the hosted MCP endpoint the way a real client does:
 * initialize → tools/list → tools/call. Spends one real purchase.
 *
 * Usage: node tools/mcp-http-check.mjs [baseUrl]
 */
const base = (process.argv[2] ?? process.env.STIPEND_TEST_URL ?? 'http://127.0.0.1:4310').replace(/\/$/, '');
const failures = [];
const check = (name, condition, detail = '') => {
  if (condition) console.log(`  ok   ${name}`);
  else {
    failures.push(`${name}${detail ? `: ${detail}` : ''}`);
    console.log(`  FAIL ${name}${detail ? `: ${detail}` : ''}`);
  }
};

const state = await (await fetch(`${base}/api/state`)).json();
const agentId = state.activeAgentId ?? state.snapshot?.agent?.id;
const agents = state.agents ?? [];
const agent = agents.find((a) => a.id === agentId) ?? agents[0];
const token = agent?.token;

if (!token) {
  console.log('no owner token in /api/state (expected for view-only pages)');
  process.exit(1);
}

let nextId = 0;
async function rpc(body, expectStatus = 200) {
  const res = await fetch(`${base}/api/mcp`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  check(`${body.method ?? 'batch'} answers ${expectStatus}`, res.status === expectStatus, `got ${res.status}: ${text.slice(0, 160)}`);
  return text ? JSON.parse(text) : null;
}

const init = await rpc({ jsonrpc: '2.0', id: ++nextId, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'check', version: '1' } } });
check('initialize names the server', init?.result?.serverInfo?.name === 'stipend');

const note = await rpc({ jsonrpc: '2.0', method: 'notifications/initialized' }, 202);
check('a notification is accepted with no body', note === null);

const list = await rpc({ jsonrpc: '2.0', id: ++nextId, method: 'tools/list' });
const names = (list?.result?.tools ?? []).map((tool) => tool.name);
check(
  'the four tools are advertised',
  ['agent_status', 'buy_signals', 'buy_notes', 'buy_brief'].every((name) => names.includes(name)),
  names.join(','),
);

const status = await rpc({ jsonrpc: '2.0', id: ++nextId, method: 'tools/call', params: { name: 'agent_status', arguments: {} } });
check('agent_status is not an error', !status?.result?.isError, JSON.stringify(status?.result ?? status?.error).slice(0, 200));

const signals = await rpc({
  jsonrpc: '2.0',
  id: ++nextId,
  method: 'tools/call',
  params: { name: 'buy_signals', arguments: { query: 'usage-based pricing for AI observability' } },
});
const signalsText = signals?.result?.content?.[0]?.text ?? '';
check('buy_signals did not fail', !signals?.result?.isError, signalsText.slice(0, 240));
const tx = signalsText.match(/https:\/\/explorer\.solana\.com\/tx\/(\w+)/);
check('buy_signals carries a receipt', Boolean(tx), signalsText.slice(-200));
if (tx) console.log(`  paid, tx ${tx[1].slice(0, 12)}…`);

const unknown = await rpc({ jsonrpc: '2.0', id: ++nextId, method: 'resources/list' });
check('unknown method is a method-not-found error', unknown?.error?.code === -32601, JSON.stringify(unknown?.error));

if (failures.length > 0) {
  console.log(`\nFAIL (${failures.length})`);
  for (const failure of failures) console.log(`  - ${failure}`);
  process.exit(1);
}
console.log('\nPASS: hosted MCP works over HTTP and settles a real purchase');
