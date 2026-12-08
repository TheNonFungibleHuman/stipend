import { randomBytes, randomUUID } from 'node:crypto';
import { Keypair, PublicKey } from '@solana/web3.js';
import bs58 from 'bs58';
import { DEFAULT_POLICY, type Policy } from './config';
import { readDocument, writeDocument } from './persist';
import { privyConfigured, verifyPrivyRequest } from './privy';

/**
 * Agents are first-class records tied to a user identity (`ownerUserId`, a Privy
 * DID). Creating one generates a fresh Solana keypair, its own spending policy,
 * its own machine-to-machine API token (`stp_...`), and its own ledger.
 */
export interface AgentRecord {
  id: string;
  name: string;
  /** Privy DID (`did:privy:...`) of the user who owns this agent. Absent on demo agents. */
  ownerUserId?: string;
  /** Base58 secret key. Server-side only — never sent to the browser. */
  secret: string;
  /** Bearer token the agent presents over MCP or HTTP when paying for tools. */
  token: string;
  policy: Policy;
  createdAt: string;
  demo?: boolean;
  /** True once the one-time devnet starter grant (25 dUSD) has been minted. */
  initialFunded?: boolean;
}

export interface PublicAgent {
  id: string;
  name: string;
  ownerUserId?: string;
  address: string;
  token: string;
  policy: Policy;
  createdAt: string;
  demo: boolean;
  /** Filled in by the route when devnet is up. */
  tokensRaw?: number;
}

const globalForAgents = globalThis as unknown as {
  __stipendAgents?: AgentRecord[];
  __stipendAgentsLock?: Promise<unknown>;
};

async function readAgents(): Promise<AgentRecord[]> {
  const stored = await readDocument<{ agents?: AgentRecord[] }>('agents', {});
  return Array.isArray(stored.agents) ? stored.agents : [];
}

export async function allAgents(): Promise<AgentRecord[]> {
  if (!globalForAgents.__stipendAgents) {
    globalForAgents.__stipendAgents = await readAgents();
  }
  return globalForAgents.__stipendAgents;
}

/** Drops the process cache and re-reads, so a write from another instance shows up. */
export async function refreshAgents(): Promise<AgentRecord[]> {
  globalForAgents.__stipendAgents = await readAgents();
  return globalForAgents.__stipendAgents;
}

export function keypairFor(record: AgentRecord): Keypair {
  return Keypair.fromSecretKey(bs58.decode(record.secret));
}

export function addressOf(record: AgentRecord): string {
  return keypairFor(record).publicKey.toBase58();
}

export function toPublic(record: AgentRecord, tokensRaw?: number): PublicAgent {
  return {
    id: record.id,
    name: record.name,
    ownerUserId: record.ownerUserId,
    address: addressOf(record),
    token: record.token,
    policy: record.policy,
    createdAt: record.createdAt,
    demo: record.demo === true,
    tokensRaw,
  };
}

/** An agent without its MCP key. Safe for list or read endpoints. */
export type RedactedAgent = Omit<PublicAgent, 'token'>;

export function toPublicRedacted(record: AgentRecord, tokensRaw?: number): RedactedAgent {
  const { token, ...safe } = toPublic(record, tokensRaw);
  void token;
  return safe;
}

/** Serialised so two tabs cannot create two demo agents at once. */
async function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const previous = globalForAgents.__stipendAgentsLock ?? Promise.resolve();
  const next = previous.then(fn, fn);
  globalForAgents.__stipendAgentsLock = next.catch(() => undefined);
  return next;
}

export async function getAgent(id: string): Promise<AgentRecord | undefined> {
  const found = (await allAgents()).find((agent) => agent.id === id);
  if (found) return found;
  return (await refreshAgents()).find((agent) => agent.id === id);
}

/**
 * Legacy personal agents created before user auth existed have no `ownerUserId`.
 * Claim them for the signed-in user on first load so existing agents keep showing.
 */
export async function claimUnownedAgents(userId: string): Promise<AgentRecord[]> {
  return withLock(async () => {
    const agents = await allAgents();
    let changed = false;
    const updated = agents.map((agent) => {
      if (!agent.demo && !agent.ownerUserId) {
        changed = true;
        return { ...agent, ownerUserId: userId };
      }
      return agent;
    });
    if (changed) {
      await writeDocument('agents', { agents: updated });
      globalForAgents.__stipendAgents = updated;
    }
    return updated;
  });
}

