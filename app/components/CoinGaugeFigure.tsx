'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Continuous 60fps isometric bench instrument: "The Coin-Gauge Escapement".
 * Tokens glide smoothly along the rail every frame; small tokens pass through
 * the $0.25 vermilion caliper to stack receipts and lower the daily column,
 * while the oversized $1.40 slug collides with the caliper and slides down the
 * reject chute ($0 spent). Hovering pauses the clock cleanly in place.
 */

const COS30 = Math.cos(Math.PI / 6);
const SIN30 = 0.5;
const SCALE = 25;
const ORIGIN_X = 500;
const ORIGIN_Y = 232;

function iso(x: number, y: number, z: number): [number, number] {
  const sx = ORIGIN_X + (x - y) * COS30 * SCALE;
  const sy = ORIGIN_Y + (x + y) * SIN30 * SCALE - z * SCALE;
  return [Math.round(sx * 10) / 10, Math.round(sy * 10) / 10];
}

function pts(coords: Array<[number, number, number]>): string {
  return coords.map(([x, y, z]) => iso(x, y, z).join(',')).join(' ');
}

function easeInOut(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function IsoBox({
  x0,
  x1,
  y0,
  y1,
  z0,
  z1,
  top = 'var(--cg-top)',
  left = 'var(--cg-left)',
  right = 'var(--cg-right)',
  stroke = 'var(--cg-stroke)',
  strokeWidth = 0.9,
}: {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
  top?: string;
  left?: string;
  right?: string;
  stroke?: string;
  strokeWidth?: number;
}) {
  return (
    <g stroke={stroke} strokeWidth={strokeWidth} strokeLinejoin="round">
      <polygon
        fill={left}
        points={pts([
          [x0, y1, z0],
          [x1, y1, z0],
          [x1, y1, z1],
          [x0, y1, z1],
        ])}
      />
      <polygon
        fill={right}
        points={pts([
          [x1, y0, z0],
          [x1, y1, z0],
          [x1, y1, z1],
          [x1, y0, z1],
        ])}
      />
      <polygon
        fill={top}
        points={pts([
          [x0, y0, z1],
          [x1, y0, z1],
          [x1, y1, z1],
          [x0, y1, z1],
        ])}
      />
    </g>
  );
}

function IsoCoin({
  cx,
  cy,
  cz,
  radius,
  height = 0.34,
  label,
  tone,
  opacity = 1,
}: {
  cx: number;
  cy: number;
  cz: number;
  radius: number;
  height?: number;
  label: string;
  tone: 'ok' | 'blocked';
  opacity?: number;
}) {
  const [tx, ty] = iso(cx, cy, cz + height);
  const [bx, by] = iso(cx, cy, cz);
  const rx = Math.round(radius * SCALE * 1.22 * 10) / 10;
  const ry = Math.round(radius * SCALE * 0.7 * 10) / 10;

  const isBlocked = tone === 'blocked';
  const sideFill = isBlocked ? 'var(--cg-coin-bad-side)' : 'var(--cg-coin-ok-side)';
  const topFill = isBlocked ? 'var(--cg-coin-bad-top)' : 'var(--cg-coin-ok-top)';
  const rimStroke = isBlocked ? 'var(--accent)' : 'var(--page-status-settled)';
  const textFill = isBlocked ? 'var(--page-status-refused)' : 'var(--page-ink)';

  const sidePath = [
    `M ${bx - rx} ${by}`,
    `A ${rx} ${ry} 0 0 0 ${bx + rx} ${by}`,
    `L ${tx + rx} ${ty}`,
    `A ${rx} ${ry} 0 0 1 ${tx - rx} ${ty}`,
    'Z',
  ].join(' ');

  return (
    <g opacity={opacity}>
      <path d={sidePath} fill={sideFill} stroke={rimStroke} strokeWidth={0.95} />
      <ellipse cx={tx} cy={ty} rx={rx} ry={ry} fill={topFill} stroke={rimStroke} strokeWidth={1.15} />
      <text
        x={tx}
        y={ty + 3.5}
        textAnchor="middle"
        fill={textFill}
        fontSize={isBlocked ? 10.5 : 9.5}
        fontFamily="var(--font-geist-mono), monospace"
        fontWeight={500}
      >
        {label}
      </text>
    </g>
  );
}

const CYCLE_SEC = 8.4; // 4 continuous phases x 2.1s each

const CALL_META = [
  { id: 'search', tool: 'search web', priceLabel: '$0.02', radius: 0.72, outcome: 'settled' as const, spentAfter: 0.02 },
  { id: 'scrape', tool: 'read pricing page', priceLabel: '$0.03', radius: 0.8, outcome: 'settled' as const, spentAfter: 0.05 },
  { id: 'pdf', tool: 'scan pdf', priceLabel: '$0.05', radius: 0.88, outcome: 'settled' as const, spentAfter: 0.1 },
  { id: 'crawl', tool: 'bulk crawl', priceLabel: '$1.40', radius: 1.44, outcome: 'blocked' as const, spentAfter: 0.1 },
];

export function CoinGaugeFigure() {
  const [time, setTime] = useState(5.2); // Composed rest frame on SSR / reduced motion
  const pausedRef = useRef(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!pausedRef.current) {
        setTime((prev) => (prev + dt) % CYCLE_SEC);
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const phaseLen = CYCLE_SEC / 4;
  const stepIndex = Math.min(3, Math.floor(time / phaseLen));
  const u = (time - stepIndex * phaseLen) / phaseLen; // 0..1 within current call
  const meta = CALL_META[stepIndex];
  const isBlockedPhase = meta.outcome === 'blocked';

  // Compute continuous coin trajectory (cx, cy) and fade
  let coinX = -10.4;
  let coinY = 0;
  let coinOpacity = 1;
  let impactGlow = false;

  if (!isBlockedPhase) {
    // Smooth glide from input rail (-10.6) through caliper (0) to receipt stack (6.4)
    const prog = easeInOut(u);
    coinX = -10.6 + prog * 17.0;
    coinY = 0;
    coinOpacity = u < 0.08 ? u / 0.08 : u > 0.9 ? (1 - u) / 0.1 : 1;
  } else {
    // Oversized $1.40 glides from -10.4 to caliper collision (-2.25), pauses briefly, then slides into reject tray (-1.9, 3.85)
    if (u < 0.44) {
      const p = easeInOut(u / 0.44);
      coinX = -10.4 + p * 8.15;
      coinY = 0;
      coinOpacity = u < 0.08 ? u / 0.08 : 1;
    } else if (u < 0.56) {
      // Physical stop at caliper jaw
      coinX = -2.25;
      coinY = 0;
      impactGlow = true;
    } else {
      const p = easeInOut((u - 0.56) / 0.44);
      coinX = -2.25 + p * 0.35;
      coinY = p * 3.85;
      impactGlow = p < 0.35;
      coinOpacity = u > 0.9 ? (1 - u) / 0.1 : 1;
    }
  }

  // Smooth spent total & receipt count tied directly to when each coin clears the gate (u > 0.62)
  const prevSpent = stepIndex === 0 ? 0 : CALL_META[stepIndex - 1].spentAfter;
  const cleared = !isBlockedPhase && u > 0.62;
  const liveSpent = isBlockedPhase
    ? 0.1
    : cleared
      ? prevSpent + (meta.spentAfter - prevSpent) * easeInOut((u - 0.62) / 0.28)
      : prevSpent;
  const receiptCount = isBlockedPhase ? 3 : stepIndex + (cleared ? 1 : 0);

  const remainingRatio = Math.max(0.08, 1 - liveSpent);
  const colMaxH = 3.6;
  const colFillH = Math.max(0.25, colMaxH * remainingRatio);

  const [inLblX, inLblY] = iso(-9.8, 3.6, 0.95);
  const [capLblX, capLblY] = iso(0, -3.5, 4.35);
  const [passLblX, passLblY] = iso(5.4, 4.1, 0.95);
  const [rejLblX, rejLblY] = iso(-1.4, 6.2, 0.95);
  const [colLblX, colLblY] = iso(10.4, -1.4, 5.75);

  // Subtle trailing queue coin entering from far left
  const nextIdx = (stepIndex + 1) % 4;
  const queueX = -11.4 + u * 2.2;

  return (
    <figure
      className="coin-gauge-open"
      aria-label="Continuous isometric animation showing Stipend's per-call cap gauge allowing small $0.02 to $0.05 tool calls through to receipts while physically blocking an oversized $1.40 call at $0 spent."
      onMouseEnter={() => {
        pausedRef.current = true;
        setPaused(true);
      }}
      onMouseLeave={() => {
        pausedRef.current = false;
        setPaused(false);
      }}
    >
      <svg className="coin-gauge-svg" viewBox="0 0 1040 390" role="img" aria-hidden="true">
        {/* Bench feet */}
        <IsoBox x0={-12.4} x1={-11.2} y0={-4.8} y1={-3.6} z0={-0.55} z1={0} top="var(--cg-foot)" left="var(--cg-foot)" right="var(--cg-foot)" />
        <IsoBox x0={11.2} x1={12.4} y0={-4.8} y1={-3.6} z0={-0.55} z1={0} top="var(--cg-foot)" left="var(--cg-foot)" right="var(--cg-foot)" />
        <IsoBox x0={-12.4} x1={-11.2} y0={4.2} y1={5.4} z0={-0.55} z1={0} top="var(--cg-foot)" left="var(--cg-foot)" right="var(--cg-foot)" />
        <IsoBox x0={11.2} x1={12.4} y0={4.2} y1={5.4} z0={-0.55} z1={0} top="var(--cg-foot)" left="var(--cg-foot)" right="var(--cg-foot)" />

        {/* Base plinth */}
        <IsoBox
          x0={-13}
          x1={13}
          y0={-5.2}
          y1={5.8}
          z0={0}
          z1={0.9}
          top="var(--cg-base-top)"
          left="var(--cg-base-left)"
          right="var(--cg-base-right)"
        />

        {/* Ruler ticks along front chamfer */}
        {Array.from({ length: 13 }).map((_, i) => {
          const x = -11 + i * 1.8;
          const [x1, y1] = iso(x, 5.8, 0.9);
          const [x2, y2] = iso(x, 5.45, 0.9);
          return (
            <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--cg-stroke)" strokeWidth={0.8} />
          );
        })}

        {/* Main recessed track */}
        <polygon
          fill="var(--cg-track)"
          stroke="var(--cg-stroke)"
          strokeWidth={0.8}
          points={pts([
            [-11.8, -1.75, 0.92],
            [8.2, -1.75, 0.92],
            [8.2, 1.75, 0.92],
            [-11.8, 1.75, 0.92],
          ])}
        />

        {/* Deflect reject chute */}
        <polygon
          fill="var(--cg-reject-well)"
          stroke={impactGlow || isBlockedPhase ? 'var(--accent)' : 'var(--cg-stroke)'}
          strokeWidth={impactGlow ? 1.35 : 0.9}
          points={pts([
            [-3.4, 1.75, 0.92],
            [0.4, 1.75, 0.92],
            [0.4, 5.15, 0.92],
            [-3.8, 5.15, 0.92],
          ])}
        />

        {/* Back guide rail */}
        <IsoBox x0={-11.8} x1={8.2} y0={-2.15} y1={-1.75} z0={0.9} z1={1.32} />

        {/* Back Caliper Jaw */}
        <IsoBox x0={-0.9} x1={0.9} y0={-3.1} y1={-1.15} z0={0.9} z1={3.1} stroke="var(--cg-stroke-strong)" />
        <line
          x1={iso(-0.9, -1.15, 0.92)[0]}
          y1={iso(-0.9, -1.15, 0.92)[1]}
          x2={iso(-0.9, -1.15, 3.1)[0]}
          y2={iso(-0.9, -1.15, 3.1)[1]}
          stroke="var(--accent)"
          strokeWidth={impactGlow ? 2.8 : 2}
        />

        {/* Daily Budget Column */}
        <IsoBox x0={9.2} x1={11.6} y0={-2.6} y1={-0.2} z0={0.9} z1={1.25} />
        <IsoBox
          x0={9.55}
          x1={11.25}
          y0={-2.25}
          y1={-0.55}
          z0={1.25}
          z1={1.25 + colMaxH}
          top="transparent"
          left="transparent"
          right="transparent"
          stroke="var(--cg-stroke-strong)"
        />
        <IsoBox
          x0={9.7}
          x1={11.1}
          y0={-2.1}
          y1={-0.7}
          z0={1.28}
          z1={1.28 + colFillH}
          top="var(--cg-bar-top)"
          left="var(--cg-bar-left)"
          right="var(--cg-bar-right)"
          stroke="var(--page-status-settled)"
          strokeWidth={0.85}
        />

        {/* Receipt Stack Platform & Tickets */}
        <IsoBox x0={5.6} x1={8.1} y0={-1.5} y1={1.5} z0={0.92} z1={1.22} stroke="var(--page-status-settled)" />
        {Array.from({ length: receiptCount }).map((_, idx) => (
          <IsoBox
            key={idx}
            x0={5.95}
            x1={7.75}
            y0={-1.15}
            y1={1.15}
            z0={1.24 + idx * 0.26}
            z1={1.44 + idx * 0.26}
            top="var(--cg-coin-ok-top)"
            left="var(--cg-coin-ok-side)"
            right="var(--cg-coin-ok-side)"
            stroke="var(--page-status-settled)"
            strokeWidth={0.85}
          />
        ))}

        {/* Next queued token gliding into view on far left */}
        {u > 0.35 && (
          <IsoCoin
            cx={queueX}
            cy={0}
            cz={0.94}
            radius={Math.min(0.92, CALL_META[nextIdx].radius)}
            label={CALL_META[nextIdx].priceLabel}
            tone={CALL_META[nextIdx].outcome === 'blocked' ? 'blocked' : 'ok'}
            opacity={Math.min(0.65, (u - 0.35) * 1.4)}
          />
        )}

        {/* Active gliding token */}
        <IsoCoin
          cx={coinX}
          cy={coinY}
          cz={0.94}
          radius={meta.radius}
          label={meta.priceLabel}
          tone={isBlockedPhase ? 'blocked' : 'ok'}
          opacity={coinOpacity}
        />

        {/* Front Caliper Jaw & Bridge */}
        <IsoBox x0={-0.9} x1={0.9} y0={1.15} y1={2.6} z0={0.9} z1={3.1} stroke="var(--cg-stroke-strong)" />
        <IsoBox
          x0={-0.9}
          x1={0.9}
          y0={-3.1}
          y1={2.6}
          z0={3.1}
          z1={3.55}
          top="var(--cg-arch-top)"
          stroke={impactGlow ? 'var(--accent)' : 'var(--cg-stroke-strong)'}
          strokeWidth={impactGlow ? 1.6 : 0.95}
        />
        <line
          x1={iso(-0.9, 2.6, 3.1)[0]}
          y1={iso(-0.9, 2.6, 3.1)[1]}
          x2={iso(0.9, 2.6, 3.1)[0]}
          y2={iso(0.9, 2.6, 3.1)[1]}
          stroke="var(--accent)"
          strokeWidth={impactGlow ? 3 : 2.2}
        />

        {/* Front guide rail segments */}
        <IsoBox x0={-11.8} x1={-3.8} y0={1.75} y1={2.15} z0={0.9} z1={1.32} />
        <IsoBox x0={0.95} x1={8.2} y0={1.75} y1={2.15} z0={0.9} z1={1.32} />

        {/* Technical callouts */}
        <g fontFamily="var(--font-geist-mono), monospace" fontSize={10.5} letterSpacing="0.06em">
          <text x={inLblX} y={inLblY} fill="var(--page-ink-muted)">
            TOOL CALLS
          </text>
          <text x={capLblX} y={capLblY} textAnchor="middle" fill="var(--accent)" fontWeight={500}>
            CAP $0.25
          </text>
          <text x={passLblX} y={passLblY} fill="var(--page-status-settled)">
            RECEIPTS ({receiptCount})
          </text>
          <text x={rejLblX} y={rejLblY} fill="var(--page-status-refused)">
            BLOCKED · $0
          </text>
          <text x={colLblX} y={colLblY} textAnchor="middle" fill="var(--page-ink-muted)">
            DAILY $1.00
          </text>
        </g>
      </svg>

      {/* Borderless hairline readout synchronized to the exact 60fps clock */}
      <figcaption className="coin-gauge-caption">
        <div className="coin-gauge-caption__left">
          <span className={`coin-gauge-dot coin-gauge-dot--${meta.outcome}`} aria-hidden="true" />
          <span className="coin-gauge-tool">
            {meta.tool} · <span className="tabular">{meta.priceLabel}</span>
          </span>
          <span className={`coin-gauge-status coin-gauge-status--${meta.outcome}`}>
            {isBlockedPhase ? 'BLOCKED · OVER $0.25 CAP · $0 SPENT' : 'SETTLED · 0.1s'}
          </span>
        </div>
        <div className="coin-gauge-caption__right">
          <span className="coin-gauge-spent tabular">
            {paused ? 'PAUSED · ' : ''}SPENT ${liveSpent.toFixed(2)} / $1.00
          </span>
          <span className="coin-gauge-steps" aria-hidden="true">
            {CALL_META.map((s, idx) => (
              <span key={s.id} className={idx === stepIndex ? 'is-active' : undefined} />
            ))}
          </span>
        </div>
      </figcaption>
    </figure>
  );
}
