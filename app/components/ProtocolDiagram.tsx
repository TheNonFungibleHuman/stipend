/**
 * The three-node S-402 pipeline. Horizontal hairline schematic on desktop,
 * the same three nodes reflowed into a stacked list under 768px so the labels
 * stay readable at 390px. The gate carries the only accent, and its status dot
 * sits inline with the title as a calm static marker (no pulsing halo).
 */
export function ProtocolDiagram({ className }: { className?: string }) {
  return (
    <div className={className ? `protocol-diagram-wrap ${className}` : 'protocol-diagram-wrap'}>
      <svg
        viewBox="0 0 960 112"
        className="protocol-diagram protocol-diagram--wide"
        role="img"
        aria-label="An agent receives an HTTP 402 quote, the policy gate checks per-call and daily caps before any signature, and a Solana devnet transfer settles with a receipt in about 0.1 seconds."
      >
        {/* Node 1 — agent quote */}
        <rect
          x="1"
          y="18"
          width="258"
          height="76"
          rx="6"
          fill="none"
          stroke="var(--page-hairline)"
          strokeWidth="1.25"
        />
        <text className="protocol-diagram__label" x="24" y="53">
          Agent
        </text>
        <text className="protocol-diagram__meta" x="24" y="75">
          HTTP 402 quote
        </text>

        {/* Connector 1 */}
        <path
          d="M259 56h78"
          fill="none"
          stroke="var(--page-ink-muted)"
          strokeOpacity="0.5"
          strokeWidth="1.25"
        />
        <path
          d="M341 52l6 4-6 4"
          fill="none"
          stroke="var(--page-ink-muted)"
          strokeOpacity="0.9"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Node 2 — the gate that runs before signing */}
        <rect
          x="349"
          y="18"
          width="262"
          height="76"
          rx="6"
          fill="var(--accent)"
          fillOpacity="0.05"
          stroke="var(--page-hairline)"
          strokeWidth="1.25"
        />
        <circle className="protocol-diagram__dot" cx="375" cy="48" r="3.5" fill="var(--accent)" />
        <text className="protocol-diagram__label" x="388" y="53">
          Policy Gate
        </text>
        <text className="protocol-diagram__meta" x="372" y="75">
          Per-call + daily caps
        </text>

        {/* Connector 2 */}
        <path
          d="M611 56h78"
          fill="none"
          stroke="var(--page-ink-muted)"
          strokeOpacity="0.5"
          strokeWidth="1.25"
        />
        <path
          d="M693 52l6 4-6 4"
          fill="none"
          stroke="var(--page-ink-muted)"
          strokeOpacity="0.9"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Node 3 — settlement */}
        <rect
          x="701"
          y="18"
          width="258"
          height="76"
          rx="6"
          fill="none"
          stroke="var(--page-hairline)"
          strokeWidth="1.25"
        />
        <text className="protocol-diagram__label" x="725" y="53">
          Solana devnet
        </text>
        <text className="protocol-diagram__meta" x="725" y="75">
          0.1s receipt · 5,000 lamports
        </text>
      </svg>

      <div className="protocol-diagram-stack" role="group" aria-label="S-402 pipeline">
        <div className="protocol-diagram-node">
          <span className="protocol-diagram-node__label">Agent</span>
          <span className="protocol-diagram-node__meta">HTTP 402 quote</span>
        </div>
        <span className="protocol-diagram-link" aria-hidden="true" />
        <div className="protocol-diagram-node protocol-diagram-node--gate">
          <span className="protocol-diagram-node__label">Policy Gate</span>
          <span className="protocol-diagram-node__meta">Per-call + daily caps, checked before signing</span>
        </div>
        <span className="protocol-diagram-link" aria-hidden="true" />
        <div className="protocol-diagram-node">
          <span className="protocol-diagram-node__label">Solana devnet</span>
          <span className="protocol-diagram-node__meta">0.1s receipt · 5,000 lamports</span>
        </div>
      </div>
    </div>
  );
}
