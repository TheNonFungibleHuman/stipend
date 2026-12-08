'use client';

import { useState } from 'react';
import { Check, Copy } from '@phosphor-icons/react';
import type { PublicAgent } from '../types';
import { usd } from '../types';
import { agentConfig, agentPrompt } from '@/lib/prompt';

/**
 * What a personal agent's console shows instead of a run button.
 *
 * The pipeline belongs to the demo agent. A personal agent is meant to be used
 * from the owner's own agent, so this page explains the three steps, hands over
 * something to paste, and then gets out of the way: purchases show up in the
 * ledger below as the agent makes them.
 */
export function StartPanel({
  agent,
  baseUrl,
  balanceRaw,
  onFund,
  funding,
}: {
  agent: PublicAgent;
  baseUrl: string;
  balanceRaw: number;
  onFund: () => void;
  funding: boolean;
}) {
  const [copied, setCopied] = useState<string | null>(null);

  const prompt = agentPrompt({ origin: baseUrl, token: agent.token });
  const config = agentConfig({ origin: baseUrl, token: agent.token });

  const copy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      setCopied(`fail:${key}`);
    }
  };

  const funded = balanceRaw > 0;

  const copyLabel = (key: string, idle: string) =>
    copied === key ? (
      <>
        <Check size={14} weight="regular" aria-hidden="true" />
        Copied
      </>
    ) : (
      <>
        <Copy size={14} weight="regular" aria-hidden="true" />
        {idle}
      </>
    );

  return (
    <section className="cx-panel" aria-labelledby="cx-start-title">
      <div className="cx-panel-head">
        <h2 className="cx-panel-title" id="cx-start-title">
          Use it from your own agent
        </h2>
        <span className={`cx-badge ${funded ? 'cx-badge--settled' : 'cx-badge--pending'}`}>
          {funded ? 'READY' : 'NEEDS FUNDS'}
        </span>
      </div>

      <ol className="cx-steps">
        <li className="cx-step">
          <div className="cx-step-head">
            <span className="cx-badge cx-badge--muted">WALLET</span>
            <span className="cx-step-name">Put money in this agent&apos;s wallet</span>
          </div>
          <p className="cx-step-body">
            Your agent can only spend what is in its own Stipend wallet — never your card. Balance
            now: <strong>{usd(balanceRaw)}</strong>.
          </p>
          <div className="cx-actions">
            <button type="button" className="cx-btn cx-btn--primary" onClick={onFund} disabled={funding}>
              {funding ? 'Adding…' : 'Fund 25 dUSD'}
            </button>
          </div>
        </li>

        <li className="cx-step">
          <div className="cx-step-head">
            <span className="cx-badge cx-badge--muted">ACCESS</span>
            <span className="cx-step-name">Give your agent access</span>
          </div>
          <p className="cx-step-body">
            Paste this into Claude Code, Cursor, Antigravity, OpenCode, DeepSeek Harness, or any AI agent harness that supports MCP. It
            carries this agent&apos;s own key, so it can spend from this wallet and no other.
          </p>
          <div className="cx-actions">
            <button
              type="button"
              className="cx-btn cx-btn--ghost cx-btn--small"
              onClick={() => void copy(prompt, 'prompt')}
            >
              {copyLabel('prompt', 'Copy instructions')}
            </button>
          </div>
          <details>
            <summary className="cx-payees-hint">Or add the server yourself</summary>
            <pre className="cx-code">{config}</pre>
            <button
              type="button"
              className="cx-btn cx-btn--ghost cx-btn--small"
              onClick={() => void copy(config, 'config')}
            >
              {copyLabel('config', 'Copy config')}
            </button>
          </details>
        </li>

        <li className="cx-step">
          <div className="cx-step-head">
            <span className="cx-badge cx-badge--muted">TASK</span>
            <span className="cx-step-name">Ask it for something</span>
          </div>
          <p className="cx-step-body">
            Tell your agent what you want to know, for example:{' '}
            <strong>
              &ldquo;Buy live signals about how competitors price AI observability tools.&rdquo;
            </strong>{' '}
            Each purchase lands in the table below with its price and a link to the transaction, so
            you can see exactly what your agent bought and what it cost.
          </p>
        </li>
      </ol>

      <p className="cx-note">
        This runs on Solana devnet for now: the money is test money and has no value. Nothing here
        touches a real card or a real bank account.
      </p>

      <dl className="cx-facts">
        <div className="cx-fact">
          <dt>Wallet</dt>
          <dd>
            <button
              type="button"
              className="cx-btn cx-btn--quiet cx-mono"
              onClick={() => void copy(agent.address, 'address')}
              title="Copy this address to send money from outside"
            >
              {agent.address}
            </button>
            {copied === 'address' && <span className="cx-note">copied</span>}
          </dd>
        </div>
        <div className="cx-fact">
          <dt>Read-only link</dt>
          <dd>
            <button
              type="button"
              className="cx-btn cx-btn--quiet"
              onClick={() => void copy(`${baseUrl}/app?view=${agent.viewToken}`, 'view')}
            >
              {copied === 'view' ? 'Copied' : 'Share what this agent bought'}
            </button>
          </dd>
        </div>
      </dl>
    </section>
  );
}
