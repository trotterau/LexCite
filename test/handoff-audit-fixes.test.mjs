import test from 'node:test';
import assert from 'node:assert/strict';
import { detectInput, extractUnSymbol } from '../engine/parser.mjs';
import { renderSourcePreview } from '../engine/formatter.mjs';
import { formatDocument } from '../engine/document.mjs';
import { cleanLegislativePinpoint } from '../engine/rules.mjs';

test('Handoff P0 #1: Single-slash UN Doc resolution (UDHR A/810) parses as un-document, never book', () => {
  const input = 'Universal Declaration of Human Rights, GA Res 217A (III), UN GAOR, UN Doc A/810 (10 December 1948) art 19';
  assert.equal(extractUnSymbol(input), 'A/810');
  const d = detectInput(input);
  assert.equal(d.kind, 'citation');
  assert.equal(d.parsed.type, 'un-document');
  assert.equal(d.parsed.fields.title, 'Universal Declaration of Human Rights');
  assert.equal(d.parsed.fields.resolutionNumber, 'GA Res 217A (III)');
  assert.equal(d.parsed.fields.docSeries, 'UN Doc');
  assert.equal(d.parsed.fields.docNumber, 'A/810');
  assert.equal(d.parsed.fields.date, '10 December 1948');
  assert.equal(d.parsed.pinpoint, 'art 19');
  const preview = renderSourcePreview(
    { type: d.parsed.type, fields: d.parsed.fields, creators: d.parsed.creators },
    { pinpoint: d.parsed.pinpoint }
  );
  assert.equal(
    preview.first.text,
    'Universal Declaration of Human Rights, GA Res 217A (III), UN GAOR, UN Doc A/810 (10 December 1948) art 19.'
  );
});

test('Handoff P0 #2 & #3: Acts containing "Bill" or "Order" classify as Acts by trailing headword', () => {
  const nz = detectInput('New Zealand Bill of Rights Act 1990 (NZ) s 5');
  assert.equal(nz.parsed.type, 'act');
  const nzPrev = renderSourcePreview(
    { type: nz.parsed.type, fields: nz.parsed.fields, creators: [] },
    { pinpoint: nz.parsed.pinpoint }
  );
  assert.equal(nzPrev.first.html, '<i>New Zealand Bill of Rights Act 1990</i> (NZ) s 5.');

  const uk = detectInput('Public Order Act 1986 (UK) s 5');
  assert.equal(uk.parsed.type, 'uk-act');
  const ukPrev = renderSourcePreview(
    { type: uk.parsed.type, fields: uk.parsed.fields, creators: [] },
    { pinpoint: uk.parsed.pinpoint }
  );
  assert.equal(ukPrev.first.html, '<i>Public Order Act 1986</i> (UK) s 5.');

  // Genuine Bill and Order remain classified correctly
  assert.equal(detectInput('Human Rights Bill 2024 (Cth) cl 4').parsed.type, 'bill');
  assert.equal(detectInput('Biosecurity Determination 2020 (Cth) s 5').parsed.type, 'delegated-legislation');
});

test('Handoff P1 #4 & #5: Optional comma before legislative pinpoint & Australian Constitution comma cleanup', () => {
  const cases = [
    ['Civil Liability Act 2002 (NSW), s 5B', 'act', 'Civil Liability Act 2002 (NSW) s 5B.'],
    ['Competition and Consumer Act 2010 (Cth), s 18', 'act', 'Competition and Consumer Act 2010 (Cth) s 18.'],
    ['Crimes Act 1900 (NSW), s 18(1)(a)', 'act', 'Crimes Act 1900 (NSW) s 18(1)(a).'],
    ['Australian Constitution, s 51(xx)', 'constitution', 'Australian Constitution s 51(xx).']
  ];
  for (const [raw, expectedType, expectedFn] of cases) {
    const d = detectInput(raw);
    assert.equal(d.parsed.type, expectedType, raw);
    const p = renderSourcePreview(
      { type: d.parsed.type, fields: d.parsed.fields, creators: [] },
      { pinpoint: d.parsed.pinpoint }
    );
    assert.equal(p.first.text, expectedFn, raw);
  }
});

test('Handoff P1 #6: Trailing unquoted popular case name captured into shortTitle without breaking judges/UK divisions', () => {
  const dam = detectInput('Commonwealth v Tasmania (1983) 158 CLR 1 (Tasmanian Dam Case)');
  assert.equal(dam.parsed.type, 'case-reported-round');
  assert.equal(dam.parsed.fields.shortTitle, 'Tasmanian Dam Case');
  const p = renderSourcePreview({ type: dam.parsed.type, fields: dam.parsed.fields, creators: [] });
  assert.equal(p.first.text, 'Commonwealth v Tasmania (1983) 158 CLR 1 (‘Tasmanian Dam Case’).');

  // Negative guards: judge parenthetical & UK EWHC division are NOT stolen as popular case names
  const mabo = detectInput('Mabo v Queensland [No 2] (1992) 175 CLR 1, 42 (Brennan J)');
  assert.equal(mabo.parsed.fields.shortTitle || '', '');
  assert.equal(mabo.parsed.pinpoint, '42 (Brennan J)');

  const gee = detectInput('Gee v DePuy International Ltd [2018] EWHC 1208 (QB)');
  assert.equal(gee.parsed.fields.division, 'QB');
  assert.equal(gee.parsed.fields.shortTitle || '', '');
});

