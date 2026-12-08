'use client';

import { useState } from 'react';
import { Check } from '@phosphor-icons/react';

const SOL_USD = 190;
const LAMPORTS_PER_CALL = 5000;

type Call = {
  id: string;
  name: string;
  priceUsd: number;
};

const CALLS: Call[] = [
  { id: 'search', name: 'Live web search', priceUsd: 0.04 },
  { id: 'render', name: 'Headless page render', priceUsd: 0.06 },
  { id: 'ocr', name: 'PDF vision OCR', priceUsd: 0.08 },
  { id: 'enrichment', name: 'Company enrichment', priceUsd: 0.02 },
  { id: 'quote', name: 'Market quote snapshot', priceUsd: 0.03 },
  { id: 'transcript', name: 'Transcript extraction', priceUsd: 0.05 },
];

const DEFAULT_IDS = ['search', 'render', 'ocr'];

/**
 * Section 6A. Every figure below is arithmetic, computed identically on the
 * server and the client — the default basket renders 318× in the raw HTML, not
 * after a count-up.
 */
export function Proof() {
  const [selected, setSelected] = useState<string[]>(DEFAULT_IDS);

  const toggle = (id: string) => {
    setSelected((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : CALLS.filter((call) => current.includes(call.id) || call.id === id).map((call) => call.id),
    );
  };

  const chosen = CALLS.filter((call) => selected.includes(call.id));
  const n = chosen.length;
  const collected = chosen.reduce((sum, call) => sum + call.priceUsd, 0);
  const solanaFees = n * (LAMPORTS_PER_CALL / 1e9) * SOL_USD;
  const cardFees = n * 0.3 + 0.029 * collected;
  const feeMultiple = n === 0 ? 0 : Math.round(cardFees / solanaFees);
  const priceFloor = n === 0 ? 0 : Math.min(...chosen.map((call) => call.priceUsd));
  const priceCeil = n === 0 ? 0 : Math.max(...chosen.map((call) => call.priceUsd));
  const usd = (value: number) => `$${value.toFixed(2)}`;

  return (
    <section className="proof" aria-labelledby="proof-title">
      <div className="proof-head">
        <h2 className="heading-2" id="proof-title">
          Why this needs Solana
        </h2>
        <p className="proof-lede">
          A card processor charges $0.30 plus 2.9% on every charge, so selling four cents of data
          loses about twenty-six cents before anyone ships anything. Pick the calls an agent makes in
          one task and price the same basket on each rail.
        </p>
      </div>

      <div className="proof-pills" role="group" aria-label="Calls to price">
        {CALLS.map((call) => {
          const checked = selected.includes(call.id);
          return (
            <button
              key={call.id}
              type="button"
              role="checkbox"
              aria-checked={checked}
              className={`proof-pill${checked ? ' is-checked' : ''}`}
              onClick={() => toggle(call.id)}
            >
              <span className="proof-pill__check" aria-hidden="true">
                {checked && <Check size={13} weight="regular" />}
              </span>
              <span className="proof-pill__name">{call.name}</span>
              <span className="proof-pill__price tabular">{`$${call.priceUsd.toFixed(2)}`}</span>
            </button>
          );
        })}
      </div>

      {n === 0 ? (
        <div className="proof-empty">
          <p className="proof-empty__title">Select at least one call to compare rails</p>
          <p className="proof-empty__body">
            With no calls selected there is no basket to price — the fee gap only means something
            when there is a real purchase next to it.
          </p>
          <button type="button" className="btn-control" onClick={() => setSelected(DEFAULT_IDS)}>
            Reset default basket
          </button>
        </div>
      ) : (
        <dl className="proof-readout">
          <div className="proof-readout__cell">
            <dt className="proof-readout__k">Collected</dt>
            <dd className="proof-readout__v tabular">{usd(collected)}</dd>
            <dd className="proof-readout__note">
              {`${n} paid ${n === 1 ? 'call' : 'calls'}, ${usd(priceFloor)} to ${usd(priceCeil)} each`}
            </dd>
          </div>
          <div className="proof-readout__cell">
            <dt className="proof-readout__k">Solana fees</dt>
            <dd className="proof-readout__v tabular">{`$${solanaFees.toFixed(6)}`}</dd>
            <dd className="proof-readout__note">
              {LAMPORTS_PER_CALL.toLocaleString('en-US')} lamports a call at ${SOL_USD}/SOL
            </dd>
          </div>
          <div className="proof-readout__cell">
            <dt className="proof-readout__k">Card rails</dt>
            <dd className="proof-readout__v tabular">{`$${cardFees.toFixed(2)}`}</dd>
            <dd className="proof-readout__note">2.9% + $0.30 on every single charge</dd>
          </div>
          <div className="proof-readout__cell">
            <dt className="proof-readout__k">Fee difference</dt>
            <dd className="proof-readout__v proof-readout__v--signal tabular">
              {`${feeMultiple}×`}
            </dd>
            <dd className="proof-readout__note">card fees ÷ Solana fees for the same basket</dd>
          </div>
        </dl>
      )}

      <p className="proof-foot">
        This is the whole reason per-call pricing exists. A monthly seat is the only shape that
        survives a thirty-cent floor; an agent buying one answer for four cents is not.
      </p>
    </section>
  );
}
