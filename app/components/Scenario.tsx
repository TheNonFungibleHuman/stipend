type Line = {
  title: string;
  normally: string;
  price: string;
  status: string;
  bypass?: boolean;
};

const LINES: Line[] = [
  {
    title: 'Live search for this week’s chatter',
    normally: 'Normally: account + monthly plan',
    price: '$0.02',
    status: 'SETTLED · 0.1s',
  },
  {
    title: 'One rendered page from a JS pricing site',
    normally: 'Normally: headless browser seat minimum',
    price: '$0.03',
    status: 'SETTLED · 0.1s',
  },
  {
    title: 'Vision pass over a competitor’s PDF sheet',
    normally: 'Normally: per-seat plan with floor',
    price: '$0.05',
    status: 'SETTLED · 0.1s',
  },
  {
    title: 'The memo written by your own model',
    normally: 'Billed by DeepSeek / OpenAI / Anthropic as usual',
    price: 'Untouched',
    status: 'BYPASS',
    bypass: true,
  },
];

/**
 * Section 4. The question this answers: what is the agent actually buying? Not
 * one big API — four small things from four vendors, three of which will not
 * sell a single call. The fourth is the model invoice, and Stipend leaves it be.
 */
export function Scenario() {
  return (
    <section className="scenario-section" aria-label="A real task, bought piece by piece">
      <div className="container scenario-grid">
        <div className="scenario-thesis">
          <h2 className="heading-1">A launch memo, bought piece by piece</h2>
          <p className="scenario-lede">
            Your agent is asked to write a launch memo. It does not need one big API. It needs four
            small things from four different vendors — and three of them would normally want an
            account, a card on file and a plan you cannot cancel per call.
          </p>

          <div className="scenario-callout">
            <p className="scenario-callout__title">Your model invoice is untouched.</p>
            <p className="scenario-callout__body">
              DeepSeek, OpenAI and Anthropic already bill per token, and already let you cap usage.
              Stipend is not trying to sit between you and them. It sits below: it pays the vendors
              that will not sell a single call, and it keeps one budget across all of them.
            </p>
          </div>
        </div>

        <div className="receipt-ledger">
          <div className="receipt-head">
            <span className="receipt-head__title">Launch memo</span>
            <span className="receipt-head__meta">Three purchases, one bypass</span>
          </div>
          <ol className="receipt-rows" aria-label="Launch memo receipt">
            {LINES.map((line, index) => (
              <li className="receipt-row" key={line.title}>
                <span className="receipt-index tabular">{String(index + 1).padStart(2, '0')}</span>
                <span className="receipt-body">
                  <span className="receipt-title">{line.title}</span>
                  <span className="receipt-normally">{line.normally}</span>
                </span>
                <span
                  className={`receipt-price tabular${line.bypass ? ' receipt-price--bypass' : ''}`}
                >
                  {line.price}
                </span>
                <span className={`receipt-status${line.bypass ? ' is-bypass' : ''}`}>
                  {line.status}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
