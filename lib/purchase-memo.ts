import { readDocument, writeDocument } from './persist';

/**
 * A short memory of purchases, so a retry cannot pay twice.
 *
 * The failure this closes: the wallet service settles, the response is lost on
 * the way back to the agent, and the agent retries. Nothing in the protocol tells
 * the server that the second call is a retry, so without this the agent buys the
 * same signals twice.
 *
 * The window is deliberately short and configurable:
 *   STIPEND_REUSE_PURCHASE_SECONDS=120   default, covers a lost response
 *   STIPEND_REUSE_PURCHASE_SECONDS=0     disable, every call is a new purchase
 *
 * The key is agent, service and query. A genuinely new purchase of a different
 * query, or the next pipeline step, is untouched.
 */
export interface PurchaseMemo {
  find(key: string): Promise<MemoEntry | null>;
  remember(entry: MemoEntry): Promise<void>;
}

export interface MemoEntry {
  key: string;
  at: string;
  price: number | null;
  receipt: { signature?: string; settleMs?: number } | null;
  data: unknown;
}

const DOCUMENT = 'purchase-memo';
const MAX_ENTRIES = 200;
const HARD_RETENTION_MS = 60 * 60 * 1000;

export function reuseWindowMs(): number {
  const raw = Number(process.env.STIPEND_REUSE_PURCHASE_SECONDS ?? '120');
  if (!Number.isFinite(raw) || raw < 0) return 120_000;
  return raw === 0 ? 0 : raw * 1000;
}

/** The store-backed memo the route uses. Survives a restart, shared by instances. */
export const storeMemo: PurchaseMemo = {
  async find(key) {
    const windowMs = reuseWindowMs();
    if (windowMs === 0) return null;
    const entries = await readDocument<MemoEntry[]>(DOCUMENT, []);
    if (!Array.isArray(entries)) return null;
    const cutoff = Date.now() - windowMs;
    return entries.find((entry) => entry.key === key && Date.parse(entry.at) > cutoff) ?? null;
  },

  async remember(entry) {
    if (reuseWindowMs() === 0) return;
    const entries = await readDocument<MemoEntry[]>(DOCUMENT, []);
    const cutoff = Date.now() - HARD_RETENTION_MS;
    const kept = (Array.isArray(entries) ? entries : []).filter(
      (row) => Date.parse(row.at) > cutoff && row.key !== entry.key,
    );
    kept.unshift(entry);
    if (kept.length > MAX_ENTRIES) kept.length = MAX_ENTRIES;
    await writeDocument(DOCUMENT, kept);
  },
};
