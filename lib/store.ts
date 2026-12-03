import { AsyncLocalStorage } from 'node:async_hooks';
import { DEFAULT_POLICY, type Policy } from './config';
import { readDocument, writeDocument } from './persist';

export interface PersistedState {
  mint: string | null;
  policy: Policy;
  createdAt: string;
  bootstrapCount: number;
}

export type LedgerDecision = 'settled' | 'refused' | 'error' | 'funded';

export interface LedgerEntry {
  id: string;
  runId: string;
  /** Which agent spent this. Absent on records written before agents existed. */
  agentId?: string;
  at: string;
  serviceId: string;
  serviceName: string;
  price: number;
  decision: LedgerDecision;
  /** Why a payment was refused, in words a human can act on. */
  reason?: string;
  signature?: string;
  /** Milliseconds from "sign" to "confirmed on devnet". */
  settleMs?: number;
  /** Tokens the agent had left after this attempt. */
  agentBalanceAfter?: number;
  /** The modelled fee a card processor would have charged for this sale. */
  cardFee?: number;
}

const defaultState = (): PersistedState => ({
  mint: null,
  policy: { ...DEFAULT_POLICY, allowlist: [...DEFAULT_POLICY.allowlist] },
  createdAt: new Date().toISOString(),
  bootstrapCount: 0,
});


const globalForStore = globalThis as unknown as {
  __stipendState?: PersistedState;
  __stipendLedger?: LedgerEntry[];
  __stipendStoreLock?: Promise<unknown>;
};

export async function getState(): Promise<PersistedState> {
  if (!globalForStore.__stipendState) {
    globalForStore.__stipendState = { ...defaultState(), ...(await readDocument('state', {})) };
  }
  return globalForStore.__stipendState;
}

export async function patchState(patch: Partial<PersistedState>): Promise<PersistedState> {
  const current = await getState();
  const next = { ...current, ...patch };
  globalForStore.__stipendState = next;
  await writeDocument('state', next);
  return next;
}

/**
 * Always read through to the store.
 *
 * The ledger used to be memoised on globalThis, which is fine on a laptop and
 * wrong on a serverless host: a purchase written by one instance was invisible
 * to the next request, so the console showed nothing and the daily budget never
 * counted it. One Redis read per request is cheap; a stale money record is not.
 */
export async function getLedger(): Promise<LedgerEntry[]> {
  const stored = await readDocument<LedgerEntry[]>('ledger', []);
  return Array.isArray(stored) ? stored : [];
}

/**
 * How much ledger history survives.
 *
 * Retention is by age, not by row count. The daily budget is a rolling 24 hour
 * sum over these rows, so trimming to "the newest N" could drop settled rows that
 * the window still counts, and the agent would believe it had spent less than it
 * had. The count is only a guard against an unbounded document after a very long
 * run of refusals.
 */
const RETENTION_MS = 48 * 60 * 60 * 1000;
const RETENTION_MAX = 2_000;

export async function appendLedger(entry: LedgerEntry): Promise<void> {
  // Read-modify-write inside the lock so two concurrent settlements cannot drop
  // each other's row.
  await withStoreLock(async () => {
    const ledger = await readDocument<LedgerEntry[]>('ledger', []);
    ledger.unshift(entry);

    const cutoff = Date.now() - RETENTION_MS;
    const kept = ledger.filter((row) => {
      const at = Date.parse(row.at);
      // An unreadable timestamp is kept: losing money history is worse than a
      // row that outlives the window.
      return !Number.isFinite(at) || at > cutoff;
    });
    if (kept.length > RETENTION_MAX) kept.length = RETENTION_MAX;
    await writeDocument('ledger', kept);
  });
}

export async function clearLedger(): Promise<void> {
  globalForStore.__stipendLedger = [];
  await writeDocument('ledger', []);
}

/**
 * Serialises bootstraps so two clicks cannot race to create two mints.
 *
 * Re-entrant on purpose. A critical section here calls ordinary helpers that
 * write, and those helpers take this same lock: bootstrap provisions the demo
 * agent, and provisioning appends a `funded` ledger row. With a flat mutex the
 * inner call queued behind the outer one that is awaiting it, so the first run
 * on a fresh install hung forever and every later request awaited the same dead
 * promise. Tracking the owning async chain keeps concurrent requests serialised
 * while letting a caller that already holds the lock go straight through.
 */
const lockOwner = new AsyncLocalStorage<true>();

export async function withStoreLock<T>(fn: () => Promise<T>): Promise<T> {
  if (lockOwner.getStore()) return fn();

  const previous = globalForStore.__stipendStoreLock ?? Promise.resolve();
  const run = () => lockOwner.run(true, fn);
  const next = previous.then(run, run);
  globalForStore.__stipendStoreLock = next.catch(() => undefined);
  return next;
}
