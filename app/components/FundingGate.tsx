'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Check, Copy } from '@phosphor-icons/react';
import { BrandMark } from './BrandMark';
import { ThemeToggle } from './ThemeToggle';

interface Props {
  address: string;
  faucetUrl: string;
  message?: string;
  onCheck: () => void;
}

/**
 * The machine cannot be commissioned without a fee wallet. The public devnet
 * faucet is closed, so this is the honest version of that: name the address,
 * explain why, and re-check instead of failing silently.
 */
export function FundingGate({ address, faucetUrl, message, onCheck }: Props) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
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

      <main className="cx-gate">
        <div className="cx-gate-card">
          <h1 className="cx-gate-title">The fee wallet needs SOL before the console can open.</h1>
          <p className="cx-gate-body">
            {message ?? 'The treasury pays every transaction fee, so the agent only needs stablecoins.'}{' '}
            The devnet RPC faucet is closed, so this one transfer has to happen in a browser. After
            it lands, the mint, the wallets and the receipts all build themselves.
          </p>

          <div className="cx-gate-addr">
            <code>{address}</code>
            <button type="button" className="cx-btn cx-btn--ghost cx-btn--small" onClick={() => void copy()}>
              {copied ? (
                <>
                  <Check size={14} weight="regular" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy size={14} weight="regular" aria-hidden="true" />
                  Copy
                </>
              )}
            </button>
          </div>

          <ol className="cx-gate-steps">
            <li>
              Open{' '}
              <a href={faucetUrl} target="_blank" rel="noreferrer">
                faucet.solana.com
              </a>{' '}
              and sign in with GitHub.
            </li>
            <li>Paste the address, keep the network on devnet, request SOL.</li>
            <li>Come back and press the button below.</li>
          </ol>

          <button type="button" className="cx-btn cx-btn--primary" onClick={onCheck}>
            I&apos;ve sent it — check again
          </button>

          <p className="cx-gate-foot">
            Everything after this is real: real devnet transactions, real settlement checks, real
            explorer links.
          </p>
        </div>
      </main>
    </div>
  );
}
