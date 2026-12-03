import { randomUUID } from 'node:crypto';
import { kvCommand, usingKv } from './persist';

/**
 * A lock around one agent's spending decision.
 *
 * The policy check reads how much the agent has spent, decides, and only then
 * signs and records. Two purchases that both read before either records will
 * both be allowed, which is measured: with the cap set to allow exactly one
 * purchase, three concurrent authorisations all returned 200 and the agent spent
 * past its daily cap. The product's whole claim is that the check happens before
 * the signature, so the check and the record have to be one step.
 *
 * Two layers:
 *   - a per-agent queue in this process, which is what a single instance needs;
 *   - a Redis lease when a shared store is configured, which is what a
 *     multi-instance host needs. The lease is a `SET NX PX` with a random owner
 *     token, released by compare-and-delete, so a holder that dies still frees
 *     the lock when the lease expires.
 *
 * A store failure never blocks a purchase. The lock narrows a race; refusing to
 * spend because the lock backend hiccuped would be a worse failure than the race.
 */

const chains = new Map<string, Promise<unknown>>();
const LEASE_MS = 20_000;
const ACQUIRE_TIMEOUT_MS = 8_000;

/** Raised when another purchase for the same agent is mid-signature for too long. */
export class SpendBusyError extends Error {
  constructor() {
    super('another purchase for this agent is being signed right now, so this one was not started');
    this.name = 'SpendBusyError';
  }
}

function inProcess<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const previous = chains.get(key) ?? Promise.resolve();
  const run = () => fn();
  const next = previous.then(run, run);
  chains.set(
    key,
    next.catch(() => undefined),
  );
  return next;
}

type Acquired = 'ok' | 'busy' | 'store-error';

async function acquireLease(key: string, owner: string): Promise<Acquired> {
  const deadline = Date.now() + ACQUIRE_TIMEOUT_MS;
  while (Date.now() < deadline) {
    try {
      const result = await kvCommand(['SET', key, owner, 'NX', 'PX', LEASE_MS]);
      if (result === 'OK') return 'ok';
    } catch {
      return 'store-error';
    }
    await new Promise((resolve) => setTimeout(resolve, 40 + Math.floor(Math.random() * 40)));
  }
  return 'busy';
}

async function releaseLease(key: string, owner: string): Promise<void> {
  try {
    // Only release our own lease: a slow holder must not free a successor's lock.
    await kvCommand([
      'EVAL',
      "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end",
      1,
      key,
      owner,
    ]);
  } catch {
    // The lease expires on its own; failing here must not fail the purchase.
  }
}

export async function withSpendLock<T>(agentId: string, fn: () => Promise<T>): Promise<T> {
  return inProcess(agentId, async () => {
    if (!usingKv) return fn();

    const key = `stipend:buy:${agentId}`;
    const owner = randomUUID();
    const acquired = await acquireLease(key, owner);
    if (acquired === 'busy') throw new SpendBusyError();
    // 'store-error': run without the shared lease rather than refuse the sale.

    try {
      return await fn();
    } finally {
      if (acquired === 'ok') await releaseLease(key, owner);
    }
  });
}
