#!/usr/bin/env node
/**
 * LexCite Official AGLC4 4th Edition Compliance Audit Runner (`npm run audit:aglc4`)
 *
 * Prints a chapter-by-chapter (Ch 1–26) compliance report verifying every official AGLC4 rule,
 * optional branch, bibliography section, subsequent reference, and schema type.
 */

import { SOURCE_TYPES, SOURCE_GROUPS } from '../engine/schema.mjs';
import { renderSourcePreview } from '../engine/formatter.mjs';
import { formatDocument, buildBibliography } from '../engine/document.mjs';
import { MANUAL_AUDIT_CASES } from '../test/aglc4-manual-cases.mjs';

const CHAPTER_NAMES = {
  1: 'General Rules (Ibid, Signals, Bib A–E)',
  2: 'Cases (Domestic & Quasi-Judicial)',
  3: 'Legislative Materials (Domestic)',
  4: 'Secondary Sources — General Rules',
  5: 'Journal Articles & Symposia',
  6: 'Books & Audiobooks',
  7: 'Other Secondary Sources (Reports, Media, Web)',
  8: 'Treaties & MOUs',
  9: 'United Nations Materials',
  10: 'ICJ & PCIJ',
  11: 'International Arbitral & Tribunal Decisions',
  12: 'International Criminal Tribunals & Courts',
  13: 'WTO & GATT Materials',
  14: 'Supranational Materials (EU, ECHR, IACtHR, ACtHPR)',
  15: 'Canada',
  16: 'China',
  17: 'France',
  18: 'Germany',
  19: 'Hong Kong',
  20: 'Malaysia',
  21: 'New Zealand',
  22: 'Singapore',
  23: 'South Africa',
  24: 'United Kingdom & Imperial Legislation',
  25: 'United States',
  26: 'Other Foreign Domestic Materials & Translations'
};

let passed = 0;
let failed = 0;
const byChapter = new Map();

for (const tc of MANUAL_AUDIT_CASES) {
  const out = renderSourcePreview(tc.source, tc.cite || {});
  const errs = [];
  if (out.first.html !== tc.firstHtml) errs.push(`first: got "${out.first.html}" vs "${tc.firstHtml}"`);
  if (tc.subsequentHtml && out.subsequent.html !== tc.subsequentHtml) errs.push(`subsequent: got "${out.subsequent.html}" vs "${tc.subsequentHtml}"`);
  if (tc.bibHtml && out.bibliography.html !== tc.bibHtml) errs.push(`bib: got "${out.bibliography.html}" vs "${tc.bibHtml}"`);
  if (tc.bibSection !== undefined && out.bibSection !== tc.bibSection) errs.push(`bibSection: got ${out.bibSection} vs ${tc.bibSection}`);
  if (!byChapter.has(tc.chapter)) byChapter.set(tc.chapter, { pass: 0, fail: 0, errs: [] });
  const stat = byChapter.get(tc.chapter);
  if (errs.length === 0) {
    passed++;
    stat.pass++;
  } else {
    failed++;
    stat.fail++;
    stat.errs.push({ name: tc.name, errs });
  }
}

// Verify all schema examples render deterministically
let schemaOk = 0;
let schemaFail = 0;
for (const s of SOURCE_TYPES) {
  try {
    const a = renderSourcePreview({ id: s.id, type: s.id, fields: s.example.fields, creators: s.example.creators }, s.example.cite || {});
    const b = renderSourcePreview({ id: s.id, type: s.id, fields: s.example.fields, creators: s.example.creators }, s.example.cite || {});
    if (JSON.stringify(a) === JSON.stringify(b) && a.first.text.endsWith('.') && !a.bibliography.text.endsWith('.')) {
      schemaOk++;
    } else {
      schemaFail++;
    }
  } catch {
    schemaFail++;
  }
}

