'use client';

import { useEffect, useRef, useState } from 'react';

type PolicyStep = {
  id: string;
  method: string;
  arg: string;
  cost: string;
  costNum: number;
  outcome: 'settled' | 'blocked';
  statusLabel: string;
  reason: string;
  runningSpent: string;
  runningRatio: number;
  y: number;
};

const STEPS: PolicyStep[] = [
  {
    id: 'search',
    method: 'exa.search',
    arg: '"pricing"',
    cost: '$0.02',
    costNum: 0.02,
    outcome: 'settled',
    statusLabel: '200 SETTLED',
    reason: 'under $0.25 cap · 0.1s',
    runningSpent: '$0.02',
    runningRatio: 0.02,
    y: 80,
  },
  {
    id: 'scrape',
    method: 'firecrawl.scrape',
    arg: 'url',
    cost: '$0.03',
    costNum: 0.03,
    outcome: 'settled',
    statusLabel: '200 SETTLED',
    reason: 'under $0.25 cap · 0.1s',
    runningSpent: '$0.05',
    runningRatio: 0.05,
    y: 140,
  },
  {
    id: 'pdf',
    method: 'pdf.extract',
    arg: 'q4.pdf',
    cost: '$0.05',
    costNum: 0.05,
    outcome: 'settled',
    statusLabel: '200 SETTLED',
    reason: 'under $0.25 cap · 0.1s',
    runningSpent: '$0.10',
    runningRatio: 0.1,
    y: 200,
  },
  {
    id: 'crawl',
    method: 'crawl.bulk',
    arg: '400_pages',
    cost: '$1.40',
    costNum: 1.4,
    outcome: 'blocked',
    statusLabel: '403 BLOCKED · $0',
    reason: 'exceeds $0.25 per-call cap',
    runningSpent: '$0.10',
    runningRatio: 0.1,
    y: 260,
  },
];

const GATE_X = 468;
const LEFT_END_X = 354;
const RIGHT_START_X = 576;
const RIGHT_W = 372;

/**
 * Flat 2D orthographic Policy Gate Signal Trace (Ethiack / Linear / Vercel style).
 * Real MCP tool calls stream left-to-right across a vertical vermilion cap hairline.
 * Calls under $0.25 pass through into the live receipt ledger; the $1.40 runaway call
 * stops cold on the hairline and stamps 403 BLOCKED · $0 without touching the balance.
 */
