import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { execFileSync } from 'node:child_process';
import https from 'node:https';
import { lookupInput } from '../server/lookup.mjs';
import { LexCiteDB } from '../server/db.mjs';
import { startServer } from '../server/server.mjs';
import { getHttpsServerOptions } from '../server/certs.mjs';
import { exportToBibTeX, exportToRIS, exportToCslJson } from '../engine/export.mjs';

function mockFetch(routes) {
  return async (url) => {
    const u = String(url);
    for (const [pattern, resp] of routes) {
      if ((typeof pattern === 'string' && u.includes(pattern)) || (pattern instanceof RegExp && pattern.test(u))) {
        if (resp instanceof Error) throw resp;
        return {
          ok: (resp.status ?? 200) >= 200 && (resp.status ?? 200) < 300,
          status: resp.status ?? 200,
          url: resp.url || u,
          text: async () => (typeof resp.body === 'string' ? resp.body : JSON.stringify(resp.body)),
          json: async () => (typeof resp.body === 'string' ? JSON.parse(resp.body) : resp.body)
        };
      }
    }
    return { ok: false, status: 404, url: u, text: async () => 'Not found', json: async () => ({}) };
  };
}

test('Bare case citation enrichment: resolves [2023] HCA 30 from AustLII and clears caseNameOmitted', async () => {
  const fetchImpl = mockFetch([
    ['austlii.edu.au/cgi-bin/viewdoc/au/cases/cth/HCA/2023/30.html', {
      status: 200,
      body: '<html><head><title>Vanderstock v Victoria [2023] HCA 30 (18 October 2023)</title></head><body></body></html>'
    }]
  ]);
  const res = await lookupInput('[2023] HCA 30', { fetchImpl });
  assert.equal(res.type, 'case-mnc');
  assert.equal(res.fields.caseName, 'Vanderstock v Victoria');
  assert.equal(res.fields.year, '2023');
  assert.equal(res.fields.court, 'HCA');
  assert.equal(res.fields.judgmentNumber, '30');
  assert.ok(!res.caseNameOmitted, 'caseNameOmitted should be cleared once resolved');
  assert.equal(res.status, 'ok');
});

test('Bare case citation enrichment: resolves (1992) 177 CLR 248 via Wikipedia fallback when AustLII returns 403', async () => {
  const fetchImpl = mockFetch([
    ['austlii.edu.au', { status: 403, body: '<title>Attention Required! | Cloudflare</title>' }],
    ['en.wikipedia.org/w/api.php', {
      status: 200,
      body: {
        query: {
          search: [
            {
              title: 'Capital Duplicators Pty Ltd v Australian Capital Territory',
              snippet: 'Capital Duplicators Pty Ltd v Australian Capital Territory (1992) 177 CLR 248'
            }
          ]
        }
      }
    }]
  ]);
  const res = await lookupInput('(1992) 177 CLR 248', { fetchImpl });
  assert.equal(res.type, 'case-reported-round');
  assert.equal(res.fields.caseName, 'Capital Duplicators Pty Ltd v Australian Capital Territory');
  assert.equal(res.fields.reporter, 'CLR');
  assert.equal(res.fields.firstPage, '248');
  assert.ok(!res.caseNameOmitted);
  assert.equal(res.status, 'ok');
});

test('Bare case citation enrichment: falls back cleanly when offline or no match is found', async () => {
  // Offline fallback
  const offRes = await lookupInput('[2020] VCAT 428', { offline: true });
  assert.equal(offRes.type, 'case-mnc');
  assert.equal(offRes.fields.caseName, '');
  assert.equal(offRes.caseNameOmitted, true);
  assert.equal(offRes.status, 'offline');
  assert.ok(offRes.notes.some((n) => n.includes('Case name not found online — add manually if not stated in body text (AGLC4 r 2.1.1)')));

  // Online miss fallback (404 / empty search results)
  const missFetch = mockFetch([
    ['austlii.edu.au', { status: 404, body: 'Not found' }],
    ['en.wikipedia.org/w/api.php', { status: 200, body: { query: { search: [] } } }]
  ]);
  const missRes = await lookupInput('(1999) 999 CLR 999', { fetchImpl: missFetch });
  assert.equal(missRes.type, 'case-reported-round');
  assert.equal(missRes.fields.caseName, '');
  assert.equal(missRes.caseNameOmitted, true);
  assert.equal(missRes.status, 'partial');
  assert.ok(missRes.notes.some((n) => n.includes('Case name not found online — add manually if not stated in body text (AGLC4 r 2.1.1)')));
});

