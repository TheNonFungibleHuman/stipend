'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle, Plus, ShieldCheck, SignOut } from '@phosphor-icons/react';
import { BrandMark } from './BrandMark';
import { useAuth, userDisplayLabel } from './Providers';
import { ThemeToggle } from './ThemeToggle';
import type { PublicAgent, StateResponse } from '../types';
import { usd } from '../types';

interface PairInfo {
  code: string;
  status: 'pending' | 'approved' | 'consumed' | 'expired' | 'not_found';
  expiresAt?: string;
  agentId?: string;
  agentName?: string;
}

function normalizePin(value: string): string {
  const cleaned = value.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (/^\d{4}$/.test(cleaned)) return `STP-${cleaned}`;
  if (/^STP\d{4}$/.test(cleaned)) return `STP-${cleaned.slice(3)}`;
  return cleaned;
}

export function AuthorizeAgent({ initialCode }: { initialCode?: string }) {
  const auth = useAuth();
  const promptedLogin = useRef(false);
  const [codeInput, setCodeInput] = useState(initialCode ? normalizePin(initialCode) : '');
  const [activeCode, setActiveCode] = useState(initialCode ? normalizePin(initialCode) : '');
  const [pair, setPair] = useState<PairInfo | null>(null);
  const [agents, setAgents] = useState<PublicAgent[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [mode, setMode] = useState<'existing' | 'new'>('existing');
  const [newName, setNewName] = useState('Claude Code');
  const [loading, setLoading] = useState(false);
  const [approving, setApproving] = useState(false);
  const [approvedAgent, setApprovedAgent] = useState<{ id: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  const loadContext = useCallback(
    async (codeToLoad: string) => {
      if (auth.enabled && (!auth.ready || !auth.authenticated)) return;
      setLoading(true);
      setError(null);
      try {
        const headers: Record<string, string> = {};
        if (auth.enabled && auth.authenticated) {
          const token = await auth.getAccessToken();
          if (token) headers.Authorization = `Bearer ${token}`;
        }

        const [stateRes, pairRes] = await Promise.all([
          fetch('/api/state', { cache: 'no-store', headers }),
          codeToLoad
            ? fetch(`/api/mcp/pair/${encodeURIComponent(codeToLoad)}`, { cache: 'no-store' })
            : Promise.resolve(null),
        ]);

        if (stateRes.ok) {
          const stateJson = (await stateRes.json()) as StateResponse;
          const list = stateJson.agents ?? [];
          setAgents(list);
          if (list.length > 0) {
            setSelectedId((prev) => prev || list[0]!.id);
          } else {
            setMode('new');
          }
        }

        if (pairRes) {
          const pairJson = (await pairRes.json().catch(() => ({}))) as PairInfo & { error?: string };
          if (pairRes.status === 404) {
            setPair({ code: codeToLoad, status: 'not_found' });
          } else {
            setPair(pairJson);
          }
        } else {
          setPair(null);
        }
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'could not load authorization details');
      } finally {
        setLoading(false);
      }
    },
    [auth],
  );

  useEffect(() => {
    if (auth.enabled && (!auth.ready || !auth.authenticated)) return;
    void loadContext(activeCode);
  }, [auth.enabled, auth.ready, auth.authenticated, activeCode, loadContext]);

  const handleApprove = async () => {
    if (!activeCode || approving) return;
    setApproving(true);
    setError(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (auth.enabled && auth.authenticated) {
        const token = await auth.getAccessToken();
        if (token) headers.Authorization = `Bearer ${token}`;
      }
      const body =
        mode === 'new'
          ? { createName: newName.trim() || 'MCP Agent' }
          : { agentId: selectedId };

      const response = await fetch(`/api/mcp/pair/${encodeURIComponent(activeCode)}/approve`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });
      const json = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        agentId?: string;
        agentName?: string;
        error?: string;
      };
      if (!response.ok || !json.ok) {
        throw new Error(json.error ?? `approval failed (${response.status})`);
      }
      setApprovedAgent({ id: json.agentId ?? '', name: json.agentName ?? 'Your agent' });
      setPair((prev) => (prev ? { ...prev, status: 'approved', agentName: json.agentName } : prev));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'approval failed');
    } finally {
      setApproving(false);
    }
  };

  const accountLabel = userDisplayLabel(auth.user);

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
                onClick={() => void auth.logout()}
              >
                <SignOut size={14} weight="regular" aria-hidden="true" style={{ marginRight: 5 }} />
                Sign out
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="cx-boot cx-auth-gate">
        {auth.enabled && (!auth.ready || !auth.authenticated) ? (
          <div className="cx-auth-card">
            <h1 className="cx-auth-title">Sign in to authorize your agent</h1>
            <p className="cx-auth-sub">
              {activeCode ? (
                <>
                  Confirm PIN <strong className="cx-mono">{activeCode}</strong> by signing in or
                  creating your Stipend account.
                </>
              ) : (
                'Sign in or create your Stipend account to approve an MCP agent connection.'
              )}
            </p>
            <div className="cx-actions">
              <button
                type="button"
                className="cx-btn cx-btn--primary"
                onClick={() => auth.login()}
                disabled={!auth.ready}
              >
                {auth.ready ? 'Sign in / Sign up' : 'Checking session…'}
              </button>
              <Link className="cx-btn cx-btn--ghost" href="/">
                Cancel
              </Link>
            </div>
          </div>
        ) : approvedAgent ? (
          <div className="cx-auth-card">
            <div className="cx-pair-status cx-pair-status--ok">
              <CheckCircle size={20} weight="fill" aria-hidden="true" />
              <span>Agent authorized</span>
            </div>
            <h1 className="cx-auth-title">{approvedAgent.name} is connected</h1>
            <p className="cx-auth-sub">
              PIN <strong className="cx-mono">{activeCode}</strong> has been approved. Return to
              your AI agent harness — it can now retrieve its scoped token and start calling tools
              within your caps.
            </p>
            <div className="cx-actions">
              <Link
                className="cx-btn cx-btn--primary"
                href={approvedAgent.id ? `/app?agent=${approvedAgent.id}` : '/app'}
              >
                Open Console →
              </Link>
            </div>
          </div>
        ) : (
          <div className="cx-auth-card cx-pair-card">
            <div className="cx-pair-head">
              <ShieldCheck size={20} weight="regular" aria-hidden="true" />
              <span>Authorize MCP connection</span>
            </div>

            {!activeCode ? (
              <form
                className="cx-pair-pin-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  const pin = normalizePin(codeInput);
                  if (pin) setActiveCode(pin);
                }}
              >
                <p className="cx-auth-sub">
                  Enter the confirmation PIN shown by your AI agent (for example{' '}
                  <span className="cx-mono">STP-4829</span>).
                </p>
                <div className="cx-form-inline">
                  <input
                    className="cx-input cx-mono"
                    value={codeInput}
                    placeholder="STP-4829"
                    onChange={(event) => setCodeInput(event.target.value)}
                    spellCheck={false}
                  />
                  <button
                    type="submit"
                    className="cx-btn cx-btn--primary"
                    disabled={!codeInput.trim()}
                  >
                    Continue
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="cx-pair-pin-box">
                  <span className="cx-pair-pin-label">Confirmation PIN</span>
                  <span className="cx-pair-pin-code">{activeCode}</span>
                  {accountLabel && (
                    <span className="cx-pair-pin-account">Signed in as {accountLabel}</span>
                  )}
                </div>

                {loading ? (
                  <p className="cx-note">Checking pairing PIN…</p>
                ) : pair && pair.status !== 'pending' ? (
                  <div className="cx-banner cx-banner--error" role="alert">
                    <span className="cx-banner-text">
                      {pair.status === 'expired' &&
                        'This PIN has expired. Ask your agent to run stipend_auth again for a fresh code.'}
                      {pair.status === 'consumed' &&
                        'This PIN has already been used. Ask your agent for a new code if you need to re-pair.'}
                      {pair.status === 'approved' &&
                        'This PIN is already approved. Return to your AI agent to finish connecting.'}
                      {pair.status === 'not_found' &&
                        'PIN not found. Check the code in your agent or request a fresh PIN.'}
                    </span>
                  </div>
                ) : (
                  <>
                    <p className="cx-auth-sub">
                      Confirm this PIN matches what your AI agent displayed, then choose which
                      allowance it may spend from.
                    </p>

                    <div className="cx-pair-agents" role="radiogroup" aria-label="Choose an agent">
                      {agents.map((agent) => {
                        const selected = mode === 'existing' && selectedId === agent.id;
                        return (
                          <button
                            key={agent.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            className={`cx-pair-agent${selected ? ' is-selected' : ''}`}
                            onClick={() => {
                              setMode('existing');
                              setSelectedId(agent.id);
                            }}
                          >
                            <span className="cx-pair-agent-name">
                              {agent.name}
                              {agent.demo ? ' · demo' : ''}
                            </span>
                            <span className="cx-pair-agent-meta">
                              {usd(agent.policy.perCallCap)}/call · {usd(agent.policy.dailyCap)}/day
                            </span>
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        role="radio"
                        aria-checked={mode === 'new'}
                        className={`cx-pair-agent cx-pair-agent--new${mode === 'new' ? ' is-selected' : ''}`}
                        onClick={() => setMode('new')}
                      >
                        <span className="cx-pair-agent-name">
                          <Plus size={14} weight="regular" aria-hidden="true" />
                          Create a new agent allowance
                        </span>
                        <span className="cx-pair-agent-meta">$1.00/call · $5.00/day default</span>
                      </button>
                    </div>

                    {mode === 'new' && (
                      <label className="cx-field">
                        <span className="cx-label">New agent name</span>
                        <input
                          className="cx-input"
                          value={newName}
                          maxLength={40}
                          placeholder="Claude Code"
                          onChange={(event) => setNewName(event.target.value)}
                        />
                      </label>
                    )}

                    {error && (
                      <div className="cx-banner cx-banner--error" role="alert">
                        <span className="cx-banner-text">{error}</span>
                      </div>
                    )}

                    <div className="cx-actions">
                      <button
                        type="button"
                        className="cx-btn cx-btn--primary"
                        onClick={() => void handleApprove()}
                        disabled={approving || (mode === 'existing' && !selectedId)}
                      >
                        {approving ? 'Approving…' : 'Approve agent'}
                      </button>
                      <Link className="cx-btn cx-btn--ghost" href="/app">
                        Cancel
                      </Link>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
