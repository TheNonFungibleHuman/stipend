type Line = {
  title: string;
  normally: string;
  price: string;
  status: string;
  bypass?: boolean;
};

const LINES: Line[] = [
  {
    title: 'Semantic web search',
    normally: 'Normally: separate API key + billing dashboard',
    price: '$0.02',
    status: 'SETTLED · 0.1s',
  },
  {
    title: 'Rendered JS pricing page',
    normally: 'Normally: separate scraper account + expiring credits',
    price: '$0.03',
    status: 'SETTLED · 0.1s',
  },
  {
    title: 'Vision pass over a competitor’s PDF',
    normally: 'Normally: separate document API + monthly tier',
    price: '$0.05',
    status: 'SETTLED · 0.1s',
  },
  {
    title: 'The brief written by your own model',
    normally: 'Billed by Claude / OpenAI / DeepSeek as usual',
    price: 'Untouched',
    status: 'BYPASS',
    bypass: true,
  },
];

/**
 * Section 4. Concrete builder workflow: one research task calling three paid
 * tools from a single capped allowance, while leaving your LLM bill untouched.
 */
export function Scenario() {
  return (
    <section className="scenario-section" aria-label="One research task, three tools, ten cents">
      <div className="container scenario-grid">
        <div className="scenario-thesis">
          <h2 className="heading-1">One research task. Three tools. Ten cents.</h2>
          <p className="scenario-lede">
            Ask your agent to write a competitor brief. It needs semantic search, a rendered JS
            page, and a PDF pass — normally three separate API keys with no shared budget. With
            Stipend, all three draw from one capped allowance.
          </p>

          <div className="scenario-callout">
            <p className="scenario-callout__title">Your model bill stays untouched.</p>
            <p className="scenario-callout__body">
              Keep using your own Claude, OpenAI, or DeepSeek account as usual. Stipend only sits in
              front of the paid tools your agent calls along the way, keeping one hard cap across
              all of them.
            </p>
          </div>
        </div>

        <div className="receipt-ledger">
          <div className="receipt-head">
            <span className="receipt-head__title">Competitor brief</span>
            <span className="receipt-head__meta">Three tool calls, one bypass</span>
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
        </div>
      </div>
    </section>
  );
}
