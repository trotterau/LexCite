/**
 * Deterministic Legal Parser & AGLC4 Compliance Linter Test Suite
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  detectInput, parseCaseCitation, parseLegislationCitation, extractDOI, extractISBN, extractUnSymbol
} from '../engine/parser.mjs';
import { lintSource, lintLibrary, lintFootnoteItems } from '../engine/linter.mjs';

test('Parser enforces AGLC4 r 2.2.2 authorised report priority and drops parallel citations', () => {
  const parsed = parseCaseCitation('Mabo v Queensland (No 2) [1992] HCA 23; (1992) 107 ALR 1; (1992) 175 CLR 1 (3 June 1992)');
  assert.equal(parsed.type, 'case-reported-round');
  assert.equal(parsed.fields.caseName, 'Mabo v Queensland [No 2]');
  assert.equal(parsed.fields.year, '1992');
  assert.equal(parsed.fields.volume, '175');
  assert.equal(parsed.fields.reporter, 'CLR');
  assert.equal(parsed.fields.firstPage, '1');
});

test('Parser handles square-bracket reports, MNCs, and unreported cases', () => {
  const sq = parseCaseCitation('Total Ice Pty Ltd v Maroochy Shire Council [2009] 1 Qd R 82, 89');
  assert.equal(sq.type, 'case-reported-square');
  assert.equal(sq.fields.volume, '1');
  assert.equal(sq.fields.reporter, 'Qd R');
  assert.equal(sq.pinpoint, '89');

  const mnc = parseCaseCitation('Re Culleton (No 2) [2017] HCA 4, [57]');
  assert.equal(mnc.type, 'case-mnc');
  assert.equal(mnc.fields.caseName, 'Re Culleton [No 2]');
  assert.equal(mnc.fields.court, 'HCA');
  assert.equal(mnc.fields.judgmentNumber, '4');

  const unrep = parseCaseCitation('Ross v Chambers (Supreme Court of the Northern Territory, Kriewaldt J, 5 April 1956) 77–8');
  assert.equal(unrep.type, 'case-unreported');
  assert.equal(unrep.fields.judges, 'Kriewaldt J');
  assert.equal(unrep.fields.date, '5 April 1956');
});

test('Parser distinguishes Acts, Delegated Legislation, Bills, and Constitution', () => {
  assert.equal(parseLegislationCitation('Income Tax Assessment Act 1997 (Cth) s 20-110(1)(a)').type, 'act');
  assert.equal(parseLegislationCitation('Migration Regulations 1994 (Cth) regs 2.01–2.02').type, 'delegated-legislation');
  assert.equal(parseLegislationCitation('Carbon Pollution Reduction Scheme Bill 2009 (Cth) cl 83').type, 'bill');
  assert.equal(parseLegislationCitation('Australian Constitution s 51(xx)').type, 'constitution');
});

test('Identifier detectors validate DOI, ISBN-10/13 checksums, UN symbols, and AustLII URLs', () => {
  assert.equal(extractDOI('https://doi.org/10.1093/ojls/gqaa001.'), '10.1093/ojls/gqaa001');
  assert.equal(extractISBN('ISBN 978-0-19-873884-8'), '9780198738848');
  assert.equal(extractISBN('978-0-19-873884-9'), ''); // bad checksum rejected
  assert.equal(extractUnSymbol('UN Doc A/RES/61/295'), 'A/RES/61/295');

  const austlii = detectInput('https://www.austlii.edu.au/cgi-bin/viewdoc/au/cases/cth/HCA/2017/4.html');
  assert.equal(austlii.kind, 'url');
  assert.equal(austlii.site, 'austlii');
  assert.equal(austlii.parsed.fields.court, 'HCA');
  assert.equal(austlii.parsed.fields.year, '2017');
  assert.equal(austlii.parsed.fields.judgmentNumber, '4');
});

test('AGLC4 Linter detects violations and generates deterministic auto-fixes', () => {
  const dirtyCase = {
    id: 'c1',
    type: 'case-reported-round',
    fields: {
      caseName: 'Smith v. Jones (No 2) and Others',
      year: '2015',
      volume: '255',
      reporter: 'CLR',
      firstPage: '1'
    },
    creators: []
  };
  const r1 = lintSource(dirtyCase);
  assert.equal(r1.ok, false);
  assert.equal(r1.fix.fields.caseName, 'Smith v Jones [No 2]');

  const dirtyBook = {
    id: 'b1',
    type: 'book',
    fields: { title: 'Contract Law', edition: '1st', publisher: 'Federation Press', year: '2020' },
    creators: [{ role: 'author', first: 'Jane', last: 'Doe' }]
  };
  const r2 = lintSource(dirtyBook);
  assert.equal(r2.ok, false);
  assert.equal(r2.fix.fields.edition, undefined);

  const summary = lintLibrary([dirtyCase, dirtyBook]);
  assert.equal(summary.total, 2);
  assert.equal(summary.withIssues.length, 2);

  // AGLC4 r 2.1.3: Commonwealth of Australia / The Commonwealth / State of Queensland -> shortened party names
  const cthCase = lintSource({
    id: 'c2',
    type: 'case-reported-round',
    fields: { caseName: 'Cubillo v Commonwealth of Australia', year: '1999', volume: '89', reporter: 'FCR', firstPage: '528' },
    creators: []
  });
  assert.equal(cthCase.ok, false);
  assert.equal(cthCase.fix.fields.caseName, 'Cubillo v Commonwealth');

  const krugerCase = lintSource({
    id: 'c3',
    type: 'case-reported-round',
    fields: { caseName: 'Kruger v The Commonwealth', year: '1997', volume: '190', reporter: 'CLR', firstPage: '1' },
    creators: []
  });
  assert.equal(krugerCase.fix.fields.caseName, 'Kruger v Commonwealth');

  // AGLC4 r 2.3.1 & Appendix B: retrospective pre-adoption MNC detection
  const preMnc = lintSource({
    id: 'c4',
    type: 'case-mnc',
    fields: { caseName: 'Mabo v Queensland [No 2]', year: '1992', court: 'HCA', judgmentNumber: '23' },
    creators: []
  });
  assert.equal(preMnc.ok, false);
  assert.ok(preMnc.issues.some((i) => i.rule === '2.3.1'));

  // AGLC4 r 5.11: forthcoming journal article does NOT fail missing firstPage
  const forthcoming = lintSource({
    id: 'j1',
    type: 'journal-article',
    fields: { title: 'Future Law', year: '2026', volume: '50', journal: 'Melbourne University Law Review', status: 'forthcoming' },
    creators: [{ role: 'author', first: 'Alex', last: 'Ng' }]
  });
  assert.equal(forthcoming.ok, true);

  // AGLC4 r 7.1.3: authorless Royal Commission report passes validation
  const rcReport = lintSource({
    id: 'r1',
    type: 'report',
    fields: { title: 'Royal Commission Final Report', date: '2017' },
    creators: []
  });
  assert.equal(rcReport.ok, true);

  // AGLC4 rr 2.4 & 3.3 footnote-level linter checks
  const actMap = new Map([
    ['nsw', { id: 'nsw', type: 'act', fields: { title: 'Civil Liability Act', year: '2002', jurisdiction: 'NSW' } }],
    ['cth', { id: 'cth', type: 'act', fields: { title: 'Competition and Consumer Act', year: '2010', jurisdiction: 'Cth' } }]
  ]);
  const fnIssues = lintFootnoteItems([
    { sourceId: 'nsw', pinpoint: '121-127', judge: 'Per Smith J' },
    { sourceId: 'cth' }
  ], actMap);
  assert.ok(fnIssues.some((i) => i.rule === '1.1.7'));
  assert.ok(fnIssues.some((i) => i.rule === '2.4.1'));
  assert.ok(fnIssues.some((i) => i.rule === '3.3'));
});
