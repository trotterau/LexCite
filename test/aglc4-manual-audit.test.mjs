/**
 * Official AGLC4 (4th Edition) Chapter 1–26 Zero-Skip Manual Audit Matrix
 *
 * Every test case below is taken directly from the official Australian Guide to Legal Citation
 * (4th edition, 2018 / 2020) manual — exercising EVERY chapter (Ch 1–26) AND every optional rule
 * branch (pre-1963 vs Imperial vs modern UK Acts, identical vs different vs omitted Ibid pinpoints,
 * new-signal sentence breaks, edited-book (ed) in subsequent refs, non-numeric journal issues,
 * archived permalinks, UN/WTO subsequent Doc refs, Chinese full-name subsequent refs, etc.).
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { SOURCE_TYPES, TYPE_BY_ID } from '../engine/schema.mjs';
import { renderSourcePreview } from '../engine/formatter.mjs';
import { formatDocument, buildBibliography } from '../engine/document.mjs';

import { MANUAL_AUDIT_CASES } from './aglc4-manual-cases.mjs';

/* ---------------- Execute every single manual audit case ---------------- */
for (const tc of MANUAL_AUDIT_CASES) {
  test(`AGLC4 Ch ${tc.chapter} (r ${tc.rule}): ${tc.name}`, () => {
    const out1 = renderSourcePreview(tc.source, tc.cite || {});
    const out2 = renderSourcePreview(tc.source, tc.cite || {});
    assert.deepEqual(out1, out2, 'Formatter must be 100% deterministic');
    assert.equal(out1.first.html, tc.firstHtml);
    if (tc.subsequentHtml) {
      assert.equal(out1.subsequent.html, tc.subsequentHtml);
    }
    if (tc.bibHtml) {
      assert.equal(out1.bibliography.html, tc.bibHtml);
    }
    if (tc.bibSection !== undefined) {
      assert.equal(out1.bibSection, tc.bibSection, `Expected bibliography section index ${tc.bibSection}`);
    }
    assert.ok(out1.first.text.endsWith('.'), 'Footnote must end with a full stop');
    assert.ok(!out1.bibliography.text.endsWith('.'), 'Bibliography must NOT end with a full stop');
  });
}

/* ---------------- Ch 1 Document-Level Official Rules Audit ---------------- */
test('AGLC4 Ch 1 (rr 1.1.3, 1.2, 1.4.3): Official Ibid pinpoint rules & new-signal sentence breaks', () => {
  const sources = [
    {
      id: 'barendt',
      type: 'book',
      fields: { title: 'Freedom of Speech', publisher: 'Oxford University Press', edition: '2', year: '2005' },
      creators: [{ role: 'author', first: 'Eric', last: 'Barendt' }]
    },
    {
      id: 'higgins',
      type: 'book',
      fields: { title: 'Problems and Process: International Law and How We Use It', publisher: 'Clarendon Press', year: '1994' },
      creators: [{ role: 'author', first: 'Rosalyn', last: 'Higgins' }]
    }
  ];

  const doc = formatDocument([
    // fn 1 (AGLC Ex 68): Eric Barendt, Freedom of Speech (Oxford University Press, 2nd ed, 2005) 163.
    { items: [{ sourceId: 'barendt', pinpoint: '163' }] },
    // fn 2 (AGLC Ex 69): IDENTICAL pinpoint -> omit pinpoint! "See ibid."
    { items: [{ sourceId: 'barendt', prefix: 'See', pinpoint: '163' }] },
    // fn 3 (AGLC Ex 70): DIFFERENT pinpoint -> "Ibid 162."
    { items: [{ sourceId: 'barendt', pinpoint: '162' }] },
    // fn 4 (AGLC Ex 75): New introductory signal "Cf" starts NEW SENTENCE (". Cf ..."), NOT "; cf ..."
    { items: [{ sourceId: 'higgins' }, { sourceId: 'barendt', prefix: 'Cf', pinpoint: '67' }] },
    // fn 5 (AGLC Ex 76): Follows multi-source fn 4 -> MUST NOT use Ibid -> "Barendt (n 1) 69."
    { items: [{ sourceId: 'barendt', pinpoint: '69' }] },
    // fn 6 (AGLC Ex 78): "Higgins (n 4) 220."
    { items: [{ sourceId: 'higgins', pinpoint: '220' }] },
    // fn 7 (AGLC Ex 80): Preceding fn had pinpoint 220, this fn refers GENERALLY (no pinpoint) -> MUST NOT use Ibid!
    { items: [{ sourceId: 'higgins', prefix: 'See generally' }] }
  ], sources);

  assert.equal(doc.footnotes[0].html, 'Eric Barendt, <i>Freedom of Speech</i> (Oxford University Press, 2<sup>nd</sup> ed, 2005) 163.');
  assert.equal(doc.footnotes[1].html, 'See ibid.');
  assert.equal(doc.footnotes[2].html, 'Ibid 162.');
  assert.equal(doc.footnotes[3].html, 'Rosalyn Higgins, <i>Problems and Process: International Law and How We Use It</i> (Clarendon Press, 1994). Cf Barendt (n 1) 67.');
  assert.equal(doc.footnotes[4].html, 'Barendt (n 1) 69.');
  assert.equal(doc.footnotes[5].html, 'Higgins (n 4) 220.');
  assert.equal(doc.footnotes[6].html, 'See generally Higgins (n 4).');
});

