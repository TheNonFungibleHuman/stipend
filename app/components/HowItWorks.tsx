import { CoinGaugeFigure } from './CoinGaugeFigure';

/**
 * Section 5. Plain-English MCP setup paired with the frameless Coin-Gauge
 * Escapement showing per-call cap enforcement and receipt logging.
 */
export function HowItWorks() {
  return (
    <section className="how-section" id="how-it-works" aria-label="How Stipend works">
      <div className="container how-inner">
        <h2 className="heading-2 how-title">Connect once. Cap every call.</h2>

        <CoinGaugeFigure />

        <div className="how-grid">
          <div className="how-step">
            <h3 className="how-step__title">Connect via MCP</h3>
            <p className="how-step__body">
              Create an allowance, set your per-call and daily caps, and drop the generated MCP
              config into any MCP-ready harness — Claude Code, Cursor, Antigravity, OpenCode, DeepSeek Harness, or your own agent. Nothing to install.
            </p>
          </div>
          <div className="how-step">
            <h3 className="how-step__title">Every call is checked first</h3>
            <p className="how-step__body">
              Per-call cap, daily limit, and allowed tools are checked before a cent moves. Retries
              won’t double-charge you, and runaway loops stop at $0.
            </p>
          </div>
          <div className="how-step">
            <h3 className="how-step__title">Track every cent, pause anytime</h3>
            <p className="how-step__body">
              Every call lands in one live receipt table with exact cost and timestamp. Flip Pause
              anytime in the console to freeze spending immediately.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
