/**
 * Checks the public policy preview behind the landing dial.
 *
 * The dial used to decide locally against a hardcoded $1.00 and then show a
 * receipt with a random settle time and a memo it never wrote. This endpoint is
 * the honest replacement: it runs the wallet service's own `evaluate` against the
 * demo agent's real cap, real rolling spend and real balance, and signs nothing.
 *
 * No spend, no mutation.
 *
 *   node tools/landing-check.mjs
 */
const BASE = (process.env.STIPEND_TEST_URL ?? 'http://127.0.0.1:4310').replace(/\/$/, '');
const failures = [];

function check(name, condition, detail = '') {
  if (condition) console.log(`  ok   ${name}`);
  else {
    failures.push(`${name}${detail ? `: ${detail}` : ''}`);
    console.log(`  FAIL ${name}${detail ? `: ${detail}` : ''}`);
  }
}

const usd = (raw) => `$${(raw / 1e6).toFixed(2)}`;

try {
  const cheap = await fetch(`${BASE}/api/policy/check?price=40000`);
  const cheapJson = await cheap.json();
  check('the preview answers', cheap.status === 200, `status ${cheap.status}`);
  check('a four-cent price is allowed under the demo cap', cheapJson.allowed === true, JSON.stringify(cheapJson).slice(0, 160));
  check('the preview carries the real policy', typeof cheapJson.policy?.perCallCap === 'number' && typeof cheapJson.policy?.dailyCap === 'number', JSON.stringify(cheapJson.policy));
  check('the preview carries real spend', typeof cheapJson.spentToday === 'number', String(cheapJson.spentToday));
  check('the preview names the agent it used', Boolean(cheapJson.agent?.name), JSON.stringify(cheapJson.agent));
  check('an allowed price still fits the daily budget', cheapJson.spentToday + 40000 <= cheapJson.policy.dailyCap, `${cheapJson.spentToday} + 40000 > ${cheapJson.policy.dailyCap}`);

  const expensive = await fetch(`${BASE}/api/policy/check?price=5000000`);
  const expensiveJson = await expensive.json();
  check('a five-dollar price is refused', expensiveJson.allowed === false, JSON.stringify(expensiveJson).slice(0, 160));
  check('the refusal is the per-call cap', expensiveJson.code === 'per-call', String(expensiveJson.code));
  check(
    'the refusal quotes the real cap',
    typeof expensiveJson.reason === 'string' && expensiveJson.reason.includes(usd(expensiveJson.policy.perCallCap)),
    `${expensiveJson.reason} vs cap ${usd(expensiveJson.policy.perCallCap)}`,
  );

  const broken = await fetch(`${BASE}/api/policy/check?price=not-a-number`);
  check('a malformed price is a 400', broken.status === 400, `status ${broken.status}`);
} catch (error) {
  failures.push(`could not reach ${BASE}: ${error instanceof Error ? error.message : String(error)}`);
  console.log(`  FAIL could not reach ${BASE}. Start it with "pnpm start".`);
}

if (failures.length > 0) {
  console.log(`\n${failures.length} failed`);
  for (const failure of failures) console.log(`  - ${failure}`);
  process.exit(1);
}
console.log('\nPASS: the landing dial shows the real policy decision');
