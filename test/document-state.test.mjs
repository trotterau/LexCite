/**
 * Document-Level AGLC4 State Machine Test Suite
 *
 * Tests Ibid (r 1.4.3), multi-source barrier blocking Ibid, manual footnote barrier,
 * (n X) cross-referencing (r 1.4.1 / r 3.5), same-author & same-surname disambiguation,
 * citing chains (r 1.5), and Section A–E sorted bibliography (r 1.13).
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { formatDocument } from '../engine/document.mjs';
import { caseNameInText } from '../engine/rules.mjs';

const SOURCES = [
  {
    id: 'mabo',
    type: 'case-reported-round',
    fields: { caseName: 'Mabo v Queensland [No 2]', year: '1992', volume: '175', reporter: 'CLR', firstPage: '1', shortTitle: 'Mabo [No 2]' },
    creators: []
  },
  {
    id: 'itaa',
    type: 'act',
    fields: { title: 'Income Tax Assessment Act', year: '1997', jurisdiction: 'Cth', shortTitle: 'ITAA 1997' },
    creators: []
  },
  {
    id: 'saunders-1',
    type: 'journal-article',
    fields: { title: 'The High Court and the Constitution', year: '2018', volume: '41', issue: '2', journal: 'Melbourne University Law Review', firstPage: '123', shortTitle: 'High Court' },
    creators: [{ role: 'author', first: 'Cheryl', last: 'Saunders' }]
  },
  {
    id: 'saunders-2',
    type: 'book',
    fields: { title: 'The Constitution of Australia: A Contextual Analysis', publisher: 'Hart Publishing', year: '2011' },
    creators: [{ role: 'author', first: 'Cheryl', last: 'Saunders' }]
  },
  {
    id: 'smith-a',
    type: 'book',
    fields: { title: 'A Guide to Torts', publisher: 'LexisNexis', year: '2020' },
    creators: [{ role: 'author', first: 'Alice', last: 'Smith' }]
  },
  {
    id: 'smith-b',
    type: 'book',
    fields: { title: 'The Law of Contract', publisher: 'Thomson Reuters', year: '2021' },
    creators: [{ role: 'author', first: 'Bob', last: 'Smith' }]
  },
  {
    id: 'rome',
    type: 'treaty',
    fields: { title: 'Rome Statute of the International Criminal Court', dateOpened: '17 July 1998', treatySeries: '2187 UNTS 90', dateInForce: '1 July 2002', shortTitle: 'Rome Statute' },
    creators: []
  }
];

test('Ibid (r 1.4.3), multi-source barrier, manual footnote barrier, and (n X) cross-refs', () => {
  const footnotes = [
    // fn 1: First cite to Mabo
    { items: [{ sourceId: 'mabo', pinpoint: '42', judge: 'Brennan J' }] },
    // fn 2: Immediate repeat -> Ibid with pinpoint
    { items: [{ sourceId: 'mabo', pinpoint: '58' }] },
    // fn 3: Immediate repeat with prefix -> lowercase ibid
    { items: [{ sourceId: 'mabo', prefix: 'See', pinpoint: '60' }] },
    // fn 4: Multi-source footnote (; separator) -> blocks Ibid for fn 5!
    { items: [{ sourceId: 'mabo', pinpoint: '63' }, { sourceId: 'itaa', pinpoint: 's 20-110(1)(a)' }] },
    // fn 5: Same source as first item of fn 4, MUST NOT be Ibid -> must be Mabo [No 2] (n 1)
    { items: [{ sourceId: 'mabo', pinpoint: '70' }] },
    // fn 6: Manual student discursive footnote (opaque barrier)
    { items: [] },
    // fn 7: Mabo after manual footnote -> MUST NOT be Ibid, and n 1 stays accurate
    { items: [{ sourceId: 'mabo', pinpoint: '75' }] },
    // fn 8: Subsequent ref to Act (r 3.5) -> italic short title (n 4)
    { items: [{ sourceId: 'itaa', pinpoint: 's 8-1' }] }
  ];

  const res = formatDocument(footnotes, SOURCES);
  assert.equal(res.footnotes[0].html, '<i>Mabo v Queensland [No 2]</i> (1992) 175 CLR 1, 42 (Brennan J) (\u2018<i>Mabo [No 2]</i>\u2019).');
  assert.equal(res.footnotes[1].html, 'Ibid 58.');
  assert.equal(res.footnotes[2].html, 'See ibid 60.');
  // fn 4: follows single-source fn 3 -> first item uses Ibid per AGLC4 r 1.1.4 Ex 24 / r 1.2 Ex 44; fn 4 itself blocks Ibid for fn 5!
  assert.equal(res.footnotes[3].html, 'Ibid 63; <i>Income Tax Assessment Act 1997</i> (Cth) s 20-110(1)(a) (\u2018<i>ITAA 1997</i>\u2019).');
  assert.equal(res.footnotes[4].html, '<i>Mabo [No 2]</i> (n 1) 70.');
  assert.equal(res.footnotes[6].html, '<i>Mabo [No 2]</i> (n 1) 75.');
  assert.equal(res.footnotes[7].html, '<i>ITAA 1997</i> (n 4) s 8-1.');
});

test('Automatic disambiguation: same author (multiple works) & different authors (same surname)', () => {
  const footnotes = [
    { items: [{ sourceId: 'saunders-1', pinpoint: '130' }] },
    { items: [{ sourceId: 'saunders-2', pinpoint: '20' }] },
    { items: [{ sourceId: 'smith-a', pinpoint: '10' }] },
    { items: [{ sourceId: 'smith-b', pinpoint: '15' }] },
    // fn 5: Saunders work 1 -> must include short title because 2 works by Cheryl Saunders are cited
    { items: [{ sourceId: 'saunders-1', pinpoint: '140' }] },
    // fn 6: Alice Smith -> must include given name because Bob Smith is also cited
    { items: [{ sourceId: 'smith-a', pinpoint: '12' }] }
  ];

  const res = formatDocument(footnotes, SOURCES);
  assert.equal(res.footnotes[4].html, 'Saunders, \u2018High Court\u2019 (n 1) 140.');
  assert.equal(res.footnotes[5].html, 'Alice Smith (n 3) 12.');
});

test('AGLC4 r 1.5 citing chain ("A, citing B.")', () => {
  const footnotes = [
    { items: [{ sourceId: 'saunders-1', pinpoint: '125', citing: { sourceId: 'mabo', pinpoint: '42' } }] }
  ];
  const res = formatDocument(footnotes, SOURCES);
  assert.equal(
    res.footnotes[0].html,
    'Cheryl Saunders, \u2018The High Court and the Constitution\u2019 (2018) 41(2) <i>Melbourne University Law Review</i> 123, 125 (\u2018High Court\u2019), citing <i>Mabo v Queensland [No 2]</i> (1992) 175 CLR 1, 42 (\u2018<i>Mabo [No 2]</i>\u2019).'
  );
});

test('AGLC4 r 2.1.1 omitCaseName & r 1.3 secondary referral phrases (discussed in / quoted in / cited in)', () => {
  const footnotes = [
    // fn 1: case name already in body text -> omit case name, keep short title
    { items: [{ sourceId: 'mabo', omitCaseName: true }] },
    // fn 2: statute discussed in Mabo (n 1)
    { items: [{ sourceId: 'itaa', pinpoint: 's 8-1', citing: { relation: 'discussed in', sourceId: 'mabo', pinpoint: '42' } }] },
    // fn 3: statute quoted in Mabo (n 1)
    { items: [{ sourceId: 'itaa', pinpoint: 's 20-110(1)(a)', citing: { relation: 'quoted in', sourceId: 'mabo', pinpoint: '50' } }] }
  ];
  const res = formatDocument(footnotes, SOURCES, { shortTitleOnlyWhenRepeated: true });
  assert.equal(res.footnotes[0].html, '(1992) 175 CLR 1 (\u2018<i>Mabo [No 2]</i>\u2019).');
  assert.equal(res.footnotes[1].html, '<i>Income Tax Assessment Act 1997</i> (Cth) s 8-1 (\u2018<i>ITAA 1997</i>\u2019), discussed in <i>Mabo [No 2]</i> (n 1) 42.');
  assert.equal(res.footnotes[2].html, '<i>ITAA 1997</i> (n 2) s 20-110(1)(a), quoted in <i>Mabo [No 2]</i> (n 1) 50.');
});

test('AGLC4 r 2.1.1 caseNameInText auto-detection handles Commonwealth/No.2 variants without false positives', () => {
  assert.equal(caseNameInText('Cubillo v Commonwealth', 'Emerging from Cubillo v Commonwealth, the Court held...'), true);
  assert.equal(caseNameInText('Cubillo v Commonwealth', 'In Cubillo v Commonwealth of Australia the plaintiffs claimed...'), true);
  assert.equal(caseNameInText('Kruger v Commonwealth', 'Brennan CJ had held in Kruger v The Commonwealth:'), true);
  assert.equal(caseNameInText('Mabo v Queensland [No 2]', 'Principles that emerged from Mabo v Queensland (No.2) and later...'), true);
  assert.equal(caseNameInText('Cubillo v Commonwealth', 'The Court held that the claim could proceed to trial.'), false);
});

test('AGLC4 r 1.13 Bibliography Sections A–E ordering, inversion & article-insensitive sorting', () => {
  const footnotes = [
    { items: [{ sourceId: 'rome', pinpoint: 'art 5' }] },
    { items: [{ sourceId: 'mabo', pinpoint: '15' }] },
    { items: [{ sourceId: 'itaa', pinpoint: 's 8-1' }] },
    { items: [{ sourceId: 'smith-b', pinpoint: '1' }] },
    { items: [{ sourceId: 'saunders-1', pinpoint: '125' }] },
    { items: [{ sourceId: 'smith-a', pinpoint: '1' }] }
  ];

  const res = formatDocument(footnotes, SOURCES);
  const codes = res.bibliography.sections.map((s) => s.code);
  assert.deepEqual(codes, ['A', 'B', 'C', 'D']);

  // Section A must be sorted alphabetically: Saunders, Cheryl -> Smith, Alice -> Smith, Bob
  const secA = res.bibliography.sections[0].entries.map((e) => e.text);
  assert.ok(secA[0].startsWith('Saunders, Cheryl'));
  assert.ok(secA[1].startsWith('Smith, Alice'));
  assert.ok(secA[2].startsWith('Smith, Bob'));

  // Every bibliography entry must omit trailing full stop
  for (const sec of res.bibliography.sections) {
    for (const e of sec.entries) {
      assert.ok(!e.text.endsWith('.'), `Unexpected trailing period in ${e.text}`);
    }
  }
});

test('AGLC4 rr 1.4.6, 1.5.7, 2.5 & 3.8: intra-note "at", quote clauses, Case History (revd auto-omit), Legislative History', () => {
  const trialCase = {
    id: 'king-sa',
    type: 'case-reported-round',
    fields: { caseName: 'Philcox v King', year: '2014', volume: '119', reporter: 'SASR', firstPage: '71' },
    creators: []
  };
  const hcaCase = {
    id: 'king-hca',
    type: 'case-reported-round',
    fields: { caseName: 'King v Philcox', year: '2015', volume: '255', reporter: 'CLR', firstPage: '304' },
    creators: []
  };
  const amendingAct = {
    id: 'amend-act',
    type: 'act',
    fields: { title: 'Tax Laws Amendment Act', year: '2005', jurisdiction: 'Cth' },
    creators: []
  };
  const all = [...SOURCES, trialCase, hcaCase, amendingAct];

  const footnotes = [
    // r 2.5: revd with reversed parties automatically omits second case name!
    { items: [{ sourceId: 'king-sa', citing: { relation: 'revd', sourceId: 'king-hca' } }] },
    // r 1.4.6: intra-footnote repeat using "at"
    { items: [{ sourceId: 'mabo', pinpoint: '42' }, { sourceId: 'mabo', intraNoteAt: true, prefix: 'Later his Honour explained', pinpoint: '58 [12]' }] },
    // r 3.8: legislative status + as amended by
    { items: [{ sourceId: 'itaa', pinpoint: 's 8-1', legislativeStatus: 'as enacted', citing: { relation: 'as amended by', sourceId: 'amend-act', pinpoint: 'sch 1' } }] },
    // r 1.5.7: quote clause on Ibid
    { items: [{ sourceId: 'saunders-1', pinpoint: '125', quoteClause: '(emphasis added)' }] },
    { items: [{ sourceId: 'saunders-1', pinpoint: '126', quoteClause: '(citations omitted)' }] }
  ];

  const res = formatDocument(footnotes, all, { shortTitleOnlyWhenRepeated: true });
  assert.equal(res.footnotes[0].html, '<i>Philcox v King</i> (2014) 119 SASR 71, revd (2015) 255 CLR 304.');
  assert.equal(res.footnotes[1].html, '<i>Mabo v Queensland [No 2]</i> (1992) 175 CLR 1, 42. Later his Honour explained: at 58 [12].');
  assert.equal(res.footnotes[2].html, '<i>Income Tax Assessment Act 1997</i> (Cth) s 8-1, as enacted, as amended by <i>Tax Laws Amendment Act 2005</i> (Cth) sch 1.');
  assert.equal(res.footnotes[3].html, 'Cheryl Saunders, \u2018The High Court and the Constitution\u2019 (2018) 41(2) <i>Melbourne University Law Review</i> 123, 125 (emphasis added) (\u2018High Court\u2019).');
  assert.equal(res.footnotes[4].html, 'Ibid 126 (citations omitted).');
});

test('AGLC4 r 1.4.6: repeating the same source inside one footnote automatically uses "at" without a manual flag', () => {
  const footnotes = [
    // Two pinpoints/judges in the same source without any prefix -> "; at ..."
    { items: [{ sourceId: 'mabo', pinpoint: '42', judge: 'Brennan J' }, { sourceId: 'mabo', pinpoint: '84', judge: 'Deane and Gaudron JJ' }] },
    // Next footnote citing the same single source still qualifies for Ibid (r 1.4.3)
    { items: [{ sourceId: 'mabo', pinpoint: '90' }] },
    // Signal prefix ("See also") -> ". See also at ..." (no stray colon)
    { items: [{ sourceId: 'saunders-1', pinpoint: '125' }, { sourceId: 'saunders-1', prefix: 'See also', pinpoint: '130' }] },
    // Discursive prefix -> ". Later ...: at ..."
    { items: [{ sourceId: 'itaa', pinpoint: 's 8-1' }, { sourceId: 'itaa', prefix: 'Compare', pinpoint: 's 6-5' }] }
  ];
  const res = formatDocument(footnotes, SOURCES, { shortTitleOnlyWhenRepeated: true });
  assert.equal(res.footnotes[0].html, '<i>Mabo v Queensland [No 2]</i> (1992) 175 CLR 1, 42 (Brennan J) (\u2018<i>Mabo [No 2]</i>\u2019); at 84 (Deane and Gaudron JJ).');
  assert.equal(res.footnotes[1].html, 'Ibid 90.');
  assert.equal(res.footnotes[2].html, 'Cheryl Saunders, \u2018The High Court and the Constitution\u2019 (2018) 41(2) <i>Melbourne University Law Review</i> 123, 125. See also at 130.');
  assert.equal(res.footnotes[3].html, '<i>Income Tax Assessment Act 1997</i> (Cth) s 8-1. Compare at s 6-5.');
});

test('Exemplar regressions: leading "Incorporated" preserved, unified Bib Section E sorting, 1-21 en-dash, webpage identical author omitted', () => {
  const meagher = { id: 'meagher', type: 'case-reported-round', fields: { caseName: 'Incorporated Law Institute of NSW v Meagher', year: '1909', volume: '9', reporter: 'CLR', firstPage: '655' }, creators: [] };
  const powell = { id: 'powell', type: 'newspaper', fields: { title: 'United Front Needed on Cheats', newspaper: 'The Australian', online: true, date: '16 May 2018', url: 'https://example.com' }, creators: [{ role: 'author', first: 'Sian', last: 'Powell' }] };
  const cduWeb = { id: 'cdu-web', type: 'webpage', fields: { title: 'Assignment Do\u2019s and Don\u2019ts', website: 'Charles Darwin University', docType: 'Web Page', date: '2017', url: 'https://example.edu.au/cdu' }, creators: [{ role: 'author', last: 'Charles Darwin University', single: true }] };
  const macq = { id: 'macq', type: 'dictionary', fields: { dictionaryTitle: 'Macquarie Dictionary', online: true, accessDate: '14 February 2019', entry: 'plagiarism' }, creators: [] };

  const res = formatDocument([
    { items: [{ sourceId: 'meagher', pinpoint: '1-21' }] },
    { items: [{ sourceId: 'powell' }] },
    { items: [{ sourceId: 'cdu-web' }] },
    { items: [{ sourceId: 'macq' }] }
  ], [meagher, powell, cduWeb, macq]);

  // Leading "Incorporated" MUST NOT become "Inc", and "1-21" MUST become "1–21"
  assert.equal(res.footnotes[0].html, '<i>Incorporated Law Institute of NSW v Meagher</i> (1909) 9 CLR 655, 1\u201321.');
  // Identical webpage author & website name omits author per r 7.15
  assert.equal(res.footnotes[2].html, '\u2018Assignment Do\u2019s and Don\u2019ts\u2019, <i>Charles Darwin University</i> (Web Page, 2017) &lt;https://example.edu.au/cdu&gt;.');
  // Section E (Other) auto-renumbers sequentially to B Other (after A Cases) per AGLC4 r 1.13,
  // and sorts unauthored & authored entries in ONE unified alphabetical order: Assignment -> Macquarie -> Powell!
  const secOther = res.bibliography.sections.find((s) => s.title === 'Other');
  assert.equal(secOther.code, 'B');
  assert.equal(secOther.canonicalCode, 'E');
  assert.deepEqual(secOther.entries.map((e) => e.sourceId), ['cdu-web', 'macq', 'powell']);
});

test('4-Journal AGLC4 stress-test regressions: UN Doc auto-prefix, italic ordinal superscripts, German [translation], UK EWHC division parser', async () => {
  const { renderSourcePreview } = await import('../engine/formatter.mjs');
  const { parseCaseCitation } = await import('../engine/parser.mjs');

  const unSrc = {
    id: 'ilc75',
    type: 'un-document',
    creators: [{ role: 'author', first: '', last: 'International Law Commission' }],
    fields: {
      title: 'Report of the International Law Commission: Seventy-Fifth Session',
      officialRecords: 'UN GAOR, 79th sess, Agenda Item 79, Supp No 10',
      docNumber: 'A/79/10',
      date: '2024',
      shortTitle: 'ILC Report 75th Session'
    }
  };
  const unPrev = renderSourcePreview(unSrc, { pinpoint: '115 [430]' });
  assert.equal(
    unPrev.first.html,
    'International Law Commission, <i>Report of the International Law Commission: Seventy-Fifth Session</i>, UN GAOR, 79<sup>th</sup> sess, Agenda Item 79, Supp No 10, UN Doc A/79/10 (2024) 115 [430] (‘<i>ILC Report 75<sup>th</sup> Session</i>’).'
  );
  assert.equal(
    unPrev.subsequent.html,
    '<i>ILC Report 75<sup>th</sup> Session</i>, UN Doc A/79/10 (n 1) 115 [430].'
  );

  const deSrc = {
    id: 'bgh',
    type: 'de-case',
    fields: {
      caseName: 'Zur Haftung eines Fahrzeugherstellers [Regarding manufacturer liability]',
      courtOriginal: 'Bundesgerichtshof',
      courtEnglish: 'German Federal Court of Justice',
      caseNumber: 'VI ZR 107/08',
      date: '16 June 2009',
      reportedIn: '(2009) 181 BGHZ 253'
    }
  };
  const dePrev = renderSourcePreview(deSrc, { pinpoint: '[18]' });
  assert.equal(
    dePrev.first.html,
    '<i>Zur Haftung eines Fahrzeugherstellers</i> [Regarding manufacturer liability], Bundesgerichtshof [German Federal Court of Justice], VI ZR 107/08, 16 June 2009 reported in (2009) 181 BGHZ 253, [18].'
  );

  const parsedUk = parseCaseCitation('Gee v DePuy International Ltd [2018] EWHC 1208 (QB), [144]–[148]');
  assert.equal(parsedUk.type, 'case-mnc');
  assert.equal(parsedUk.fields.court, 'EWHC');
  assert.equal(parsedUk.fields.judgmentNumber, '1208');
  assert.equal(parsedUk.fields.division, 'QB');
});

test('MULR & MLS PhD formatter regressions: slip op, online dictionary, archivedAt-only, publisher "and Company", bookAuthor/bookTranslator, submission URL, restatement month-year', () => {
  const sources = [
    {
      id: 'dobbs',
      type: 'us-case-unreported',
      fields: { caseName: 'Dobbs v Jackson Women’s Health Organization', court: 'Supreme Court of the United States', docketNumber: '19-1392', date: '24 June 2022', slipOp: true }
    },
    {
      id: 'oed',
      type: 'dictionary',
      fields: { dictionaryTitle: 'Oxford English Dictionary', online: true, entry: 'adjustment' }
    },
    {
      id: 'jsc',
      type: 'report',
      fields: { title: 'Treaties Tabled', reportType: 'Report', reportNumber: '95', date: 'October 2008', archivedAt: 'https://perma.cc/3JAT-XFTU' },
      creators: [{ role: 'author', last: 'Joint Standing Committee on Treaties', single: true }]
    },
    {
      id: 'scott',
      type: 'book',
      fields: { title: 'The Law of Trusts', publisher: 'Little, Brown and Company', edition: '4', year: '1987', endYear: '1991', volume: '3A' },
      creators: [{ role: 'author', first: 'Austin Wakeman', last: 'Scott' }]
    },
    {
      id: 'fed',
      type: 'book-chapter',
      fields: { title: 'The Federalist No 51', bookTitle: 'The Federalist Papers', publisher: 'Yale University Press', year: '2009', firstPage: '263' },
      creators: [
        { role: 'author', first: 'James', last: 'Madison' },
        { role: 'bookAuthor', first: 'Alexander', last: 'Hamilton' },
        { role: 'editor', first: 'Ian', last: 'Shapiro' }
      ]
    },
    {
      id: 'sub',
      type: 'submission-inquiry',
      fields: { body: 'Governance Institute of Australia', inquiryName: 'Shareholder Primacy', date: '2 December 2014', url: 'https://example.org/sub.pdf', archivedAt: 'https://perma.cc/RMB7-3S2A' },
      creators: [{ role: 'author', last: 'AICD', single: true }]
    },
    {
      id: 'rest',
      type: 'us-restatement',
      fields: { title: 'Restatement (Tentative Draft No 1) of Corporate Governance', year: 'April 2022' }
    }
  ];

  const doc = formatDocument([
    { items: [{ sourceId: 'dobbs' }] },
    { items: [{ sourceId: 'oed', pinpoint: 'def 1.a' }] },
    { items: [{ sourceId: 'jsc', pinpoint: '5' }] },
    { items: [{ sourceId: 'scott', pinpoint: '405' }] },
    { items: [{ sourceId: 'fed', pinpoint: '264' }] },
    { items: [{ sourceId: 'sub', pinpoint: '2' }] },
    { items: [{ sourceId: 'rest', pinpoint: '§ 2.01' }] }
  ], sources);

  assert.equal(doc.footnotes[0].text, 'Dobbs v Jackson Women’s Health Organization (Supreme Court of the United States, 19-1392, 24 June 2022) slip op.');
  assert.equal(doc.footnotes[1].text, 'Oxford English Dictionary (online) ‘adjustment’ (def 1.a).');
  assert.equal(doc.footnotes[2].text, 'Joint Standing Committee on Treaties, Treaties Tabled (Report No 95, October 2008) 5, archived at <https://perma.cc/3JAT-XFTU>.');
  assert.equal(doc.footnotes[3].text, 'Austin Wakeman Scott, The Law of Trusts (Little, Brown and Company, 4ᵗʰ ed, 1987–91) vol 3A, 405.');
  assert.equal(doc.footnotes[4].text, 'James Madison, ‘The Federalist No 51’ in Alexander Hamilton, The Federalist Papers, ed Ian Shapiro (Yale University Press, 2009) 263, 264.');
  assert.equal(doc.footnotes[5].text, 'AICD, Submission to Governance Institute of Australia, Shareholder Primacy (2 December 2014) 2 <https://example.org/sub.pdf>, archived at <https://perma.cc/RMB7-3S2A>.');
  assert.equal(doc.footnotes[6].text, 'American Law Institute, Restatement (Tentative Draft No 1) of Corporate Governance (April 2022) § 2.01.');
});

test('Dynamic document-state mutations: insert before Ibid, append authority before Ibid, delete fn 1 promotion & (n X) renumbering', () => {
  const mabo = { id: 'mabo', type: 'case-reported-round', fields: { caseName: 'Mabo v Queensland [No 2]', year: '1992', volume: '175', reporter: 'CLR', firstPage: '1', shortTitle: 'Mabo [No 2]' } };
  const wik = { id: 'wik', type: 'case-reported-round', fields: { caseName: 'Wik Peoples v Queensland', year: '1996', volume: '187', reporter: 'CLR', firstPage: '1', shortTitle: 'Wik' } };
  const nta = { id: 'nta', type: 'act', fields: { title: 'Native Title Act', year: '1993', jurisdiction: 'Cth', shortTitle: 'NTA' } };
  const sources = [mabo, wik, nta];

  // Baseline: fn 1 Mabo 42 -> fn 2 Ibid 58 -> fn 3 Wik 90 -> fn 4 Mabo (n 1) 70
  const base = formatDocument([
    { items: [{ sourceId: 'mabo', pinpoint: '42' }] },
    { items: [{ sourceId: 'mabo', pinpoint: '58' }] },
    { items: [{ sourceId: 'wik', pinpoint: '90' }] },
    { items: [{ sourceId: 'mabo', pinpoint: '70' }] }
  ], sources);
  assert.equal(base.footnotes[1].text, 'Ibid 58.');
  assert.equal(base.footnotes[3].text, 'Mabo [No 2] (n 1) 70.');

  // Mutation 1: Insert NTA between fn 1 and fn 2 -> former Ibid demotes to Mabo [No 2] (n 1) 58
  const inserted = formatDocument([
    { items: [{ sourceId: 'mabo', pinpoint: '42' }] },
    { items: [{ sourceId: 'nta', pinpoint: 's 223' }] },
    { items: [{ sourceId: 'mabo', pinpoint: '58' }] },
    { items: [{ sourceId: 'wik', pinpoint: '90' }] },
    { items: [{ sourceId: 'mabo', pinpoint: '70' }] }
  ], sources);
  assert.equal(inserted.footnotes[2].text, 'Mabo [No 2] (n 1) 58.');
  assert.equal(inserted.footnotes[4].text, 'Mabo [No 2] (n 1) 70.');

  // Mutation 2: Append second authority (NTA) to fn 1 -> fn 2 cannot use Ibid per r 1.4.3, demotes to (n 1)
  const appended = formatDocument([
    { items: [{ sourceId: 'mabo', pinpoint: '42' }, { sourceId: 'nta', pinpoint: 's 223' }] },
    { items: [{ sourceId: 'mabo', pinpoint: '58' }] }
  ], sources);
  assert.equal(appended.footnotes[1].text, 'Mabo [No 2] (n 1) 58.');

  // Mutation 3: Delete fn 1 -> former fn 2 (Mabo 58) promotes to FULL citation at fn 1, and former fn 4 renumbers to (n 1) (or fn 2 if Wik precedes!)
  const deletedFn1 = formatDocument([
    { items: [{ sourceId: 'wik', pinpoint: '90' }] },
    { items: [{ sourceId: 'mabo', pinpoint: '58' }] },
    { items: [{ sourceId: 'nta', pinpoint: 's 223' }] },
    { items: [{ sourceId: 'mabo', pinpoint: '70' }] }
  ], sources);
  assert.equal(deletedFn1.footnotes[1].text, 'Mabo v Queensland [No 2] (1992) 175 CLR 1, 58 (‘Mabo [No 2]’).');
  assert.equal(deletedFn1.footnotes[3].text, 'Mabo [No 2] (n 2) 70.');
});

test('Mixed-type same-author & same-surname disambiguation (Book + Journal + Chapter + different first name)', () => {
  const book = {
    id: 'b1', type: 'book',
    fields: { title: 'Discrimination Law', publisher: 'Oxford University Press', edition: '3', year: '2022', shortTitle: 'Discrimination Law' },
    creators: [{ role: 'author', first: 'Sandra', last: 'Fredman' }]
  };
  const art = {
    id: 'a1', type: 'journal-article',
    fields: { title: 'Substantive Equality Revisited', year: '2016', volume: '14', issue: '3', journal: 'International Journal of Constitutional Law', firstPage: '712', shortTitle: 'Substantive Equality Revisited' },
    creators: [{ role: 'author', first: 'Sandra', last: 'Fredman' }]
  };
  const chap = {
    id: 'c1', type: 'book-chapter',
    fields: { title: 'Positive Rights', bookTitle: 'Oxford Handbook of Equality', publisher: 'OUP', year: '2020', firstPage: '101' },
    creators: [{ role: 'author', first: 'Sandra', last: 'Fredman' }, { role: 'editor', first: 'Tarunabh', last: 'Khaitan' }]
  };
  const diffAuthorSameSurname = {
    id: 'a2', type: 'journal-article',
    fields: { title: 'Other Equality Article', year: '2021', volume: '10', journal: 'Legal Studies', firstPage: '50' },
    creators: [{ role: 'author', first: 'Mark', last: 'Fredman' }]
  };

  const doc = formatDocument([
    { items: [{ sourceId: 'b1', pinpoint: '42' }] },
    { items: [{ sourceId: 'a1', pinpoint: '715' }] },
    { items: [{ sourceId: 'c1', pinpoint: '110' }] },
    { items: [{ sourceId: 'a2', pinpoint: '55' }] },
    { items: [{ sourceId: 'b1', pinpoint: '60' }] },
    { items: [{ sourceId: 'a1', pinpoint: '720' }] },
    { items: [{ sourceId: 'a2', pinpoint: '62' }] }
  ], [book, art, chap, diffAuthorSameSurname]);

  // Same surname across different authors -> includes given name; same author multiple works across Book/Journal/Chapter -> includes title!
  assert.ok(doc.footnotes[4].text.includes('Sandra Fredman') && doc.footnotes[4].text.includes('Discrimination Law') && doc.footnotes[4].text.includes('(n 1) 60.'));
  assert.ok(doc.footnotes[5].text.includes('Sandra Fredman') && doc.footnotes[5].text.includes('Substantive Equality Revisited') && doc.footnotes[5].text.includes('(n 2) 720.'));
  assert.ok(doc.footnotes[6].text.includes('Mark Fredman') && doc.footnotes[6].text.includes('(n 4) 62.'));
});

test('Multi-section Section A–E Bibliography integration check (Hicks MLS PhD Thesis)', () => {
  const sources = [
    // Section A: Articles/Books/Reports (incl. von/van surname sorting)
    { id: 'sA1', type: 'book', fields: { title: 'Principles of European Constitutional Law', publisher: 'Hart Publishing', edition: '2', year: '2009' }, creators: [{ role: 'author', first: 'Armin', last: 'von Bogdandy' }] },
    { id: 'sA2', type: 'book', fields: { title: 'Das Bundesverfassungsgericht im politischen System', publisher: 'VS Verlag', year: '2006' }, creators: [{ role: 'author', first: 'Robert Chr', last: 'van Ooyen' }] },
    { id: 'sA3', type: 'book-chapter', fields: { title: 'Karlsruhe: Notes on a Court', bookTitle: 'The German Federal Constitutional Court: The Court without Limits', publisher: 'Oxford University Press', year: '2020', firstPage: '1' }, creators: [{ role: 'author', first: 'Christoph', last: 'Schönberger' }, { role: 'editor', first: 'Matthias', last: 'Jestaedt', etAl: true }, { role: 'bookTranslator', first: 'Justin', last: 'Collings' }] },
    // Section B: Cases (German BVerfG, US, ECJ)
    { id: 'sB1', type: 'de-case', fields: { caseName: 'Elfes', courtOriginal: 'Bundesverfassungsgericht', courtEnglish: 'German Federal Constitutional Court', caseNumber: '1 BvR 253/56', date: '16 January 1957', reportedIn: '(1957) 6 BVerfGE 32' } },
    { id: 'sB2', type: 'us-case', fields: { caseName: 'Marbury v Madison', volume: '5', reporter: 'US', firstPage: '137', year: '1803' } },
    { id: 'sB3', type: 'eu-court', fields: { caseName: 'NV Algemene Transport- en Expeditie Onderneming van Gend & Loos v Netherlands Inland Revenue Administration', caseNumber: 'C-26/62', reported: true, year: '1963', reporter: 'ECR', firstPage: '1' } },
    // Section C: Legislation (German Basic Law & Statute)
    { id: 'sC1', type: 'de-constitution', fields: { titleOriginal: 'Grundgesetz für die Bundesrepublik Deutschland', titleEnglish: 'Basic Law for the Federal Republic of Germany' } },
    { id: 'sC2', type: 'de-code', fields: { titleOriginal: 'Bundesverfassungsgerichtsgesetz', titleEnglish: 'German Federal Constitutional Court Act' } },
    // Section D: Treaties
    { id: 'sD1', type: 'treaty', fields: { title: 'Treaty on European Union', dateOpened: '7 February 1992', treatySeries: '[2009] OJ C 191/1', dateInForce: '1 November 1993', shortTitle: 'Treaty of Maastricht' } },
    // Section E: Other (Transcript & Convention Debates)
    { id: 'sE1', type: 'transcript', fields: { caseName: 'Lange v Australian Broadcasting Commissioner', court: 'High Court of Australia', proceedingNumber: 'S109/1996', judicialOfficer: 'Brennan CJ', date: '6 March 1997' } },
    { id: 'sE2', type: 'convention-debates', fields: { title: 'Official Report of the National Australasian Convention Debates', location: 'Sydney', date: '6 April 1891', speaker: 'Munro Dibbs' } }
  ];

  const doc = formatDocument(sources.map((s) => ({ items: [{ sourceId: s.id }] })), sources);
  const secs = doc.bibliography.sections;
  assert.equal(secs.length, 5);
  assert.deepEqual(secs.map((s) => s.heading), [
    'A Articles/Books/Reports',
    'B Cases',
    'C Legislation',
    'D Treaties',
    'E Other'
  ]);
  // Section A alphabetical order: Schönberger -> van Ooyen -> von Bogdandy
  assert.ok(secs[0].entries[0].text.startsWith('Schönberger, Christoph'));
  assert.ok(secs[0].entries[1].text.startsWith('van Ooyen, Robert Chr'));
  assert.ok(secs[0].entries[2].text.startsWith('von Bogdandy, Armin'));
  // Section B alphabetical order: Elfes -> Marbury -> NV Algemene
  assert.ok(secs[1].entries[0].text.startsWith('Elfes'));
  assert.ok(secs[1].entries[1].text.startsWith('Marbury v Madison'));
  assert.ok(secs[1].entries[2].text.startsWith('NV Algemene'));
  // Section C alphabetical order: Bundesverfassungsgerichtsgesetz -> Grundgesetz
  assert.ok(secs[2].entries[0].text.startsWith('Bundesverfassungsgerichtsgesetz'));
  assert.ok(secs[2].entries[1].text.startsWith('Grundgesetz'));
  // Section D: Treaty omits short title definition and terminal full stop
  assert.equal(secs[3].entries[0].text, 'Treaty on European Union, opened for signature 7 February 1992, [2009] OJ C 191/1 (entered into force 1 November 1993)');
  // Section E: Convention Debates omits speaker in bibliography, Transcript omits terminal period
  assert.ok(!secs[4].entries[0].text.includes('Munro Dibbs'));
  assert.ok(!secs[4].entries[1].text.endsWith('.'));
});
