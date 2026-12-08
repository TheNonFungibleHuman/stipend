'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Plus } from '@phosphor-icons/react';
import { AgentPanel } from './AgentPanel';
import { BrandMark } from './BrandMark';
import { StartPanel } from './StartPanel';
import { FundingGate } from './FundingGate';
import { LedgerTable } from './LedgerTable';
import { LimitsEditor } from './LimitsEditor';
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

/** The mobile bar: one panel at a time at 390px. */
const PANELS = [
  { id: 'job', label: 'Job' },
  { id: 'limits', label: 'Limits' },
  { id: 'agent', label: 'Agent' },
  { id: 'ledger', label: 'Ledger' },
] as const;

type PanelId = (typeof PANELS)[number]['id'];

/** The desktop workspace: two calm views instead of five stacked panels. */
const VIEWS = [
  { id: 'console', label: 'Console' },
  { id: 'agent', label: 'Agent & Connect' },
] as const;

type ViewId = (typeof VIEWS)[number]['id'];

/**
 * What each desktop view reveals, as the ids of the elements that actually
 * carry `role="tabpanel"`. The view bars are layout containers, not panels, so
 * pointing `aria-controls` at them would name something no assistive technology
 * can enter. `aria-controls` takes an id list, so the Console view names all
 * three of the panels it shows.
 */
