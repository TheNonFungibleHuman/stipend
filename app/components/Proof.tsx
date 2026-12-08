import { BalanceScaleFigure } from './BalanceScaleFigure';

/**
 * Section 6. Explains why pay-per-call works on Solana, pairing the frameless
 * Counterweight Balance figure with the exact 318× arithmetic readout.
 */
export function Proof() {
  return (
    <section className="proof" aria-labelledby="proof-title">
      <div className="proof-head">
        <h2 className="heading-2" id="proof-title">
          Why a 2-cent tool call actually works
        </h2>
        <p className="proof-lede">
          Credit cards charge $0.30 plus 2.9% per swipe, so most tool makers force monthly plans.
          Because Stipend settles on Solana for a tenth of a cent, pay-as-you-go actually makes
          sense.
        </p>
      </div>

      <BalanceScaleFigure />

      <dl className="proof-readout">
        <div className="proof-readout__cell">
          <dt className="proof-readout__k">Tool cost</dt>
          <dd className="proof-readout__v tabular">$0.18</dd>
          <dd className="proof-readout__note">3 paid calls, $0.04 to $0.08 each</dd>
        </div>
        <div className="proof-readout__cell">
          <dt className="proof-readout__k">Solana settlement</dt>
          <dd className="proof-readout__v tabular">$0.002850</dd>
          <dd className="proof-readout__note">5,000 lamports a call on Solana</dd>
        </div>
        <div className="proof-readout__cell">
          <dt className="proof-readout__k">Card fees</dt>
          <dd className="proof-readout__v tabular">$0.91</dd>
          <dd className="proof-readout__note">2.9% + $0.30 on every single swipe</dd>
        </div>
        <div className="proof-readout__cell">
          <dt className="proof-readout__k">Fee difference</dt>
          <dd className="proof-readout__v proof-readout__v--accent tabular">318×</dd>
          <dd className="proof-readout__note">card fees ÷ Solana fees for the same calls</dd>
        </div>
      </dl>

      <p className="proof-foot">
        That fee gap is why one prepaid Stipend balance can replace five separate monthly tool
        plans.
      </p>
    </section>
  );
}
