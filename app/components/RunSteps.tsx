'use client';

import { useEffect, useState } from 'react';
import { ArrowUpRight } from '@phosphor-icons/react';
import type { Run, RunStep } from '../types';
import { explorerTx, shortAddress, usd } from '../types';

function outputLines(step: RunStep): string[] {
  const output = step.output as
    | {
        notes?: string[];
        memo?: string;
        signals?: Array<{ title: string; points: number; comments?: number; date?: string; url?: string }>;
      }
    | undefined;
  if (!output) return [];
  if (Array.isArray(output.signals)) {
    return output.signals.map(
      (signal) =>
        `${signal.title} — ${signal.points} pts${signal.comments ? `, ${signal.comments} comments` : ''}${
          signal.date ? ` (${signal.date})` : ''
        }`,
    );
  }
  if (Array.isArray(output.notes)) return output.notes;
  if (typeof output.memo === 'string') return [output.memo];
  return [];
}

const isWorking = (step: RunStep) => step.status === 'quoting' || step.status === 'settling';
const isDone = (step: RunStep) => !isWorking(step);
const isDuplicate = (step: RunStep) =>
  /duplicate|replay|idempotent/i.test(`${step.reason ?? ''} ${step.note ?? ''}`);

type Leg = { label: string; state: 'pending' | 'active' | 'done' | 'ok' | 'denied' };

function legsFor(step: RunStep): Leg[] {
  if (isDuplicate(step)) {
    return [
      { label: 'Quoted', state: 'done' },
      { label: 'Duplicate', state: 'denied' },
    ];
  }
  switch (step.status) {
    case 'quoting':
      return [
        { label: 'Quoted', state: 'active' },
        { label: 'Policy Checked', state: 'pending' },
        { label: 'Signed', state: 'pending' },
        { label: 'Settled', state: 'pending' },
      ];
    case 'settling':
      return [
        { label: 'Quoted', state: 'done' },
        { label: 'Policy Checked', state: 'done' },
        { label: 'Signed', state: 'active' },
        { label: 'Settled', state: 'pending' },
      ];
    case 'settled':
      return [
        { label: 'Quoted', state: 'done' },
        { label: 'Policy Checked', state: 'done' },
        { label: 'Signed', state: 'done' },
        { label: 'Settled', state: 'ok' },
      ];
    case 'denied':
      return [
        { label: 'Quoted', state: 'done' },
        { label: 'Policy Checked', state: 'denied' },
      ];
    case 'error':
      return [
        { label: 'Quoted', state: 'done' },
        { label: 'Failed', state: 'denied' },
      ];
    default:
      return [];
  }
}

function badgeFor(step: RunStep): { label: string; className: string } {
  if (isDuplicate(step)) return { label: 'DUPLICATE', className: 'cx-badge--duplicate' };
  switch (step.status) {
    case 'quoting':
      return { label: 'QUOTING', className: 'cx-badge--pending' };
    case 'settling':
      return { label: 'SETTLING', className: 'cx-badge--pending' };
    case 'settled':
      return { label: 'SETTLED', className: 'cx-badge--settled' };
    case 'denied':
      return { label: 'REFUSED', className: 'cx-badge--refused' };
    default:
      return { label: 'ERROR', className: 'cx-badge--error' };
  }
}

/** Its own component so the clock ticks without re-rendering finished rows. */
function Clock({ since }: { since: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(timer);
  }, []);
  const elapsed = Math.max(0, (now - Date.parse(since)) / 1000);
  return <span className="cx-runprogress-clock">{elapsed.toFixed(1)}s</span>;
}

