'use client';

import { useRef, useState } from 'react';
import { Check, Copy, Eye, EyeSlash, Plus, X } from '@phosphor-icons/react';
import type { ChainSnapshot, PublicAgent } from '../types';
import { shortAddress, usd } from '../types';
import { agentPrompt } from '@/lib/prompt';

interface Props {
  agent: PublicAgent;
  snapshot?: ChainSnapshot;
  baseUrl: string;
  readOnly?: boolean;
  onFund?: () => void;
  funding?: boolean;
  onAllowlist?: (allowlist: string[]) => void;
}

/** A copy control that can also carry a visible label, for the code header bar. */
function CopyButton({ value, label, text }: { value: string; label: string; text?: string }) {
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
          setTimeout(() => setCopied(false), 1500);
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
      {text ? (
        <span className="cx-copy-text">{copied ? 'Copied' : text}</span>
      ) : (
        <span className="cx-sr-only">{copied ? 'Copied' : label}</span>
      )}
    </button>
  );
}

/** Identity, funding, and the three ways to hand this agent to a real runtime. */
export function AgentPanel({
  agent,
  snapshot,
  baseUrl,
  readOnly,
  onFund,
  funding,
  onAllowlist,
}: Props) {
  const [revealed, setRevealed] = useState(false);
  const [payee, setPayee] = useState('');
  const [tab, setTab] = useState<'prompt' | 'config' | 'http'>('prompt');
  const tabRefs = useRef<Partial<Record<'prompt' | 'config' | 'http', HTMLButtonElement | null>>>({});

  /** The tab pattern expects arrow keys to move between tabs, not just Tab. */
  const onTabKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const order = ['prompt', 'config', 'http'] as const;
    const offset = event.key === 'ArrowRight' ? 1 : order.length - 1;
    const next = order[(order.indexOf(tab) + offset) % order.length];
    setTab(next);
    tabRefs.current[next]?.focus();
  };
  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  const ownerUrl = `${origin}/app?token=${agent.token}`;
  const viewUrl = `${origin}/app?view=${agent.viewToken}`;

  const prompt = agentPrompt({ origin, token: agent.token });

  const config = `{
  "mcpServers": {
    "stipend": {
      "url": "${origin}/api/mcp",
      "headers": {
        "Authorization": "Bearer ${agent.token}"
      }
    }
  }
}`;

  const http = `// 1 · ask the vendor (no payment yet) — you get a 402
const ask = await fetch('${baseUrl}/api/paid/market-intel', {
  method: 'POST',
  headers: { 'x-agent-token': TOKEN, 'content-type': 'application/json' },
  body: JSON.stringify({ query: 'what are people saying about usage-based pricing' }),
});

// 2 · authorise it against the caps. 403 means the policy refused it.
const quote = (await ask.json()).accepts;
const auth = await fetch('${baseUrl}/api/agents/${agent.id}/authorize', {
  method: 'POST',
  headers: { 'x-agent-token': TOKEN, 'content-type': 'application/json' },
  body: JSON.stringify({ serviceId: quote.serviceId }),
});
if (!auth.ok) throw new Error((await auth.json()).reason);
const { header } = await auth.json();

// 3 · retry with proof. The vendor re-reads the chain, then returns data.
const paid = await fetch('${baseUrl}/api/paid/market-intel', {
  method: 'POST',
  headers: { 'x-agent-token': TOKEN, 'x-payment': header, 'content-type': 'application/json' },
  body: JSON.stringify({ query: 'what are people saying about usage-based pricing' }),
});
const { output, receipt } = await paid.json();`;

  const active = tab === 'prompt' ? prompt : tab === 'config' ? config : http;
  const formatLabel =
    tab === 'prompt' ? 'Prompt to paste' : tab === 'config' ? 'MCP config · JSON' : 'Raw HTTP';

  return (
    <section className="cx-panel cx-agent-panel" aria-labelledby="cx-agent-title">
      <div className="cx-panel-head">
        <h2 className="cx-panel-title" id="cx-agent-title">
          Agent
        </h2>
        <span className={`cx-badge ${agent.demo ? 'cx-badge--muted' : 'cx-badge--funded'}`}>
          {agent.demo ? 'DEMO' : 'YOURS'}
        </span>
      </div>

      <div className="cx-agent-layout">
        <div className="cx-agent-col">
          <dl className="cx-facts">
            <div className="cx-fact">
              <dt>Name</dt>
              <dd>{agent.name}</dd>
            </div>
            <div className="cx-fact">
              <dt>Balance</dt>
              <dd>{usd(snapshot?.agent.tokensRaw ?? agent.tokensRaw ?? 0)}</dd>
            </div>
            <div className="cx-fact">
              <dt>Wallet</dt>
              <dd className="cx-mono">
                {shortAddress(agent.address, 8)}
                <CopyButton value={agent.address} label="Copy wallet address" />
              </dd>
            </div>
            <div className="cx-fact">
              <dt>API token</dt>
              <dd className="cx-mono">
                {readOnly ? (
                  <span className="cx-note">hidden in a shared view</span>
                ) : (
                  <>
                    {revealed ? agent.token : `${agent.token.slice(0, 7)}${'•'.repeat(12)}`}
                    <button
                      type="button"
                      className="cx-copy-inline"
                      aria-label={revealed ? 'Hide API token' : 'Reveal API token'}
                      onClick={() => setRevealed((value) => !value)}
                    >
                      {revealed ? (
                        <EyeSlash size={14} weight="regular" aria-hidden="true" />
                      ) : (
                        <Eye size={14} weight="regular" aria-hidden="true" />
                      )}
                    </button>
                    <CopyButton value={agent.token} label="Copy API token" />
                  </>
                )}
              </dd>
            </div>
            <div className="cx-fact">
              <dt>Caps</dt>
              <dd>
                {usd(agent.policy.perCallCap)} a call · {usd(agent.policy.dailyCap)} a day
              </dd>
            </div>
            <div className="cx-fact">
              <dt>Mint</dt>
              <dd className="cx-mono">
                {shortAddress(snapshot?.mint ?? '', 6)}
                {snapshot?.mint && <CopyButton value={snapshot.mint} label="Copy mint address" />}
              </dd>
            </div>

            <div className="cx-fact cx-fact--wide">
              <dt>Payees</dt>
              <dd style={{ display: 'block' }}>
                <div className="cx-payees">
                  {agent.policy.allowlist.length === 0 && (
                    <span className="cx-payees-empty">any vendor can be paid</span>
                  )}
                  {agent.policy.allowlist.map((entry) => (
                    <span className="cx-payee" key={entry}>
                      <span>{entry}</span>
                      {!readOnly && (
                        <button
                          type="button"
                          aria-label={`Remove ${entry}`}
                          onClick={() =>
                            onAllowlist?.(agent.policy.allowlist.filter((item) => item !== entry))
                          }
                        >
                          <X size={12} weight="regular" aria-hidden="true" />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
                {!readOnly && (
                  <form
                    className="cx-form-inline"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const value = payee.trim();
                      if (!value || agent.policy.allowlist.includes(value)) return;
                      onAllowlist?.([...agent.policy.allowlist, value]);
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
                    <button
                      className="cx-btn cx-btn--ghost cx-btn--small"
                      type="submit"
                      disabled={!payee.trim()}
                    >
                      <Plus size={14} weight="regular" aria-hidden="true" />
                      Add
                    </button>
                  </form>
                )}
                <span className="cx-payees-hint">
                  Your agent can only pay these. Leave it empty to allow any vendor.
                </span>
              </dd>
            </div>
          </dl>

          {!readOnly && (
            <div className="cx-share">
              <div className="cx-share-line">
                <span className="cx-share-label">
                  Console link — full control, keep it private
                </span>
                <CopyButton value={ownerUrl} label="Copy console link" />
              </div>
              <div className="cx-share-line">
                <span className="cx-share-label">
                  Read-only link — safe to share, cannot spend or edit
                </span>
                <CopyButton value={viewUrl} label="Copy read-only link" />
              </div>
            </div>
          )}

          {!readOnly && onFund && (
            <div className="cx-stack">
              <div className="cx-actions cx-actions--compact">
                <button
                  type="button"
                  className="cx-btn cx-btn--primary cx-btn--small"
                  onClick={onFund}
                  disabled={funding}
                >
                  {funding ? 'Adding…' : 'Fund 25 dUSD'}
                </button>
              </div>
              <p className="cx-note">
                Mints demo stablecoin from the treasury into this agent&apos;s wallet. It lands in
                the ledger as a <span className="cx-mono">funded</span> row, so the balance never
                changes without a record.
              </p>
            </div>
          )}
        </div>

        <div className="cx-agent-col cx-agent-col--connect">
          {readOnly ? (
            <>
              <h3 className="cx-agent-subtitle">Connecting a runtime</h3>
              <p className="cx-note">
                This is a read-only view of one agent. It was opened with a view key, so it can see
                the balance, the limits and every record — and it cannot spend, change limits, read
                the agent&apos;s token, or see any other agent on this machine. Ask the owner for
                the console link if you need to drive the agent.
              </p>
            </>
          ) : (
            /*
              The tablist is a sibling of the tabpanel, never inside it: a panel
              that owns its own tabs cannot describe which panel it is.
            */
            <div className="cx-agent-connect">
              <div
                className="cx-seg"
                role="tablist"
                aria-label="How to connect your agent"
                onKeyDown={onTabKeyDown}
              >
                <button
                  type="button"
                  role="tab"
                  id="agent-tab-prompt"
                  aria-controls="agent-wire-panel"
                  aria-selected={tab === 'prompt'}
                  tabIndex={tab === 'prompt' ? 0 : -1}
                  ref={(node) => {
                    tabRefs.current.prompt = node;
                  }}
                  className="cx-seg-btn"
                  onClick={() => setTab('prompt')}
                >
                  Paste a prompt
                </button>
                <button
                  type="button"
                  role="tab"
                  id="agent-tab-config"
                  aria-controls="agent-wire-panel"
                  aria-selected={tab === 'config'}
                  tabIndex={tab === 'config' ? 0 : -1}
                  ref={(node) => {
                    tabRefs.current.config = node;
                  }}
                  className="cx-seg-btn"
                  onClick={() => setTab('config')}
                >
                  MCP config
                </button>
                <button
                  type="button"
                  role="tab"
                  id="agent-tab-http"
                  aria-controls="agent-wire-panel"
                  aria-selected={tab === 'http'}
                  tabIndex={tab === 'http' ? 0 : -1}
                  ref={(node) => {
                    tabRefs.current.http = node;
                  }}
                  className="cx-seg-btn"
                  onClick={() => setTab('http')}
                >
                  Raw HTTP
                </button>
              </div>

              <div role="tabpanel" id="agent-wire-panel" aria-labelledby={`agent-tab-${tab}`}>
                <div className="cx-code-head">
                  <span className="cx-code-label">{formatLabel}</span>
                  <CopyButton value={active} label="Copy block" text="Copy" />
                </div>
                <pre className="cx-code">{active}</pre>

                {tab === 'prompt' && (
                  <p className="cx-note">
                    Give this to Claude Code, Cursor, Antigravity, OpenCode, DeepSeek Harness, or any tool-capable agent. There is
                    nothing to install: the tools are served over HTTP from this deployment, and
                    your agent token is the only credential. It exposes{' '}
                    <span className="cx-mono">buy_signals</span>,{' '}
                    <span className="cx-mono">buy_notes</span>,{' '}
                    <span className="cx-mono">buy_brief</span> and{' '}
                    <span className="cx-mono">agent_status</span> — the 402 handshake happens inside
                    the server, so your agent just sees a tool result and a receipt. If your client
                    only speaks stdio,{' '}
                    <a href="/stipend-mcp.mjs" download>
                      download the single-file server
                    </a>{' '}
                    instead.
                  </p>
                )}
                {tab === 'config' && (
                  <p className="cx-note">
                    Paste into the client&apos;s MCP config. This is a remote server: no command, no
                    path, no package to install. The bearer token authorises spending from this
                    wallet only.
                  </p>
                )}
                {tab === 'http' && (
                  <p className="cx-note">
                    If you would rather not use MCP, this is the same handshake over plain HTTP.
                    Replace <span className="cx-mono">TOKEN</span> with the API token on the left.
                    Your model provider key never goes anywhere near this — this token only
                    authorises spending from this wallet, inside the caps.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
