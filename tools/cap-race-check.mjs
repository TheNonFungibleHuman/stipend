/**
 * Proves the wallet service cannot sign two purchases that both pass the same
 * daily cap.
 *
 * Before the spend lock this failed: with the cap set to leave room for exactly
 * one $0.06 purchase, three concurrent authorisations all returned 200 and the
 * agent spent $0.82 against a $0.70 cap.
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
const CONCURRENCY = 3;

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
const spent = state.spentToday;
const cap = spent + PRICE;
let restored = false;

async function patchCap(value) {
  const response = await fetch(`${BASE}/api/agents/${agent.id}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', 'x-agent-token': agent.token },
    body: JSON.stringify({ dailyCap: value }),
  });
  return response.status;
}

async function authorize() {
  const response = await fetch(`${BASE}/api/agents/${agent.id}/authorize`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-agent-token': agent.token },
    body: JSON.stringify({ serviceId: 'summarize', query: 'concurrent purchase check' }),
  });
  return { status: response.status, body: await response.json() };
}

try {
  console.log(`agent ${agent.name} (${agent.id}) spent $${(spent / 1e6).toFixed(2)}, cap -> $${(cap / 1e6).toFixed(2)} (room for one purchase)`);
  const patched = await patchCap(cap);
  check('the daily cap can be lowered', patched === 200, `status ${patched}`);

  const results = await Promise.all(Array.from({ length: CONCURRENCY }, () => authorize()));
  const allowed = results.filter((result) => result.status === 200).length;
  const refused = results.filter((result) => result.status === 403).length;
  console.log(`  statuses: ${results.map((result) => result.status).join(', ')}`);
  for (const result of results.filter((entry) => entry.status !== 200)) {
    console.log(`  refused: ${result.body.reason ?? result.body.error}`);
  }

  const after = await (await fetch(`${BASE}/api/state`)).json();
  check('exactly one concurrent purchase is allowed', allowed === 1, `${allowed} allowed`);
  check('the rest are refused by the daily budget', refused === CONCURRENCY - 1, `${refused} refused`);
  check('spend never crosses the cap', after.spentToday <= cap, `spent ${after.spentToday} vs cap ${cap}`);
} finally {
  restored = (await patchCap(originalCap)) === 200;
  console.log(`  daily cap restored to $${(originalCap / 1e6).toFixed(2)}: ${restored}`);
}

if (!restored) failures.push('the daily cap was not restored');
if (failures.length > 0) {
  console.log(`\n${failures.length} failed`);
  for (const failure of failures) console.log(`  - ${failure}`);
  process.exit(1);
}
console.log('\nPASS: concurrent purchases cannot both pass the same cap');
