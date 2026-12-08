import { BalanceScaleFigure } from './BalanceScaleFigure';

/**
 * Section 6. Explains why pay-per-call down to a penny works, pairing the
 * frameless Counterweight Balance figure with the exact 318× arithmetic readout.
 */
export function Proof() {
  return (
    <section className="proof" aria-labelledby="proof-title">
      <div className="proof-head">
        <h2 className="heading-2" id="proof-title">
          Why pay-per-call works down to a penny
        </h2>
        <p className="proof-lede">
          Card processors charge $0.30 plus 2.9% on every swipe, which forces API vendors into
          monthly plans and expiring credit packs. Stipend settles micro-payments on Solana for a
          fraction of a cent — so a 4-cent tool call actually pencils out.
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
          <dt className="proof-readout__k">Settlement fee</dt>
          <dd className="proof-readout__v tabular">$0.002850</dd>
          <dd className="proof-readout__note">5,000 lamports a call on Solana</dd>
        </div>
        <div className="proof-readout__cell">
          <dt className="proof-readout__k">Card rails</dt>
          <dd className="proof-readout__v tabular">$0.91</dd>
          <dd className="proof-readout__note">2.9% + $0.30 on every single charge</dd>
        </div>
        <div className="proof-readout__cell">
          <dt className="proof-readout__k">Fee difference</dt>
          <dd className="proof-readout__v proof-readout__v--accent tabular">318×</dd>
          <dd className="proof-readout__note">card fees ÷ Solana fees for the same calls</dd>
        </div>
      </dl>

      <p className="proof-foot">
        That fee gap is the whole reason pay-per-call APIs barely existed until now — and why one
        prepaid Stipend balance can replace five separate monthly plans.
      </p>
    </section>
  );
}
