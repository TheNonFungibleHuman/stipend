import { randomInt } from 'node:crypto';
import { readDocument, writeDocument } from './persist';

const PAIRING_TTL_MS = 10 * 60 * 1000; // 10 minutes
const PRUNE_AGE_MS = 60 * 60 * 1000; // 1 hour

export type PairingStatus = 'pending' | 'approved' | 'consumed' | 'expired';

export interface PairingRecord {
  code: string;
  status: PairingStatus;
  createdAt: string;
  expiresAt: string;
  approvedAt?: string;
  approvedBy?: string;
  agentId?: string;
  agentName?: string;
  /** Stored only while status === 'approved'; wiped immediately on consume. */
  agentToken?: string;
}

const globalForPairings = globalThis as unknown as {
  __stipendPairingsLock?: Promise<unknown>;
};

async function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const previous = globalForPairings.__stipendPairingsLock ?? Promise.resolve();
  const next = previous.then(fn, fn);
  globalForPairings.__stipendPairingsLock = next.catch(() => undefined);
  return next;
}

export function normalizePairingCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (/^\d{4}$/.test(cleaned)) return `STP-${cleaned}`;
  if (/^STP\d{4}$/.test(cleaned)) return `STP-${cleaned.slice(3)}`;
  return cleaned;
}

async function readPairings(): Promise<PairingRecord[]> {
  const doc = await readDocument<{ pairings?: PairingRecord[] }>('pairings', {});
  return Array.isArray(doc.pairings) ? doc.pairings : [];
}

function pruneAndExpire(records: PairingRecord[], nowMs: number): PairingRecord[] {
  const kept: PairingRecord[] = [];
  for (const record of records) {
    const createdMs = Date.parse(record.createdAt);
    if (Number.isFinite(createdMs) && nowMs - createdMs > PRUNE_AGE_MS) continue;
    const expiresMs = Date.parse(record.expiresAt);
    if (record.status === 'pending' && Number.isFinite(expiresMs) && nowMs > expiresMs) {
      kept.push({ ...record, status: 'expired', agentToken: undefined });
    } else {
      kept.push(record);
    }
  }
  return kept;
}

export async function createPairing(): Promise<PairingRecord> {
  return withLock(async () => {
    const nowMs = Date.now();
    const existing = pruneAndExpire(await readPairings(), nowMs);
    const activeCodes = new Set(existing.map((item) => item.code));

    let code = `STP-${randomInt(1000, 10000)}`;
    for (let attempt = 0; attempt < 20 && activeCodes.has(code); attempt += 1) {
      code = `STP-${randomInt(1000, 10000)}`;
    }

    const record: PairingRecord = {
      code,
      status: 'pending',
      createdAt: new Date(nowMs).toISOString(),
      expiresAt: new Date(nowMs + PAIRING_TTL_MS).toISOString(),
    };
    await writeDocument('pairings', { pairings: [...existing, record] });
    return record;
  });
}

export async function getPairing(rawCode: string): Promise<PairingRecord | undefined> {
  const code = normalizePairingCode(rawCode);
  if (!code) return undefined;
  const records = pruneAndExpire(await readPairings(), Date.now());
  return records.find((item) => item.code === code);
}

export async function approvePairing(
  rawCode: string,
  input: { userId: string; agentId: string; agentName: string; agentToken: string },
): Promise<{ ok: true; record: PairingRecord } | { ok: false; error: string; status: number }> {
  return withLock(async () => {
    const code = normalizePairingCode(rawCode);
    const nowMs = Date.now();
    const records = pruneAndExpire(await readPairings(), nowMs);
    const index = records.findIndex((item) => item.code === code);
    if (index === -1) {
      return { ok: false, error: 'Pairing PIN not found. Ask your agent for a new code.', status: 404 };
    }
    const current = records[index]!;
    if (current.status === 'expired') {
      return { ok: false, error: 'This pairing PIN has expired. Ask your agent for a new code.', status: 410 };
    }
    if (current.status === 'consumed') {
      return { ok: false, error: 'This pairing PIN has already been used.', status: 409 };
    }

    const updated: PairingRecord = {
      ...current,
      status: 'approved',
      approvedAt: new Date(nowMs).toISOString(),
      approvedBy: input.userId,
      agentId: input.agentId,
      agentName: input.agentName,
      agentToken: input.agentToken,
    };
    records[index] = updated;
    await writeDocument('pairings', { pairings: records });
    return { ok: true, record: updated };
  });
}

export async function consumePairing(rawCode: string): Promise<{
  status: 'pending' | 'approved' | 'consumed' | 'expired' | 'not_found';
  code: string;
  expiresAt?: string;
  agentId?: string;
  agentName?: string;
  agentToken?: string;
}> {
  return withLock(async () => {
    const code = normalizePairingCode(rawCode);
    const nowMs = Date.now();
    const records = pruneAndExpire(await readPairings(), nowMs);
    const index = records.findIndex((item) => item.code === code);
    if (index === -1) return { status: 'not_found', code };

    const current = records[index]!;
    if (current.status === 'pending') {
      return { status: 'pending', code, expiresAt: current.expiresAt };
    }
    if (current.status === 'expired') {
      return { status: 'expired', code };
    }
    if (current.status === 'consumed') {
      return { status: 'consumed', code, agentId: current.agentId, agentName: current.agentName };
    }

    // Status is 'approved': hand out the token once, then wipe it from storage.
    const token = current.agentToken;
    records[index] = {
      ...current,
      status: 'consumed',
      agentToken: undefined,
    };
    await writeDocument('pairings', { pairings: records });

    return {
      status: 'approved',
      code,
      agentId: current.agentId,
      agentName: current.agentName,
      agentToken: token,
    };
  });
}
