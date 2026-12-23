/**
 * Golden AGLC4 4th Edition Formatting Test Suite
 *
 * Verifies exact plain text, italicisation (HTML), superscripts, bibliography rules,
 * and strict determinism (repeatability) across every supported AGLC4 source type.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { SOURCE_TYPES } from '../engine/schema.mjs';
import { renderSourcePreview } from '../engine/formatter.mjs';

const GOLDEN_CASES = [
  /* -------- CASES -------- */
  {
    name: 'r 2.2 Reported case (round brackets) with page & paragraph pinpoint',
    source: {
      type: 'case-reported-round',
      fields: { caseName: 'Murphy v Overton Investments Pty Ltd', year: '2004', volume: '216', reporter: 'CLR', firstPage: '388' },
      creators: []
    },
    cite: { pinpoint: '402 [29]' },
    firstHtml: '<i>Murphy v Overton Investments Pty Ltd</i> (2004) 216 CLR 388, 402 [29].',
    bibHtml: '<i>Murphy v Overton Investments Pty Ltd</i> (2004) 216 CLR 388'
  },
  {
    name: 'r 2.2.1 Reported case (square brackets with within-year volume & judge)',
    source: {
      type: 'case-reported-square',
      fields: { caseName: 'Total Ice Pty Ltd v Maroochy Shire Council', year: '2009', volume: '1', reporter: 'Qd R', firstPage: '82' },
      creators: []
    },
    cite: { pinpoint: '89–92 [18]–[19], 93 [24]', judge: 'Fraser JA' },
    firstHtml: '<i>Total Ice Pty Ltd v Maroochy Shire Council</i> [2009] 1 Qd R 82, 89\u201392 [18]\u2013[19], 93 [24] (Fraser JA).',
    bibHtml: '<i>Total Ice Pty Ltd v Maroochy Shire Council</i> [2009] 1 Qd R 82'
  },
  {
    name: 'r 2.3.1 Unreported case with medium neutral citation & judge',
    source: {
      type: 'case-mnc',
      fields: { caseName: 'Re Culleton [No 2]', year: '2017', court: 'HCA', judgmentNumber: '4' },
      creators: []
    },
    cite: { pinpoint: '[57]', judge: 'Nettle J' },
    firstHtml: '<i>Re Culleton [No 2]</i> [2017] HCA 4, [57] (Nettle J).',
    bibHtml: '<i>Re Culleton [No 2]</i> [2017] HCA 4'
  },
  {
    name: 'r 2.3.2 Unreported case without medium neutral citation (no comma before pinpoint)',
    source: {
      type: 'case-unreported',
      fields: { caseName: 'Ross v Chambers', court: 'Supreme Court of the Northern Territory', judges: 'Kriewaldt J', date: '1956-04-05' },
      creators: []
    },
    cite: { pinpoint: '77–8' },
    firstHtml: '<i>Ross v Chambers</i> (Supreme Court of the Northern Territory, Kriewaldt J, 5 April 1956) 77\u20138.',
    bibHtml: '<i>Ross v Chambers</i> (Supreme Court of the Northern Territory, Kriewaldt J, 5 April 1956)'
  },
  {
    name: 'r 2.3.3 Proceeding not yet decided',
    source: {
      type: 'case-proceeding',
      fields: { caseName: 'Australian Competition and Consumer Commission v Olex Australia Pty Ltd', court: 'Federal Court of Australia', proceedingNumber: 'VID725/2014', dateCommenced: '3/12/2014' },
      creators: []
    },
    cite: {},
    firstHtml: '<i>Australian Competition and Consumer Commission v Olex Australia Pty Ltd</i> (Federal Court of Australia, VID725/2014, commenced 3 December 2014).',
    bibHtml: '<i>Australian Competition and Consumer Commission v Olex Australia Pty Ltd</i> (Federal Court of Australia, VID725/2014, commenced 3 December 2014)'
  },
  {
    name: 'r 2.3.4 Court order',
    source: {
      type: 'court-order',
      fields: { judicialOfficer: 'Burley J', caseName: 'ACCC v Valve', court: 'Federal Court of Australia', proceedingNumber: 'NSD886/2014', date: '24 March 2016' },
      creators: []
    },
    cite: {},
    firstHtml: 'Order of Burley J in <i>ACCC v Valve</i> (Federal Court of Australia, NSD886/2014, 24 March 2016).',
    bibHtml: 'Order of Burley J in <i>ACCC v Valve</i> (Federal Court of Australia, NSD886/2014, 24 March 2016)'
  },
  {
    name: 'r 2.7.2 High Court transcript (HCATrans)',
    source: {
      type: 'transcript-hca',
      fields: { caseName: 'McCloy v New South Wales', year: '2015', transNumber: '111' },
      creators: []
    },
    cite: { pinpoint: '150–65' },
    firstHtml: 'Transcript of Proceedings, <i>McCloy v New South Wales</i> [2015] HCATrans 111, 150\u201365.',
    bibHtml: 'Transcript of Proceedings, <i>McCloy v New South Wales</i> [2015] HCATrans 111'
  },

  /* -------- LEGISLATION -------- */
  {
    name: 'r 3.1 Act of Parliament with italic title+year, Roman jurisdiction, short title',
    source: {
      type: 'act',
      fields: { title: 'Income Tax Assessment Act', year: '1997', jurisdiction: 'cth', shortTitle: 'ITAA 1997' },
      creators: []
    },
    cite: { pinpoint: 's 20-110(1)(a)' },
    firstHtml: '<i>Income Tax Assessment Act</i> <i>1997</i> (Cth) s 20-110(1)(a) (\u2018<i>ITAA 1997</i>\u2019).'.replace('</i> <i>', ' '),
    bibHtml: '<i>Income Tax Assessment Act 1997</i> (Cth)'
  },
  {
    name: 'r 3.2 Bill (NOT italicised)',
    source: {
      type: 'bill',
      fields: { title: 'Carbon Pollution Reduction Scheme Bill', year: '2009', jurisdiction: 'Cth' },
      creators: []
    },
    cite: { pinpoint: 'cl 83' },
    firstHtml: 'Carbon Pollution Reduction Scheme Bill 2009 (Cth) cl 83.',
    bibHtml: 'Carbon Pollution Reduction Scheme Bill 2009 (Cth)'
  },
  {
    name: 'r 3.4 Delegated legislation',
    source: {
      type: 'delegated-legislation',
      fields: { title: 'Migration Regulations', year: '1994', jurisdiction: 'Cth' },
      creators: []
    },
    cite: { pinpoint: 'regs 2.01–2.02' },
    firstHtml: '<i>Migration Regulations 1994</i> (Cth) regs 2.01\u20132.02.',
    bibHtml: '<i>Migration Regulations 1994</i> (Cth)'
  },
  {
    name: 'r 3.6 Australian Constitution',
    source: {
      type: 'constitution',
      fields: { title: 'Australian Constitution' },
      creators: []
    },
    cite: { pinpoint: 's 51(xx)' },
    firstHtml: '<i>Australian Constitution</i> s 51(xx).',
    bibHtml: '<i>Australian Constitution</i>'
  },
  {
    name: 'r 3.9.3 Non-government rules (version date omitted in bibliography)',
    source: {
      type: 'non-gov-rules',
      fields: { body: 'ASX', title: 'Listing Rules', asAtDate: '19 December 2016' },
      creators: []
    },
    cite: { pinpoint: 'r 3.1' },
    firstHtml: 'ASX, <i>Listing Rules</i> (at 19 December 2016) r 3.1.',
    bibHtml: 'ASX, <i>Listing Rules</i>'
  },

  /* -------- JOURNALS & BOOKS -------- */
  {
    name: 'r 5 Journal article (with volume, issue, inverted author in bibliography)',
    source: {
      type: 'journal-article',
      fields: { title: 'The High Court and the Constitution', year: '2018', volume: '41', issue: '2', journal: 'Melbourne University Law Review', firstPage: '123' },
      creators: [{ role: 'author', first: 'Cheryl', last: 'Saunders' }]
    },
    cite: { pinpoint: '130' },
    firstHtml: 'Cheryl Saunders, \u2018The High Court and the Constitution\u2019 (2018) 41(2) <i>Melbourne University Law Review</i> 123, 130.',
    bibHtml: 'Saunders, Cheryl, \u2018The High Court and the Constitution\u2019 (2018) 41(2) <i>Melbourne University Law Review</i> 123'
  },
  {
    name: 'r 5 Journal article (no volume -> square brackets around year, initials without stops)',
    source: {
      type: 'journal-article',
      fields: { title: 'Public Law Review', year: '2019', volume: '', issue: '', journal: 'Public Law', firstPage: '40' },
      creators: [{ role: 'author', first: 'K. M.', last: 'Hayne' }]
    },
    cite: { pinpoint: '45' },
    firstHtml: 'KM Hayne, \u2018Public Law Review\u2019 [2019] <i>Public Law</i> 40, 45.',
    bibHtml: 'Hayne, KM, \u2018Public Law Review\u2019 [2019] <i>Public Law</i> 40'
  },
  {
    name: 'r 6 Book with 3 authors, 7th edition superscript, bibliography inverts ONLY 1st author',
    source: {
      type: 'book',
      fields: { title: 'Australian Constitutional Law and Theory', edition: '7', publisher: 'Federation Press', year: '2018' },
      creators: [
        { role: 'author', first: 'George', last: 'Williams' },
        { role: 'author', first: 'Sean', last: 'Brennan' },
        { role: 'author', first: 'Andrew', last: 'Lynch' }
      ]
    },
    cite: { pinpoint: '45' },
    firstHtml: 'George Williams, Sean Brennan and Andrew Lynch, <i>Australian Constitutional Law and Theory</i> (Federation Press, 7<sup>th</sup> ed, 2018) 45.',
    bibHtml: 'Williams, George, Sean Brennan and Andrew Lynch, <i>Australian Constitutional Law and Theory</i> (Federation Press, 7<sup>th</sup> ed, 2018)'
  },
  {
    name: 'r 4.1.2 Book with 4 authors -> et al (Roman, no full stop)',
    source: {
      type: 'book',
      fields: { title: 'The New Zealand Bill of Rights', publisher: 'Oxford University Press', year: '2003' },
      creators: [
        { role: 'author', first: 'Paul', last: 'Rishworth' },
        { role: 'author', first: 'Grant', last: 'Huscroft' },
        { role: 'author', first: 'Scott', last: 'Optican' },
        { role: 'author', first: 'Richard', last: 'Mahoney' }
      ]
    },
    cite: { pinpoint: '45' },
    firstHtml: 'Paul Rishworth et al, <i>The New Zealand Bill of Rights</i> (Oxford University Press, 2003) 45.',
    bibHtml: 'Rishworth, Paul et al, <i>The New Zealand Bill of Rights</i> (Oxford University Press, 2003)'
  },
  {
    name: 'r 6.6.1 Chapter in an edited book',
    source: {
      type: 'book-chapter',
      fields: { title: 'Judicial Power', bookTitle: 'The Oxford Handbook of the Australian Constitution', publisher: 'Oxford University Press', year: '2018', firstPage: '589' },
      creators: [
        { role: 'author', first: 'James', last: 'Stellios' },
        { role: 'editor', first: 'Cheryl', last: 'Saunders' },
        { role: 'editor', first: 'Adrienne', last: 'Stone' }
      ]
    },
    cite: { pinpoint: '595' },
    firstHtml: 'James Stellios, \u2018Judicial Power\u2019 in Cheryl Saunders and Adrienne Stone (eds), <i>The Oxford Handbook of the Australian Constitution</i> (Oxford University Press, 2018) 589, 595.',
    bibHtml: 'Stellios, James, \u2018Judicial Power\u2019 in Cheryl Saunders and Adrienne Stone (eds), <i>The Oxford Handbook of the Australian Constitution</i> (Oxford University Press, 2018) 589'
  },

  /* -------- OTHER SECONDARY SOURCES -------- */
  {
    name: 'r 7.1 Institutional report (corporate author not inverted in bibliography)',
    source: {
      type: 'report',
      fields: { title: 'Traditional Rights and Freedoms', reportType: 'Report', reportNumber: '129', date: 'December 2015' },
      creators: [{ role: 'author', last: 'Australian Law Reform Commission', single: true }]
    },
    cite: { pinpoint: '42 [2.14]' },
    firstHtml: 'Australian Law Reform Commission, <i>Traditional Rights and Freedoms</i> (Report No 129, December 2015) 42 [2.14].',
    bibHtml: 'Australian Law Reform Commission, <i>Traditional Rights and Freedoms</i> (Report No 129, December 2015)'
  },
  {
    name: 'r 7.5.1 Hansard (speaker in brackets after page; omitted in bibliography)',
    source: {
      type: 'hansard',
      fields: { jurisdiction: 'Commonwealth', chamber: 'House of Representatives', date: '28 November 2007', speaker: 'Robert McClelland, Attorney-General' },
      creators: []
    },
    cite: { pinpoint: '42' },
    firstHtml: 'Commonwealth, <i>Parliamentary Debates</i>, House of Representatives, 28 November 2007, 42 (Robert McClelland, Attorney-General).',
    bibHtml: 'Commonwealth, <i>Parliamentary Debates</i>, House of Representatives, 28 November 2007'
  },
  {
    name: 'r 7.8 Looseleaf service (service number & pinpoint omitted in bibliography)',
    source: {
      type: 'looseleaf',
      fields: { publisher: 'Thomson Reuters', title: 'Federal Court Practice', online: false, service: 'Service 142' },
      creators: []
    },
    cite: { pinpoint: '[12.140]' },
    firstHtml: 'Thomson Reuters, <i>Federal Court Practice</i> (at Service 142) [12.140].',
    bibHtml: 'Thomson Reuters, <i>Federal Court Practice</i>'
  },
  {
    name: 'r 7.11 Online newspaper (URL printed in footnote, omitted in bibliography)',
    source: {
      type: 'newspaper',
      fields: { title: 'High Court Rules on Implied Freedom', newspaper: 'The Sydney Morning Herald', online: true, date: '8 October 2015', url: 'https://www.smh.com.au/article' },
      creators: [{ role: 'author', first: 'Michaela', last: 'Whitbourn' }]
    },
    cite: {},
    firstHtml: 'Michaela Whitbourn, \u2018High Court Rules on Implied Freedom\u2019, <i>The Sydney Morning Herald</i> (online, 8 October 2015) &lt;https://www.smh.com.au/article&gt;.',
    bibHtml: 'Whitbourn, Michaela, \u2018High Court Rules on Implied Freedom\u2019, <i>The Sydney Morning Herald</i> (online, 8 October 2015)'
  },

  /* -------- INTERNATIONAL & FOREIGN -------- */
  {
    name: 'r 8 Multilateral treaty with short title',
    source: {
      type: 'treaty',
      fields: { title: 'Rome Statute of the International Criminal Court', dateOpened: '17 July 1998', treatySeries: '2187 UNTS 90', dateInForce: '1 July 2002', shortTitle: 'Rome Statute' },
      creators: []
    },
    cite: { pinpoint: 'art 5' },
    firstHtml: '<i>Rome Statute of the International Criminal Court</i>, opened for signature 17 July 1998, 2187 UNTS 90 (entered into force 1 July 2002) art 5 (\u2018<i>Rome Statute</i>\u2019).',
    bibHtml: '<i>Rome Statute of the International Criminal Court</i>, opened for signature 17 July 1998, 2187 UNTS 90 (entered into force 1 July 2002)'
  },
  {
    name: 'r 9.2.3 UN General Assembly resolution with separate adoption date',
    source: {
      type: 'un-document',
      fields: { title: 'United Nations Declaration on the Rights of Indigenous Peoples', resolutionNumber: 'GA Res 61/295', docSeries: 'UN Doc', docNumber: 'A/RES/61/295', date: '2 October 2007', adoptedDate: '13 September 2007' },
      creators: []
    },
    cite: { pinpoint: 'art 3' },
    firstHtml: '<i>United Nations Declaration on the Rights of Indigenous Peoples</i>, GA Res 61/295, UN Doc A/RES/61/295 (2 October 2007, adopted 13 September 2007) art 3.',
    bibHtml: '<i>United Nations Declaration on the Rights of Indigenous Peoples</i>, GA Res 61/295, UN Doc A/RES/61/295 (2 October 2007, adopted 13 September 2007)'
  },
  {
    name: 'r 25.1 United States reported case (pinpoint appears BEFORE (Court, Year))',
    source: {
      type: 'us-case',
      fields: { caseName: 'Zapatha v Dairy Mart Inc', volume: '381', reporter: 'Mass', firstPage: '284', court: 'Mass', year: '1980' },
      creators: []
    },
    cite: { pinpoint: '289' },
    firstHtml: '<i>Zapatha v Dairy Mart Inc</i>, 381 Mass 284, 289 (Mass, 1980).',
    bibHtml: '<i>Zapatha v Dairy Mart Inc</i>, 381 Mass 284 (Mass, 1980)'
  },
  {
    name: 'r 7.6 Dictionary entry (print — headword omitted in bibliography)',
    source: {
      type: 'dictionary',
      fields: { dictionaryTitle: 'Macquarie Dictionary', edition: '7', year: '2017', entry: 'estoppel' },
      creators: []
    },
    cite: { pinpoint: 'def 2' },
    firstHtml: '<i>Macquarie Dictionary</i> (7<sup>th</sup> ed, 2017) \u2018estoppel\u2019 (def 2).',
    bibHtml: '<i>Macquarie Dictionary</i> (7<sup>th</sup> ed, 2017)'
  },
  {
    name: 'r 7.7 Legal encyclopedia (online — topic & chapter omitted in bibliography)',
    source: {
      type: 'encyclopedia',
      fields: { publisher: 'LexisNexis', encyclopediaTitle: 'Halsbury\u2019s Laws of Australia', online: true, date: '12 March 2024', titleNumber: '110', titleName: 'Contract', chapter: '2 Formation' },
      creators: []
    },
    cite: { pinpoint: '[110-120]' },
    firstHtml: 'LexisNexis, <i>Halsbury\u2019s Laws of Australia</i> (online at 12 March 2024) 110 Contract, \u20182 Formation\u2019 [110-120].',
    bibHtml: 'LexisNexis, <i>Halsbury\u2019s Laws of Australia</i> (online at 12 March 2024)'
  },
  {
    name: 'r 10.2 ICJ Judgment (ICJ Reports)',
    source: {
      type: 'icj-case',
      fields: { caseName: 'Military and Paramilitary Activities in and against Nicaragua (Nicaragua v United States of America) (Merits)', year: '1986', firstPage: '14', shortTitle: 'Nicaragua' },
      creators: []
    },
    cite: { pinpoint: '103 [195]' },
    firstHtml: '<i>Military and Paramilitary Activities in and against Nicaragua (Nicaragua v United States of America) (Merits)</i> [1986] ICJ Rep 14, 103 [195] (\u2018<i>Nicaragua</i>\u2019).',
    bibHtml: '<i>Military and Paramilitary Activities in and against Nicaragua (Nicaragua v United States of America) (Merits)</i> [1986] ICJ Rep 14'
  },
  {
    name: 'r 24.2 United Kingdom Act (modern)',
    source: {
      type: 'uk-act',
      fields: { title: 'Human Rights Act', year: '1998' },
      creators: []
    },
    cite: { pinpoint: 's 6' },
    firstHtml: '<i>Human Rights Act 1998</i> (UK) s 6.',
    bibHtml: '<i>Human Rights Act 1998</i> (UK)'
  },
  {
    name: 'r 25.2 United States Code',
    source: {
      type: 'us-statute',
      fields: { title: 'Federal Deposit Insurance Act', codeTitle: '12', sections: '§§ 1811–35a', year: '2006' },
      creators: []
    },
    cite: {},
    firstHtml: '<i>Federal Deposit Insurance Act</i>, 12 USC §§ 1811\u201335a (2006).',
    bibHtml: '<i>Federal Deposit Insurance Act</i>, 12 USC §§ 1811\u201335a (2006)'
  }
];

