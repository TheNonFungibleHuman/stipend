/**
 * Conformance check with the reference client, not with one we wrote.
 *
 * Every other check in this repo speaks the protocol through hand-written
 * framing, which is how a real bug can hide: the parser and the server can share
 * the same wrong assumption. This one uses `@modelcontextprotocol/sdk`, the
 * implementation Claude Code and most MCP clients are built on, so the handshake
 * that matters is exercised end to end.
 *
 * It proves both transports answer a real client, that a bad key comes back as a
 * usable tool error rather than a protocol failure, and that an unreachable
 * upstream fails fast with an actionable message instead of hanging.
 *
 * No devnet and no spend: agent_status and tools/list only.
 *
 *   pnpm mcp:sdk-check
 */
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const BASE = (process.env.STIPEND_TEST_URL ?? 'http://127.0.0.1:4310').replace(/\/$/, '');
const bridgePath = new URL('../mcp/stipend-mcp.mjs', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

const failures: string[] = [];
function check(name: string, condition: boolean, detail = '') {
  if (condition) {
    console.log(`  ok   ${name}`);
  } else {
    failures.push(`${name}${detail ? `: ${detail}` : ''}`);
    console.log(`  FAIL ${name}${detail ? `: ${detail}` : ''}`);
  }
}

const textOf = (result: any): string =>
  (result?.content ?? [])
    .filter((part: any) => part?.type === 'text')
    .map((part: any) => part.text)
    .join('\n');

const isError = (result: any): boolean => result?.isError === true;

const withTimeout = <T,>(promise: Promise<T>, ms: number, label: string): Promise<T> =>
  Promise.race([
    promise,
    new Promise<T>((_resolve, reject) => setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)),
  ]);

async function credentials(): Promise<{ agentId: string; token: string; name: string }> {
  const response = await fetch(`${BASE}/api/state`);
  const state: any = await response.json();
  const active = (state.agents ?? []).find((agent: any) => agent.id === state.activeAgentId);
  if (!active?.token) throw new Error('no owner token from the loopback console');
  return { agentId: active.id, token: active.token, name: active.name };
}

const cleanEnv = (): Record<string, string> =>
  Object.fromEntries(Object.entries(process.env).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));

async function httpCheck(token: string) {
  console.log('\nA. Hosted transport via the reference client');
  const client = new Client({ name: 'stipend-verify', version: '1.0.0' });
  const transport = new StreamableHTTPClientTransport(new URL(`${BASE}/api/mcp`), {
    requestInit: { headers: { authorization: `Bearer ${token}` } },
  });

  try {
    await withTimeout(client.connect(transport), 20_000, 'initialize');
    check('initialize completes', true);
    check('server identifies itself', client.getServerVersion()?.name === 'stipend', JSON.stringify(client.getServerVersion()));

    const tools = await withTimeout(client.listTools(), 15_000, 'tools/list');
    const names = tools.tools.map((tool) => tool.name);
    check('four tools are advertised', names.length === 4, names.join(','));
    check(
      'expected tool names',
      ['agent_status', 'buy_signals', 'buy_notes', 'buy_brief'].every((name) => names.includes(name)),
      names.join(','),
    );
    check(
      'every tool carries a JSON schema',
      tools.tools.every((tool) => tool.inputSchema?.type === 'object'),
      'a tool has no object inputSchema',
    );

    const status = await withTimeout(client.callTool({ name: 'agent_status', arguments: {} }), 30_000, 'agent_status');
    check('agent_status is a normal result', !isError(status), textOf(status).slice(0, 160));
    check('agent_status reports a balance', /balance \$[\d.]+/.test(textOf(status)), textOf(status).slice(0, 160));

    await withTimeout(client.ping(), 10_000, 'ping');
    check('ping answers', true);
  } catch (error) {
    check('hosted transport works with the reference client', false, error instanceof Error ? error.message : String(error));
  } finally {
    await client.close().catch(() => undefined);
  }
}

async function httpBadTokenCheck() {
  console.log('\nB. A rejected key is a tool error, not a transport failure');
  const client = new Client({ name: 'stipend-verify', version: '1.0.0' });
  const transport = new StreamableHTTPClientTransport(new URL(`${BASE}/api/mcp`), {
    requestInit: { headers: { authorization: 'Bearer stp_not_a_real_key_at_all' } },
  });

  try {
    await withTimeout(client.connect(transport), 20_000, 'initialize');
    const status = await withTimeout(client.callTool({ name: 'agent_status', arguments: {} }), 20_000, 'agent_status');
    check('the call comes back as a tool error', isError(status), JSON.stringify(status).slice(0, 160));
    check('the message asks for a key', textOf(status).includes('agent token'), textOf(status).slice(0, 160));
  } catch (error) {
    check('a bad key does not break the transport', false, error instanceof Error ? error.message : String(error));
  } finally {
    await client.close().catch(() => undefined);
  }
}

async function stdioCheck(token: string) {
  console.log('\nC. stdio bridge via the reference client');
  const client = new Client({ name: 'stipend-verify', version: '1.0.0' });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [bridgePath],
    env: { ...cleanEnv(), STIPEND_URL: BASE, STIPEND_AGENT_TOKEN: token },
    stderr: 'pipe',
  });

  try {
    await withTimeout(client.connect(transport), 25_000, 'stdio initialize');
    check('initialize completes over stdio', true);

    const tools = await withTimeout(client.listTools(), 15_000, 'stdio tools/list');
    check('the bridge advertises the same four tools', tools.tools.length === 4, tools.tools.map((tool) => tool.name).join(','));

    const status = await withTimeout(client.callTool({ name: 'agent_status', arguments: {} }), 30_000, 'stdio agent_status');
    check('a tool call works through the bridge', !isError(status), textOf(status).slice(0, 160));
  } catch (error) {
    check('the stdio bridge works with the reference client', false, error instanceof Error ? error.message : String(error));
  } finally {
    await client.close().catch(() => undefined);
  }
}

async function stdioUnreachableCheck() {
  console.log('\nD. An unreachable upstream fails fast and says what to do');
  const client = new Client({ name: 'stipend-verify', version: '1.0.0' });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [bridgePath],
    env: { ...cleanEnv(), STIPEND_URL: 'http://127.0.0.1:9', STIPEND_AGENT_TOKEN: '' },
    stderr: 'pipe',
  });

  const started = Date.now();
  try {
    await withTimeout(client.connect(transport), 15_000, 'initialize against a dead upstream');
    check('initialize against a dead upstream is reported, not hung', false, 'connect resolved without error');
  } catch (error) {
    const elapsed = Date.now() - started;
    const message = error instanceof Error ? error.message : String(error);
    check('the failure arrives quickly', elapsed < 10_000, `${elapsed}ms`);
    check('the message names the fix', /could not reach|pnpm start|STIPEND_URL/i.test(message), message.slice(0, 200));
  } finally {
    await client.close().catch(() => undefined);
  }
}

try {
  const { name, token } = await credentials();
  console.log(`→ agent ${name} via ${BASE}`);
  await httpCheck(token);
  await httpBadTokenCheck();
  await stdioCheck(token);
  await stdioUnreachableCheck();
} catch (error) {
  failures.push(`setup failed: ${error instanceof Error ? error.message : String(error)}`);
  console.log(`  FAIL setup: start the app with "pnpm start" (${error instanceof Error ? error.message : String(error)})`);
}

if (failures.length > 0) {
  console.log(`\n${failures.length} failed`);
  for (const failure of failures) console.log(`  - ${failure}`);
  process.exit(1);
}
console.log('\nPASS: the reference MCP client drives both transports');
