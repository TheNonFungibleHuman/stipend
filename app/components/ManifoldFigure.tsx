'use client';

import { useEffect, useRef, useState } from 'react';

type ToolNode = {
  id: string;
  name: string;
  keyMask: string;
  method: string;
  cost: string;
  y: number;
};

const TOOLS: ToolNode[] = [
  { id: 'exa', name: 'Exa', keyMask: 'sk_exa_…9a', method: 'exa.search', cost: '$0.02', y: 48 },
  {
    id: 'firecrawl',
    name: 'Firecrawl',
    keyMask: 'fc_live_…4c',
    method: 'firecrawl.scrape',
    cost: '$0.03',
    y: 104,
  },
  { id: 'tavily', name: 'Tavily', keyMask: 'tvly_…8f', method: 'tavily.extract', cost: '$0.01', y: 160 },
  { id: 'pdf', name: 'PDF OCR', keyMask: 'pdf_…2d', method: 'pdf.parse', cost: '$0.05', y: 216 },
  { id: 'enrich', name: 'Enrich', keyMask: 'enr_…7b', method: 'enrich.company', cost: '$0.04', y: 272 },
];

const LEFT_X = 12;
const LEFT_W = 282;
const LEFT_END = LEFT_X + LEFT_W; // 294

const HUB_X = 446;
const HUB_W = 228;
const HUB_Y = 96;
const HUB_H = 128;
const HUB_CENTER_Y = 160;

const BAL_X = 740;
const BAL_W = 208;
const BAL_Y = 96;
const BAL_H = 128;

/** Cubic bezier from each left tool chip into the central MCP hub's 5 port ticks. */
function railPath(fromY: number, index: number): string {
  const startX = LEFT_END;
  const endX = HUB_X;
  const portY = HUB_CENTER_Y + (index - 2) * 18;
  const cp1x = startX + 74;
  const cp2x = endX - 74;
  return `M ${startX} ${fromY} C ${cp1x} ${fromY}, ${cp2x} ${portY}, ${endX} ${portY}`;
}

/**
 * Flat 2D orthographic fan-in diagram (Attio / Vercel style).
 * Five vendor API keys converge along 1px hairline bezier rails into one
 * `mcpServers.stipend` hub backed by a single prepaid allowance.
 */