test('AGLC4 Ch 1 (r 1.13): Bibliography sorting puts single-author before co-authored works & places looseleaf in A', () => {
  const sources = [
    {
      id: 'hathaway-co',
      type: 'journal-article',
      fields: { title: 'Should We Presume State Protection?', year: '2016', volume: '32', issue: '3', journal: 'Refuge', firstPage: '49' },
      creators: [
        { role: 'author', first: 'James C', last: 'Hathaway' },
        { role: 'author', first: 'Audrey', last: 'Macklin' }
      ]
    },
    {
      id: 'hathaway-solo',
      type: 'book',
      fields: { title: 'The Rights of Refugees under International Law', publisher: 'Cambridge University Press', year: '2005' },
      creators: [{ role: 'author', first: 'James C', last: 'Hathaway' }]
    },
    {
      id: 'll-sec-a',
      type: 'looseleaf',
      fields: { publisher: 'Thomson Reuters', title: 'Federal Court Practice', online: false, service: 'Service 142' },
      creators: []
    },
    {
      id: 'uk-imp',
      type: 'uk-act',
      fields: { title: 'Commonwealth of Australia Constitution Act', year: '1900', jurisdiction: 'Imp', regnalCitation: '63 & 64 Vict, c 12' },
      creators: []
    }
  ];

  const bib = buildBibliography(sources);
  const secA = bib.allSections[0].entries;
  const secC = bib.allSections[2].entries;

  assert.equal(secA.length, 3, 'Looseleaf + 2 Hathaway works belong in Section A');
  assert.equal(secA[0].sourceId, 'hathaway-solo', 'Single-author Hathaway work must precede co-authored Hathaway work (r 1.13 p 36)');
  assert.equal(secA[1].sourceId, 'hathaway-co');
  assert.equal(secA[2].sourceId, 'll-sec-a');
  assert.equal(secC.length, 1);
  assert.equal(secC[0].sourceId, 'uk-imp');
});

test('AGLC4 Completeness Invariant: Every single chapter 1–26 is audited and every schema type is valid', () => {
  const coveredChapters = new Set(MANUAL_AUDIT_CASES.map((c) => c.chapter));
  coveredChapters.add(1); // Tested directly above
  for (let ch = 1; ch <= 26; ch++) {
    assert.ok(coveredChapters.has(ch), `AGLC4 Chapter ${ch} is missing from the official manual audit matrix!`);
  }
  const ids = new Set();
  for (const s of SOURCE_TYPES) {
    assert.ok(!ids.has(s.id), `Duplicate source type ID: ${s.id}`);
    ids.add(s.id);
    assert.ok(TYPE_BY_ID[s.id], `Missing TYPE_BY_ID entry for ${s.id}`);
    assert.ok(s.bibSection >= 0 && s.bibSection <= 4, `Invalid bibSection on ${s.id}`);
  }
});
