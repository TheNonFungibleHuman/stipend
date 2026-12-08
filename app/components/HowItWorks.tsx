import { CoinGaugeFigure } from './CoinGaugeFigure';

/**
 * Section 5. Plain-English MCP setup paired with the frameless Coin-Gauge
 * Escapement showing per-call cap enforcement and receipt logging.
 */
export function HowItWorks() {
  return (
    <section className="how-section" id="how-it-works" aria-label="How Stipend works">
      <div className="container how-inner">
        <h2 className="heading-2 how-title">Connect once over MCP. Every call capped.</h2>

        <CoinGaugeFigure />

        <div className="how-grid">
          <div className="how-step">
            <h3 className="how-step__title">Add to your MCP config</h3>
            <p className="how-step__body">
              Create an allowance, set your per-call and daily caps, and drop the generated MCP
              config (<span className="mono">url</span> + Bearer token) into Claude Code, Cursor, or
              OpenCode. Nothing to install.
            </p>
          </div>
          <div className="how-step">
            <h3 className="how-step__title">Checked before every cent moves</h3>
            <p className="how-step__body">
              Per-call cap, daily limit, allowed tools, and a 120-second duplicate guard run before
              any charge settles. A runaway loop or oversized call stops at $0.
            </p>
          </div>
          <div className="how-step">
            <h3 className="how-step__title">Live ledger and instant pause</h3>
            <p className="how-step__body">
              Every call lands in one receipt table with exact cost, tool, and timestamp. Flip Pause
              anytime in the console to freeze spending immediately.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