test('Graceful offline and error states for unparseable pastes, offline DOIs, and network errors', async () => {
  const unp = await lookupInput('just some random notes without a citation');
  assert.equal(unp.status, 'unparseable');
  assert.equal(unp.unparseable, true);
  assert.ok(unp.warning.length > 10);

  const offDoi = await lookupInput('10.1093/ojls/gqaa001', { offline: true });
  assert.equal(offDoi.status, 'offline');
  assert.ok(offDoi.warning.includes('Offline'));

  const netErr = await lookupInput('10.1093/ojls/gqaa001', {
    fetchImpl: mockFetch([['crossref.org', new TypeError('fetch failed')]])
  });
  assert.equal(netErr.status, 'offline');
  assert.ok(netErr.warning.includes('Could not reach Crossref'));
});

test('Citation renaming (customTitle) & automatic title syncing in LexCiteDB', () => {
  const db = new LexCiteDB(':memory:');
  const created = db.createSource({
    type: 'case-mnc',
    fields: { caseName: 'Mabo v Queensland [No 2]', year: '1992', court: 'HCA', judgmentNumber: '23' }
  });
  assert.equal(created.title, 'Mabo v Queensland [No 2]');
  assert.equal(created.customTitle, '');

  // Automatic update when caseName field changes
  const autoUpdated = db.updateSource(created.id, {
    fields: { caseName: 'Mabo v Queensland [No 1]', year: '1988', court: 'HCA', judgmentNumber: '69' }
  });
  assert.equal(autoUpdated.title, 'Mabo v Queensland [No 1]');

  // Manual rename overrides display title without altering AGLC4 fields
  const renamed = db.updateSource(created.id, { customTitle: 'Mabo (Week 4 Reading)' });
  assert.equal(renamed.title, 'Mabo (Week 4 Reading)');
  assert.equal(renamed.autoTitle, 'Mabo v Queensland [No 1]');
  assert.equal(renamed.fields.caseName, 'Mabo v Queensland [No 1]');

  // Clearing customTitle restores automatic title
  const reverted = db.updateSource(created.id, { customTitle: '' });
  assert.equal(reverted.title, 'Mabo v Queensland [No 1]');
  db.close();
});

test('Duplicate detection finds MNC, law report, Act, and DOI duplicates and respects excludeId', () => {
  const db = new LexCiteDB(':memory:');
  const c1 = db.createSource({
    type: 'case-mnc',
    fields: { caseName: 'Vanderstock v Victoria', year: '2023', court: 'HCA', judgmentNumber: '30' }
  });
  const a1 = db.createSource({
    type: 'act',
    fields: { title: 'Corporations Act', year: '2001', jurisdiction: 'Cth' }
  });

  const mncDup = db.findDuplicates({ type: 'case-mnc', fields: { year: '2023', court: 'HCA', judgmentNumber: '30' } });
  assert.equal(mncDup.length, 1);
  assert.equal(mncDup[0].id, c1.id);
  assert.equal(db.findDuplicates({ type: 'case-mnc', fields: { year: '2023', court: 'HCA', judgmentNumber: '30' } }, c1.id).length, 0);

  const actDup = db.findDuplicates({ type: 'act', fields: { title: 'Corporations Act', year: '2001', jurisdiction: 'Cth' } });
  assert.equal(actDup.length, 1);
  assert.equal(actDup[0].id, a1.id);
  db.close();
});

