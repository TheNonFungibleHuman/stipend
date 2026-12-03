/**
 * Proves the wallet service cannot sign two purchases that both pass the same
 * daily cap, on either money path.
 *
 * Before the spend lock these failed. With the cap set to leave room for exactly
 * one $0.06 purchase, three concurrent authorisations all returned 200 and the
 * agent spent $0.82 against a $0.70 cap. The console run path was worse: it read
 * spend once at the start, so a run plus two purchases crossed a $1.10 cap at
 * $1.14, and the run's own parallel steps raced each other.
 *
 * This spends real devnet dUSD and edits the agent's daily cap, so it refuses to
 * run unless you say so:
 *
 *   STIPEND_ALLOW_SPEND=1 node tools/cap-race-check.mjs
 *
 * It restores the original daily cap even when it fails.
 */
const ALLOW = process.env.STIPEND_ALLOW_SPEND === '1';
const BASE = (process.env.STIPEND_TEST_URL ?? 'http://127.0.0.1:4310').replace(/\/$/, '');
const PRICE = 60_000; // summarize, $0.06
const ROOM = 120_000; // $0.12 of headroom per scenario

if (!ALLOW) {
  console.log('This check spends devnet dUSD and temporarily lowers an agent daily cap.');
  console.log('Re-run with: STIPEND_ALLOW_SPEND=1 node tools/cap-race-check.mjs');
  process.exit(0);
}

const failures = [];
const check = (name, condition, detail = '') => {
  if (condition) console.log(`  ok   ${name}`);
  else {
    failures.push(`${name}${detail ? `: ${detail}` : ''}`);
    console.log(`  FAIL ${name}${detail ? `: ${detail}` : ''}`);
  }
};

const state = await (await fetch(`${BASE}/api/state`)).json();
const agent = (state.agents ?? []).find((candidate) => candidate.id === state.activeAgentId);
if (!agent?.token) {
  console.log('no active agent with an owner token on the loopback console');
  process.exit(1);
}

const originalCap = agent.policy.dailyCap;
let restored = false;

const patchCap = (value) =>
  fetch(`${BASE}/api/agents/${agent.id}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', 'x-agent-token': agent.token },
    body: JSON.stringify({ dailyCap: value }),
  }).then((response) => response.status);

const authorize = () =>
  fetch(`${BASE}/api/agents/${agent.id}/authorize`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-agent-token': agent.token },
    body: JSON.stringify({ serviceId: 'summarize', query: 'concurrent purchase check' }),
  }).then(async (response) => ({ status: response.status, body: await response.json() }));

const startRun = () =>
  fetch(`${BASE}/api/run`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-agent-token': agent.token },
    body: JSON.stringify({
      goal: 'should we launch usage-based pricing for our AI observability product',
      mode: 'normal',
      agentId: agent.id,
    }),
  }).then(async (response) => ({ status: response.status, body: await response.text() }));

async function scenario(name, launch) {
  const current = await (await fetch(`${BASE}/api/state`)).json();
  const cap = current.spentToday + ROOM;
  console.log(`\n=== ${name}: spent $${(current.spentToday / 1e6).toFixed(2)}, cap -> $${(cap / 1e6).toFixed(2)}`);

  const patched = await patchCap(cap);
  check('the daily cap can be lowered', patched === 200, `status ${patched}`);

  const results = await launch();
  console.log(`  statuses: ${results.map((result) => result.status).join(', ')}`);

  const after = await (await fetch(`${BASE}/api/state`)).json();
  console.log(`  spent now $${(after.spentToday / 1e6).toFixed(2)} (cap $${(cap / 1e6).toFixed(2)})`);
  check('spend never crosses the cap', after.spentToday <= cap, `spent ${after.spentToday} vs cap ${cap}`);
  return after;
}

try {
  await scenario('three purchases at once', () =>
    Promise.all([authorize(), authorize(), authorize()]),
  );
  await scenario('a run alongside two purchases', () =>
    Promise.all([startRun(), authorize(), authorize()]),
  );
} finally {
  restored = (await patchCap(originalCap)) === 200;
  console.log(`\n  daily cap restored to $${(originalCap / 1e6).toFixed(2)}: ${restored}`);
}

if (!restored) failures.push('the daily cap was not restored');
if (failures.length > 0) {
  console.log(`\n${failures.length} failed`);
  for (const failure of failures) console.log(`  - ${failure}`);
  process.exit(1);
}
console.log('\nPASS: concurrent purchases, and a run, cannot cross the same cap');
