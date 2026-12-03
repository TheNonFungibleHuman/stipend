/**
 * Engine checks that do not need devnet or a server.
 *
 * The store lock serialises read-modify-write cycles over one document. It used
 * to be a flat mutex, and bootstrap held it while provisioning the demo agent,
 * which appends a `funded` ledger row that took the same lock. That nesting
 * deadlocked the first run on a fresh install: the console hung forever and
 * every later request awaited the same dead promise. These checks pin the
 * contract that made it hang.
 *
 * It runs in a throwaway directory, so nothing in the real .devnet is touched.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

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

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const sandbox = mkdtempSync(join(tmpdir(), 'stipend-verify-'));
const originalCwd = process.cwd();
process.chdir(sandbox);

try {
  const { withStoreLock, appendLedger, getLedger } = await import('../lib/store');
  const row = (id: string) => ({
    id,
    runId: 'verify',
    agentId: 'verify-agent',
    at: new Date().toISOString(),
    serviceId: 'treasury',
    serviceName: 'Treasury top-up',
    price: 1000,
    decision: 'funded' as const,
  });

  console.log('\nA. Store lock');

  // A1 the exact nesting that hung bootstrap
  {
    const nested = withStoreLock(async () => {
      await appendLedger(row('nested'));
      return 'completed';
    });
    const verdict = await Promise.race([
      nested,
      sleep(3000).then(() => 'timed out'),
    ]);
    ok('a lock held across another lock completes', verdict === 'completed', String(verdict));
  }

  // A2 mutual exclusion is still real for independent callers
  {
    let active = 0;
    let peak = 0;
    const task = () =>
      withStoreLock(async () => {
        active += 1;
        peak = Math.max(peak, active);
        await sleep(25);
        active -= 1;
      });
    await Promise.all([task(), task(), task(), task()]);
    ok('independent callers stay serialised', peak === 1, `peak concurrency was ${peak}`);
  }

  // A3 a nested write is durable
  {
    const before = (await getLedger()).length;
    await withStoreLock(async () => {
      await appendLedger(row(`nested-${Date.now()}`));
    });
    const after = (await getLedger()).length;
    ok('a nested append is persisted', after === before + 1, `before=${before} after=${after}`);
  }

  // A4 concurrent appends lose nothing
  {
    const before = (await getLedger()).length;
    await Promise.all([1, 2, 3, 4, 5].map((n) => appendLedger(row(`parallel-${n}-${Date.now()}`))));
    const after = (await getLedger()).length;
    ok('five concurrent appends all land', after === before + 5, `before=${before} after=${after}`);
  }

  // A5 a throwing critical section does not wedge the lock
  {
    let threw = false;
    try {
      await withStoreLock(async () => {
        throw new Error('expected failure');
      });
    } catch {
      threw = true;
    }
    const next = await Promise.race([withStoreLock(async () => 'ran'), sleep(2000).then(() => 'stuck')]);
    ok('a failed section propagates its error', threw);
    ok('the lock is usable after a failure', next === 'ran', String(next));
  }
} finally {
  process.chdir(originalCwd);
  rmSync(sandbox, { recursive: true, force: true });
}

console.log(`\n${passed} checks passed, ${failures.length} failed`);
if (failures.length > 0) {
  console.log('\nFailures:');
  for (const failure of failures) console.log(`  - ${failure}`);
  process.exit(1);
}
console.log('PASS: the store lock is re-entrant and still serialises callers');
