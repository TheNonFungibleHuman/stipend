'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Continuous 60fps isometric figure: "The Counterweight Balance".
 * Smooth harmonic seesaw motion continuously shows the crushing weight of
 * the $0.30 card-fee monolith versus the paper-thin 0.1c Solana settlement
 * wafer (318x ratio). Hovering pauses cleanly in place.
 */

const COS30 = Math.cos(Math.PI / 6);
const SIN30 = 0.5;
const SCALE = 24;
const ORIGIN_X = 500;
const ORIGIN_Y = 238;

function iso(x: number, y: number, z: number): [number, number] {
  const sx = ORIGIN_X + (x - y) * COS30 * SCALE;
  const sy = ORIGIN_Y + (x + y) * SIN30 * SCALE - z * SCALE;
  return [Math.round(sx * 10) / 10, Math.round(sy * 10) / 10];
}

function pts(coords: Array<[number, number, number]>): string {
  return coords.map(([x, y, z]) => iso(x, y, z).join(',')).join(' ');
}

function IsoBox({
  x0,
  x1,
  y0,
  y1,
  z0,
  z1,
  top = '#242826',
  left = '#181C1A',
  right = '#111413',
  stroke = 'rgba(245, 244, 240, 0.2)',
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

export function BalanceScaleFigure() {
  const [time, setTime] = useState(0);
  const pausedRef = useRef(false);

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
        setTime((prev) => prev + dt);
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Smooth continuous harmonic seesaw motion around the heavy-left equilibrium
  const osc = Math.sin(time * 1.65) * 0.26;
  const leftZ = 0.28 + osc;
  const rightZ = 2.02 - osc;

  const [leftPanLblX, leftPanLblY] = iso(-7.6, 3.6, 0.2);
  const [monolithLblX, monolithLblY] = iso(-6.6, -2.2, 5.15 + osc);
  const [rightPanLblX, rightPanLblY] = iso(7.4, 3.3, 1.45);
  const [waferLblX, waferLblY] = iso(7.6, -2.2, 3.35 - osc);
  const [fulcrumLblX, fulcrumLblY] = iso(0, 3.6, -0.3);

  return (
    <figure
      className="balance-open"
      aria-label="Continuous isometric animation showing a 4-cent tool call crushed by a towering 30-cent card fee monolith on the left versus a paper-thin 0.1-cent Solana settlement wafer on the right, a 318x fee difference."
      onMouseEnter={() => {
        pausedRef.current = true;
      }}
      onMouseLeave={() => {
        pausedRef.current = false;
      }}
    >
      <svg className="balance-svg" viewBox="0 0 1040 375" role="img" aria-hidden="true">
        <line
          x1={iso(-12, 0, 0)[0]}
          y1={iso(-12, 0, 0)[1]}
          x2={iso(12, 0, 0)[0]}
          y2={iso(12, 0, 0)[1]}
          stroke="rgba(245, 244, 240, 0.1)"
          strokeWidth={1}
          strokeDasharray="4 4"
        />

        <IsoBox x0={-1.4} x1={1.4} y0={-1.4} y1={1.4} z0={0} z1={1.55} top="#2A2F2D" stroke="rgba(245, 244, 240, 0.28)" />
        <circle cx={iso(0, 0, 1.65)[0]} cy={iso(0, 0, 1.65)[1]} r={3.5} fill="#E84C1E" />

        <line
          x1={iso(-7.6, 0, leftZ + 0.5)[0]}
          y1={iso(-7.6, 0, leftZ + 0.5)[1]}
          x2={iso(7.6, 0, rightZ + 0.5)[0]}
          y2={iso(7.6, 0, rightZ + 0.5)[1]}
          stroke="rgba(245, 244, 240, 0.42)"
          strokeWidth={2}
        />

        {/* LEFT PAN */}
        <IsoBox x0={-10.2} x1={-5.0} y0={-2.1} y1={2.1} z0={leftZ} z1={leftZ + 0.35} top="#1E2220" stroke="rgba(248, 113, 113, 0.35)" />
        <IsoBox x0={-9.5} x1={-8.1} y0={-0.7} y1={0.7} z0={leftZ + 0.37} z1={leftZ + 0.8} top="#2B332E" stroke="#4ADE80" strokeWidth={0.95} />
        <IsoBox
          x0={-7.5}
          x1={-5.6}
          y0={-1.2}
          y1={1.2}
          z0={leftZ + 0.37}
          z1={leftZ + 4.5}
          top="#3B1A16"
          left="#2A1210"
          right="#1E0D0B"
          stroke="#F87171"
          strokeWidth={1.15}
        />

        {/* RIGHT PAN */}
        <IsoBox x0={5.0} x1={10.2} y0={-2.1} y1={2.1} z0={rightZ} z1={rightZ + 0.35} top="#1E2220" stroke="rgba(74, 222, 128, 0.4)" />
        <IsoBox x0={5.7} x1={7.1} y0={-0.7} y1={0.7} z0={rightZ + 0.37} z1={rightZ + 0.8} top="#2B332E" stroke="#4ADE80" strokeWidth={0.95} />
        <IsoBox
          x0={7.7}
          x1={9.4}
          y0={-0.9}
          y1={0.9}
          z0={rightZ + 0.37}
          z1={rightZ + 0.49}
          top="#4ADE80"
          left="#1E5635"
          right="#143D25"
          stroke="#4ADE80"
          strokeWidth={1}
        />

        <g fontFamily="var(--font-geist-mono), monospace" fontSize={10.5} letterSpacing="0.06em">
          <text x={monolithLblX} y={monolithLblY} textAnchor="middle" fill="#F87171" fontWeight={500}>
            CARD FEE · $0.30 + 2.9%
          </text>
          <text x={leftPanLblX} y={leftPanLblY} textAnchor="middle" fill="rgba(245, 244, 240, 0.62)">
            $0.04 CALL CRUSHED
          </text>
          <text x={waferLblX} y={waferLblY} textAnchor="middle" fill="#4ADE80" fontWeight={500}>
            SETTLEMENT · ~0.1¢
          </text>
          <text x={rightPanLblX} y={rightPanLblY} textAnchor="middle" fill="rgba(245, 244, 240, 0.72)">
            SAME $0.04 CALL · 318× LIGHTER
          </text>
          <text x={fulcrumLblX} y={fulcrumLblY} textAnchor="middle" fill="#E84C1E">
            318× RATIO
          </text>
        </g>
      </svg>
    </figure>
  );
}
