import { test } from 'node:test';
import assert from 'node:assert';
import { syllables, clean, fkGrade, entryTexts } from './readability.mjs';

test('syllables: common words and the site words the heuristic would miss', () => {
  assert.equal(syllables('cat'), 1);
  assert.equal(syllables('lens'), 1);
  assert.equal(syllables('glasses'), 2);
  assert.equal(syllables('children'), 2);
  assert.equal(syllables('nearsightedness'), 4);
  assert.equal(syllables('Ortho-K'), 3);
  assert.equal(syllables('Alhambra'), 3);
});

test('clean strips review markers, URLs and phone numbers', () => {
  assert.equal(clean('Call us. [PRACTICE: Q12] (626) 282-5388 https://x.y/z'), 'Call us. phone');
});

test('fkGrade: short plain sentences score low, long dense ones high', () => {
  const easy = fkGrade(['The cat sat on the mat. The dog ran to the park.']);
  const hard = fkGrade(['Comprehensive ophthalmological examinations facilitate identification of refractive abnormalities, including astigmatism and anisometropia, necessitating individualized management.']);
  assert.ok(easy < 3, `easy ${easy}`);
  assert.ok(hard > 14, `hard ${hard}`);
  assert.equal(fkGrade([]), null);
});

test('entryTexts takes the lead and body blocks, not headings or links', () => {
  const e = { lead: 'Lead.', sections: [{ heading: 'Heading', blocks: [{ type: 'p', text: 'Para.' }, { type: 'ul', items: ['One.'] }, { type: 'faq', items: [{ q: 'Q?', a: 'A.' }] }, { type: 'links', items: [{ label: 'L', href: '/' }] }] }] };
  assert.deepEqual(entryTexts(e), ['Lead.', 'Para.', 'One.', 'Q?', 'A.']);
});
