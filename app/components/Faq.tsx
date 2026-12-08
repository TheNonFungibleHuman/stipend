'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Plus } from '@phosphor-icons/react';

const SNIPPET = `# 1 · ask the vendor — the 402 carries the price
curl -X POST https://your-app/api/paid/market-intel \\
  -H "x-agent-token: $STIPEND_TOKEN" \\
  -H "content-type: application/json" \\
  -d '{"query":"ai observability pricing"}'

# 2 · authorise against your caps. 403 means the policy refused it.
curl -X POST https://your-app/api/agents/$AGENT_ID/authorize \\
  -H "x-agent-token: $STIPEND_TOKEN" \\
  -H "content-type: application/json" \\
  -d '{"serviceId":"market-intel"}'

# 3 · retry with proof. The seller re-reads the chain, then returns data.
curl -X POST https://your-app/api/paid/market-intel \\
  -H "x-agent-token: $STIPEND_TOKEN" \\
  -H "x-payment: $PAYMENT_HEADER" \\
  -H "content-type: application/json" \\
  -d '{"query":"ai observability pricing"}'`;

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
      q: 'Is this a router that finds the cheapest vendor?',
      a: (
        <p>
          No. Nothing here picks a vendor for you — your agent, or your own code, decides what to
          buy. Stipend does the two things that decision cannot do for itself: it pays a vendor that
          has no account for you, and it refuses anything outside your caps before a signature
          exists. A router optimises price across models you already have access to; this is the
          layer that gives an agent access at all.
        </p>
      ),
    },
    {
      q: 'DeepSeek / OpenAI already bill me per call. What does this add?',
      a: (
        <p>
          A different layer, and your model invoice is untouched. Your provider already bills per
          token and already lets you set a usage limit, so there is nothing to fix there. Stipend is
          for everything else the agent needs: the search API, the headless browser, the OCR pass,
          the dataset vendor. Each of those normally wants an account, a card on file and a monthly
          plan, and none of them will sell you one page for three cents. That gap is the product.
        </p>
      ),
    },
    {
      q: 'When would I not need Stipend?',
      a: (
        <p>
          If your agent only ever calls one vendor, that vendor already bills per call, and you are
          happy with its own spend limit — you do not need this, and you should keep what you have.
          Stipend earns its place when the vendor count goes up, when a vendor will not sell you a
          single call, or when you want one budget and one audit trail across all of them.
        </p>
      ),
    },
    {
      q: 'How does my agent actually use the API token?',
      a: (
        <>
          <p>
            It is not an LLM key and it never touches your model provider. It identifies your agent
            to the wallet service, and it is the only thing that can ask for a signature. The agent
            asks the vendor and gets a <span className="mono">402</span>, calls{' '}
            <span className="mono">/api/agents/&lt;id&gt;/authorize</span> with the token so the
            payment is checked against your caps, then retries with the returned{' '}
            <span className="mono">x-payment</span> header.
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
      q: 'So who holds the agent’s private key?',
      a: (
        <p>
          In this demo, the server does, so the flow works in a browser with no extension and the
          caps cannot be bypassed by editing client code. In production the key lives where your
          agent runs, and the same token gates a policy program or a signing service. The
          enforcement point moves; the guarantee does not.
        </p>
      ),
    },
    {
      q: 'What stops it from overspending?',
      a: (
        <p>
          Three checks run between the price quote and the signature: the per-call cap, the rolling
          24-hour budget, and the payee allowlist. If any of them says no, no transaction is built.
          The ledger records the refusal with the reason, so you can see what was stopped, not just
          what was spent.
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
          Including the one everybody asks: what do I actually paste into my agent?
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
