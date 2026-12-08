type Line = {
  title: string;
  normally: string;
  price: string;
  status: string;
  bypass?: boolean;
};

const LINES: Line[] = [
  {
    title: 'Search the web',
    normally: 'Normally: separate account + API key',
    price: '$0.02',
    status: 'SETTLED · 0.1s',
  },
  {
    title: 'Read a live pricing page',
    normally: 'Normally: separate scraper + expiring credits',
    price: '$0.03',
    status: 'SETTLED · 0.1s',
  },
  {
    title: 'Pull numbers from a PDF',
    normally: 'Normally: separate document API + monthly tier',
    price: '$0.05',
    status: 'SETTLED · 0.1s',
  },
  {
    title: 'Write the brief (your own AI)',
    normally: 'Claude / OpenAI / DeepSeek as usual',
    price: 'Untouched',
    status: 'BYPASS',
    bypass: true,
  },
];

/**
 * Section 4. Concrete everyday builder task: one competitor brief paid per call
 * from one allowance, displayed as a crisp hairline receipt with a Total row.
 */
export function Scenario() {
  return (
    <section className="scenario-section" aria-label="One task, three tools, ten cents">
      <div className="container scenario-grid">
        <div className="scenario-thesis">
          <h2 className="heading-1">One task. Three tools. Ten cents.</h2>
          <p className="scenario-lede">
            Ask your agent to size up a competitor. Instead of juggling three separate accounts, it
            pays a few cents per step from one allowance.
          </p>

          <div className="scenario-callout">
            <p className="scenario-callout__title">Your AI subscription stays untouched.</p>
            <p className="scenario-callout__body">
              Keep using Claude, ChatGPT, or DeepSeek as usual. Stipend only covers the extra tools
              your agent calls along the way.
            </p>
          </div>
        </div>

        <div className="receipt-ledger">
          <div className="receipt-head">
            <span className="receipt-head__title">Competitor brief</span>
            <span className="receipt-head__meta">3 tool calls · 1 bypass</span>
          </div>
          <ol className="receipt-rows" aria-label="Competitor brief receipt">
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
          <div className="receipt-foot">
            <span className="receipt-foot__label">Total spent</span>
            <span className="receipt-foot__right">
              <span className="receipt-foot__total tabular">$0.10</span>
              <span className="receipt-foot__meta tabular">0.3s total</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
