'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

const DAILY_LIMIT = 1.0;
const FILL_TO = 0.96;
const CAP_PRESETS = [0.05, 0.25, 1.0] as const;

type Request = {
  id: string;
  label: string;
  amount: number;
  endpoint: string;
  vendor: string;
};

const REQUESTS: Request[] = [
  { id: 'search', label: 'Live search', amount: 0.02, endpoint: 'POST /v1/search/live', vendor: 'Market Intel' },
  { id: 'render', label: 'Rendered page', amount: 0.03, endpoint: 'POST /v1/render/page', vendor: 'Page Render' },
  { id: 'vision', label: 'PDF vision pass', amount: 0.05, endpoint: 'POST /v1/vision/pdf', vendor: 'Sheet OCR' },
  { id: 'bulk', label: 'Bulk scrape', amount: 1.4, endpoint: 'POST /v1/scrape/bulk', vendor: 'Bulk Scrape' },
];

type Outcome = 'allow' | 'refused-cap' | 'at-limit' | 'duplicate';

type Trace = {
  request: Request;
  outcome: Outcome;
  signature: string | null;
  idempotencyKey: string;
  capAtDecision: number;
  spentAtDecision: number;
  priorSignature: string | null;
  priorAllowed: boolean;
};

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

/** Same seed, same characters — the receipt stays put across re-renders. */
function simulateSignature(seed: string): string {
  let hash = 2166136261;
  let out = '';
  for (let i = 0; i < 88; i += 1) {
    hash ^= seed.charCodeAt(i % seed.length) + i;
    hash = Math.imul(hash, 16777619) >>> 0;
    out += B58[hash % B58.length];
  }
  return out;
}

const usd = (value: number) => `$${value.toFixed(2)}`;

