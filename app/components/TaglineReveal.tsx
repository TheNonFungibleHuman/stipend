import { ManifoldFigure } from './ManifoldFigure';

const SENTENCE =
  'Your coding agent shouldn’t need five API keys and five billing dashboards just to research a page and read a PDF.';

const WORDS = SENTENCE.split(' ');

/**
 * Section 3. Editorial statement paired with the frameless Manifold Switchboard
 * showing five separate tool API keys converging into one Stipend MCP allowance.
 */
export function TaglineReveal() {
  return (
    <section className="tagline-section" aria-label="One allowance instead of five API keys">
      <div className="container">
        <p className="tagline-text">
          <span className="sr-only">{SENTENCE}</span>
          {WORDS.map((word, i) => (
            <span key={i} className="tagline-word" aria-hidden="true">
              {word}
              {i < WORDS.length - 1 ? ' ' : ''}
            </span>
          ))}
        </p>

        <ManifoldFigure />
      </div>
    </section>
  );
}
