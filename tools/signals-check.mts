/**
 * What the paid signal vendor actually retrieves.
 *
 * The first section is offline and must pass: it pins the query derivation that
 * once turned "WhatsApp AI dispatcher best practice" into two words, applied a
 * relevance rule that demanded both in one title, and returned nothing. The
 * agent paid four cents for an empty result.
 *
 * The second section is diagnostic. It hits the live source, so it is not a
 * gate: a quiet news day is not a regression.
 */
import { fetchSignals, queriesFor } from '../lib/vendors/signals.ts';

let failed = 0;
const check = (name: string, condition: boolean, detail = '') => {
  if (condition) {
    console.log(`  ok   ${name}`);
  } else {
    failed += 1;
    console.log(`  FAIL ${name}${detail ? `: ${detail}` : ''}`);
  }
};

console.log('A. Query derivation (offline)');
{
  const short = queriesFor('WhatsApp AI dispatcher best practice');
  check('a short domain term survives the filter', short.keywords.join(' ').includes('ai'), JSON.stringify(short));

  const pricing = queriesFor('what are competitors charging for AI coding assistants');
  check('the subject is in the query', pricing.keywords.some((query) => query.includes('assistants')), JSON.stringify(pricing));

  const empty = queriesFor('what should we do');
  check('a goal with no content words still gets a usable query', empty.keywords.length > 0, JSON.stringify(empty));

  const deduped = queriesFor('WhatsApp AI dispatcher best practice');
  check('the phrase is not repeated as a separate query', deduped.phrase !== deduped.keywords[0] || deduped.keywords.length > 1, JSON.stringify(deduped));
}

console.log('\nB. Live retrieval (diagnostic, depends on the source)');
const goals = [
  'WhatsApp AI dispatcher best practice',
  'Should we launch usage-based pricing for our AI observability product?',
  'what are competitors charging for AI coding assistants',
];

let empty = 0;
for (const goal of goals) {
  const result = await fetchSignals(goal);
  console.log(`\n=== ${goal}`);
  console.log(`source=${result.source} queries=${JSON.stringify(result.queries)}`);
  console.log(`note: ${result.note}`);
  for (const signal of result.signals) {
    const bad = signal.url.includes('id=0') || signal.discussion.includes('id=0');
    console.log(`  ${bad ? 'BAD LINK' : 'ok'} ${signal.date} ${signal.points}pts ${signal.title.slice(0, 70)}`);
    console.log(`     ${signal.discussion}`);
  }
  if (result.signals.length === 0) {
    empty += 1;
    console.log('  (no signals)');
  }
}

if (empty > 0) console.log(`\n${empty} of ${goals.length} goals returned nothing (diagnostic, not a failure)`);
console.log(`\n${failed === 0 ? 'PASS' : 'FAIL'}: ${failed} offline check(s) failed`);
process.exit(failed === 0 ? 0 : 1);