export function PolicyGate() {
  const [capInput, setCapInput] = useState('0.25');
  const [spentToday, setSpentToday] = useState(0);
  const [trace, setTrace] = useState<Trace | null>(null);
  const [settled, setSettled] = useState(false);
  const [lastRequestId, setLastRequestId] = useState<string | null>(null);
  const [lastTrace, setLastTrace] = useState<Trace | null>(null);

  const traceRef = useRef<HTMLDivElement | null>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const frameRef = useRef<number | null>(null);
  const revealRef = useRef<number | null>(null);

  const killMotion = useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    if (revealRef.current !== null) {
      window.clearTimeout(revealRef.current);
      revealRef.current = null;
    }
    timelineRef.current?.kill();
    timelineRef.current = null;
  }, []);

  useEffect(() => killMotion, [killMotion]);

  /** Paints the final trace even if the tab was in the background and rAF stalled. */
  const revealTrace = useCallback(() => {
    const root = traceRef.current;
    root?.querySelectorAll<HTMLElement>('.gate-beat').forEach((beat) => {
      beat.style.removeProperty('opacity');
      beat.style.removeProperty('visibility');
      beat.style.removeProperty('transform');
    });
    setSettled(true);
  }, []);

  const parsedCap = Number.parseFloat(capInput);
  const capInvalid = !Number.isFinite(parsedCap) || parsedCap < 0.01;
  const perCallCap = capInvalid ? CAP_PRESETS[1] : parsedCap;

  const progress = Math.min(1, spentToday / DAILY_LIMIT);
  const atLimit = spentToday >= DAILY_LIMIT - 1e-9;

  const runTrace = (next: Trace) => {
    killMotion();
    setTrace(next);
    setSettled(false);

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduced) {
      setSettled(true);
      return;
    }

    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      const root = traceRef.current;
      if (!root) return;
      const beats = root.querySelectorAll('.gate-beat');
      const tl = gsap.timeline({
        onComplete: () => {
          if (revealRef.current !== null) {
            window.clearTimeout(revealRef.current);
            revealRef.current = null;
          }
          setSettled(true);
        },
      });
      tl.fromTo(
        beats,
        { autoAlpha: 0, y: 10 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.14,
          stagger: 0.14,
          ease: 'power2.out',
          clearProps: 'opacity,visibility,transform',
        },
      );
      timelineRef.current = tl;

      // Safety net: a background tab throttles rAF, and the trace must never
      // stay hidden just because the ticker paused.
      revealRef.current = window.setTimeout(() => {
        revealRef.current = null;
        timelineRef.current?.kill();
        timelineRef.current = null;
        revealTrace();
      }, 620);
    });
  };

  const handleRequest = (request: Request) => {
    if (capInvalid) return;

    const isDuplicate = lastRequestId === request.id;
    const signature = simulateSignature(`${request.id}:${request.endpoint}`);
    const idempotencyKey = simulateSignature(`${request.id}:idempotency`).slice(0, 24);

    let outcome: Outcome;
    if (isDuplicate) outcome = 'duplicate';
    else if (request.amount > perCallCap + 1e-9) outcome = 'refused-cap';
    else if (spentToday + request.amount > DAILY_LIMIT + 1e-9) outcome = 'at-limit';
    else outcome = 'allow';

    const nextSpent =
      outcome === 'allow' ? Math.round((spentToday + request.amount) * 100) / 100 : spentToday;

    const next: Trace = {
      request,
      outcome,
      signature: outcome === 'allow' ? signature : null,
      idempotencyKey,
      capAtDecision: perCallCap,
      spentAtDecision: spentToday,
      priorSignature: lastTrace?.signature ?? null,
      priorAllowed: lastTrace?.outcome === 'allow',
    };

    setSpentToday(nextSpent);
    setLastRequestId(request.id);
    setLastTrace(next);
    runTrace(next);
  };

  const reset = () => {
    killMotion();
    setSpentToday(0);
    setTrace(null);
    setSettled(false);
    setLastRequestId(null);
    setLastTrace(null);
  };

  /**
   * Puts the day's spend a nickel under the limit so one `PDF vision pass`
   * ($0.05) demonstrates AT-LIMIT. The replay key is cleared too: otherwise a
   * repeat click would resolve as a duplicate before the cap is ever checked.
   */
  const fillToLimit = () => {
    killMotion();
    setSpentToday(FILL_TO);
    setTrace(null);
    setSettled(false);
    setLastRequestId(null);
    setLastTrace(null);
  };

  const canFill = spentToday < FILL_TO - 1e-9;

  const traceOutcome = trace
    ? {
        allow: {
          badge: 'ALLOW · SIGNED',
          toneVar: 'var(--status-settled-dark)',
        },
        'refused-cap': {
          badge: 'REFUSED · OVER CALL CAP',
          toneVar: 'var(--status-refused-dark)',
        },
        'at-limit': {
          badge: 'AT-LIMIT · DAILY CAP REACHED',
          toneVar: 'var(--status-refused-dark)',
        },
        duplicate: {
          badge: 'DUPLICATE · IDEMPOTENT REPLAY',
          toneVar: 'var(--status-pending-dark)',
        },
      }[trace.outcome]
    : null;

  const traceStatus = !trace
    ? { label: 'Idle', tone: 'idle' }
    : !settled
      ? { label: 'Tracing', tone: 'tracing' }
      : trace.outcome === 'allow'
        ? { label: 'Allowed', tone: 'settled' }
        : trace.outcome === 'duplicate'
          ? { label: 'Duplicate', tone: 'pending' }
          : trace.outcome === 'at-limit'
            ? { label: 'At limit', tone: 'refused' }
            : { label: 'Refused', tone: 'refused' };

  return (
    <div className="policy-gate">
      <div className="gate-grid">
        <div className="gate-controls">
          <div className="gate-block">
            <div className="gate-block__head">
              <label className="gate-label" htmlFor="per-call-cap">
                Per-call cap
              </label>
              <div className={`gate-cap-input${capInvalid ? ' is-invalid' : ''}`}>
                <span className="gate-cap-input__prefix" aria-hidden="true">
                  $
                </span>
                <input
                  id="per-call-cap"
                  className="tabular"
                  type="number"
                  inputMode="decimal"
                  min={0.01}
                  step={0.01}
                  value={capInput}
                  aria-invalid={capInvalid}
                  aria-describedby={capInvalid ? 'per-call-cap-error' : undefined}
                  onChange={(event) => setCapInput(event.target.value)}
                  onBlur={() => {
                    if (!capInvalid) setCapInput(parsedCap.toFixed(2));
                  }}
                />
              </div>
            </div>
            <div className="gate-presets" role="group" aria-label="Per-call cap presets">
              {CAP_PRESETS.map((preset) => {
                const active = !capInvalid && Math.abs(perCallCap - preset) < 0.0001;
                return (
                  <button
                    key={preset}
                    type="button"
                    className={`gate-preset${active ? ' is-active' : ''}`}
                    aria-pressed={active}
                    onClick={() => setCapInput(preset.toFixed(2))}
                  >
                    {usd(preset)}
                  </button>
                );
              })}
            </div>
            {capInvalid && (
              <p className="gate-error" id="per-call-cap-error" role="alert">
                Cap must be at least $0.01.
              </p>
            )}
          </div>

          <div className="gate-block gate-block--budget">
            <div className="gate-block__head">
              <span className="gate-label">Spent today</span>
              <span className="gate-value tabular">
                {usd(spentToday)} <span className="gate-value__limit">/ {usd(DAILY_LIMIT)}</span>
              </span>
            </div>
            <div
              className={`gate-meter${atLimit ? ' is-locked' : ''}`}
              role="progressbar"
              aria-label="Daily budget used"
              aria-valuemin={0}
              aria-valuemax={DAILY_LIMIT}
              aria-valuenow={Math.min(spentToday, DAILY_LIMIT)}
              aria-valuetext={`${usd(spentToday)} of ${usd(DAILY_LIMIT)}`}
            >
              <span className="gate-meter__fill" style={{ width: `${progress * 100}%` }} />
            </div>
            <div className="gate-budget-actions">
              <button type="button" className="gate-reset" onClick={reset}>
                Reset
              </button>
              {canFill && (
                <button type="button" className="gate-reset" onClick={fillToLimit}>
                  Fill to {usd(FILL_TO)}
                </button>
              )}
            </div>
          </div>

          <div className="gate-requests" role="group" aria-label="One-click agent requests">
            {REQUESTS.map((request) => (
              <button
                key={request.id}
                type="button"
                className={`gate-request${lastRequestId === request.id ? ' is-last' : ''}`}
                disabled={capInvalid}
                onClick={() => handleRequest(request)}
              >
                <span className="gate-request__label">{request.label}</span>
                <span className="gate-request__price tabular">{usd(request.amount)}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="gate-trace" ref={traceRef}>
          <div className="gate-trace__head">
            <span className="gate-trace__title">Live S-402 trace</span>
            <span className={`gate-trace__status gate-trace__status--${traceStatus.tone}`}>
              <span className="gate-trace__dot" aria-hidden="true" />
              {traceStatus.label}
            </span>
          </div>

          <div className="gate-trace__body">
            {!trace && (
              <div className="gate-empty">
                <p className="gate-empty__title">Select a request to run the S-402 gate</p>
                <p className="gate-empty__body">
                  Every request is evaluated against your per-call cap, daily limit, and replay key
                  before any signature exists.
                </p>
                <dl className="gate-empty__legend">
                  <div className="gate-empty__legend-row">
                    <dt className="gate-empty__legend-label">Quote</dt>
                    <dd className="gate-empty__legend-value">
                      <span className="mono">HTTP 402</span> · vendor endpoint &amp; price
                    </dd>
                  </div>
                  <div className="gate-empty__legend-row">
                    <dt className="gate-empty__legend-label">Policy</dt>
                    <dd className="gate-empty__legend-value">
                      Per-call cap, daily budget, replay check
                    </dd>
                  </div>
                  <div className="gate-empty__legend-row">
                    <dt className="gate-empty__legend-label">Outcome</dt>
                    <dd className="gate-empty__legend-value">
                      Signed in <span className="tabular">98 ms</span> or refused with{' '}
                      <span className="tabular">0 lamports</span>
                    </dd>
                  </div>
                </dl>
              </div>
            )}

            {trace && traceOutcome && (
              <div
                className={`gate-trace__inner${settled ? ' is-settled' : ' is-tracing'}`}
              >
                <div className="gate-beat">
                  <span className="gate-beat__label">Quote received</span>
                  <p className="gate-beat__line">
                    <span className="mono">HTTP 402</span>
                    <span className="gate-beat__sep" aria-hidden="true">
                      ·
                    </span>
                    <span className="tabular">{usd(trace.request.amount)}</span>
                    <span className="gate-beat__sep" aria-hidden="true">
                      ·
                    </span>
                    <span className="mono gate-beat__endpoint">{trace.request.endpoint}</span>
                  </p>
                </div>

                <div className="gate-beat">
                  <span className="gate-beat__label">Policy check</span>
                  {settled ? (
                    <p className="gate-beat__line gate-beat__line--wrap">
                      {trace.outcome === 'allow' &&
                        `Under the ${usd(trace.capAtDecision)} per-call cap, and inside the ${usd(
                          DAILY_LIMIT,
                        )} daily budget.`}
                      {trace.outcome === 'refused-cap' &&
                        `${usd(trace.request.amount)} is above your ${usd(
                          trace.capAtDecision,
                        )} per-call cap, so no signature was built.`}
                      {trace.outcome === 'at-limit' &&
                        `${usd(trace.spentAtDecision)} of ${usd(
                          DAILY_LIMIT,
                        )} is already spent, and this call adds ${usd(trace.request.amount)}.`}
                      {trace.outcome === 'duplicate' &&
                        `Same request, same idempotency key — the wallet replays the recorded answer instead of signing again.`}
                    </p>
                  ) : (
                    <p className="gate-beat__line gate-beat__line--wrap gate-beat__line--pending">
                      Checking per-call cap, daily budget, and replay key…
                    </p>
                  )}
                </div>

                <div className="gate-beat">
                  <span className="gate-beat__label">Decision</span>
                  <span className="gate-badge" style={{ color: traceOutcome.toneVar }}>
                    {traceOutcome.badge}
                  </span>

                  {trace.outcome === 'allow' && (
                    <>
                      <p className="gate-beat__line tabular">
                        Solana Devnet · 5,000 lamports · 98 ms
                      </p>
                      <p className="mono gate-hash">
                        {trace.signature}
                        <span className="gate-hash__note">simulated receipt</span>
                      </p>
                    </>
                  )}

                  {trace.outcome === 'refused-cap' && (
                    <>
                      <p className="gate-beat__line tabular">
                        0 lamports spent · no signature built
                      </p>
                      <p className="gate-beat__hint">
                        Raise the per-call cap above {usd(trace.request.amount)} — and the daily budget
                        with it — then send it again.
                      </p>
                    </>
                  )}

                  {trace.outcome === 'at-limit' && (
                    <>
                      <p className="gate-beat__line tabular">
                        0 lamports spent · {usd(trace.spentAtDecision)} of {usd(DAILY_LIMIT)} used
                      </p>
                      <button type="button" className="gate-inline-action" onClick={reset}>
                        Reset budget
                      </button>
                    </>
                  )}

                  {trace.outcome === 'duplicate' && (
                    <>
                      <p className="gate-beat__line tabular">0 lamports spent</p>
                      <p className="gate-beat__line gate-beat__line--wrap">
                        Idempotency key <span className="mono">{trace.idempotencyKey}</span>
                        {trace.priorAllowed && trace.priorSignature ? (
                          <>
                            {' '}
                            · original receipt{' '}
                            <span className="mono">{trace.priorSignature.slice(0, 12)}…</span>
                          </>
                        ) : (
                          ' · the earlier attempt has no receipt to replay'
                        )}
                      </p>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          <span className="sr-only" role="status">
            {!trace
              ? 'Policy gate idle.'
              : settled
                ? `${traceOutcome?.badge}. ${usd(spentToday)} of ${usd(DAILY_LIMIT)} spent today.`
                : 'Checking policy…'}
          </span>
        </div>
      </div>

      <p className="gate-foot">Interactive simulation — nothing is signed on-chain here.</p>
    </div>
  );
}
