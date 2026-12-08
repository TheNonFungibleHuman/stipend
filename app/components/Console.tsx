'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Compass, House, Play, PlugsConnected, Plus, Receipt, SignOut, SlidersHorizontal } from '@phosphor-icons/react';
import { ConsoleTour, type TourStep } from './ConsoleTour';
import { AgentPanel } from './AgentPanel';
import { BrandMark } from './BrandMark';
import { StartPanel } from './StartPanel';
import { FundingGate } from './FundingGate';
import { LedgerTable } from './LedgerTable';
import { LimitsEditor } from './LimitsEditor';
import { useAuth, userDisplayLabel } from './Providers';
import { RunsTable } from './RunsTable';
import { RunSteps } from './RunSteps';
import { StatusStrip } from './StatusStrip';
import { ThemeToggle } from './ThemeToggle';
import type { Run, StateResponse } from '../types';
import { shortAddress, usd } from '../types';

const DEFAULT_GOAL =
  'Should we launch usage-based pricing for our AI observability product, and at what price?';

const TEST_PRICE = 40_000; // $0.04

type CheckKind = 'checking' | 'allow' | 'refused' | 'limit' | 'duplicate' | 'error';

interface PolicyCheckResult {
  allowed: boolean;
  code: string | null;
  reason: string | null;
  price: number;
  spentToday: number;
  balance: number;
  policy?: { perCallCap: number; dailyCap: number; allowlist: string[] };
}

interface TestCheck {
  kind: CheckKind;
  price: number;
  ref: string;
  originalRef?: string;
  result?: PolicyCheckResult;
  message?: string;
  at: string;
}

const SECTIONS = [
  { id: 'overview', label: 'Overview', icon: House },
  { id: 'playground', label: 'Playground', icon: Play },
  { id: 'limits', label: 'Limits', icon: SlidersHorizontal },
  { id: 'connect', label: 'Connect', icon: PlugsConnected },
  { id: 'ledger', label: 'Ledger', icon: Receipt },
] as const;

type SectionId = (typeof SECTIONS)[number]['id'];
const TOUR_STORAGE_KEY = 'stipend-console-tour-v1';

