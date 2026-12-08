const SENTENCE =
  'Card rails take thirty cents on a four-cent answer. Your agent should never need a monthly plan just to read one page.';

const WORDS = SENTENCE.split(' ');

/**
 * Section 3. The words are separate spans only so the shell's ScrollTrigger can
 * scrub their opacity. Screen readers get the sentence once from the sr-only
 * span; the visible word spans are hidden so they are not announced twice.
 */
export function TaglineReveal() {
  return (
    <section className="tagline-section" aria-label="Why per-call buying exists">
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
      </div>
    </section>
  );
}