/** Returns all agents owned by `userId` plus the shared demo sandbox agent. */
export async function agentsForUser(userId: string): Promise<AgentRecord[]> {
  const agents = await claimUnownedAgents(userId);
  const owned = agents.filter((agent) => !agent.demo && agent.ownerUserId === userId);
  const demo = agents.find((agent) => agent.demo) ?? (await ensureDemoAgent());
  return [...owned, demo];
}

export async function createAgent(input: {
  name: string;
  ownerUserId?: string;
  policy?: Partial<Policy>;
  demo?: boolean;
}): Promise<AgentRecord> {
  return withLock(async () => {
    const agents = await allAgents();
    const record: AgentRecord = {
      id: randomUUID().slice(0, 8),
      name: input.name.trim().slice(0, 40) || 'Untitled agent',
      ownerUserId: input.ownerUserId,
      secret: bs58.encode(Keypair.generate().secretKey),
      token: `stp_${randomBytes(18).toString('base64url')}`,
      policy: {
        perCallCap: input.policy?.perCallCap ?? DEFAULT_POLICY.perCallCap,
        dailyCap: input.policy?.dailyCap ?? DEFAULT_POLICY.dailyCap,
        allowlist: input.policy?.allowlist ?? [...DEFAULT_POLICY.allowlist],
      },
      createdAt: new Date().toISOString(),
      demo: input.demo,
    };
    await writeDocument('agents', { agents: [...agents, record] });
    globalForAgents.__stipendAgents = [...agents, record];
    return record;
  });
}


export async function markInitialFunded(id: string): Promise<void> {
  return withLock(async () => {
    const agents = await allAgents();
    const index = agents.findIndex((agent) => agent.id === id);
    if (index === -1 || agents[index]!.initialFunded) return;
    agents[index] = { ...agents[index]!, initialFunded: true };
    await writeDocument('agents', { agents: [...agents] });
    globalForAgents.__stipendAgents = [...agents];
  });
}

export async function setPolicy(id: string, patch: Partial<Policy>): Promise<Policy | null> {
  return withLock(async () => {
    const agents = await allAgents();
    const index = agents.findIndex((agent) => agent.id === id);
    if (index === -1) return null;
    const next: Policy = {
      perCallCap: patch.perCallCap ?? agents[index].policy.perCallCap,
      dailyCap: patch.dailyCap ?? agents[index].policy.dailyCap,
      allowlist: patch.allowlist ?? agents[index].policy.allowlist,
    };
    agents[index] = { ...agents[index], policy: next };
    await writeDocument('agents', { agents: [...agents] });
    return next;
  });
}

/** The demo agent exists so a visitor can see the machine work immediately after signing in. */
export async function ensureDemoAgent(): Promise<AgentRecord> {
  const agents = await allAgents();
  const existing = agents.find((agent) => agent.demo);
  if (existing) return existing;
  return createAgent({ name: 'Atlas (demo)', demo: true });
}

export async function pickAgent(id?: string | null): Promise<AgentRecord> {
  if (id) {
    const found = await getAgent(id);
    if (found) return found;
  }
  const agents = await allAgents();
  return agents.find((agent) => agent.demo) ?? (await ensureDemoAgent());
}

export function publicKeyOf(record: AgentRecord): PublicKey {
  return keypairFor(record).publicKey;
}

/** The vendor/MCP side resolves a caller from the Bearer token the agent presents. */
export async function agentByToken(token: string): Promise<AgentRecord | undefined> {
  if (!/^stp_[A-Za-z0-9_-]{20,}$/.test(token) || token.startsWith('stp_view_')) return undefined;
  const found = (await allAgents()).find((agent) => agent.token === token);
  if (found) return found;
  return (await refreshAgents()).find((agent) => agent.token === token);
}

/**
 * Only the authenticated owner (via Privy session) or the agent's own MCP token
 * may mutate an agent. The demo agent is mutable by any authenticated user.
 */
export async function canMutate(request: Request, agentId: string): Promise<boolean> {
  const target = await getAgent(agentId);
  if (!target) return false;

  const auth = await verifyPrivyRequest(request);
  if (auth) {
    if (target.demo) return true;
    if (!target.ownerUserId || target.ownerUserId === auth.userId) return true;
    return false;
  }

  const token = request.headers.get('x-agent-token');
  if (token) {
    const owner = await agentByToken(token);
    return Boolean(owner && owner.id === agentId);
  }

  return !privyConfigured() && target.demo === true;
}
