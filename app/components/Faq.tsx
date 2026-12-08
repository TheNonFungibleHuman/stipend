'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Plus } from '@phosphor-icons/react';

const SNIPPET = `{
  "mcpServers": {
    "stipend": {
      "url": "https://stipend-delta.vercel.app/api/mcp",
      "headers": {
        "Authorization": "Bearer <your_agent_token>"
      }
    }
  }
}`;

export function Faq() {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(SNIPPET);
    } catch {
      setCopied(false);
      return;
    }
    setCopied(true);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2200);
  }

  const items: Array<{ q: string; a: React.ReactNode }> = [
    {
      q: 'Does this replace my Claude, OpenAI, or DeepSeek plan?',
      a: (
        <p>
          No. Keep using your own AI model subscription or API key as usual. Stipend only covers the
          extra paid tools your agent calls along the way — web search, page scraping, PDF parsing,
          and data APIs — under one shared budget.
        </p>
      ),
    },
    {
      q: 'How do I connect Stipend to my agent?',
      a: (
        <>
          <p>
            Create an allowance, set your caps, and add one MCP server entry to your harness config.
            It works in any MCP-ready AI agent harness — Claude Code, Cursor, Antigravity, OpenCode,
            DeepSeek Harness, or your own agent — with nothing to install.
          </p>
          <div className="faq-snippet">
            <pre className="faq-snippet__code">
              <code>{SNIPPET}</code>
            </pre>
            <button type="button" className="faq-copy" onClick={copy}>
              {copied ? (
                <Check size={15} weight="regular" aria-hidden="true" />
              ) : (
                <Copy size={15} weight="regular" aria-hidden="true" />
              )}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </>
      ),
    },
    {
      q: 'What stops an agent from burning through my balance in a loop?',
      a: (
        <p>
          Every call is checked against your per-call cap, rolling 24-hour daily budget, and allowed
          tools list before a cent moves. Identical retries reuse the first result at $0 so a
          dropped connection never double-charges you, and you can hit Pause anytime in the console
          to freeze spending immediately.
        </p>
      ),
    },
    {
      q: 'Do I need to know crypto or manage a Solana wallet?',
      a: (
        <p>
          No. Solana is just the settlement layer under the hood — it is what makes a 2-cent tool
          call possible without a 30-cent credit card fee. Today Stipend is live on Solana devnet
          with free test funds, and mainnet with USDC is coming soon.
        </p>
      ),
    },
    {
      q: 'How is this different from putting separate tool API keys in .env?',
      a: (
        <p>
          Separate keys mean separate signups, separate billing dashboards, expiring monthly
          credits, and no shared spending limit. With Stipend, one prepaid balance covers every tool
          your agent uses, and every settled or blocked call lands in one live receipt ledger.
        </p>
      ),
    },
    {
      q: 'When would I not need Stipend?',
      a: (
        <p>
          If your agent only ever calls one tool whose free tier or built-in spend limit already
          works for you, keep what you have. Stipend pays off the moment your agent chains multiple
          paid tools, or when you want one hard budget and one audit trail across everything it
          calls.
        </p>
      ),
    },
  ];

  return (
    <section className="faq-section" id="faq" aria-labelledby="faq-title">
      <div className="faq-inner">
        <h2 className="heading-2" id="faq-title">
          Questions, answered plainly
        </h2>
        <p className="faq-lede">
          Everything you need to know before connecting your first agent.
        </p>

        <div className="faq-list">
          {items.map((item) => (
            <details className="faq-item" key={item.q}>
              <summary className="faq-q">
                <span>{item.q}</span>
                <Plus className="faq-plus" size={18} weight="regular" aria-hidden="true" />
              </summary>
              <div className="faq-a">{item.a}</div>
            </details>
          ))}
        </div>
      </div>

      {copied && (
        <div className="faq-toast" role="status" aria-live="polite">
          Snippet copied
        </div>
      )}
    </section>
  );
}