for (const tc of GOLDEN_CASES) {
  test(`AGLC4 Golden: ${tc.name}`, () => {
    const out1 = renderSourcePreview(tc.source, tc.cite);
    const out2 = renderSourcePreview(tc.source, tc.cite);
    // Strict determinism check
    assert.deepEqual(out1, out2);
    assert.equal(out1.first.html, tc.firstHtml);
    assert.equal(out1.bibliography.html, tc.bibHtml);
    assert.ok(out1.first.text.endsWith('.'), 'Footnote must end with full stop');
    assert.ok(!out1.bibliography.text.endsWith('.'), 'Bibliography must NOT end with full stop');
  });
}

test('Audit regression: subsequent references for EM, UN doc, committee evidence, dictionary, encyclopedia, UK Act, and authored looseleaf', () => {
  const em = renderSourcePreview({
    type: 'explanatory-memorandum',
    fields: { docType: 'Explanatory Memorandum', billTitle: 'Charter of Human Rights and Responsibilities Bill', year: '2006', jurisdiction: 'Vic' },
    creators: []
  }, { pinpoint: '15' });
  assert.equal(em.subsequent.html, 'Explanatory Memorandum, Charter of Human Rights and Responsibilities Bill (n 1) 15.');

  const un = renderSourcePreview({
    type: 'un-document',
    fields: { title: 'United Nations Declaration on the Rights of Indigenous Peoples', resolutionNumber: 'GA Res 61/295', docSeries: 'UN Doc', docNumber: 'A/RES/61/295', date: '2 October 2007' },
    creators: []
  }, { pinpoint: 'art 3' });
  assert.equal(un.subsequent.html, '<i>United Nations Declaration on the Rights of Indigenous Peoples</i>, UN Doc A/RES/61/295 (n 1) art 3.');

  const ce = renderSourcePreview({
    type: 'committee-evidence',
    fields: { committee: 'Senate Legal and Constitutional Affairs Legislation Committee', legislature: 'Parliament of Australia', location: 'Canberra', date: '18 October 2016' },
    creators: []
  }, { pinpoint: '14' });
  assert.equal(ce.subsequent.html, 'Evidence to Senate Legal and Constitutional Affairs Legislation Committee (n 1) 14.');

  const dict = renderSourcePreview({
    type: 'dictionary',
    fields: { dictionaryTitle: 'Macquarie Dictionary', edition: '7', year: '2017', entry: 'estoppel' },
    creators: []
  }, { pinpoint: 'def 2' });
  assert.equal(dict.subsequent.html, '<i>Macquarie Dictionary</i> (n 1) (def 2).');

  const enc = renderSourcePreview({
    type: 'encyclopedia',
    fields: { publisher: 'LexisNexis', encyclopediaTitle: 'Halsbury\u2019s Laws of Australia', online: true, date: '12 March 2024', titleNumber: '110', titleName: 'Contract' },
    creators: []
  }, { pinpoint: '[110-120]' });
  assert.equal(enc.subsequent.html, 'LexisNexis, <i>Halsbury\u2019s Laws of Australia</i> (n 1) [110-120].');

  const uk = renderSourcePreview({
    type: 'uk-act',
    fields: { title: 'Human Rights Act', year: '1998' },
    creators: []
  }, { pinpoint: 's 6' });
  assert.equal(uk.subsequent.html, '<i>Human Rights Act 1998</i> (n 1) s 6.');

  const ll = renderSourcePreview({
    type: 'looseleaf',
    fields: { publisher: 'LexisNexis Butterworths', title: 'Civil Procedure: Victoria', volume: '1', online: false, service: 'Service 299' },
    creators: [{ role: 'author', first: 'Neil J', last: 'Williams' }]
  }, { pinpoint: '[21.01.1]' });
  assert.equal(ll.first.html, 'Neil J Williams, LexisNexis Butterworths, <i>Civil Procedure: Victoria</i>, vol 1 (at Service 299) [21.01.1].');
  assert.equal(ll.subsequent.html, 'Williams (n 1) [21.01.1].');
  assert.equal(ll.bibliography.html, 'Williams, Neil J, LexisNexis Butterworths, <i>Civil Procedure: Victoria</i>, vol 1');
});

test('All 95+ AGLC4 schema examples render cleanly and deterministically without errors', () => {
  assert.ok(SOURCE_TYPES.length >= 90, `Expected at least 90 AGLC4 source types, got ${SOURCE_TYPES.length}`);
  for (const schema of SOURCE_TYPES) {
    const src = {
      id: `ex-${schema.id}`,
      type: schema.id,
      fields: schema.example.fields,
      creators: schema.example.creators
    };
    const a = renderSourcePreview(src, schema.example.cite || {});
    const b = renderSourcePreview(src, schema.example.cite || {});
    assert.deepEqual(a, b, `Non-deterministic output on ${schema.id}`);
    assert.ok(a.first.text.length > 5, `Empty footnote for ${schema.id}`);
    assert.ok(a.bibliography.text.length > 5, `Empty bibliography for ${schema.id}`);
    assert.ok(a.first.text.endsWith('.'), `Missing terminal full stop on ${schema.id}`);
    assert.ok(!a.bibliography.text.endsWith('.'), `Unexpected trailing full stop in bibliography on ${schema.id}`);
  }
});