const VIEW_PANELS: Record<ViewId, string> = {
  console: 'cx-panel-job cx-panel-limits cx-panel-ledger',
  agent: 'cx-panel-agent',
};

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
  initialToken,
  initialView,
}: {
  initialAgentId?: string;
  initialToken?: string;
  initialView?: string;
}) {
  const [readOnly, setReadOnly] = useState(Boolean(initialView));
  const [data, setData] = useState<StateResponse | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [goal, setGoal] = useState(DEFAULT_GOAL);
  const [agentId, setAgentId] = useState<string | undefined>(initialAgentId);
  const [busy, setBusy] = useState<null | 'normal' | 'rogue'>(null);
  const [connError, setConnError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [bootStage, setBootStage] = useState<'connecting' | 'slow' | 'failed'>('connecting');
  const [mobileTab, setMobileTab] = useState<PanelId>('job');
  const [view, setView] = useState<ViewId>('console');
  const [paused, setPaused] = useState(false);
  const [check, setCheck] = useState<TestCheck | null>(null);
  const failures = useRef(0);
  const inFlight = useRef(false);
  const pendingRefresh = useRef(false);
  const activeId = useRef<string | undefined>(initialAgentId);
  const lastCheck = useRef<{ price: number; ref: string; at: string } | null>(null);
  activeId.current = agentId;

  /**
   * A keyed console link proves ownership on every mutation. A local console
   * has no token in the URL, so it uses the token of the agent currently shown;
   * without it a PATCH to a personal agent is a 403 that looks like success.
   */
  const authHeaders = (extra: Record<string, string> = {}): Record<string, string> => {
    const roster = data?.agents ?? [];
    const selected =
      roster.find((agent) => agent.id === (agentId ?? data?.activeAgentId)) ??
      roster.find((agent) => agent.id === data?.snapshot?.agent.id);
    const token = initialToken ?? selected?.token;
    return token ? { ...extra, 'x-agent-token': token } : extra;
  };

  /**
   * A request that never answers used to leave the console on "Connecting to
   * devnet" forever, because only a rejection counted as a failure. The timeout
   * turns a hang into an error, the in-flight guard stops the 6s poll from
   * stacking requests on a cold serverless function, and the boot screen below
   * now says what happened instead of spinning.
   */
  const loadState = useCallback(async (refresh = false) => {
    if (inFlight.current) {
      // An explicit refresh (agent switch, save, run completion) must not be
      // dropped just because the 6s poll happened to be open.
      if (refresh) pendingRefresh.current = true;
      return;
    }
    inFlight.current = true;
    try {
      const query = new URLSearchParams();
      if (refresh) query.set('refresh', '1');
      if (initialView) query.set('view', initialView);
      else if (initialToken) query.set('token', initialToken);
      else if (activeId.current) query.set('agent', activeId.current);
      const response = await fetch(`/api/state?${query.toString()}`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      });
      if (!response.ok) throw new Error(`the server answered ${response.status}`);
      const json = (await response.json()) as StateResponse;
      failures.current = 0;
      setConnError(null);
      setBootStage('connecting');
      setData(json);
      if (typeof json.readOnly === 'boolean') setReadOnly(json.readOnly);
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
  }, [initialToken, initialView]);

  useEffect(() => {
    void loadState();
    const timer = setInterval(() => void loadState(), 6000);
    return () => clearInterval(timer);
  }, [loadState]);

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

  /**
   * Progress comes from polling a persisted run, not from reading the response.
   *
   * A serverless platform buffers the response body until the function returns,
   * so every streamed event used to arrive at the end: the panel sat on "no run
   * yet" and then every step appeared at once. The server writes the run to the
   * store after each step, so the client can ask for it while the request is
   * still open and watch it move.
   */
  const startRun = async (mode: 'normal' | 'rogue') => {
    if (paused || readOnly) return;
    lastCheck.current = null;
    setCheck(null);
    setBusy(mode);
    setActionError(null);

    const runId = (
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : String(Date.now())
    ).slice(0, 8);

    // Show the run immediately, before the first poll comes back.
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
      const response = await fetch('/api/run', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ goal, mode, agentId, runId }),
      });

      if (!response.ok) {
        const json = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(json.error ?? `run rejected (${response.status})`);
      }
      const body = await response.text();
      // A buffered serverless response still carries every NDJSON event at the
      // end. Read the last run from it so the pipeline settles even when the
      // per-step polls miss the window (or the host has no persisted run).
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
      // Do not leave the optimistic run polling forever when the server never
      // accepted it: an error run is a finished run.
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

  /** A real policy check, executed against the demo agent's current caps. */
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
      const response = await fetch(`/api/agents/${agentId}`, {
        method: 'PATCH',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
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
      const response = await fetch(`/api/agents/${agentId}`, {
        method: 'PATCH',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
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
      const response = await fetch(`/api/agents/${agentId}/fund`, {
        method: 'POST',
        headers: authHeaders(),
      });
      const json = (await response.json()) as { error?: string };
      if (json.error) throw new Error(json.error);
      await loadState(true);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'top-up failed');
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

  const goLimits = () => {
    // The Limits panel lives in the Console workspace on desktop, and behind its
    // own tab at 390px. Switch both, so the scroll below lands on a visible panel.
    setView('console');
    setMobileTab('limits');
    window.setTimeout(() => {
      const panel = document.getElementById('cx-panel-limits');
      const reduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      panel?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      panel?.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true });
    }, 60);
  };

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
              <Link className="cx-top-link" href="/">
                Back to home
              </Link>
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
  // The pipeline belongs to the demo agent. A personal agent is driven from its
  // owner's own agent, so this page shows setup instead of a run button.
  const isDemo = active?.demo === true;
  const refusedCount = ledger.filter((entry) => entry.decision === 'refused').length;
  const dailyCap = policy?.dailyCap ?? 0;
  const atLimit = dailyCap > 0 && (data.spentToday ?? 0) >= dailyCap;
  const walletBalance = snapshot?.agent.tokensRaw ?? active?.tokensRaw ?? 0;
  const baseUrl =
    typeof window === 'undefined'
      ? process.env.NEXT_PUBLIC_APP_URL ?? 'https://stipend-delta.vercel.app'
      : window.location.origin;

  const onTabKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const index = PANELS.findIndex((panel) => panel.id === mobileTab);
    let nextIndex: number;
    if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = PANELS.length - 1;
    else if (event.key === 'ArrowRight') nextIndex = (index + 1) % PANELS.length;
    else nextIndex = (index - 1 + PANELS.length) % PANELS.length;
    const next = PANELS[nextIndex].id;
    setMobileTab(next);
    document.getElementById(`cx-tab-${next}`)?.focus();
  };

  const onViewKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const index = VIEWS.findIndex((item) => item.id === view);
    let nextIndex: number;
    if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = VIEWS.length - 1;
    else if (event.key === 'ArrowRight') nextIndex = (index + 1) % VIEWS.length;
    else nextIndex = (index - 1 + VIEWS.length) % VIEWS.length;
    const next = VIEWS[nextIndex].id;
    setView(next);
    document.getElementById(`cx-view-${next}`)?.focus();
  };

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

  return (
    <div className="cx-shell">
      <header className="cx-topbar">
        <div className="cx-topbar-inner">
          <Link className="cx-brand" href="/" aria-label="Stipend home">
            <BrandMark size={22} />
            <span className="cx-brand-name">Stipend</span>
          </Link>

          <div className="cx-topbar-right">
            {readOnly && <span className="cx-badge cx-badge--muted">Shared view</span>}
            {data.fixture && <span className="cx-badge cx-badge--muted">Recorded</span>}

            {!readOnly && agents.length > 0 && (
              <label className="cx-select-wrap">
                <span className="cx-sr-only">Active agent</span>
                <select
                  className="cx-select"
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

            <span className="cx-network">
              <span className="cx-network-dot" aria-hidden="true" />
              devnet
            </span>

            <ThemeToggle className="theme-toggle--surface" />

            <Link
              className="cx-top-link cx-top-link--icon"
              href={readOnly ? '/' : '/start'}
              aria-label={readOnly ? 'Back to home' : 'Create a new agent'}
            >
              {readOnly ? (
                <>
                  <ArrowLeft size={16} weight="regular" aria-hidden="true" />
                  <span>Back to home</span>
                </>
              ) : (
                <>
                  <Plus size={14} weight="regular" aria-hidden="true" />
                  <span>New agent</span>
                </>
              )}
            </Link>
          </div>
        </div>
      </header>

      <main className="cx-main">
        <h1 className="cx-sr-only">Stipend Agent Console</h1>
        <StatusStrip
          spentToday={data.spentToday ?? 0}
          policy={policy}
          agentTokens={walletBalance}
          ledger={ledger}
        />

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
              <span className="cx-badge cx-badge--refused">REFUSED · PRE-SIGNATURE</span> — the daily
              cap is reached. New purchases are refused before signing; 0 lamports move.
            </span>
            <button type="button" className="cx-btn cx-btn--ghost cx-btn--small" onClick={goLimits}>
              Adjust limits
            </button>
          </div>
        )}

        {/*
          Desktop: two calm views. Mobile: four compact tabs over the same panels.
          Both are plain underline bars — no box, no second border layer.
        */}
        <div
          className="cx-views"
          role="tablist"
          aria-label="Console workspace"
          onKeyDown={onViewKeyDown}
        >
          {VIEWS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`cx-view-${item.id}`}
              aria-controls={VIEW_PANELS[item.id]}
              aria-selected={view === item.id}
              tabIndex={view === item.id ? 0 : -1}
              className="cx-view-tab"
              onClick={() => setView(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="cx-tabs" role="tablist" aria-label="Console panels" onKeyDown={onTabKeyDown}>
          {PANELS.map((panel) => (
            <button
              key={panel.id}
              type="button"
              role="tab"
              id={`cx-tab-${panel.id}`}
              aria-controls={`cx-panel-${panel.id}`}
              aria-selected={mobileTab === panel.id}
              tabIndex={mobileTab === panel.id ? 0 : -1}
              className="cx-tab"
              onClick={() => setMobileTab(panel.id)}
            >
              {panel.label}
            </button>
          ))}
        </div>

        <div
          className="cx-grid cx-workspace"
          id="cx-workspace-console"
          data-view={view === 'console' ? 'on' : 'off'}
          data-tab={mobileTab === 'agent' ? 'off' : 'on'}
        >
          <div
            className="cx-column cx-column--job"
            id="cx-panel-job"
            data-cx-panel="job"
            data-active={mobileTab === 'job' ? 'true' : undefined}
            role="tabpanel"
            aria-labelledby="cx-tab-job"
            tabIndex={0}
          >
            {readOnly && snapshot?.agent && (
              <section className="cx-panel" aria-labelledby="cx-shared-title">
                <div className="cx-panel-head">
                  <h2 className="cx-panel-title" id="cx-shared-title">
                    Shared view
                  </h2>
                  <span className="cx-badge cx-badge--muted">Read only</span>
                </div>
                <p className="cx-note">
                  You are looking at <strong>{snapshot.agent.name}</strong> without its key. You can
                  see what it bought and what it cost. You cannot spend, change a limit, or see the
                  key.
                </p>
                <dl className="cx-facts">
                  <div className="cx-fact">
                    <dt>Spent today</dt>
                    <dd>{usd(data.spentToday ?? 0)}</dd>
                  </div>
                  <div className="cx-fact">
                    <dt>Balance</dt>
                    <dd>{usd(snapshot.agent.tokensRaw ?? 0)}</dd>
                  </div>
                  <div className="cx-fact">
                    <dt>Purchases</dt>
                    <dd>{ledger.filter((entry) => entry.decision === 'settled').length}</dd>
                  </div>
                  <div className="cx-fact">
                    <dt>Refused</dt>
                    <dd>{refusedCount}</dd>
                  </div>
                </dl>
              </section>
            )}

            {!isDemo && active && !readOnly && (
              <StartPanel
                agent={active}
                baseUrl={baseUrl}
                balanceRaw={walletBalance}
                onFund={() => void fundAgent()}
                funding={busy !== null}
              />
            )}

            {isDemo && !readOnly && (
              <section className="cx-panel" aria-labelledby="cx-job-title">
                <div className="cx-panel-head">
                  <h2 className="cx-panel-title" id="cx-job-title">
                    Job
                  </h2>
                  <span className="cx-panel-note">
                    {run ? `${run.mode} · ${run.status}` : atLimit ? 'daily cap reached' : 'no active run'}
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
                      onClick={goLimits}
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
                      {check.kind === 'limit' && (
                        <span className="cx-badge cx-badge--refused">REFUSED · PRE-SIGNATURE</span>
                      )}
                    </div>

                    {check.kind === 'checking' ? (
                      <>
                        <div className="cx-skel-row" aria-hidden="true">
                          <span className="cx-skel cx-skel--wide" />
                          <span className="cx-skel cx-skel--short" />
                        </div>
                        <div className="cx-skel-row" aria-hidden="true">
                          <span className="cx-skel cx-skel--wide" />
                          <span className="cx-skel cx-skel--short" />
                        </div>
                        <p className="cx-trace-note">Checking policy… nothing is being signed.</p>
                      </>
                    ) : (
                      <>
                        <div className="cx-trace-row">
                          <span className="cx-trace-key">Quote</span>
                          <span>
                            <span className="cx-mono">/api/paid/market-intel</span> ·{' '}
                            <span className="cx-num">$0.04</span>
                          </span>
                        </div>
                        <div className="cx-trace-row">
                          <span className="cx-trace-key">Decision</span>
                          <span>
                            {check.kind === 'allow'
                              ? 'Policy permits this purchase.'
                              : check.kind === 'duplicate'
                                ? 'Identical quote retried. The first check already answered it.'
                                : check.kind === 'error'
                                  ? (check.message ?? 'The policy check failed.')
                                  : (check.result?.reason ?? 'The policy refused this purchase.')}
                          </span>
                        </div>
                        {check.kind === 'limit' && check.result && (
                          <div className="cx-trace-row">
                            <span className="cx-trace-key">Daily budget</span>
                            <span className="cx-num">
                              {usd(check.result.spentToday)} of {usd(check.result.policy?.dailyCap ?? 0)}{' '}
                              spent
                            </span>
                          </div>
                        )}
                        <div className="cx-trace-row">
                          <span className="cx-trace-key">Spent</span>
                          <span className="cx-num">0 lamports</span>
                        </div>
                        <div className="cx-trace-row">
                          <span className="cx-trace-key">Check reference</span>
                          <span className="cx-trace-ref">{check.ref}</span>
                        </div>
                        {check.originalRef && (
                          <div className="cx-trace-row">
                            <span className="cx-trace-key">Original check</span>
                            <span className="cx-trace-ref">{check.originalRef}</span>
                          </div>
                        )}
                        <p className="cx-trace-note">
                          {check.kind === 'allow'
                            ? 'Nothing is signed in this preview — a real purchase signs only after the same policy passes.'
                            : check.kind === 'duplicate'
                              ? 'The retry is skipped before signing, so the same quote cannot be charged twice.'
                              : 'Refused before any signature existed, so no money moved.'}
                        </p>
                        {(check.kind === 'limit' || check.kind === 'refused') && (
                          <div className="cx-actions">
                            <button
                              type="button"
                              className="cx-btn cx-btn--ghost cx-btn--small"
                              onClick={goLimits}
                            >
                              Adjust limits
                            </button>
                          </div>
                        )}
                        {check.kind === 'error' && (
                          <div className="cx-actions">
                            <button
                              type="button"
                              className="cx-btn cx-btn--ghost cx-btn--small"
                              onClick={() => void sendTest402()}
                            >
                              Retry
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </section>
            )}

            {isDemo && <RunsTable runs={data.runSummaries ?? []} />}
          </div>

          <div
            className="cx-panel cx-panel--limits"
            id="cx-panel-limits"
            data-cx-panel="limits"
            data-active={mobileTab === 'limits' ? 'true' : undefined}
            role="tabpanel"
            aria-labelledby="cx-tab-limits"
            tabIndex={0}
          >
            <div className="cx-panel-head">
              <h2 className="cx-panel-title">Limits</h2>
              <span className="cx-panel-note">checked before signing</span>
            </div>
            <LimitsEditor
              policy={policy}
              agentId={agentId ?? active?.id}
              onApply={applyPolicy}
              readOnly={readOnly}
              busy={running}
              onPauseChange={setPaused}
            />
          </div>

          <LedgerTable
            ledger={ledger}
            onSendTest402={isDemo && !readOnly ? () => void sendTest402() : undefined}
            onAdjustLimits={goLimits}
            mobileActive={mobileTab === 'ledger'}
          />
        </div>

        <div
          className="cx-grid cx-workspace"
          id="cx-workspace-agent"
          data-view={view === 'agent' ? 'on' : 'off'}
          data-tab={mobileTab === 'agent' ? 'on' : 'off'}
        >
          <div
            className="cx-agent-slot"
            id="cx-panel-agent"
            role="tabpanel"
            aria-labelledby="cx-tab-agent"
            tabIndex={0}
          >
            {active && (
              <AgentPanel
                agent={active}
                snapshot={snapshot}
                baseUrl={baseUrl}
                readOnly={readOnly}
                onFund={isDemo ? () => void fundAgent() : undefined}
                onAllowlist={(list) => void applyAllowlist(list)}
                funding={busy !== null}
              />
            )}
          </div>
        </div>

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
            {/* A view link only sees its own agent, so it cannot count the others. */}
            {agents.length > 0
              ? ` · ${agents.length} ${agents.length === 1 ? 'agent' : 'agents'} · `
              : ' · '}
            engine {data.llm?.configured ? data.llm.label : 'deterministic'}
          </span>
        </footer>
      </main>
    </div>
  );
}
