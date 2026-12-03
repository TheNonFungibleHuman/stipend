import { readDocument, writeDocument } from './persist';

/**
 * The last thing an agent bought, kept where any instance can read it.
 *
 * The tools chain: buy_signals → buy_notes → buy_brief, where each step uses the
 * previous output so the agent does not pay to fetch the same threads twice. That
 * worked while the chain ran in one process. A serverless deployment spreads the
 * calls across instances, so buy_notes could land somewhere that had never seen
 * the signals, and the summariser quietly fetched a second time — a paid promise
 * ("uses the threads already bought") that was no longer true.
 *
 * This store is the fallback behind the in-process map. Small, bounded, and cheap:
 * one read when the in-process map misses, one write after a purchase.
 */
export interface SessionStore {
  get(agentId: string, kind: 'signals' | 'notes'): Promise<unknown | null>;
  set(agentId: string, kind: 'signals' | 'notes', value: unknown): Promise<void>;
}

interface SessionEntry {
  at: string;
  value: unknown;
}

type SessionDocument = Record<string, Partial<Record<'signals' | 'notes', SessionEntry>>>;

const DOCUMENT = 'mcp-session';
const TTL_MS = 60 * 60 * 1000;
const MAX_AGENTS = 50;

const fresh = (entry: SessionEntry | undefined): SessionEntry | undefined =>
  entry && Date.parse(entry.at) > Date.now() - TTL_MS ? entry : undefined;

export const storeSession: SessionStore = {
  async get(agentId, kind) {
    const doc = await readDocument<SessionDocument>(DOCUMENT, {});
    const entry = fresh(doc?.[agentId]?.[kind]);
    return entry ? entry.value : null;
  },

  async set(agentId, kind, value) {
    const doc = await readDocument<SessionDocument>(DOCUMENT, {});
    const next: SessionDocument = {};
    // Drop stale agents first so the document stays small.
    for (const [id, entry] of Object.entries(doc ?? {})) {
      if ([entry.signals, entry.notes].some((row) => fresh(row))) next[id] = entry;
    }
    next[agentId] = { ...(next[agentId] ?? {}), [kind]: { at: new Date().toISOString(), value } };
    const ids = Object.keys(next);
    for (const stale of ids.slice(0, Math.max(0, ids.length - MAX_AGENTS))) delete next[stale];
    await writeDocument(DOCUMENT, next);
  },
};
