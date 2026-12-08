'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Plus, X } from '@phosphor-icons/react';
import { AmountInput } from './AmountInput';
import { useAuth } from './Providers';
import type { PublicAgent } from '../types';
import { shortAddress, usd } from '../types';

const CATALOG = [
  { id: 'market-intel', name: 'Market Intel', price: 40_000 },
  { id: 'summarize', name: 'Summarizer', price: 60_000 },
  { id: 'brief-writer', name: 'Brief Writer', price: 80_000 },
];

const STEPS = ['Identity', 'Policy', 'Wallet'] as const;

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="cx-copy-inline"
      aria-label={copied ? 'Copied' : label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? (
        <Check size={14} weight="regular" aria-hidden="true" />
      ) : (
        <Copy size={14} weight="regular" aria-hidden="true" />
      )}
      <span className="cx-sr-only">{copied ? 'Copied' : label}</span>
    </button>
  );
}

export function Onboard() {
  const router = useRouter();
  const auth = useAuth();
  const promptedLogin = useRef(false);
  const [step, setStep] = useState(1);
  const [name, setName] = useState('Atlas');
  const [perCall, setPerCall] = useState(1_000_000);
  const [daily, setDaily] = useState(5_000_000);
  const [allowlist, setAllowlist] = useState<string[]>([]);
  const [payee, setPayee] = useState('');
  const [agent, setAgent] = useState<PublicAgent | null>(null);
  const [busy, setBusy] = useState(false);
  const [perCallValid, setPerCallValid] = useState(true);
  const [dailyValid, setDailyValid] = useState(true);
  const capsValid = perCallValid && dailyValid;
  const [error, setError] = useState<string | null>(null);
  const [funded, setFunded] = useState<number | null>(null);
  const origin = typeof window === 'undefined' ? '' : window.location.origin;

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

  if (auth.enabled && (!auth.ready || !auth.authenticated)) {
    return (
      <div className="cx-onboard">
        <section className="cx-onboard-card">
          <div className="cx-panel-head">
            <h1 className="cx-panel-title">Sign in to create an agent</h1>
            <span className="cx-panel-note">Account</span>
          </div>
          <p className="cx-onboard-lede">
            Sign in or create an account so your new agent allowance and spending caps stay tied to
            your workspace.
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
              Back to home
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const create = async () => {
    if (!capsValid) return;
    setBusy(true);
    setError(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (auth.enabled && auth.authenticated) {
        const accessToken = await auth.getAccessToken();
        if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
      }
      const response = await fetch('/api/agents', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name,
          perCallCap: perCall,
          dailyCap: daily,
          allowlist,
        }),
      });
      const json = (await response.json()) as { agent?: PublicAgent; error?: string };
      if (json.error || !json.agent) throw new Error(json.error ?? 'could not create the agent');
      setAgent(json.agent);
      setStep(3);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'could not create the agent');
    } finally {
      setBusy(false);
    }
  };

  const fund = async () => {
    if (!agent) return;
    setBusy(true);
    setError(null);
    try {
      const headers: Record<string, string> = {};
      if (auth.enabled && auth.authenticated) {
        const accessToken = await auth.getAccessToken();
        if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
      }
      const response = await fetch(`/api/agents/${agent.id}/fund`, {
        method: 'POST',
        headers,
      });
      const json = (await response.json()) as { tokensRaw?: number; error?: string };
      if (json.error || json.tokensRaw === undefined) {
        throw new Error(json.error ?? 'devnet rejected the top-up');
      }
      setFunded(json.tokensRaw);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'devnet rejected the top-up';
      const treasuryProblem = /sol|lamport|balance|fund|insufficient|airdrop/i.test(message);
      setError(
        treasuryProblem
          ? `${message} — the treasury needs devnet SOL before it can move anything.`
          : message,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="cx-onboard">
      <ol className="cx-stepper" aria-label="Setup steps">
        {STEPS.map((label, index) => {
          const number = index + 1;
          const state = step === number ? 'current' : step > number ? 'done' : 'todo';
          return (
            <li key={label} className="cx-stepper-item" data-state={state} aria-current={state === 'current' ? 'step' : undefined}>
              <span className="cx-stepper-dot" aria-hidden="true" />
              <span>{label}</span>
            </li>
          );
        })}
      </ol>

      {step === 1 && (
        <section className="cx-onboard-card" aria-labelledby="cx-onboard-name">
          <div className="cx-panel-head">
            <h1 className="cx-panel-title" id="cx-onboard-name">
              Name the agent
            </h1>
            <span className="cx-panel-note">Identity</span>
          </div>
          <p className="cx-onboard-lede">
            This is what appears on the console and on every receipt. Nothing is created until you
            press continue.
          </p>
          <label className="cx-field">
            <span className="cx-label">Agent name</span>
            <input
              className="cx-input"
              value={name}
              maxLength={40}
              onChange={(event) => setName(event.target.value)}
              placeholder="Atlas"
            />
          </label>
          <div className="cx-actions">
            <button
              type="button"
              className="cx-btn cx-btn--primary"
              onClick={() => setStep(2)}
              disabled={name.trim().length === 0}
            >
              Continue to policy
            </button>
            <Link className="cx-btn cx-btn--ghost" href="/app">
              Cancel
            </Link>
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="cx-onboard-card" aria-labelledby="cx-onboard-policy">
          <div className="cx-panel-head">
            <h1 className="cx-panel-title" id="cx-onboard-policy">
              Set the caps
            </h1>
            <span className="cx-panel-note">Policy</span>
          </div>
          <p className="cx-onboard-lede">
            These are the only limits that will stop a purchase. They are checked between the price
            quote and the signature, so a refused purchase is a transaction that never existed.
          </p>

          <AmountInput
            id="onboard-per-call"
            label="Per-call cap"
            value={perCall}
            onChange={setPerCall}
            onValidChange={setPerCallValid}
            errorText="Cap must be >= $0.01"
            hint="One purchase may not exceed this."
          />

          <AmountInput
            id="onboard-daily"
            label="Daily limit"
            value={daily}
            onChange={setDaily}
            onValidChange={setDailyValid}
            quick={[1_000_000, 5_000_000, 20_000_000, 100_000_000]}
            errorText="Daily limit must be >= $0.01"
            hint="Rolling 24 hours of spending."
          />

          <div className="cx-allowlist" role="group" aria-labelledby="onboard-allowlist-label">
            <div className="cx-allowlist-head">
              <span className="cx-amount-label" id="onboard-allowlist-label">
                Who this agent may pay
              </span>
              <span className="cx-allowlist-hint">optional · empty allows any vendor</span>
            </div>

            {allowlist.length > 0 ? (
              <div className="cx-payees">
                {allowlist.map((entry) => (
                  <span className="cx-payee" key={entry}>
                    <span>{entry}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${entry}`}
                      onClick={() => setAllowlist((current) => current.filter((id) => id !== entry))}
                    >
                      <X size={12} weight="regular" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <span className="cx-payees-empty">any vendor can be paid</span>
            )}

            <form
              className="cx-form-inline"
              onSubmit={(event) => {
                event.preventDefault();
                const value = payee.trim();
                if (!value || allowlist.includes(value)) return;
                setAllowlist((current) => [...current, value]);
                setPayee('');
              }}
            >
              <input
                className="cx-input"
                value={payee}
                placeholder="vendor id or wallet address"
                aria-label="Vendor id or wallet address"
                onChange={(event) => setPayee(event.target.value)}
                spellCheck={false}
              />
              <button className="cx-btn cx-btn--ghost cx-btn--small" type="submit" disabled={!payee.trim()}>
                <Plus size={14} weight="regular" aria-hidden="true" />
                Add
              </button>
            </form>

            <div className="cx-allowlist-row">
              <span className="cx-payees-hint" style={{ marginTop: 0 }}>
                Quick add:
              </span>
              {CATALOG.map((service) => (
                <button
                  key={service.id}
                  type="button"
                  className="cx-preset"
                  data-active={allowlist.includes(service.id) ? 'true' : undefined}
                  onClick={() =>
                    setAllowlist((current) =>
                      current.includes(service.id)
                        ? current.filter((id) => id !== service.id)
                        : [...current, service.id],
                    )
                  }
                >
                  {service.name}
                </button>
              ))}
            </div>
          </div>

          <div className="cx-actions cx-actions--submit">
            <button type="button" className="cx-btn cx-btn--primary" onClick={() => void create()} disabled={busy || !capsValid}>
              {busy ? 'Creating…' : 'Create the agent'}
            </button>
            <button type="button" className="cx-btn cx-btn--ghost" onClick={() => setStep(1)} disabled={busy}>
              Back
            </button>
          </div>
          {error && (
            <p className="cx-banner cx-banner--error" role="alert">
              <span className="cx-banner-text">{error}</span>
            </p>
          )}
        </section>
      )}

      {step === 3 && agent && (
        <section className="cx-onboard-card" aria-labelledby="cx-onboard-wallet">
          <div className="cx-panel-head">
            <h1 className="cx-panel-title" id="cx-onboard-wallet">
              It exists
            </h1>
            <span className="cx-panel-note">Wallet</span>
          </div>
          <p className="cx-onboard-lede">
            <strong>{agent.name}</strong> has its own keypair and token account. Fund it, then hand
            it the token — it can start buying immediately.
          </p>

          <div className="cx-issued">
            <div className="cx-issued-row">
              <span className="cx-issued-key">Wallet</span>
              <code className="cx-issued-value">{agent.address}</code>
              <CopyButton value={agent.address} label="Copy wallet address" />
            </div>
            <div className="cx-issued-row">
              <span className="cx-issued-key">API token</span>
              <code className="cx-issued-value">{agent.token}</code>
              <CopyButton value={agent.token} label="Copy API token" />
            </div>
            <div className="cx-issued-row">
              <span className="cx-issued-key">Caps</span>
              <span className="cx-issued-value cx-issued-value--plain">
                {usd(agent.policy.perCallCap)} a call · {usd(agent.policy.dailyCap)} a day
                {agent.policy.allowlist.length > 0
                  ? ` · ${agent.policy.allowlist.length} allowed vendors`
                  : ' · any vendor'}
              </span>
            </div>
          </div>

          <div className="cx-actions">
            <button type="button" className="cx-btn cx-btn--ghost" onClick={() => void fund()} disabled={busy}>
              {funded !== null ? `Funded — ${usd(funded)}` : busy ? 'Funding…' : 'Fund 25 dUSD'}
            </button>
            <button
              type="button"
              className="cx-btn cx-btn--primary"
              onClick={() => router.push(`/app?agent=${agent.id}`)}
            >
              Open Console →
            </button>
          </div>

          <pre className="cx-code">{`# the agent asks a vendor for data
curl -X POST ${origin}/api/paid/market-intel \\
  -H "x-agent-token: ${agent.token}" \\
  -H "content-type: application/json" \\
  -d '{"query":"ai observability pricing"}'`}</pre>

          {error && (
            <p className="cx-banner cx-banner--error" role="alert">
              <span className="cx-banner-text">{error}</span>
            </p>
          )}
          <p className="cx-note">
            Wallet {shortAddress(agent.address, 6)} is a devnet keypair tied to your account.
          </p>
        </section>
      )}
    </div>
  );
}