export function CoinGaugeFigure() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [stepIdx, setStepIdx] = useState(3);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(true);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.15 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (reduced || paused || !inView) return;
    const id = window.setInterval(() => {
      setStepIdx((prev) => (prev + 1) % STEPS.length);
    }, 2400);
    return () => window.clearInterval(id);
  }, [reduced, paused, inView]);

  const active = STEPS[stepIdx];
  const settledCount = stepIdx === 3 ? 3 : stepIdx + 1;

  return (
    <div
      ref={containerRef}
      className="diagram-open coin-gauge-open"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <svg
        className="diagram-svg coin-gauge-svg"
        viewBox="0 0 960 328"
        role="img"
        aria-label="MCP policy gate trace showing exa.search ($0.02), firecrawl.scrape ($0.03), and pdf.extract ($0.05) passing the $0.25 cap hairline into the settled ledger, while crawl.bulk ($1.40) is blocked at $0."
      >
        {/* Architectural corner registration marks */}
        {[
          [948, 12],
          [12, 316],
          [948, 316],
        ].map(([cx, cy], i) => (
          <g key={i} className="diag-crosshair" aria-hidden="true">
            <line x1={cx - 5} y1={cy} x2={cx + 5} y2={cy} />
            <line x1={cx} y1={cy - 5} x2={cx} y2={cy + 5} />
          </g>
        ))}

        {/* Column headers */}
        <text x="12" y="28" className="diag-kicker">
          AGENT · MCP TOOL STREAM
        </text>
        <text x={RIGHT_START_X} y="28" className="diag-kicker">
          SETTLED RECEIPTS &amp; DAILY BUDGET
        </text>

        {/* Vertical Vermilion Policy Gate Hairline */}
        <g>
          <line
            x1={GATE_X}
            y1="44"
            x2={GATE_X}
            y2="308"
            stroke="var(--accent)"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            opacity="0.7"
          />
          <line
            x1={GATE_X}
            y1="44"
            x2={GATE_X}
            y2="308"
            stroke="var(--accent)"
            strokeWidth="1.5"
            opacity="0.22"
          />
          {/* Policy Gate Crown Pill */}
          <rect
            x={GATE_X - 102}
            y="14"
            width="204"
            height="26"
            rx="13"
            fill="var(--page-elevated)"
            stroke="var(--accent)"
            strokeWidth="1.25"
          />
          <circle cx={GATE_X - 86} cy="27" r="3" fill="var(--accent)" />
          <text x={GATE_X + 7} y="30.5" className="diag-mono-accent" textAnchor="middle">
            CAP $0.25 · DAILY $1.00
          </text>
        </g>

        {/* Left Incoming Request Rows + Rails across Gate */}
        {STEPS.map((step, i) => {
          const isCurrent = i === stepIdx;
          const isPassed = step.outcome === 'settled' && i <= stepIdx;
          const isBlockedActive = step.outcome === 'blocked' && isCurrent;
          const top = step.y - 22;
          const railY = step.y;

          const railToGate = `M ${LEFT_END_X} ${railY} L ${GATE_X} ${railY}`;
          const railPastGate = `M ${GATE_X} ${railY} L ${RIGHT_START_X} ${railY}`;
          const railFull = `M ${LEFT_END_X} ${railY} L ${RIGHT_START_X} ${railY}`;

          return (
            <g
              key={step.id}
              onMouseEnter={() => setStepIdx(i)}
              style={{ cursor: 'pointer' }}
            >
              <path
                d={railToGate}
                fill="none"
                stroke={
                  isBlockedActive
                    ? 'var(--accent)'
                    : isCurrent || isPassed
                      ? 'var(--page-status-settled)'
                      : 'var(--page-hairline)'
                }
                strokeWidth={isCurrent ? '1.75' : '1.15'}
                opacity={isCurrent ? 1 : isPassed ? 0.45 : 0.7}
              />

              {step.outcome === 'settled' ? (
                <path
                  d={railPastGate}
                  fill="none"
                  stroke={isCurrent || isPassed ? 'var(--page-status-settled)' : 'var(--page-hairline)'}
                  strokeWidth={isCurrent ? '1.75' : '1.15'}
                  strokeDasharray={isCurrent || isPassed ? undefined : '2 3'}
                  opacity={isCurrent ? 1 : isPassed ? 0.45 : 0.6}
                />
              ) : (
                <path
                  d={`M ${GATE_X} ${railY} L ${GATE_X + 26} ${railY + 26} L ${RIGHT_START_X - 8} ${railY + 26}`}
                  fill="none"
                  stroke={isBlockedActive ? 'var(--accent)' : 'var(--page-hairline)'}
                  strokeWidth={isBlockedActive ? '1.5' : '1'}
                  strokeDasharray="3 3"
                  opacity={isBlockedActive ? 0.9 : 0.45}
                />
              )}

              {isCurrent && !reduced && (
                step.outcome === 'settled' ? (
                  <circle r="3.5" fill="var(--page-status-settled)">
                    <animateMotion
                      key={`pulse-${step.id}-${stepIdx}`}
                      dur="1.35s"
                      repeatCount="1"
                      fill="freeze"
                      path={railFull}
                      calcMode="spline"
                      keyTimes="0;1"
                      keySplines="0.2 0.7 0.2 1"
                    />
                  </circle>
                ) : (
                  <circle r="3.8" fill="var(--accent)">
                    <animateMotion
                      key={`pulse-blk-${stepIdx}`}
                      dur="0.85s"
                      repeatCount="1"
                      fill="freeze"
                      path={railToGate}
                      calcMode="spline"
                      keyTimes="0;1"
                      keySplines="0.2 0.8 0.2 1"
                    />
                  </circle>
                )
              )}

              {/* Gate Intersection Node */}
              <g>
                <circle
                  cx={GATE_X}
                  cy={railY}
                  r={isCurrent ? '10' : '8'}
                  fill="var(--page-ground)"
                  stroke={
                    step.outcome === 'blocked'
                      ? isBlockedActive
                        ? 'var(--accent)'
                        : 'var(--page-hairline)'
                      : isCurrent || isPassed
                        ? 'var(--page-status-settled)'
                        : 'var(--page-hairline)'
                  }
                  strokeWidth={isCurrent ? '1.75' : '1.15'}
                />
                {step.outcome === 'settled' ? (
                  <path
                    d={`M ${GATE_X - 3.5} ${railY} L ${GATE_X - 1} ${railY + 2.8} L ${GATE_X + 4} ${railY - 3}`}
                    fill="none"
                    stroke={isCurrent || isPassed ? 'var(--page-status-settled)' : 'var(--page-ink-muted)'}
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ) : (
                  <path
                    d={`M ${GATE_X - 3.2} ${railY - 3.2} L ${GATE_X + 3.2} ${railY + 3.2} M ${GATE_X + 3.2} ${railY - 3.2} L ${GATE_X - 3.2} ${railY + 3.2}`}
                    fill="none"
                    stroke={isBlockedActive ? 'var(--accent)' : 'var(--page-ink-muted)'}
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                )}
              </g>

              {/* Left Request Telemetry Pill */}
              <rect
                x="12"
                y={top}
                width={LEFT_END_X - 12}
                height="44"
                rx="8"
                fill="var(--page-elevated)"
                stroke={
                  isBlockedActive
                    ? 'var(--accent)'
                    : isCurrent
                      ? 'var(--page-status-settled)'
                      : 'var(--page-hairline)'
                }
                strokeWidth={isCurrent ? '1.4' : '1'}
              />
              <text x="26" y={railY + 4} className="diag-mono-muted">
                0{i + 1}
              </text>
              <text
                x="52"
                y={railY + 4}
                className={isCurrent ? 'diag-mono-strong' : 'diag-node-title'}
              >
                {step.method}
              </text>
              <text x="196" y={railY + 4} className="diag-mono-muted">
                ({step.arg})
              </text>
              <text
                x={LEFT_END_X - 14}
                y={railY + 4}
                textAnchor="end"
                className={
                  step.outcome === 'blocked'
                    ? 'diag-mono-accent'
                    : isCurrent
                      ? 'diag-mono-settled'
                      : 'diag-mono-strong'
                }
              >
                {step.cost}
              </text>
            </g>
          );
        })}

        {/* Right Zone: Settled Ledger Panel */}
        <g>
          <rect
            x={RIGHT_START_X}
            y="52"
            width={RIGHT_W}
            height="176"
            rx="10"
            fill="var(--page-elevated)"
            stroke="var(--page-hairline)"
            strokeWidth="1.15"
          />
          {STEPS.slice(0, 3).map((step, i) => {
            const visible = i < settledCount;
            const isCurrent = i === stepIdx;
            const rowY = step.y;
            return (
              <g key={step.id} opacity={visible ? 1 : 0.25}>
                {i > 0 && (
                  <line
                    x1={RIGHT_START_X + 16}
                    y1={rowY - 30}
                    x2={RIGHT_START_X + RIGHT_W - 16}
                    y2={rowY - 30}
                    stroke="var(--page-hairline)"
                    strokeWidth="1"
                  />
                )}
                <circle
                  cx={RIGHT_START_X + 24}
                  cy={rowY}
                  r="3.2"
                  fill={visible ? 'var(--page-status-settled)' : 'var(--page-hairline)'}
                />
                <text
                  x={RIGHT_START_X + 38}
                  y={rowY + 4}
                  className={isCurrent ? 'diag-mono-strong' : 'diag-node-title'}
                >
                  {step.method}
                </text>
                <text
                  x={RIGHT_START_X + RIGHT_W - 92}
                  y={rowY + 4}
                  className="diag-mono-settled"
                  textAnchor="end"
                >
                  {visible ? 'SETTLED' : 'QUEUED'}
                </text>
                <text
                  x={RIGHT_START_X + RIGHT_W - 18}
                  y={rowY + 4}
                  className="diag-mono-strong"
                  textAnchor="end"
                >
                  {step.cost}
                </text>
              </g>
            );
          })}
        </g>

        {/* Right Zone Bottom: Daily Budget & Refusal Telemetry Strip */}
        <g>
          <rect
            x={RIGHT_START_X}
            y="242"
            width={RIGHT_W}
            height="64"
            rx="10"
            fill="var(--page-elevated)"
            stroke={active.outcome === 'blocked' ? 'var(--accent)' : 'var(--page-hairline)'}
            strokeWidth={active.outcome === 'blocked' ? '1.35' : '1.15'}
          />
          <text x={RIGHT_START_X + 18} y="264" className="diag-kicker">
            {active.outcome === 'blocked' ? 'BLOCKED AT GATE · $0 SPENT' : 'DAILY ALLOWANCE SPENT'}
          </text>
          <text
            x={RIGHT_START_X + RIGHT_W - 18}
            y="265"
            textAnchor="end"
            className={active.outcome === 'blocked' ? 'diag-mono-accent' : 'diag-mono-strong'}
          >
            {active.runningSpent} / $1.00
          </text>

          <rect
            x={RIGHT_START_X + 18}
            y="280"
            width={RIGHT_W - 36}
            height="6"
            rx="3"
            fill="var(--page-band)"
          />
          <rect
            x={RIGHT_START_X + 18}
            y="280"
            width={Math.max(12, (RIGHT_W - 36) * active.runningRatio)}
            height="6"
            rx="3"
            fill="var(--page-status-settled)"
            style={{ transition: 'width 420ms cubic-bezier(0.2, 0.7, 0.2, 1)' }}
          />
        </g>
      </svg>

      {/* Hairline Telemetry Caption Bar */}
      <div className="coin-gauge-caption" aria-live="polite">
        <div className="coin-gauge-caption__left">
          <span
            className={`coin-gauge-dot ${
              active.outcome === 'settled' ? 'coin-gauge-dot--settled' : 'coin-gauge-dot--blocked'
            }`}
          />
          <span className="coin-gauge-tool">
            {active.method} ({active.cost})
          </span>
          <span
            className={
              active.outcome === 'settled'
                ? 'coin-gauge-status--settled'
                : 'coin-gauge-status--blocked'
            }
          >
            {active.statusLabel} · {active.reason}
          </span>
        </div>

        <div className="coin-gauge-caption__right">
          <span className="coin-gauge-spent tabular">Daily spent {active.runningSpent} / $1.00</span>
          <span className="coin-gauge-steps" aria-hidden="true">
            {STEPS.map((s, idx) => (
              <span key={s.id} className={idx === stepIdx ? 'is-active' : undefined} />
            ))}
          </span>
        </div>
      </div>
    </div>
  );
}