/** A stable, human-readable id for a policy check, so a retry can name the first. */
function checkRef(price: number, at: string): string {
  const source = `${price}:${at}`;
  let hash = 2166136261;
  for (let index = 0; index < source.length; index += 1) {
    hash ^= source.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `chk_${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export default function Console({
  initialAgentId,
}: {
  initialAgentId?: string;
}) {
  const auth = useAuth();
  const [data, setData] = useState<StateResponse | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [goal, setGoal] = useState(DEFAULT_GOAL);
  const [agentId, setAgentId] = useState<string | undefined>(initialAgentId);
  const [busy, setBusy] = useState<null | 'normal' | 'rogue'>(null);
  const [connError, setConnError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [bootStage, setBootStage] = useState<'connecting' | 'slow' | 'failed'>('connecting');
  const [section, setSection] = useState<SectionId>('overview');
  const [tourOpen, setTourOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [paused, setPaused] = useState(false);
  const [check, setCheck] = useState<TestCheck | null>(null);

  const failures = useRef(0);
  const inFlight = useRef(false);
  const pendingRefresh = useRef(false);
  const activeId = useRef<string | undefined>(initialAgentId);
  const lastCheck = useRef<{ price: number; ref: string; at: string } | null>(null);
  const promptedLogin = useRef(false);
  activeId.current = agentId;

  // Automatically pop the Privy sign-in/sign-up modal when an unauthenticated visitor lands on /app.
  useEffect(() => {
    if (!auth.enabled || !auth.ready) return;
    if (!auth.authenticated && !promptedLogin.current) {
      promptedLogin.current = true;
      auth.login();
    }
    if (auth.authenticated) {
      promptedLogin.current = false;
    }
  }, [auth]);

  useEffect(() => {
    if (!data) return;
    try {
      if (!localStorage.getItem(TOUR_STORAGE_KEY)) {
        const timer = window.setTimeout(() => setTourOpen(true), 600);
        return () => window.clearTimeout(timer);
      }
    } catch {}
  }, [data]);

  const closeTour = useCallback(() => {
    setTourOpen(false);
    try { localStorage.setItem(TOUR_STORAGE_KEY, 'done'); } catch {}
  }, []);

  const authHeaders = useCallback(
    async (extra: Record<string, string> = {}): Promise<Record<string, string>> => {
      const headers: Record<string, string> = { ...extra };
      if (auth.enabled && auth.authenticated) {
        const accessToken = await auth.getAccessToken();
        if (accessToken) {
          headers.Authorization = `Bearer ${accessToken}`;
        }
      }
      return headers;
    },
    [auth],
  );

  const loadState = useCallback(
    async (refresh = false) => {
      if (auth.enabled && (!auth.ready || !auth.authenticated)) return;
      if (inFlight.current) {
        if (refresh) pendingRefresh.current = true;
        return;
      }
      inFlight.current = true;
      try {
        const query = new URLSearchParams();
        if (refresh) query.set('refresh', '1');
        if (activeId.current) query.set('agent', activeId.current);
        const headers = await authHeaders();
        const response = await fetch(`/api/state?${query.toString()}`, {
          cache: 'no-store',
          headers,
          signal: AbortSignal.timeout(12_000),
        });
        if (response.status === 401) {
          setData(null);
          return;
        }
        if (!response.ok) throw new Error(`the server answered ${response.status}`);
        const json = (await response.json()) as StateResponse;
        failures.current = 0;
        setConnError(null);
        setBootStage('connecting');
        setData(json);
        if (json.activeAgentId && json.activeAgentId !== activeId.current) {
          activeId.current = json.activeAgentId;
          setAgentId(json.activeAgentId);
        }
        if (json.error) setActionError(json.error);
      } catch (error) {
        failures.current += 1;
        const reason = error instanceof Error ? error.message : 'unknown error';
        if (failures.current >= 2) {
          setBootStage('failed');
          setConnError(reason);
        } else {
          setBootStage('slow');
        }
      } finally {
        inFlight.current = false;
        if (pendingRefresh.current) {
          pendingRefresh.current = false;
          void loadState(true);
        }
      }
    },
    [auth.enabled, auth.ready, auth.authenticated, authHeaders],
  );

  useEffect(() => {
    if (auth.enabled && (!auth.ready || !auth.authenticated)) return;
    void loadState();
    const timer = setInterval(() => void loadState(), 6000);
    return () => clearInterval(timer);
  }, [auth.enabled, auth.ready, auth.authenticated, loadState]);

  useEffect(() => {
    if (!run || run.status !== 'running') return;
    const id = run.id;
    const timer = setInterval(async () => {
      try {
        const response = await fetch(`/api/run/${id}`, { cache: 'no-store' });
        if (!response.ok) return;
        const json = (await response.json()) as { run: Run };
        setRun(json.run);
        if (json.run.status !== 'running') void loadState(true);
      } catch {
        /* a dropped poll is not worth surfacing */
      }
    }, 450);
    return () => clearInterval(timer);
  }, [run?.id, run?.status, loadState]);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await auth.logout();
      setData(null);
      setRun(null);
      setAgentId(undefined);
      activeId.current = undefined;
      promptedLogin.current = true;
    } finally {
      setSigningOut(false);
    }
  };

  const startRun = async (mode: 'normal' | 'rogue') => {
    if (paused) return;
    lastCheck.current = null;
    setCheck(null);
    setBusy(mode);
    setActionError(null);

    const runId = (
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : String(Date.now())
    ).slice(0, 8);

    setRun({
      id: runId,
      agentId: agentId ?? '',
      agentName: active?.name ?? '',
      goal,
      mode,
      status: 'running',
      startedAt: new Date().toISOString(),
      policy: policy ?? { perCallCap: 0, dailyCap: 0, allowlist: [] },
      engine: data?.llm?.label ?? '',
      steps: [],
      spend: 0,
      refused: 0,
    } as Run);

    const readRun = async (): Promise<Run | null> => {
      try {
        const response = await fetch(`/api/run/${runId}`, {
          cache: 'no-store',
          signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) return null;
        const json = (await response.json()) as { run?: Run };
        return json.run ?? null;
      } catch {
        return null;
      }
    };

    let settled = false;
    const poller = (async () => {
      for (let attempt = 0; attempt < 150 && !settled; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 600));
        if (settled) break;
        const live = await readRun();
        if (live) setRun(live);
      }
    })();

    try {
      const headers = await authHeaders({ 'Content-Type': 'application/json' });
      const response = await fetch('/api/run', {
        method: 'POST',
        headers,
        body: JSON.stringify({ goal, mode, agentId, runId }),
      });

      if (!response.ok) {
        const json = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(json.error ?? `run rejected (${response.status})`);
      }
      const body = await response.text();
      let streamed: Run | null = null;
      for (const line of body.split('\n')) {
        if (!line.trim()) continue;
        try {
          const event = JSON.parse(line) as { run?: Run };
          if (event.run) streamed = event.run;
        } catch {
          /* not an event line */
        }
      }
      if (streamed) setRun(streamed);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'run did not start';
      setActionError(message);
      setRun((current) =>
        current && current.status === 'running'
          ? { ...current, status: 'error', error: message, endedAt: new Date().toISOString() }
          : current,
      );
    } finally {
      settled = true;
      await poller;
      const final = await readRun();
      if (final) setRun(final);
      setBusy(null);
      void loadState(true);
    }
  };

  /** A real policy check, executed against the agent's current caps. */
  const sendTest402 = async () => {
    if (check?.kind === 'checking') return;
    const at = new Date().toISOString();
    const previous = lastCheck.current;
    const duplicate = Boolean(previous && previous.price === TEST_PRICE);
    const ref = checkRef(TEST_PRICE, at);
    setCheck({
      kind: 'checking',
      price: TEST_PRICE,
      ref,
      originalRef: duplicate ? previous?.ref : undefined,
      at,
    });

    try {
      const response = await fetch(`/api/policy/check?price=${TEST_PRICE}`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      });
      const json = (await response.json()) as PolicyCheckResult & { error?: string };
      if (!response.ok) throw new Error(json.error ?? `policy check failed (${response.status})`);
      const kind: CheckKind = duplicate
        ? 'duplicate'
        : json.allowed
          ? 'allow'
          : json.code === 'daily'
            ? 'limit'
            : 'refused';
      setCheck({
        kind,
        price: TEST_PRICE,
        ref,
        originalRef: duplicate ? previous?.ref : undefined,
        result: json,
        at,
      });
      if (!duplicate) lastCheck.current = { price: TEST_PRICE, ref, at };
    } catch (cause) {
      setCheck({
        kind: 'error',
        price: TEST_PRICE,
        ref,
        at,
        message: cause instanceof Error ? cause.message : 'policy check failed',
      });
    }
  };

  const applyAllowlist = async (allowlist: string[]): Promise<boolean> => {
    if (!agentId) return false;
    try {
      const headers = await authHeaders({ 'Content-Type': 'application/json' });
      const response = await fetch(`/api/agents/${agentId}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ allowlist }),
      });
      if (!response.ok) {
        const json = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(json.error ?? `could not save the payee list (${response.status})`);
      }
      lastCheck.current = null;
      setCheck(null);
      await loadState(true);
      return true;
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'could not save the payee list');
      return false;
    }
  };

  const applyPolicy = async (patch: { perCallCap?: number; dailyCap?: number }): Promise<boolean> => {
    if (!agentId) return false;
    try {
      const headers = await authHeaders({ 'Content-Type': 'application/json' });
      const response = await fetch(`/api/agents/${agentId}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(patch),
      });
      if (!response.ok) {
        const json = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(json.error ?? `policy update failed (${response.status})`);
      }
      lastCheck.current = null;
      setCheck(null);
      await loadState(true);
      return true;
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'policy update failed');
      return false;
    }
  };

  const fundAgent = async () => {
    if (!agentId) return;
    setActionError(null);
    try {
      const headers = await authHeaders();
      const response = await fetch(`/api/agents/${agentId}/fund`, {
        method: 'POST',
        headers,
      });
      const json = (await response.json()) as { error?: string };
      if (json.error) throw new Error(json.error);
      await loadState(true);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'top-up failed');
    }
  };

  const deleteActiveAgent = async () => {
    if (!active || active.demo) return;
    setActionError(null);
    try {
      const headers = await authHeaders();
      const response = await fetch(`/api/agents/${active.id}`, {
        method: 'DELETE',
        headers,
      });
      if (!response.ok) {
        const json = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(json.error ?? `could not delete agent (${response.status})`);
      }
      setAgentId(undefined);
      activeId.current = undefined;
      await loadState(true);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'could not delete agent');
    }
  };

  const switchAgent = (id: string) => {
    setAgentId(id);
    activeId.current = id;
    setRun(null);
    setCheck(null);
    lastCheck.current = null;
    void loadState(true);
  };

  // Sign-in gate when Privy is active and user is not yet signed in.
  if (auth.enabled && (!auth.ready || !auth.authenticated)) {
    return (
      <div className="cx-shell">
        <header className="cx-topbar">
          <div className="cx-topbar-inner">
            <Link className="cx-brand" href="/" aria-label="Stipend home">
              <BrandMark size={22} />
              <span className="cx-brand-name">Stipend</span>
            </Link>
            <div className="cx-topbar-right">
              <span className="cx-network">
                <span className="cx-network-dot" aria-hidden="true" />
                devnet
              </span>
              <ThemeToggle className="theme-toggle--surface" />
              <Link className="cx-top-link" href="/">
                Back to home
              </Link>
            </div>
          </div>
        </header>
        <main className="cx-boot cx-auth-gate">
          {!auth.ready ? (
            <span className="cx-boot-status">
              <span className="cx-boot-pulse" aria-hidden="true" />
              Checking your session
            </span>
          ) : (
            <div className="cx-auth-card">
              <div className="cx-auth-eyebrow">
                <BrandMark size={16} />
                <span>Stipend Console</span>
              </div>
              <h1 className="cx-auth-title">Sign in to your console</h1>
              <p className="cx-auth-sub">
                Every agent allowance, spending cap, and receipt is tied to your account. Sign in or
                create an account to view your agents.
              </p>
              <div className="cx-actions cx-auth-actions">
                <button
                  type="button"
                  className="cx-btn cx-btn--primary"
                  onClick={() => auth.login()}
                >
                  Sign in / Sign up
                </button>
                <Link className="cx-btn cx-btn--ghost" href="/">
                  Back to home
                </Link>
              </div>
            </div>
          )}
        </main>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="cx-shell">
        <header className="cx-topbar">
          <div className="cx-topbar-inner">
            <Link className="cx-brand" href="/" aria-label="Stipend home">
              <BrandMark size={22} />
              <span className="cx-brand-name">Stipend</span>
            </Link>
            <div className="cx-topbar-right">
              <span className="cx-network">
                <span className="cx-network-dot" aria-hidden="true" />
                devnet
              </span>
              <ThemeToggle className="theme-toggle--surface" />
              {auth.enabled && auth.authenticated && (
                <button
                  type="button"
                  className="cx-top-link"
                  onClick={() => void handleSignOut()}
                  disabled={signingOut}
                >
                  {signingOut ? 'Signing out…' : 'Sign out'}
                </button>
              )}
            </div>
          </div>
        </header>
        <main className="cx-boot">
          <h1 className="cx-sr-only">Stipend Agent Console</h1>
          {bootStage === 'failed' ? (
            <>
              <p className="cx-boot-title">Could not reach Solana</p>
              <p className="cx-boot-reason">{connError}</p>
              <button
                type="button"
                className="cx-btn cx-btn--primary"
                onClick={() => void loadState(true)}
              >
                Retry
              </button>
            </>
          ) : (
            <>
              <span className="cx-boot-status">
                <span className="cx-boot-pulse" aria-hidden="true" />
                {bootStage === 'slow' ? 'Devnet is slow — still connecting' : 'Connecting to devnet'}
              </span>
              <div className="cx-boot-shell" aria-hidden="true">
                <div className="cx-skel-row">
                  <span className="cx-skel cx-skel--wide" />
                  <span className="cx-skel cx-skel--short" />
                </div>
                <div className="cx-skel-row">
                  <span className="cx-skel cx-skel--wide" />
                  <span className="cx-skel cx-skel--short" />
                </div>
              </div>
            </>
          )}
        </main>
      </div>
    );
  }

  if (data.needsFunding) {
    return (
      <FundingGate
        address={data.treasuryAddress ?? ''}
        faucetUrl={data.faucetUrl ?? 'https://faucet.solana.com'}
        message={data.message}
        onCheck={() => void loadState(true)}
      />
    );
  }

  const snapshot = data.snapshot;
  const policy = data.policy ?? snapshot?.policy;
  const ledger = data.ledger ?? [];
  const agents = data.agents ?? [];
  const active =
    agents.find((agent) => agent.id === (agentId ?? data.activeAgentId)) ??
    agents.find((agent) => agent.id === snapshot?.agent.id);
  const running = run?.status === 'running';
  const isDemo = active?.demo === true;
  const dailyCap = policy?.dailyCap ?? 0;
  const atLimit = dailyCap > 0 && (data.spentToday ?? 0) >= dailyCap;
  const walletBalance = snapshot?.agent.tokensRaw ?? active?.tokensRaw ?? 0;
  const accountLabel = userDisplayLabel(auth.user);
  const baseUrl =
    typeof window === 'undefined'
      ? process.env.NEXT_PUBLIC_APP_URL ?? 'https://stipend-delta.vercel.app'
      : window.location.origin;

  const onSectionKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    const keys = ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const index = SECTIONS.findIndex((item) => item.id === section);
    let nextIndex: number;
    if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = SECTIONS.length - 1;
    else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (index + 1) % SECTIONS.length;
    else nextIndex = (index - 1 + SECTIONS.length) % SECTIONS.length;
    const next = SECTIONS[nextIndex].id;
    setSection(next);
    document.getElementById(`cx-nav-${next}`)?.focus();
  };

  const tourSteps: TourStep[] = [
    {
      id: 'balance',
      target: '[data-tour="overview-balance"]',
      title: 'Your daily allowance',
      body: 'Track what your agent spent today, how much budget is left, and its wallet balance in one scan.',
      onEnter: () => setSection('overview'),
    },
    {
      id: 'pause',
      target: '[data-tour="pause-control"]',
      title: 'Instant kill switch',
      body: 'Freeze spending in one click anytime without touching your caps or ledger history.',
      onEnter: () => setSection('overview'),
    },
    {
      id: 'playground',
      target: '[data-tour="nav-playground"]',
      title: 'Test calls safely',
      body: 'Run a demo task, trigger a blocked overspend, or test a duplicate call before connecting a real agent.',
      onEnter: () => setSection('playground'),
    },
    {
      id: 'connect',
      target: '[data-tour="nav-connect"]',
      title: 'Connect via MCP',
      body: 'Grab your MCP server config (URL + Bearer token) for any AI agent harness — Claude Code, Cursor, Antigravity, OpenCode, or DeepSeek Harness.',
      onEnter: () => setSection('connect'),
    },
    {
      id: 'ledger',
      target: '[data-tour="nav-ledger"]',
      title: 'Every receipt, logged',
      body: 'Inspect every settled purchase and blocked call with exact amounts, settlement times, and on-chain links.',
      onEnter: () => setSection('ledger'),
    },
  ];

  const checkBadge = (kind: CheckKind): { label: string; className: string } => {
    switch (kind) {
      case 'allow':
        return { label: 'ALLOW', className: 'cx-badge--allow' };
      case 'refused':
        return { label: 'REFUSED · PRE-SIGNATURE', className: 'cx-badge--refused' };
      case 'limit':
        return { label: 'AT-LIMIT', className: 'cx-badge--refused' };
      case 'duplicate':
        return { label: 'DUPLICATE · SKIPPED', className: 'cx-badge--duplicate' };
      case 'error':
        return { label: 'ERROR', className: 'cx-badge--error' };
      default:
        return { label: 'CHECKING', className: 'cx-badge--pending' };
    }
  };

  const recentLedger = ledger.slice(0, 5);
  const toggleQuickPause = async () => {
    if (!policy) return;
    if (paused) {
      await applyPolicy({ perCallCap: 1_000_000, dailyCap: policy.dailyCap });
      setPaused(false);
    } else {
      await applyPolicy({ perCallCap: 1_000, dailyCap: policy.dailyCap });
      setPaused(true);
    }
  };

  return (
    <div className="cx-app-frame">
      {/* Desktop Linear-style left sidebar */}
      <aside className="cx-sidebar" aria-label="Console navigation">
        <div className="cx-sidebar-top">
          <Link className="cx-brand" href="/" aria-label="Stipend home">
            <BrandMark size={20} />
            <span className="cx-brand-name">Stipend</span>
          </Link>

          {agents.length > 0 && (
            <label className="cx-sidebar-agent">
              <span className="cx-sr-only">Active agent</span>
              <select
                className="cx-select cx-select--full"
                value={active?.id ?? ''}
                onChange={(event) => switchAgent(event.target.value)}
              >
                {agents.map((agent) => (
                  <option key={agent.id} value={agent.id}>
                    {agent.name}
                    {agent.demo && !/demo/i.test(agent.name) ? ' (demo)' : ''}
                  </option>
                ))}
              </select>
            </label>
          )}

          <nav
            className="cx-sidebar-nav"
            role="tablist"
            aria-orientation="vertical"
            aria-label="Console sections"
            onKeyDown={onSectionKeyDown}
          >
            {SECTIONS.map((item) => {
              const Icon = item.icon;
              const isSelected = section === item.id;
              return (
                <button
                  key={item.id}
                  id={`cx-nav-${item.id}`}
                  data-tour={`nav-${item.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`cx-nav-item${isSelected ? ' is-active' : ''}`}
                  onClick={() => setSection(item.id)}
                >
                  <Icon size={16} weight="regular" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="cx-sidebar-foot">
          <Link className="cx-sidebar-action" href="/start">
            <Plus size={14} weight="regular" aria-hidden="true" />
            <span>New agent</span>
          </Link>
          <button
            type="button"
            className="cx-sidebar-action"
            onClick={() => setTourOpen(true)}
          >
            <Compass size={15} weight="regular" aria-hidden="true" />
            <span>Take a tour</span>
          </button>

          {auth.enabled && auth.authenticated && (
            <div className="cx-sidebar-account">
              {accountLabel && (
                <span className="cx-sidebar-user" title={accountLabel}>
                  {accountLabel}
                </span>
              )}
              <button
                type="button"
                className="cx-sidebar-action cx-sidebar-signout"
                onClick={() => void handleSignOut()}
                disabled={signingOut}
              >
                <SignOut size={15} weight="regular" aria-hidden="true" />
                <span>{signingOut ? 'Signing out…' : 'Sign out'}</span>
              </button>
            </div>
          )}

          <div className="cx-sidebar-meta">
            <span className="cx-network" title="Solana mainnet coming soon">
              <span className="cx-network-dot" aria-hidden="true" />
              {data.fixture ? 'sandbox' : 'devnet'}
            </span>
            <ThemeToggle className="theme-toggle--surface" />
          </div>
          <span className="cx-sidebar-roadmap">Mainnet coming soon</span>
        </div>
      </aside>

      {/* Mobile compact topbar + horizontal section strip (< 960px) */}
      <header className="cx-mobile-bar">
        <div className="cx-mobile-bar__top">
          <Link className="cx-brand" href="/" aria-label="Stipend home">
            <BrandMark size={20} />
            <span className="cx-brand-name">Stipend</span>
          </Link>
          <div className="cx-mobile-bar__right">
            {agents.length > 0 && (
              <select
                className="cx-select"
                aria-label="Active agent"
                value={active?.id ?? ''}
                onChange={(event) => switchAgent(event.target.value)}
              >
                {agents.map((agent) => (
                  <option key={agent.id} value={agent.id}>
                    {agent.name}
                  </option>
                ))}
              </select>
            )}
            <ThemeToggle className="theme-toggle--surface" />
            <Link className="cx-top-link cx-top-link--icon" href="/start" aria-label="New agent">
              <Plus size={15} weight="regular" />
            </Link>
            {auth.enabled && auth.authenticated && (
              <button
                type="button"
                className="cx-top-link cx-top-link--icon"
                onClick={() => void handleSignOut()}
                disabled={signingOut}
                aria-label="Sign out"
                title="Sign out"
              >
                <SignOut size={15} weight="regular" />
              </button>
            )}
          </div>
        </div>
        <div className="cx-mobile-tabs" role="tablist" aria-label="Console sections">
          {SECTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={section === item.id}
              className={`cx-mobile-tab${section === item.id ? ' is-active' : ''}`}
              onClick={() => setSection(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Calm single-purpose main canvas */}
      <main className="cx-canvas">
        <div className="cx-canvas-inner">
          <div className="cx-page-head">
            <div>
              <h1 className="cx-page-title">
                {SECTIONS.find((x) => x.id === section)?.label ?? 'Overview'}
              </h1>
              <p className="cx-page-sub">
                {section === 'overview' && 'Current allowance, quick controls, and latest receipts.'}
                {section === 'playground' && 'Test tool calls, refusals, and duplicate checks safely.'}
                {section === 'limits' && 'Per-call cap, daily budget, and instant spending pause.'}
                {section === 'connect' && 'MCP server config, API token, and allowed vendors.'}
                {section === 'ledger' && 'Every settled purchase and blocked call for this agent.'}
              </p>
            </div>
          </div>

          {(actionError || connError) && (
            <div className="cx-banner cx-banner--error" role="alert">
              <span className="cx-banner-text">{actionError ?? connError}</span>
              <button
                type="button"
                className="cx-btn cx-btn--ghost cx-btn--small"
                onClick={() => {
                  setActionError(null);
                  setConnError(null);
                  void loadState(true);
                }}
              >
                Retry
              </button>
            </div>
          )}

          {atLimit && (
            <div className="cx-banner cx-banner--limit" role="status">
              <span className="cx-banner-text">
                <span className="cx-badge cx-badge--refused">REFUSED · PRE-SIGNATURE</span> — Daily cap reached. New calls stop at $0.
              </span>
              <button type="button" className="cx-btn cx-btn--ghost cx-btn--small" onClick={() => setSection('limits')}>
                Adjust limits
              </button>
            </div>
          )}

          {walletBalance < 1_000_000 && (
            <div className="cx-banner" role="status">
              <span className="cx-banner-text">
                Devnet balance is below $1.00 ({usd(walletBalance)} remaining).
              </span>
              <button
                type="button"
                className="cx-btn cx-btn--ghost cx-btn--small"
                onClick={() => void fundAgent()}
                disabled={busy !== null}
              >
                Refill devnet allowance
              </button>
            </div>
          )}

          {/* 1. OVERVIEW */}
          {section === 'overview' && (
            <div className="cx-view-stack">
              <div data-tour="overview-balance">
                <StatusStrip
                  spentToday={data.spentToday ?? 0}
                  policy={policy}
                  agentTokens={walletBalance}
                  ledger={ledger}
                />
              </div>

              <div className="cx-quick-bar" data-tour="pause-control">
                <div className="cx-quick-bar__left">
                  <button
                    type="button"
                    className={`cx-btn ${paused ? 'cx-btn--primary' : 'cx-btn--ghost'}`}
                    onClick={() => void toggleQuickPause()}
                    disabled={running || busy !== null}
                  >
                    {paused ? 'Resume spending' : 'Pause spending'}
                  </button>

                </div>
                <div className="cx-quick-bar__right">
                  <button
                    type="button"
                    className="cx-link-btn"
                    onClick={() => setSection('playground')}
                  >
                    Test a call →
                  </button>
                  <button
                    type="button"
                    className="cx-link-btn"
                    onClick={() => setSection('connect')}
                  >
                    Connect MCP →
                  </button>
                </div>
              </div>

              <section className="cx-panel" aria-label="Recent activity">
                <div className="cx-panel-head">
                  <h2 className="cx-panel-title">Recent activity</h2>
                  <button
                    type="button"
                    className="cx-link-btn"
                    onClick={() => setSection('ledger')}
                  >
                    View all ({ledger.length}) →
                  </button>
                </div>
                {recentLedger.length === 0 ? (
                  <p className="cx-note">
                    No calls yet. Open <strong>Playground</strong> to run a test call, or connect this agent via MCP.
                  </p>
                ) : (
                  <div className="cx-recent-list">
                    {recentLedger.map((entry) => (
                      <div className="cx-recent-row" key={entry.id}>
                        <span className="cx-recent-service">
                          <span className="cx-recent-name">{entry.serviceName ?? entry.serviceId}</span>
                          <span className="cx-mono cx-recent-ep">{entry.serviceId}</span>
                        </span>
                        <span className="cx-num cx-recent-price">
                          {entry.decision === 'settled' ? `-${usd(entry.price)}` : usd(entry.price)}
                        </span>
                        <span
                          className={`cx-badge ${
                            entry.decision === 'settled' ? 'cx-badge--allow' : 'cx-badge--refused'
                          }`}
                        >
                          {entry.decision.toUpperCase()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* 2. PLAYGROUND */}
          {section === 'playground' && (
            <div className="cx-view-stack">
              {!isDemo && active && (
                <StartPanel
                  agent={active}
                  baseUrl={baseUrl}
                  balanceRaw={walletBalance}
                />
              )}

              {isDemo && (
                <section className="cx-panel" aria-labelledby="cx-job-title">
                  <div className="cx-panel-head">
                    <h2 className="cx-panel-title" id="cx-job-title">
                      Run a test task
                    </h2>
                    <span className="cx-panel-note">
                      {run ? `${run.mode} · ${run.status}` : atLimit ? 'daily cap reached' : 'ready'}
                    </span>
                  </div>

                  {paused && (
                    <div className="cx-banner" role="status">
                      <span className="cx-banner-text">
                        Spending is paused. Resume in Limits to run a task.
                      </span>
                      <button
                        type="button"
                        className="cx-btn cx-btn--ghost cx-btn--small"
                        onClick={() => setSection('limits')}
                      >
                        Adjust limits
                      </button>
                    </div>
                  )}

                  <label className="cx-field">
                    <span className="cx-label">Goal</span>
                    <textarea
                      className="cx-textarea"
                      value={goal}
                      rows={3}
                      onChange={(event) => setGoal(event.target.value)}
                      spellCheck={false}
                    />
                  </label>

                  <div className="cx-actions cx-actions--job">
                    <button
                      type="button"
                      className="cx-btn cx-btn--primary"
                      onClick={() => void startRun('normal')}
                      disabled={running || busy !== null || paused}
                    >
                      {busy === 'normal' || running ? 'Running…' : 'Run demo task'}
                    </button>
                    <button
                      type="button"
                      className="cx-btn cx-btn--ghost"
                      onClick={() => void startRun('rogue')}
                      disabled={running || busy !== null || paused}
                    >
                      Test refusal
                    </button>
                    <button
                      type="button"
                      className="cx-btn cx-btn--ghost"
                      onClick={() => void sendTest402()}
                      disabled={check?.kind === 'checking'}
                    >
                      {check?.kind === 'checking' ? 'Checking policy…' : 'Send test 402'}
                    </button>
                  </div>

                  <RunSteps
                    run={run}
                    onStart={!paused && !running ? () => void startRun('normal') : undefined}
                  />

                  {check && (
                    <div
                      className={`cx-trace cx-trace--${
                        check.kind === 'allow'
                          ? 'ok'
                          : check.kind === 'refused' || check.kind === 'limit' || check.kind === 'error'
                            ? 'refused'
                            : check.kind === 'duplicate'
                              ? 'duplicate'
                              : 'pending'
                      }`}
                      role="status"
                      aria-live="polite"
                    >
                      <div className="cx-trace-head">
                        <span className="cx-trace-key">HTTP 402 test</span>
                        <span className="cx-num">${(check.price / 1_000_000).toFixed(2)}</span>
                        <span className={`cx-badge ${checkBadge(check.kind).className}`}>
                          {checkBadge(check.kind).label}
                        </span>
                      </div>
                      <div className="cx-trace-row">
                        <span className="cx-trace-key">Decision</span>
                        <span>
                          {check.kind === 'allow'
                            ? 'Policy permits this purchase.'
                            : check.kind === 'duplicate'
                              ? 'Identical quote retried — skipped before charging twice.'
                              : check.kind === 'error'
                                ? (check.message ?? 'The policy check failed.')
                                : (check.result?.reason ?? 'The policy refused this purchase.')}
                        </span>
                      </div>
                      <div className="cx-trace-row">
                        <span className="cx-trace-key">Spent</span>
                        <span className="cx-num">0 lamports</span>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {isDemo && <RunsTable runs={data.runSummaries ?? []} />}
            </div>
          )}

          {/* 3. LIMITS */}
          {section === 'limits' && (
            <div className="cx-view-stack cx-view-stack--narrow">
              <section className="cx-panel" id="cx-panel-limits">
                <div className="cx-panel-head">
                  <h2 className="cx-panel-title">Spending limits</h2>
                  <span className="cx-panel-note">enforced before every charge</span>
                </div>
                <LimitsEditor
                  policy={policy}
                  agentId={agentId ?? active?.id}
                  onApply={applyPolicy}
                  busy={running}
                  onPauseChange={setPaused}
                />
              </section>
            </div>
          )}

          {/* 4. CONNECT */}
          {section === 'connect' && active && (
            <div className="cx-view-stack">
              <AgentPanel
                agent={active}
                snapshot={snapshot}
                baseUrl={baseUrl}
                onAllowlist={(list) => void applyAllowlist(list)}
                onDelete={!active.demo ? deleteActiveAgent : undefined}
              />
            </div>
          )}

          {/* 5. LEDGER */}
          {section === 'ledger' && (
            <div className="cx-view-stack">
              <LedgerTable
                ledger={ledger}
                onSendTest402={isDemo ? () => void sendTest402() : undefined}
                onAdjustLimits={() => setSection('limits')}
                mobileActive
              />
            </div>
          )}

          <footer className="cx-footer">
            <span>
              mint{' '}
              <a
                className="cx-mono"
                href={`https://explorer.solana.com/address/${snapshot?.mint}?cluster=devnet`}
                target="_blank"
                rel="noreferrer"
              >
                {shortAddress(snapshot?.mint ?? '', 6)}
              </a>{' '}
              · {snapshot?.rpcHost}
            </span>
            <span>
              treasury {snapshot?.treasury.sol.toFixed(3)} SOL
              {agents.length > 0
                ? ` · ${agents.length} ${agents.length === 1 ? 'agent' : 'agents'} · `
                : ' · '}
              engine {data.llm?.configured ? data.llm.label : 'deterministic'}
            </span>
          </footer>
        </div>
      </main>

      <ConsoleTour steps={tourSteps} open={tourOpen} onClose={closeTour} />
    </div>
  );
}
