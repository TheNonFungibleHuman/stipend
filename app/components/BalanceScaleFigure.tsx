'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Flat 2D editorial proportional scale graphic (Popp / 6Minded / Vercel style).
 * Compares a single $0.04 API tool call on traditional card rails ($0.30 + 2.9% = $0.3012 fee)
 * against Stipend on Solana (5,000 lamports ≈ $0.00095 fee) drawn to exact linear scale.
 */
export function BalanceScaleFigure() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<'card' | 'stipend'>('card');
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
      { threshold: 0.2 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (reduced || !inView) return;
    const id = window.setInterval(() => {
      setPhase((prev) => (prev === 'card' ? 'stipend' : 'card'));
    }, 3200);
    return () => window.clearInterval(id);
  }, [reduced, inView]);

  // Exact linear scale: $0.3412 total maps to 608px bar track (x=196..804)
  const BAR_X = 196;
  const TOTAL_W = 608;
  const TOOL_W = Math.round((0.04 / 0.3412) * TOTAL_W); // 71px
  const CARD_FEE_W = TOTAL_W - TOOL_W; // 537px
  // Real Solana fee ($0.00095) is ~1.7px at this scale — rendered as a crisp 2px sliver
  const SOL_FEE_W = 2.5;

  return (
    <div ref={containerRef} className="diagram-open balance-open">
      <svg
        className="diagram-svg balance-svg"
        viewBox="0 0 960 228"
        role="img"
        aria-label="Proportional cost comparison for one $0.04 API call: card rails add a $0.3012 fee (7.5 times the call itself, totaling $0.3412), while Stipend on Solana adds a $0.00095 fee (318 times lower, totaling $0.0410)."
      >
        <defs>
          <pattern
            id="card-fee-hatch"
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="8"
              stroke="var(--accent)"
              strokeWidth="1"
              opacity="0.24"
            />
          </pattern>
        </defs>

        {/* Top header bar */}
        <text x="12" y="20" className="diag-kicker">
          SINGLE $0.04 TOOL CALL · DRAWN TO EXACT LINEAR SCALE
        </text>
        <text x="948" y="20" className="diag-kicker" textAnchor="end">
          TOTAL CHARGED
        </text>
        <line x1="12" y1="32" x2="948" y2="32" stroke="var(--page-hairline)" strokeWidth="1" />

        {/* Vertical $0.04 reference hairline uniting both rows */}
        <line
          x1={BAR_X + TOOL_W}
          y1="42"
          x2={BAR_X + TOOL_W}
          y2="206"
          stroke="var(--page-hairline)"
          strokeWidth="1"
          strokeDasharray="3 3"
        />

        {/* ROW 1: CARD RAILS */}
        <g opacity={phase === 'card' || reduced ? 1 : 0.72} style={{ transition: 'opacity 360ms ease' }}>
          <text x="12" y="72" className="diag-row-title">
            Card rails
          </text>
          <text x="12" y="92" className="diag-mono-muted">
            2.9% + $0.30 floor
          </text>

          {/* $0.04 Tool portion */}
          <rect
            x={BAR_X}
            y="54"
            width={TOOL_W}
            height="42"
            rx="4"
            fill="var(--page-band)"
            stroke="var(--page-hairline)"
            strokeWidth="1"
          />
          <text x={BAR_X + TOOL_W / 2} y="79" className="diag-mono-strong" textAnchor="middle">
            $0.04
          </text>

          {/* $0.3012 Card Fee Overhang */}
          <rect
            x={BAR_X + TOOL_W + 2}
            y="54"
            width={CARD_FEE_W - 2}
            height="42"
            rx="4"
            fill="var(--accent-soft)"
          />
          <rect
            x={BAR_X + TOOL_W + 2}
            y="54"
            width={CARD_FEE_W - 2}
            height="42"
            rx="4"
            fill="url(#card-fee-hatch)"
            stroke="var(--accent)"
            strokeWidth={phase === 'card' ? '1.5' : '1.1'}
          />
          <text
            x={BAR_X + TOOL_W + CARD_FEE_W / 2}
            y="79"
            className="diag-mono-accent"
            textAnchor="middle"
          >
            +$0.3012 CARD FEE · 7.5× THE CALL ITSELF
          </text>

          {/* Row 1 Right Total */}
          <text x="948" y="74" className="diag-total-num" textAnchor="end">
            $0.3412
          </text>
          <text x="948" y="93" className="diag-mono-accent" textAnchor="end">
            88% lost to fee
          </text>
        </g>

        {/* Divider */}
        <line x1="12" y1="120" x2="948" y2="120" stroke="var(--page-hairline)" strokeWidth="1" />

        {/* ROW 2: STIPEND ON SOLANA */}
        <g opacity={phase === 'stipend' || reduced ? 1 : 0.78} style={{ transition: 'opacity 360ms ease' }}>
          <text x="12" y="162" className="diag-row-title">
            Stipend
          </text>
          <text x="12" y="182" className="diag-mono-muted">
            5,000 lamports / call
          </text>

          {/* Full track ghost outline for visual scale reference */}
          <rect
            x={BAR_X}
            y="144"
            width={TOTAL_W}
            height="42"
            rx="4"
            fill="none"
            stroke="var(--page-hairline)"
            strokeWidth="1"
            strokeDasharray="2 3"
            opacity="0.55"
          />

          {/* $0.04 Tool portion */}
          <rect
            x={BAR_X}
            y="144"
            width={TOOL_W}
            height="42"
            rx="4"
            fill="var(--page-elevated)"
            stroke="var(--page-ink)"
            strokeWidth="1.25"
          />
          <text x={BAR_X + TOOL_W / 2} y="169" className="diag-mono-strong" textAnchor="middle">
            $0.04
          </text>

          {/* 2.5px Settlement Fee Sliver */}
          <rect
            x={BAR_X + TOOL_W + 2}
            y="144"
            width={SOL_FEE_W}
            height="42"
            rx="1"
            fill="var(--page-status-settled)"
          />

          {/* Callout connector pointing directly to the 2.5px sliver */}
          <line
            x1={BAR_X + TOOL_W + 6}
            y1="165"
            x2={BAR_X + TOOL_W + 30}
            y2="165"
            stroke="var(--page-status-settled)"
            strokeWidth="1.25"
          />
          <circle cx={BAR_X + TOOL_W + 6} cy="165" r="2.2" fill="var(--page-status-settled)" />

          <rect
            x={BAR_X + TOOL_W + 30}
            y="151"
            width="284"
            height="28"
            rx="6"
            fill="var(--page-elevated)"
            stroke="var(--page-status-settled)"
            strokeWidth={phase === 'stipend' ? '1.35' : '1'}
          />
          <text x={BAR_X + TOOL_W + 44} y="169" className="diag-mono-settled">
            +$0.00095 SOLANA FEE · 318× LOWER
          </text>

          {/* Row 2 Right Total */}
          <text x="948" y="164" className="diag-total-num" textAnchor="end">
            $0.0410
          </text>
          <text x="948" y="183" className="diag-mono-settled" textAnchor="end">
            97.7% goes to tool
          </text>
        </g>

        {/* Bottom baseline label */}
        <text x={BAR_X + TOOL_W} y="220" className="diag-mono-muted" textAnchor="middle">
          $0.04 tool price
        </text>
        <text x={BAR_X + TOTAL_W} y="220" className="diag-mono-muted" textAnchor="end">
          $0.3412 card total
        </text>
      </svg>
    </div>
  );
}
