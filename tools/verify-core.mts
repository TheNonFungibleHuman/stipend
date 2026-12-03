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
      sleep(10_000).then(() => 'timed out'),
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
    const next = await Promise.race([withStoreLock(async () => 'ran'), sleep(8_000).then(() => 'stuck')]);
    ok('a failed section propagates its error', threw);
    ok('the lock is usable after a failure', next === 'ran', String(next));
  }

  console.log('\nB. Spend lock');

  const { withSpendLock } = await import('../lib/locks');

  // B1 one agent's purchases never overlap
  {
    let active = 0;
    let peak = 0;
    const buy = () =>
      withSpendLock('agent-a', async () => {
        active += 1;
        peak = Math.max(peak, active);
        await sleep(30);
        active -= 1;
      });
    await Promise.all([buy(), buy(), buy()]);
    ok('one agent never signs two purchases at once', peak === 1, `peak concurrency was ${peak}`);
  }

  // B2 different agents are not blocked by each other
  {
    let active = 0;
    let peak = 0;
    const buy = (agent: string) =>
      withSpendLock(agent, async () => {
        active += 1;
        peak = Math.max(peak, active);
        await sleep(40);
        active -= 1;
      });
    await Promise.all([buy('agent-b'), buy('agent-c')]);
    ok('two different agents can buy in parallel', peak === 2, `peak concurrency was ${peak}`);
  }

  // B3 a failed settlement releases the lock
  {
    let threw = false;
    try {
      await withSpendLock('agent-d', async () => {
        throw new Error('signing failed');
      });
    } catch {
      threw = true;
    }
    const next = await Promise.race([
      withSpendLock('agent-d', async () => 'ran'),
      sleep(8_000).then(() => 'stuck'),
    ]);
    ok('a failed settlement reports its error', threw);
    ok('the agent can buy again after a failure', next === 'ran', String(next));
  }

  console.log('\nC. Ledger retention');

  const { spentToday } = await import('../lib/agent');
  const { writeDocument } = await import('../lib/persist');

  // The daily budget is a rolling 24h sum over the ledger, so trimming by count
  // can drop settled rows the window still counts and the agent then believes it
  // spent less than it did.
  {
    const now = Date.now();
    const at = (hoursAgo: number) => new Date(now - hoursAgo * 60 * 60 * 1000).toISOString();
    const settledRow = (index: number) => ({
      id: `retention-settled-${index}`,
      runId: 'retention',
      agentId: 'retention-agent',
      at: at(12),
      serviceId: 'market-intel',
      serviceName: 'Signal Search',
      price: 1_000,
      decision: 'settled' as const,
    });
    const refusalRow = (index: number, hoursAgo = 0) => ({
      id: `retention-refusal-${index}`,
      runId: 'retention',
      agentId: 'retention-agent',
      at: at(hoursAgo),
      serviceId: 'summarize',
      serviceName: 'Summarizer',
      price: 1_000,
      decision: 'refused' as const,
      reason: 'refused by policy',
    });

    // 120 settled rows from earlier today, then 400 newer refusals, which is how
    // a burst of refusals pushes real spend out of a count-limited document.
    const seeded = [
      ...Array.from({ length: 400 }, (_, index) => refusalRow(index)),
      ...Array.from({ length: 120 }, (_, index) => settledRow(index)),
      refusalRow(999, 72), // three days old, outside the retention window
    ];
    await writeDocument('ledger', seeded);
    await appendLedger(refusalRow(1000));

    const after = await getLedger();
    const spent = spentToday(after, 'retention-agent');
    ok('settled rows inside the window survive a refusal burst', spent === 120_000, `spent=${spent}`);
    ok('rows outside the window are dropped', !after.some((row) => row.id === 'retention-refusal-999'), 'three-day-old row survived');
    ok('the ledger is still newest first', after[0]?.id === 'retention-refusal-1000', String(after[0]?.id));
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