export function RunSteps({ run, onStart }: { run: Run | null; onStart?: () => void }) {
  if (!run) {
    return (
      <div className="cx-empty">
        <span>
          <strong>No run yet.</strong> Run a demo task to watch the pipeline move from quote to
          settlement.
        </span>
      </div>
    );
  }

  const steps = run.steps ?? [];
  const done = steps.filter(isDone);
  const current = steps.filter(isWorking)[0];
  const total = run.mode === 'rogue' ? 2 : 3;
  const visible = steps.filter((step) => isDone(step) || step === current);

  return (
    <>
      {current && (
        <div className="cx-runprogress" role="status" aria-live="polite">
          <span className="cx-runprogress-label">
            {current.status === 'quoting'
              ? `Checking policy… quoting ${current.serviceName}`
              : `Settling on devnet… ${current.serviceName}`}
          </span>
          <Clock since={current.startedAt} />
          <span className="cx-runprogress-rail" aria-hidden="true">
            <span className="cx-runprogress-shimmer" />
          </span>
        </div>
      )}

      {visible.length === 0 && (
        <div className="cx-empty">
          <span>
            {run.status === 'running'
              ? 'Starting the run…'
              : run.status === 'error'
                ? 'The run failed before buying anything.'
                : 'Nothing was bought.'}
          </span>
        </div>
      )}

      <ol className="cx-steps">
        {visible.map((step) => {
          const badge = badgeFor(step);
          const legs = legsFor(step);
          return (
            <li key={step.index} className={`cx-step cx-step--${step.status}`}>
              <div className="cx-step-head">
                <span className="cx-step-name">{step.serviceName}</span>
                <span className="cx-step-price">{usd(step.price)}</span>
                <span className={`cx-badge ${badge.className}`}>{badge.label}</span>
              </div>

              <div className="cx-pipe" aria-label="Payment pipeline">
                {legs.map((leg, index) => (
                  <span key={leg.label} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    {index > 0 && (
                      <span className="cx-pipe-arrow" aria-hidden="true">
                        →
                      </span>
                    )}
                    <span className="cx-leg" data-state={leg.state === 'pending' ? undefined : leg.state}>
                      {leg.label}
                    </span>
                  </span>
                ))}
              </div>

              {isWorking(step) && (
                <div aria-hidden="true">
                  <div className="cx-skel-row">
                    <span className="cx-skel cx-skel--wide" />
                    <span className="cx-skel cx-skel--short" />
                  </div>
                  <div className="cx-skel-row">
                    <span className="cx-skel cx-skel--wide" />
                    <span className="cx-skel cx-skel--short" />
                  </div>
                </div>
              )}

              <div className="cx-step-body">
                {step.status === 'denied' && (
                  <p>
                    <strong>The vendor wanted {usd(step.price)}.</strong> {step.reason}. Nothing was
                    signed, so nothing was paid.
                  </p>
                )}

                {step.status === 'error' && <p>{step.reason}</p>}

                {step.status === 'settled' && (
                  <>
                    <ul className="cx-step-out">
                      {outputLines(step).map((line, index) => (
                        <li key={index}>{line}</li>
                      ))}
                    </ul>
                    <p>
                      {step.engine === 'model'
                        ? `Written by ${step.model}`
                        : step.engine === 'fetch'
                          ? 'Read from the live source'
                          : 'Written from a fixed template'}
                      {step.computeMs !== undefined && ` in ${Math.round(step.computeMs / 100) / 10}s`}
                      {step.source === 'none' && ' · the source had nothing for this query'}
                    </p>
                    {step.signature && (
                      <a
                        className="cx-step-link cx-mono"
                        href={explorerTx(step.signature)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Receipt {shortAddress(step.signature, 5)}
                        <ArrowUpRight size={12} weight="regular" aria-hidden="true" />
                      </a>
                    )}
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {run.status === 'error' && (
        <div className="cx-banner cx-banner--error" role="alert">
          <span className="cx-banner-text">
            The run stopped before finishing{run.error ? `: ${run.error}` : '.'} Any step already
            marked settled still landed on chain.
          </span>
          {onStart && (
            <button type="button" className="cx-btn cx-btn--ghost cx-btn--small" onClick={onStart}>
              Retry
            </button>
          )}
        </div>
      )}

      {run.status === 'complete' && done.length > 0 && (
        <p className="cx-runfoot">
          {done.filter((step) => step.status === 'settled').length} of {total} bought · {usd(run.spend)}
          {run.refused > 0 && ` · ${run.refused} refused`}
        </p>
      )}
    </>
  );
}
