'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight } from '@phosphor-icons/react';
import { BrandMark } from './BrandMark';

const TABS = [
  { id: 'status', label: 'Status' },
  { id: 'job', label: 'Job' },
  { id: 'limits', label: 'Limits' },
  { id: 'ledger', label: 'Ledger' },
] as const;

type TabId = (typeof TABS)[number]['id'];

const STATES = ['live', 'empty', 'at-limit', 'duplicate', 'error'] as const;
type StateId = (typeof STATES)[number];

const STATE_LABELS: Record<StateId, string> = {
  live: 'Live',
  empty: 'Empty',
  'at-limit': 'At-Limit',
  duplicate: 'Duplicate',
  error: 'Error',
};

const RECEIPT = '5xK2pQ7mN4vR8sT1yB6cD3fG9hJ2kL5w';
const PRIOR_RECEIPT = '5xR8tY2nM6vB1cQ4kD7fG3hJ9kL2pS5w';

type RecentRow = {
  time: string;
  endpoint: string;
  amount: string;
  badge: string;
  tone: 'settled' | 'refused' | 'pending';
};

/** The two most recent ledger lines for each non-empty state. */
const RECENT: Record<Exclude<StateId, 'empty'>, [RecentRow, RecentRow]> = {
  live: [
    { time: '14:31:32', endpoint: '/v1/search/live', amount: '$0.02', badge: 'SETTLED', tone: 'settled' },
    { time: '14:29:11', endpoint: '/v1/render/page', amount: '$0.03', badge: 'SETTLED', tone: 'settled' },
  ],
  'at-limit': [
    { time: '14:32:06', endpoint: '/v1/vision/pdf', amount: '$0.05', badge: 'REFUSED', tone: 'refused' },
    { time: '14:31:32', endpoint: '/v1/search/live', amount: '$0.02', badge: 'SETTLED', tone: 'settled' },
  ],
  duplicate: [
    { time: '14:31:58', endpoint: '/v1/search/live', amount: '$0.00', badge: 'DUPLICATE', tone: 'pending' },
    { time: '14:31:32', endpoint: '/v1/search/live', amount: '$0.02', badge: 'SETTLED', tone: 'settled' },
  ],
  error: [
    { time: '14:31:32', endpoint: '/v1/search/live', amount: '$0.02', badge: 'SETTLED', tone: 'settled' },
    { time: '14:29:11', endpoint: '/v1/render/page', amount: '$0.03', badge: 'SETTLED', tone: 'settled' },
  ],
};

function ExplorerLink({ hash }: { hash: string }) {
  return (
    <a
      className="cp-explorer mono"
      href={`https://explorer.solana.com/tx/${hash}?cluster=devnet`}
      target="_blank"
      rel="noreferrer"
    >
      {hash.slice(0, 8)}…
      <ArrowUpRight size={12} weight="regular" aria-hidden="true" />
      <span className="sr-only">Open receipt on Solana Explorer</span>
    </a>
  );
}