test('Handoff P2 #7: En-dash normalisation on statutory pinpoint ranges while protecting singular pt 3-5', () => {
  assert.equal(cleanLegislativePinpoint('s 5B(1)-(2)'), 's 5B(1)\u2013(2)');
  assert.equal(cleanLegislativePinpoint('ss 385-387'), 'ss 385\u2013387');
  assert.equal(cleanLegislativePinpoint('pt. 3-5'), 'pt 3-5');

  const d1 = detectInput('Civil Liability Act 2002 (NSW) s 5B(1)-(2)');
  assert.equal(d1.parsed.pinpoint, 's 5B(1)\u2013(2)');
  const d2 = detectInput('Fair Work Act 2009 (Cth) ss 385-387');
  assert.equal(d2.parsed.pinpoint, 'ss 385\u2013387');
});

test('Handoff P2 #8: Raw 4-author book string parses all 4 authors and emits et al', () => {
  const d = detectInput('Alice Brown, Bob Smith, Carol Jones and David Lee, Contract Law (OUP, 2020) 50');
  assert.equal(d.parsed.type, 'book');
  assert.equal(d.parsed.fields.title, 'Contract Law');
  assert.equal(d.parsed.creators.length, 4);
  const p = renderSourcePreview(
    { type: d.parsed.type, fields: d.parsed.fields, creators: d.parsed.creators },
    { pinpoint: d.parsed.pinpoint }
  );
  assert.equal(p.first.text, 'Alice Brown et al, Contract Law (OUP, 2020) 50.');
  assert.equal(p.bibliography.text, 'Brown, Alice et al, Contract Law (OUP, 2020)');
});

test('Handoff P2 #10 & #11: Hansard subsequent ref includes Parliamentary Debates & APA converter flags title-case/initials', () => {
  const src = {
    id: 'h1',
    type: 'hansard',
    fields: { jurisdiction: 'Commonwealth', chamber: 'Senate', date: '15 May 2024' },
    creators: []
  };
  const doc = formatDocument(
    [
      { items: [{ sourceId: 'h1', pinpoint: '1520' }] },
      { items: [{ sourceId: 'other' }] },
      { items: [{ sourceId: 'h1', pinpoint: '1524' }] }
    ],
    [src, { id: 'other', type: 'act', fields: { title: 'Test Act', year: '2020', jurisdiction: 'Cth' }, creators: [] }]
  );
  assert.match(doc.footnotes[2].text, /^Commonwealth, Parliamentary Debates \(n 1\) 1524\.$/);

  const apa = detectInput('Stapleton, J. (1991). Duty of care and economic loss. Law Quarterly Review, 107(2), 249-297');
  assert.equal(apa.parsed.type, 'journal-article');
  assert.ok(apa.parsed.notes.some((n) => /title-case|r 1\.7|r 4\.1\.1/i.test(n)));
});

test('Linter carries live source title & collections and /api/lint filters by collectionId and unfiled', async () => {
  const { lintSource } = await import('../engine/linter.mjs');
  const { startServer } = await import('../server/server.mjs');
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');

  const res = lintSource({
    id: 'm1',
    title: 'Murphy v Charles',
    type: 'case-reported-round',
    collections: ['col-1'],
    fields: { caseName: 'Murphy v Charles', year: '', volume: '', reporter: '', firstPage: '245' },
    creators: []
  });
  assert.equal(res.ok, false);
  assert.equal(res.title, 'Murphy v Charles');
  assert.deepEqual(res.collections, ['col-1']);
  assert.match(res.issues[0].message, /Year, Volume, Report series/);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lexcite-lint-scope-'));
  const srv = await startServer({ httpPort: 0, enableHttps: false, dataDir: tmpDir, seed: false });
  try {
    const base = `http://127.0.0.1:${srv.httpPort}`;
    const cRes = await fetch(`${base}/api/collections`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Torts' })
    }).then((r) => r.json());
    const colId = cRes.collection.id;

    // 1 incomplete source in Torts, 1 incomplete unfiled source
    await fetch(`${base}/api/sources`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'case-reported-round', fields: { caseName: 'Murphy v Charles', firstPage: '245' }, collections: [colId] })
    });
    await fetch(`${base}/api/sources`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'case-mnc', fields: { caseName: 'Unfiled Case' }, collections: [] })
    });

    const allLint = await fetch(`${base}/api/lint`).then((r) => r.json());
    assert.equal(allLint.report.total, 2);
    assert.equal(allLint.report.withIssues.length, 2);
    assert.ok(allLint.report.withIssues.some((x) => x.title === 'Murphy v Charles'));

    const colLint = await fetch(`${base}/api/lint?collectionId=${encodeURIComponent(colId)}`).then((r) => r.json());
    assert.equal(colLint.report.total, 1);
    assert.equal(colLint.report.withIssues[0].title, 'Murphy v Charles');

    const unfiledLint = await fetch(`${base}/api/lint?view=unfiled`).then((r) => r.json());
    assert.equal(unfiledLint.report.total, 1);
    assert.equal(unfiledLint.report.withIssues[0].title, 'Unfiled Case');
  } finally {
    srv.httpServer.close();
    srv.db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