// Also run Ch 1 General Rules checks (Ibid pinpoint omission/blocking, new-signal sentence breaks, r 1.13 bib sorting)
const ch1Checks = [];
{
  const barendt = { id: 'barendt', type: 'book', fields: { title: 'Freedom of Speech', publisher: 'Oxford University Press', edition: '2', year: '2005' }, creators: [{ role: 'author', first: 'Eric', last: 'Barendt' }] };
  const higgins = { id: 'higgins', type: 'book', fields: { title: 'Problems and Process: International Law and How We Use It', publisher: 'Clarendon Press', year: '1994' }, creators: [{ role: 'author', first: 'Rosalyn', last: 'Higgins' }] };
  const doc = formatDocument([
    { items: [{ sourceId: 'barendt', pinpoint: '163' }] },
    { items: [{ sourceId: 'barendt', prefix: 'See', pinpoint: '163' }] },
    { items: [{ sourceId: 'barendt', pinpoint: '162' }] },
    { items: [{ sourceId: 'higgins' }, { sourceId: 'barendt', prefix: 'Cf', pinpoint: '67' }] },
    { items: [{ sourceId: 'barendt', pinpoint: '69' }] },
    { items: [{ sourceId: 'higgins', pinpoint: '220' }] },
    { items: [{ sourceId: 'higgins', prefix: 'See generally' }] }
  ], [barendt, higgins]);
  ch1Checks.push(doc.footnotes[1].html === 'See ibid.');
  ch1Checks.push(doc.footnotes[2].html === 'Ibid 162.');
  ch1Checks.push(doc.footnotes[3].html.includes('. Cf Barendt (n 1) 67.'));
  ch1Checks.push(doc.footnotes[4].html === 'Barendt (n 1) 69.');
  ch1Checks.push(doc.footnotes[6].html === 'See generally Higgins (n 4).');

  const solo = { id: 's1', type: 'book', fields: { title: 'The Rights of Refugees', publisher: 'CUP', year: '2005' }, creators: [{ role: 'author', first: 'James C', last: 'Hathaway' }] };
  const co = { id: 's2', type: 'book', fields: { title: 'Refuge', publisher: 'CUP', year: '2016' }, creators: [{ role: 'author', first: 'James C', last: 'Hathaway' }, { role: 'author', first: 'Audrey', last: 'Macklin' }] };
  const ll = { id: 'll', type: 'looseleaf', fields: { publisher: 'Thomson Reuters', title: 'Federal Court Practice', service: 'Service 142' }, creators: [] };
  const bib = buildBibliography([co, solo, ll]);
  ch1Checks.push(bib.allSections[0].entries[0].sourceId === 's1' && bib.allSections[0].entries[1].sourceId === 's2');
  ch1Checks.push(bib.allSections[0].entries.some((e) => e.sourceId === 'll'));
}
const ch1Pass = ch1Checks.filter(Boolean).length;
const ch1Fail = ch1Checks.length - ch1Pass;
passed += ch1Pass;
failed += ch1Fail;

console.log('====================================================================');
console.log('  LexCite AGLC4 (4th Edition) Official Manual Compliance Audit');
console.log('====================================================================');
console.log(`  Registered Source Types : ${SOURCE_TYPES.length} across ${SOURCE_GROUPS.length} groups`);
console.log(`  Schema Determinism      : ${schemaOk}/${SOURCE_TYPES.length} passed (${schemaFail} failed)`);
console.log('--------------------------------------------------------------------');
console.log(`  Ch 01 | ${CHAPTER_NAMES[1].padEnd(50)} | ${ch1Fail === 0 ? 'PASS' : 'FAIL'} (${ch1Pass}/${ch1Checks.length})`);
for (let ch = 2; ch <= 26; ch++) {
  const st = byChapter.get(ch) || { pass: 0, fail: 0, errs: [] };
  const status = st.fail === 0 && st.pass > 0 ? 'PASS' : 'FAIL';
  const chNum = String(ch).padStart(2, '0');
  const label = (CHAPTER_NAMES[ch] || '').padEnd(50);
  console.log(`  Ch ${chNum} | ${label} | ${status} (${st.pass}/${st.pass + st.fail})`);
  for (const e of st.errs) {
    console.log(`         ✖ ${e.name}: ${e.errs.join(' | ')}`);
  }
}
console.log('====================================================================');
console.log(`  TOTAL OFFICIAL MANUAL CHECKS: ${passed}/${passed + failed} passed (${failed} failed)`);
console.log('====================================================================');

if (failed > 0 || schemaFail > 0) process.exit(1);