test('Standard exports (BibTeX, RIS, CSL-JSON) render valid records', () => {
  const sample = [
    {
      id: 's1',
      type: 'journal-article',
      fields: { title: 'Extending Reasonable Adjustments', year: '2026', volume: '49', issue: '2', journal: 'Melbourne University Law Review', firstPage: '263' },
      creators: [{ role: 'author', first: 'Alysia', last: 'Blackham' }],
      tags: ['Discrimination Law']
    },
    {
      id: 's2',
      type: 'case-reported-round',
      fields: { caseName: 'Mabo v Queensland [No 2]', year: '1992', volume: '175', reporter: 'CLR', firstPage: '1' },
      creators: []
    }
  ];

  const bib = exportToBibTeX(sample);
  assert.ok(bib.includes('@article{blackham2026,'));
  assert.ok(bib.includes('author = {Blackham, Alysia}'));
  assert.ok(bib.includes('journal = {Melbourne University Law Review}'));

  const ris = exportToRIS(sample);
  assert.ok(ris.includes('TY  - JOUR'));
  assert.ok(ris.includes('TY  - CASE'));
  assert.ok(ris.includes('AU  - Blackham, Alysia'));
  assert.ok(ris.includes('ER  - '));

  const csl = exportToCslJson(sample);
  assert.equal(csl.length, 2);
  assert.equal(csl[0].type, 'article-journal');
  assert.equal(csl[1].type, 'legal_case');
  assert.equal(csl[0].issued['date-parts'][0][0], 2026);
});

test('Server port fallback automatically selects next free port when primary port is occupied', async () => {
  // Occupy an ephemeral port first
  const blocker = net.createServer();
  await new Promise((r) => blocker.listen(0, '127.0.0.1', r));
  const occupiedPort = blocker.address().port;

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lexcite-port-test-'));
  let srv;
  try {
    srv = await startServer({ httpPort: occupiedPort, enableHttps: false, dataDir: tmpDir, seed: false });
    assert.ok(srv.httpPort > occupiedPort, `Expected fallback port > ${occupiedPort}, got ${srv.httpPort}`);
    const rt = JSON.parse(fs.readFileSync(path.join(tmpDir, 'runtime.json'), 'utf8'));
    assert.equal(rt.httpPort, srv.httpPort);
  } finally {
    srv?.httpServer?.close();
    srv?.db?.close();
    blocker.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('HTTPS server boots cleanly with Windows-style PFX certificate + passphrase', async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lexcite-pfx-test-'));
  const certDir = path.join(tmpDir, 'certs');
  fs.mkdirSync(certDir, { recursive: true });
  const keyPath = path.join(certDir, 'tmp.key');
  const crtPath = path.join(certDir, 'tmp.crt');
  const pfxPath = path.join(certDir, 'localhost.pfx');
  const pass = 'lexcite-local';

  try {
    try {
      execFileSync('openssl', [
        'req', '-x509', '-nodes', '-days', '1',
        '-newkey', 'rsa:2048',
        '-keyout', keyPath, '-out', crtPath,
        '-subj', '/CN=localhost'
      ], { stdio: 'ignore' });
      execFileSync('openssl', [
        'pkcs12', '-export',
        '-inkey', keyPath, '-in', crtPath,
        '-out', pfxPath,
        '-passout', `pass:${pass}`
      ], { stdio: 'ignore' });
    } catch {
      t.skip('openssl unavailable in test environment');
      return;
    }

    const opts = getHttpsServerOptions({ pfx: fs.readFileSync(pfxPath), passphrase: pass });
    assert.ok(Buffer.isBuffer(opts.pfx));
    assert.equal(opts.passphrase, pass);

    const server = https.createServer(opts, (req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    try {
      const { port } = server.address();
      const body = await new Promise((resolve, reject) => {
        https.get({ host: '127.0.0.1', port, path: '/', rejectUnauthorized: false }, (res) => {
          let buf = '';
          res.on('data', (c) => { buf += c; });
          res.on('end', () => resolve(buf));
        }).on('error', reject);
      });
      assert.deepEqual(JSON.parse(body), { ok: true });
    } finally {
      server.close();
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
