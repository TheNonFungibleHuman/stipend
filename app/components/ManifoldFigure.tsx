'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Continuous 60fps isometric figure: "The Manifold Switchboard".
 * A smooth traveling wave lifts each API key block in turn while bright
 * vermilion pulses travel continuously along the conduits into mcpServers.stipend
 * and keep the shared allowance bar alive. Hovering pauses cleanly in place.
 */

const COS30 = Math.cos(Math.PI / 6);
const SIN30 = 0.5;
const SCALE = 23;
const ORIGIN_X = 500;
const ORIGIN_Y = 212;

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

const KEYS = [
  { name: 'EXA', y: -4.4, len: 4.8 },
  { name: 'FIRECRAWL', y: -2.2, len: 5.5 },
  { name: 'TAVILY', y: 0.0, len: 4.2 },
  { name: 'PDF OCR', y: 2.2, len: 5.1 },
  { name: 'ENRICH', y: 4.4, len: 4.5 },
];

export function ManifoldFigure() {
  const [time, setTime] = useState(1.2);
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

  // Continuous wave cursor sweeping smoothly across indices 0..4
  const wavePos = (time * 0.9) % KEYS.length;
  const outPulseT = (time * 0.9) % 1;
  const [outPx, outPy] = iso(1.6 + outPulseT * 2.6, 0, 0.78);
  const barLen = 5.1 + Math.sin(time * 2.2) * 0.45;

  const [leftLblX, leftLblY] = iso(-11.0, 8.2, 0.2);
  const [midLblX, midLblY] = iso(0.0, -6.2, 2.2);
  const [rightLblX, rightLblY] = iso(10.6, 4.4, 0.2);

  return (
    <figure
      className="coin-gauge-open manifold-open"
      aria-label="Continuous isometric animation showing five separate API keys converging into one Stipend MCP server and one shared allowance."
      onMouseEnter={() => {
        pausedRef.current = true;
      }}
      onMouseLeave={() => {
        pausedRef.current = false;
      }}
    >
      <svg className="manifold-svg" viewBox="0 0 1040 405" role="img" aria-hidden="true">
        {KEYS.map((k, idx) => {
          // Circular distance along the 5 keys for seamless wraparound wave
          const rawDist = Math.abs(idx - wavePos);
          const dist = Math.min(rawDist, KEYS.length - rawDist);
          const strength = Math.exp(-dist * dist * 1.15);
          const lift = strength * 0.62;
          const isHot = strength > 0.62;

          const xStart = -11.2;
          const xEnd = xStart + k.len;
          const [p1x, p1y] = iso(xEnd, k.y, 0.45 + lift);
          const [p2x, p2y] = iso(-3.0, k.y, 0.45);
          const [p3x, p3y] = iso(-1.2, k.y * 0.35, 0.45);
          const [lx, ly] = iso(xStart - 0.5, k.y + 0.15, 0.45 + lift);

          // Traveling dot along the conduit for each key
          const dotT = (time * 0.85 + idx * 0.2) % 1;
          let dx: number;
          let dy: number;
          if (dotT < 0.6) {
            const f = dotT / 0.6;
            dx = p1x + (p2x - p1x) * f;
            dy = p1y + (p2y - p1y) * f;
          } else {
            const f = (dotT - 0.6) / 0.4;
            dx = p2x + (p3x - p2x) * f;
            dy = p2y + (p3y - p2y) * f;
          }

          return (
            <g key={k.name}>
              <polyline
                fill="none"
                stroke={isHot ? 'var(--accent)' : 'var(--cg-stroke-strong)'}
                strokeWidth={isHot ? 1.5 : 1}
                strokeDasharray={isHot ? undefined : '3 3'}
                points={`${p1x},${p1y} ${p2x},${p2y} ${p3x},${p3y}`}
              />
              <circle cx={dx} cy={dy} r={isHot ? 2.8 : 2} fill="var(--accent)" opacity={0.45 + strength * 0.55} />
              <IsoBox
                x0={xStart}
                x1={xEnd}
                y0={k.y - 0.52}
                y1={k.y + 0.52}
                z0={lift}
                z1={0.75 + lift}
                top={isHot ? 'var(--cg-arch-top)' : 'var(--cg-base-top)'}
                left="var(--cg-base-left)"
                right="var(--cg-base-right)"
                stroke={isHot ? 'var(--accent)' : 'var(--cg-stroke)'}
                strokeWidth={isHot ? 1.25 : 0.9}
              />
              <text
                x={lx}
                y={ly + 3}
                textAnchor="end"
                fill={isHot ? 'var(--accent)' : 'var(--page-ink-muted)'}
                fontFamily="var(--font-geist-mono), monospace"
                fontSize={9.5}
                letterSpacing="0.06em"
              >
                {k.name}
              </text>
            </g>
          );
        })}

        {/* Central Stipend MCP Manifold Junction */}
        <IsoBox
          x0={-1.2}
          x1={1.6}
          y0={-4.8}
          y1={4.8}
          z0={0}
          z1={1.55}
          top="var(--cg-arch-top)"
          left="var(--cg-left)"
          right="var(--cg-right)"
          stroke="var(--cg-stroke-strong)"
          strokeWidth={1.1}
        />
        <line
          x1={iso(-1.2, 4.8, 1.55)[0]}
          y1={iso(-1.2, 4.8, 1.55)[1]}
          x2={iso(1.6, 4.8, 1.55)[0]}
          y2={iso(1.6, 4.8, 1.55)[1]}
          stroke="var(--accent)"
          strokeWidth={2.4}
        />
        <line
          x1={iso(1.6, -4.8, 1.55)[0]}
          y1={iso(1.6, -4.8, 1.55)[1]}
          x2={iso(1.6, 4.8, 1.55)[0]}
          y2={iso(1.6, 4.8, 1.55)[1]}
          stroke="var(--accent)"
          strokeWidth={1.6}
        />

        {/* Outgoing conduit + traveling signal pulse */}
        <line
          x1={iso(1.6, 0, 0.75)[0]}
          y1={iso(1.6, 0, 0.75)[1]}
          x2={iso(4.2, 0, 0.75)[0]}
          y2={iso(4.2, 0, 0.75)[1]}
          stroke="var(--accent)"
          strokeWidth={1.8}
        />
        <circle cx={outPx} cy={outPy} r={3.2} fill="var(--accent)" />

        {/* Right: One shared prepaid allowance rail */}
        <IsoBox
          x0={4.2}
          x1={12.4}
          y0={-1.45}
          y1={1.45}
          z0={0}
          z1={1.25}
          top="var(--cg-coin-ok-top)"
          left="var(--cg-coin-ok-side)"
          right="var(--cg-coin-ok-side)"
          stroke="var(--page-status-settled)"
          strokeWidth={1.15}
        />
        <IsoBox
          x0={4.6}
          x1={4.6 + barLen}
          y0={-0.75}
          y1={0.75}
          z0={1.26}
          z1={1.58}
          top="var(--cg-bar-top)"
          left="var(--cg-bar-left)"
          right="var(--cg-bar-right)"
          stroke="var(--page-status-settled)"
          strokeWidth={0.8}
        />

        <g fontFamily="var(--font-geist-mono), monospace" fontSize={10.5} letterSpacing="0.06em">
          <text x={leftLblX} y={leftLblY} fill="var(--page-ink-muted)">
            5 KEYS · 5 EXPIRING CREDITS
          </text>
          <text x={midLblX} y={midLblY} textAnchor="middle" fill="var(--accent)" fontWeight={500}>
            mcpServers.stipend
          </text>
          <text x={rightLblX} y={rightLblY} fill="var(--page-status-settled)">
            1 ALLOWANCE · $5.00 CAPPED
          </text>
        </g>
      </svg>
    </figure>
  );
}