export function ConsolePreview() {
  const [tab, setTab] = useState<TabId>('status');
  const [state, setState] = useState<StateId>('live');

  const onTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') next = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = TABS.length - 1;
    setTab(TABS[next].id);
    document.getElementById(`cp-tab-${TABS[next].id}`)?.focus();
  };

  const spent = state === 'empty' ? '$0.00' : state === 'at-limit' ? '$5.00' : '$0.18';
  const left = state === 'empty' ? '$5.00' : state === 'at-limit' ? '$0.00' : '$4.82';
  const calls = state === 'empty' ? '0' : state === 'at-limit' ? '141' : '27';
  const fill = state === 'empty' ? '0%' : state === 'at-limit' ? '100%' : '3.6%';

  const statusBody = () => {
    if (state === 'empty') {
      return (
        <div className="cp-empty">
          <p className="cp-empty__title">No calls recorded yet</p>
          <p className="cp-empty__body">
            Run a test 402 request to watch the policy check, the signature and the settlement land
            in the ledger.
          </p>
          <Link className="btn-control btn-control--primary" href="/app">
            Send test 402
          </Link>
        </div>
      );
    }

    return (
      <>
        {state === 'at-limit' && (
          <div className="cp-banner cp-banner--refused">
            <span className="cp-badge cp-badge--refused">REFUSED · PRE-SIGNATURE</span>
            <p>
              Daily limit reached. <span className="tabular">0 lamports spent</span> on the refused
              call, and nothing was signed.
            </p>
            <Link className="cp-banner__action" href="/app">
              Adjust limits
            </Link>
          </div>
        )}

        {state === 'duplicate' && (
          <div className="cp-banner cp-banner--pending">
            <span className="cp-badge cp-badge--pending">DUPLICATE · SKIPPED</span>
            <p>
              <span className="tabular">0 lamports spent</span> — the retry reused the original
              idempotency key and returned receipt{' '}
              <span className="mono">{PRIOR_RECEIPT.slice(0, 10)}…</span>
            </p>
          </div>
        )}

        {state === 'error' && (
          <div className="cp-banner cp-banner--refused">
            <p>Devnet RPC timeout — retry safe, nothing was signed.</p>
            <Link className="cp-banner__action" href="/app">
              Retry
            </Link>
          </div>
        )}

        <div className="cp-kpis">
          <div className="cp-kpi">
            <span className="cp-k">Spent today</span>
            <span className="cp-v tabular">{spent}</span>
            <span className="cp-meter" aria-hidden="true">
              <span
                className={`cp-meter__fill${state === 'at-limit' ? ' is-locked' : ''}`}
                style={{ width: fill }}
              />
            </span>
            <span className="cp-note tabular">Daily limit $5.00</span>
          </div>
          <div className="cp-kpi">
            <span className="cp-k">Budget left</span>
            <span className="cp-v tabular">{left}</span>
            <span className="cp-note">Caps checked before every signature</span>
          </div>
          <div className="cp-kpi">
            <span className="cp-k">Wallet balance</span>
            <span className="cp-v tabular">7.40 dUSD</span>
            <span className="cp-note mono">7vX9…dQ2m</span>
          </div>
          <div className="cp-kpi">
            <span className="cp-k">Paid calls</span>
            <span className="cp-v tabular">{calls}</span>
            <span className="cp-note tabular">
              {state === 'at-limit' ? 'median 112 ms' : 'median 98 ms'} · 0 errors
            </span>
          </div>
        </div>

        <div className="cp-recent" aria-label="Recent activity">
          <div className="cp-recent__head">
            <span className="cp-recent__title">Recent activity</span>
            <span className="cp-recent__meta">Latest two calls</span>
          </div>
          {RECENT[state].map((row) => (
            <div className="cp-recent__row" key={`${row.time}-${row.endpoint}`}>
              <span className="cp-recent__time tabular">{row.time}</span>
              <span className="cp-recent__endpoint mono">{row.endpoint}</span>
              <span className="cp-recent__amount tabular">{row.amount}</span>
              <span className={`cp-badge cp-badge--${row.tone}`}>{row.badge}</span>
            </div>
          ))}
        </div>
      </>
    );
  };

  const jobBody = () => {
    if (state === 'empty') {
      return (
        <div className="cp-empty">
          <p className="cp-empty__title">No run in flight</p>
          <p className="cp-empty__body">
            Give the demo agent a goal and every step shows up here as it quotes, checks and settles.
          </p>
          <Link className="btn-control btn-control--primary" href="/app">
            Run demo task
          </Link>
        </div>
      );
    }

    const steps: Array<{
      label: string;
      detail: string;
      tone: 'done' | 'refused' | 'pending' | 'error';
    }> =
      state === 'at-limit'
        ? [
            { label: 'Quoted', detail: '$0.05 from Sheet OCR', tone: 'done' },
            {
              label: 'Policy checked',
              detail: 'Daily limit reached — no signature built',
              tone: 'refused',
            },
            { label: 'Signed', detail: 'Skipped', tone: 'pending' },
            { label: 'Settled', detail: 'Skipped', tone: 'pending' },
          ]
        : state === 'duplicate'
          ? [
              { label: 'Quoted', detail: '$0.02 from Market Intel', tone: 'done' },
              {
                label: 'Policy checked',
                detail: 'Idempotency key already settled',
                tone: 'pending',
              },
              { label: 'Signed', detail: 'Replayed, not re-signed', tone: 'pending' },
              {
                label: 'Settled',
                detail: `Original receipt ${PRIOR_RECEIPT.slice(0, 10)}…`,
                tone: 'done',
              },
            ]
          : state === 'error'
            ? [
                { label: 'Quoted', detail: '$0.02 from Market Intel', tone: 'done' },
                { label: 'Policy checked', detail: 'Under cap, inside budget', tone: 'done' },
                { label: 'Signed', detail: 'Signature built', tone: 'done' },
                { label: 'Settled', detail: 'Devnet RPC timeout — retry safe', tone: 'error' },
              ]
            : [
                { label: 'Quoted', detail: '$0.02 from Market Intel', tone: 'done' },
                {
                  label: 'Policy checked',
                  detail: 'Under $0.25 cap, inside $5.00 budget',
                  tone: 'done',
                },
                { label: 'Signed', detail: '5,000 lamports', tone: 'done' },
                { label: 'Settled', detail: '98 ms · balance verified on chain', tone: 'done' },
              ];

    return (
      <ol className="cp-steps">
        {steps.map((step) => (
          <li className={`cp-step cp-step--${step.tone}`} key={step.label}>
            <span className="cp-step__dot" aria-hidden="true" />
            <span className="cp-step__label">{step.label}</span>
            <span className="cp-step__detail tabular">{step.detail}</span>
          </li>
        ))}
      </ol>
    );
  };

  const limitsBody = () => (
    <>
      <div className="cp-limits">
        <div className="cp-limit">
          <span className="cp-k">Per-call cap</span>
          <span className="cp-v tabular">$0.25</span>
          <span className="cp-note">Anything above this is refused before a signature exists</span>
        </div>
        <div className="cp-limit">
          <span className="cp-k">Daily limit</span>
          <span className="cp-v tabular">$5.00</span>
          <span className="cp-note tabular">{spent} spent today</span>
        </div>
        <div className="cp-limit">
          <span className="cp-k">Payee allowlist</span>
          <span className="cp-v tabular">4 vendors</span>
          <span className="cp-note">An unknown payee is a refusal, not a prompt</span>
        </div>
      </div>

      {state === 'at-limit' && (
        <div className="cp-banner cp-banner--refused">
          <p>The daily limit is the thing stopping this run. Raise it to resume buying.</p>
          <Link className="cp-banner__action" href="/app">
            Adjust limits
          </Link>
        </div>
      )}

      {state === 'error' && (
        <div className="cp-banner cp-banner--refused">
          <p>Limits were not saved — the wallet service did not answer.</p>
          <Link className="cp-banner__action" href="/app">
            Retry
          </Link>
        </div>
      )}

      <p className="cp-footnote">
        Caps are enforced by the wallet service, not by the page you are looking at.
      </p>
    </>
  );

  const ledgerBody = () => {
    if (state === 'empty') {
      return (
        <div className="cp-empty">
          <p className="cp-empty__title">The ledger is empty</p>
          <p className="cp-empty__body">
            Every settled call, refusal and replay lands here with its amount, settle time and
            explorer receipt.
          </p>
          <Link className="btn-control btn-control--primary" href="/app">
            Send test 402
          </Link>
        </div>
      );
    }

    return (
      <>
        {state === 'error' && (
          <div className="cp-banner cp-banner--refused">
            <p>Devnet RPC timeout — retry safe, nothing was signed.</p>
            <Link className="cp-banner__action" href="/app">
              Retry
            </Link>
          </div>
        )}

        <div className="cp-rows" role="table" aria-label="Recent ledger rows">
          <div className="cp-rows__head" role="row">
            <span role="columnheader">Time</span>
            <span role="columnheader">Vendor / endpoint</span>
            <span role="columnheader">Amount</span>
            <span role="columnheader">Decision</span>
            <span role="columnheader">Settle</span>
            <span role="columnheader">Receipt</span>
          </div>

          {state === 'at-limit' && (
            <div className="cp-rows__row" role="row">
              <span role="cell" className="tabular">
                14:32:06
              </span>
              <span role="cell" className="mono">
                /v1/vision/pdf
              </span>
              <span role="cell" className="tabular">
                $0.05
              </span>
              <span role="cell">
                <span className="cp-badge cp-badge--refused">REFUSED</span>
              </span>
              <span role="cell" className="tabular">
                0 ms
              </span>
              <span role="cell" className="cp-muted">
                none
              </span>
            </div>
          )}

          {state === 'duplicate' && (
            <div className="cp-rows__row" role="row">
              <span role="cell" className="tabular">
                14:31:58
              </span>
              <span role="cell" className="mono">
                /v1/search/live
              </span>
              <span role="cell" className="tabular">
                $0.00
              </span>
              <span role="cell">
                <span className="cp-badge cp-badge--pending">DUPLICATE</span>
              </span>
              <span role="cell" className="tabular">
                —
              </span>
              <span role="cell">
                <ExplorerLink hash={PRIOR_RECEIPT} />
              </span>
            </div>
          )}

          <div className="cp-rows__row" role="row">
            <span role="cell" className="tabular">
              14:31:32
            </span>
            <span role="cell" className="mono">
              /v1/search/live
            </span>
            <span role="cell" className="tabular">
              $0.02
            </span>
            <span role="cell">
              <span className="cp-badge cp-badge--settled">SETTLED</span>
            </span>
            <span role="cell" className="tabular">
              98 ms
            </span>
            <span role="cell">
              <ExplorerLink hash={RECEIPT} />
            </span>
          </div>

          <div className="cp-rows__row" role="row">
            <span role="cell" className="tabular">
              14:29:11
            </span>
            <span role="cell" className="mono">
              /v1/render/page
            </span>
            <span role="cell" className="tabular">
              $0.03
            </span>
            <span role="cell">
              <span className="cp-badge cp-badge--settled">SETTLED</span>
            </span>
            <span role="cell" className="tabular">
              94 ms
            </span>
            <span role="cell">
              <ExplorerLink hash={RECEIPT} />
            </span>
          </div>

          <div className="cp-rows__row" role="row">
            <span role="cell" className="tabular">
              14:27:45
            </span>
            <span role="cell" className="mono">
              /v1/vision/pdf
            </span>
            <span role="cell" className="tabular">
              $0.05
            </span>
            <span role="cell">
              <span className="cp-badge cp-badge--settled">SETTLED</span>
            </span>
            <span role="cell" className="tabular">
              101 ms
            </span>
            <span role="cell">
              <ExplorerLink hash={RECEIPT} />
            </span>
          </div>
        </div>
      </>
    );
  };

  return (
    <section className="console-preview" aria-labelledby="console-preview-title">
      <div className="console-preview__head">
        <h2 className="heading-2" id="console-preview-title">
          The console, before the account
        </h2>
        <p className="console-preview__lede">
          Four panels, the same ones on <span className="mono">/app</span>. Switch the state pills to
          see what a live run, an empty ledger, a refusal, a replay and a devnet failure each look
          like.
        </p>
      </div>

      <div className="console-shell">
        <div className="console-shell__bar">
          <span className="console-shell__brand">
            <BrandMark size={18} />
            <span>Stipend</span>
          </span>
          <span className="console-shell__agent">demo agent</span>
          <span className="console-shell__wallet mono">7vX9…dQ2m</span>
          <span className="console-shell__net">devnet</span>
        </div>

        <div className="console-shell__controls">
          <div className="console-tabs" role="tablist" aria-label="Console panels">
            {TABS.map((item, index) => (
              <button
                key={item.id}
                id={`cp-tab-${item.id}`}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                aria-controls="cp-panel"
                tabIndex={tab === item.id ? 0 : -1}
                className={`console-tab${tab === item.id ? ' is-active' : ''}`}
                onClick={() => setTab(item.id)}
                onKeyDown={(event) => onTabKeyDown(event, index)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="console-shell__states" role="group" aria-label="Preview state">
            {STATES.map((id) => (
              <button
                key={id}
                type="button"
                className={`cp-state${state === id ? ' is-active' : ''}`}
                aria-pressed={state === id}
                onClick={() => setState(id)}
              >
                {STATE_LABELS[id]}
              </button>
            ))}
          </div>
        </div>

        <div
          id="cp-panel"
          role="tabpanel"
          aria-labelledby={`cp-tab-${tab}`}
          tabIndex={0}
          className="console-panel"
        >
          {tab === 'status' && statusBody()}
          {tab === 'job' && jobBody()}
          {tab === 'limits' && limitsBody()}
          {tab === 'ledger' && ledgerBody()}
        </div>

        <p className="console-shell__foot">
          Preview data. Nothing in this panel was signed or sent.
        </p>
      </div>
    </section>
  );
}
