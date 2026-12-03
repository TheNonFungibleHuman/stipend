/**
 * Proves that an owner key never leaves the agent it belongs to.
 *
 * This used to be false. GET /api/state with no auth returned every agent with
 * its owner and view token, so one anonymous request handed out the ability to
 * spend from every wallet, and the MCP's "one key, one policy" guarantee meant
 * nothing. The console still needs every key on the operator's own machine, so
 * the rule is: loopback sees everything, a request from anywhere else sees the
 * public demo agent and only that.
 *
 * No spend and no mutation. Run it against a local server:
 *
 *   node tools/auth-check.mjs
 */
import http from 'node:http';

const BASE = new URL(process.env.STIPEND_TEST_URL ?? 'http://127.0.0.1:4310');
const failures = [];

function check(name, condition, detail = '') {
  if (condition) {
    console.log(`  ok   ${name}`);
  } else {
    failures.push(`${name}${detail ? `: ${detail}` : ''}`);
    console.log(`  FAIL ${name}${detail ? `: ${detail}` : ''}`);
  }
}

/** A plain request, so the Host header can be set the way a proxy would. */
function get(path, headers = {}) {
  return new Promise((resolve, reject) => {
    const request = http.request(
      {
        hostname: BASE.hostname,
        port: BASE.port || 80,
        path,
        method: 'GET',
        headers,
      },
      (response) => {
        let body = '';
        response.on('data', (chunk) => {
          body += chunk;
        });
        response.on('end', () => {
          let json = null;
          try {
            json = JSON.parse(body);
          } catch {
            json = null;
          }
          resolve({ status: response.statusCode ?? 0, body, json });
        });
      },
    );
    request.on('error', reject);
    request.end();
  });
}

const PUBLIC_HOST = { host: 'stipend.example.com', 'x-forwarded-proto': 'https' };

try {
  // The operator's own machine: everything, with keys, because that is the console.
  const local = await get('/api/state');
  const localAgents = local.json?.agents ?? [];
  const personal = localAgents.find((agent) => !agent.demo);
  check('loopback state answers', local.status === 200 && localAgents.length > 0, `status ${local.status}`);
  check('loopback state shows the operator every agent', localAgents.length > 1, `${localAgents.length} agents`);
  check('loopback state still carries the keys the console needs', Boolean(localAgents.find((agent) => agent.token)), 'no token in any agent');

  // From a proxy: the public demo agent only.
  const hosted = await get('/api/state', PUBLIC_HOST);
  const hostedAgents = hosted.json?.agents ?? [];
  check('hosted-shaped state answers', hosted.status === 200, `status ${hosted.status}`);
  check('hosted-shaped state only shows demo agents', hostedAgents.length > 0 && hostedAgents.every((agent) => agent.demo), hostedAgents.map((agent) => agent.name).join(','));
  check('hosted-shaped state carries no personal owner key', !hostedAgents.some((agent) => !agent.demo && agent.token));
  check('hosted-shaped state carries no personal view key', !hostedAgents.some((agent) => !agent.demo && agent.viewToken));
  check('the public demo console still gets its own keys', hostedAgents.some((agent) => agent.demo && agent.token && agent.viewToken));

  // A spoofed loopback forwarded host must not talk its way in.
  const sneaky = await get('/api/state', { ...PUBLIC_HOST, 'x-forwarded-host': '127.0.0.1' });
  const sneakyAgents = sneaky.json?.agents ?? [];
  check('a spoofed loopback forwarded host stays restricted', sneakyAgents.length > 0 && sneakyAgents.every((agent) => agent.demo), sneakyAgents.map((agent) => agent.name).join(','));

  // The list endpoint never returns a key.
  const list = await get('/api/agents', PUBLIC_HOST);
  const listed = list.json?.agents ?? [];
  check('the agent list is demo only', listed.length > 0 && listed.every((agent) => agent.demo), listed.map((agent) => agent.name).join(','));
  check('the agent list has no key field at all', !listed.some((agent) => 'token' in agent || 'viewToken' in agent));

  // One agent's record needs that agent's key, and never returns one.
  const demo = localAgents.find((agent) => agent.demo);
  if (demo) {
    const demoRead = await get(`/api/agents/${demo.id}`, PUBLIC_HOST);
    check('the public demo agent is readable without a key', demoRead.status === 200, `status ${demoRead.status}`);
    check('its record still carries no key', !demoRead.json?.agent || !('token' in demoRead.json.agent));
  } else {
    check('a demo agent exists to check', false, 'none in /api/state');
  }

  if (personal) {
    const anonymous = await get(`/api/agents/${personal.id}`, PUBLIC_HOST);
    check('a personal agent is not readable anonymously', anonymous.status === 403, `status ${anonymous.status}`);

    const owner = await get(`/api/agents/${personal.id}`, { ...PUBLIC_HOST, 'x-agent-token': personal.token });
    check('a personal agent is readable with its own key', owner.status === 200, `status ${owner.status}`);
    check('even the owner read carries no key', !owner.json?.agent || !('token' in owner.json.agent));

    // The dashboard a shared link opens. It gets no agent list, so the console
    // reads the name from the snapshot; when that was absent the shared view
    // rendered an empty page with no idea whose dashboard it was.
    const shared = await get(`/api/state?view=${personal.viewToken}`);
    const sharedJson = shared.json;
    check('a view key opens a read-only console', shared.status === 200 && sharedJson?.readOnly === true, `status ${shared.status}`);
    check('a view scope carries no agent list', (sharedJson?.agents ?? []).length === 0, `${(sharedJson?.agents ?? []).length} agents`);
    check('a view scope still names the agent it shows', Boolean(sharedJson?.snapshot?.agent?.name), JSON.stringify(sharedJson?.snapshot?.agent ?? null).slice(0, 120));

    const serialised = JSON.stringify(sharedJson ?? {});
    check('a view scope leaks neither key', !serialised.includes(personal.token) && !serialised.includes(personal.viewToken));
  } else {
    check('a personal agent exists to check', false, 'only demo agents in this store');
  }
} catch (error) {
  failures.push(`could not reach ${BASE.origin}: ${error instanceof Error ? error.message : String(error)}`);
  console.log(`  FAIL could not reach ${BASE.origin}. Start it with "pnpm start".`);
}

if (failures.length > 0) {
  console.log(`\n${failures.length} failed`);
  for (const failure of failures) console.log(`  - ${failure}`);
  process.exit(1);
}
console.log('\nPASS: owner keys stay with their agent, and the local console still works');
