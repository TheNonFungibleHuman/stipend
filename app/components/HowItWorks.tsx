import { ProtocolDiagram } from './ProtocolDiagram';

/**
 * Section 5. The plain-language layer: the mechanism is unusual, so the page
 * states it in three sentences before anyone has to read a header key.
 */
export function HowItWorks() {
  return (
    <section className="how-section" id="how-it-works" aria-label="How a payment works">
      <div className="container how-inner">
        <h2 className="heading-2 how-title">
          How a four-cent purchase settles in a tenth of a second
        </h2>

        <ProtocolDiagram className="how-diagram" />

        <div className="how-grid">
          <div className="how-step">
            <h3 className="how-step__title">Agent hits 402</h3>
            <p className="how-step__body">
              It calls a paid endpoint and gets back{' '}
              <span className="mono">402 Payment Required</span> with a price: four cents.
            </p>
          </div>
          <div className="how-step">
            <h3 className="how-step__title">Policy checks budget before signing</h3>
            <p className="how-step__body">
              Per-call cap, daily budget and payee allowlist are checked between the quote and the
              signature. A refused call never builds a signature, so there is nothing to leak and
              nothing to reverse.
            </p>
          </div>
          <div className="how-step">
            <h3 className="how-step__title">Solana settles and seller verifies chain</h3>
            <p className="how-step__body">
              One transfer settles in about 0.1s. The seller reads the balance straight off chain
              before it returns a byte, so the receipt is the payment.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
