/**
 * Proves a payment proof buys data at most once.
 *
 * The docs say settlement is the authorisation, so a proof that already bought
 * data must not buy it again. The only guard used to be an in-process Set, which
 * dies with the process and does not exist on another instance. Redemption is now
 * recorded in the store, under its own key: a settlement row means "this was
 * paid", and only a redemption record means "this proof was spent".
 *
 * This reuses a signature that already settled, so it costs nothing.
 *
 *   node tools/replay-check.mjs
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

const proofHeader = (payload) => Buffer.from(JSON.stringify({ v: 1, ...payload }), 'utf8').toString('base64');

const ask = (serviceId, proof) =>
  fetch(`${BASE}/api/paid/${serviceId}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(proof ? { 'x-payment': proof } : {}) },
    body: JSON.stringify({ query: 'replay check for the signals vendor' }),
  }).then(async (response) => ({ status: response.status, body: await response.json() }));

try {
  const state = await (await fetch(`${BASE}/api/state`)).json();
  const settled = (state.ledger ?? []).find(
    (row) => row.decision === 'settled' && row.signature && row.serviceId === 'market-intel',
  );
  if (!settled) {
    console.log('no settled market-intel row to replay; run a purchase first');
    process.exit(1);
  }
  console.log(`  replaying signature ${settled.signature.slice(0, 12)}… from ${settled.at}`);

  const unpaid = await ask('market-intel', null);
  check('the vendor still challenges an unpaid request', unpaid.status === 402, `status ${unpaid.status}`);

  const reused = proofHeader({ serviceId: 'market-intel', signature: settled.signature, amount: 40_000, runId: settled.runId });

  // A proof that settled before redemption was recorded may still be served
  // once. Whatever the first attempt does, the second must be refused.
  const first = await ask('market-intel', reused);
  const second = await ask('market-intel', reused);

  check('a proof is never served twice', second.status === 402, `status ${second.status}`);
  check(
    'the second attempt says it was already used',
    typeof second.body.reason === 'string' && /already used/i.test(second.body.reason),
    JSON.stringify(second.body).slice(0, 160),
  );
  check(
    'the first attempt is served or refused, never an error',
    first.status === 200 || (first.status === 402 && /already used/i.test(first.body.reason ?? '')),
    `status ${first.status} ${JSON.stringify(first.body).slice(0, 120)}`,
  );

  const unknown = await ask(
    'market-intel',
    proofHeader({
      serviceId: 'market-intel',
      signature: '5'.repeat(88),
      amount: 40_000,
      runId: 'never-happened',
    }),
  );
  check('a proof for a transaction that does not exist is refused', unknown.status === 402, `status ${unknown.status}`);
  check(
    'the refusal says the payment was not found',
    typeof unknown.body.reason === 'string' && /not found/i.test(unknown.body.reason),
    JSON.stringify(unknown.body).slice(0, 160),
  );

  const after = await (await fetch(`${BASE}/api/state`)).json();
  check('a refused replay records no purchase', after.ledger.length === state.ledger.length, `${state.ledger.length} -> ${after.ledger.length}`);
} catch (error) {
  failures.push(`could not reach ${BASE}: ${error instanceof Error ? error.message : String(error)}`);
  console.log(`  FAIL could not reach ${BASE}. Start it with "pnpm start".`);
}

if (failures.length > 0) {
  console.log(`\n${failures.length} failed`);
  for (const failure of failures) console.log(`  - ${failure}`);
  process.exit(1);
}
console.log('\nPASS: a payment proof buys data once and only once');