export function ManifoldFigure() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(1); // Composed rest frame on Firecrawl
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
      setActive((prev) => (prev + 1) % TOOLS.length);
    }, 2000);
    return () => window.clearInterval(id);
  }, [reduced, paused, inView]);

  const current = TOOLS[active];

  return (
    <div
      ref={containerRef}
      className="diagram-open manifold-open"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <svg
        className="diagram-svg manifold-svg"
        viewBox="0 0 960 320"
        role="img"
        aria-label="Five separate tool API keys (Exa, Firecrawl, Tavily, PDF OCR, Enrich) converging through one mcpServers.stipend hub into a single $5.00 prepaid allowance."
      >
        <defs>
          <marker
            id="mf-arrow-settled"
            viewBox="0 0 8 8"
            refX="6"
            refY="4"
            markerWidth="5"
            markerHeight="5"
            orient="auto"
          >
            <path d="M 1 1 L 7 4 L 1 7" fill="none" stroke="var(--page-status-settled)" strokeWidth="1.5" />
          </marker>
        </defs>

        {/* Subtle architectural registration crosshairs */}
        {[
          [948, 12],
          [12, 310],
          [948, 310],
        ].map(([cx, cy], i) => (
          <g key={i} className="diag-crosshair" aria-hidden="true">
            <line x1={cx - 5} y1={cy} x2={cx + 5} y2={cy} />
            <line x1={cx} y1={cy - 5} x2={cx} y2={cy + 5} />
          </g>
        ))}

        {/* Column micro-headers */}
        <text x={LEFT_X} y="16" className="diag-kicker">
          5 SEPARATE VENDOR KEYS
        </text>
        <text x={HUB_X} y="78" className="diag-kicker">
          1 MCP ENDPOINT
        </text>
        <text x={BAL_X} y="78" className="diag-kicker">
          1 SHARED BALANCE
        </text>

        {/* Base hairline bezier rails */}
        {TOOLS.map((tool, i) => {
          const d = railPath(tool.y, i);
          const isActive = i === active;
          return (
            <g key={tool.id}>
              <path
                d={d}
                fill="none"
                stroke="var(--page-hairline)"
                strokeWidth="1.25"
                strokeDasharray={isActive ? undefined : '2 3'}
              />
              {isActive && (
                <>
                  <path
                    d={d}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="1.75"
                    pathLength={1}
                    className={reduced ? undefined : 'diag-trace-draw'}
                  />
                  {!reduced && (
                    <circle r="3.5" fill="var(--accent)">
                      <animateMotion
                        key={`${tool.id}-${active}`}
                        dur="1.45s"
                        repeatCount="1"
                        fill="freeze"
                        path={d}
                        calcMode="spline"
                        keyTimes="0;1"
                        keySplines="0.2 0.7 0.2 1"
                      />
                    </circle>
                  )}
                </>
              )}
            </g>
          );
        })}

        {/* Output rail from MCP Hub -> Shared Balance */}
        <line
          x1={HUB_X + HUB_W}
          y1={HUB_CENTER_Y}
          x2={BAL_X - 4}
          y2={HUB_CENTER_Y}
          stroke="var(--page-status-settled)"
          strokeWidth="1.5"
          markerEnd="url(#mf-arrow-settled)"
        />
        {!reduced && (
          <circle cy={HUB_CENTER_Y} r="3" fill="var(--page-status-settled)">
            <animate
              key={`out-${active}`}
              attributeName="cx"
              from={HUB_X + HUB_W + 4}
              to={BAL_X - 8}
              dur="0.85s"
              begin="0.55s"
              fill="freeze"
              calcMode="spline"
              keyTimes="0;1"
              keySplines="0.2 0.7 0.2 1"
            />
            <animate
              key={`out-op-${active}`}
              attributeName="opacity"
              values="0;1;1;0"
              keyTimes="0;0.15;0.85;1"
              dur="0.85s"
              begin="0.55s"
              fill="freeze"
            />
          </circle>
        )}

        {/* Left column: 5 Vendor API Key Chips */}
        {TOOLS.map((tool, i) => {
          const isActive = i === active;
          const top = tool.y - 21;
          return (
            <g
              key={tool.id}
              className="diag-node"
              onMouseEnter={() => setActive(i)}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x={LEFT_X}
                y={top}
                width={LEFT_W}
                height="42"
                rx="8"
                fill="var(--page-elevated)"
                stroke={isActive ? 'var(--accent)' : 'var(--page-hairline)'}
                strokeWidth={isActive ? '1.35' : '1'}
              />
              <circle
                cx={LEFT_X + 18}
                cy={tool.y}
                r="3.2"
                fill={isActive ? 'var(--accent)' : 'var(--page-hairline)'}
              />
              <text
                x={LEFT_X + 32}
                y={tool.y + 4.5}
                className={isActive ? 'diag-node-title is-active' : 'diag-node-title'}
              >
                {tool.name}
              </text>
              <text x={LEFT_X + 206} y={tool.y + 4} className="diag-mono-muted" textAnchor="end">
                {tool.keyMask}
              </text>
              <line
                x1={LEFT_X + 218}
                y1={top + 10}
                x2={LEFT_X + 218}
                y2={top + 32}
                stroke="var(--page-hairline)"
                strokeWidth="1"
              />
              <text
                x={LEFT_END - 14}
                y={tool.y + 4}
                className={isActive ? 'diag-mono-accent' : 'diag-mono-muted'}
                textAnchor="end"
              >
                {tool.cost}
              </text>
              {/* Right port socket */}
              <circle
                cx={LEFT_END}
                cy={tool.y}
                r="2.5"
                fill="var(--page-ground)"
                stroke={isActive ? 'var(--accent)' : 'var(--page-hairline)'}
                strokeWidth="1.25"
              />
            </g>
          );
        })}

        {/* Center Hub: mcpServers.stipend */}
        <g>
          <rect
            x={HUB_X}
            y={HUB_Y}
            width={HUB_W}
            height={HUB_H}
            rx="10"
            fill="var(--page-elevated)"
            stroke="var(--page-hairline)"
            strokeWidth="1.25"
          />
          <line
            x1={HUB_X + 12}
            y1={HUB_Y}
            x2={HUB_X + HUB_W - 12}
            y2={HUB_Y}
            stroke="var(--accent)"
            strokeWidth="2"
          />
          {TOOLS.map((tool, i) => {
            const portY = HUB_CENTER_Y + (i - 2) * 18;
            const isActive = i === active;
            return (
              <rect
                key={tool.id}
                x={HUB_X - 3}
                y={portY - 3}
                width="6"
                height="6"
                rx="1.5"
                fill={isActive ? 'var(--accent)' : 'var(--page-ground)'}
                stroke={isActive ? 'var(--accent)' : 'var(--page-hairline)'}
                strokeWidth="1"
              />
            );
          })}
          <rect
            x={HUB_X + HUB_W - 3}
            y={HUB_CENTER_Y - 3}
            width="6"
            height="6"
            rx="1.5"
            fill="var(--page-status-settled)"
          />

          <circle cx={HUB_X + 20} cy={HUB_Y + 24} r="3.5" fill="var(--page-status-settled)" />
          <text x={HUB_X + 32} y={HUB_Y + 27.5} className="diag-kicker">
            MCP SERVER · ACTIVE
          </text>
          <line
            x1={HUB_X}
            y1={HUB_Y + 42}
            x2={HUB_X + HUB_W}
            y2={HUB_Y + 42}
            stroke="var(--page-hairline)"
            strokeWidth="1"
          />

          <text x={HUB_X + 18} y={HUB_Y + 70} className="diag-mono-strong">
            mcpServers.stipend
          </text>
          <text x={HUB_X + 18} y={HUB_Y + 90} className="diag-mono-muted">
            Bearer stp_live_••••
          </text>

          <rect
            x={HUB_X + 16}
            y={HUB_Y + 100}
            width={HUB_W - 32}
            height="20"
            rx="4"
            fill="var(--page-band)"
          />
          <text x={HUB_X + 24} y={HUB_Y + 113.5} className="diag-mono-accent">
            → {current.method}
          </text>
          <text x={HUB_X + HUB_W - 24} y={HUB_Y + 113.5} className="diag-mono-strong" textAnchor="end">
            {current.cost}
          </text>
        </g>

        {/* Right Node: 1 Prepaid Allowance */}
        <g>
          <rect
            x={BAL_X}
            y={BAL_Y}
            width={BAL_W}
            height={BAL_H}
            rx="10"
            fill="var(--page-elevated)"
            stroke="var(--page-hairline)"
            strokeWidth="1.25"
          />
          <text x={BAL_X + 18} y={BAL_Y + 26} className="diag-kicker">
            PREPAID ALLOWANCE
          </text>
          <text x={BAL_X + 18} y={BAL_Y + 62} className="diag-big-num">
            $5.00
          </text>
          <text x={BAL_X + BAL_W - 18} y={BAL_Y + 58} className="diag-mono-settled" textAnchor="end">
            CAPPED
          </text>

          <rect
            x={BAL_X + 18}
            y={BAL_Y + 78}
            width={BAL_W - 36}
            height="5"
            rx="2.5"
            fill="var(--page-band)"
          />
          <rect
            x={BAL_X + 18}
            y={BAL_Y + 78}
            width={(BAL_W - 36) * 0.82}
            height="5"
            rx="2.5"
            fill="var(--page-status-settled)"
          />

          <line
            x1={BAL_X + 18}
            y1={BAL_Y + 98}
            x2={BAL_X + BAL_W - 18}
            y2={BAL_Y + 98}
            stroke="var(--page-hairline)"
            strokeWidth="1"
          />
          <text x={BAL_X + 18} y={BAL_Y + 115} className="diag-mono-muted">
            CAP $0.25/CALL
          </text>
          <text x={BAL_X + BAL_W - 18} y={BAL_Y + 115} className="diag-mono-muted" textAnchor="end">
            NO EXPIRY
          </text>
        </g>
      </svg>
    </div>
  );
}
