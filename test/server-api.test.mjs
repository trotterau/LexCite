/**
 * End-to-End SQLite Persistence & HTTP Server API Integration Tests
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

import { LexCiteDB } from '../server/db.mjs';
import { createRequestHandler } from '../server/server.mjs';

function reqJson(port, method, path, body) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request({
      hostname: '127.0.0.1',
      port,
      path,
      method,
      headers: payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}
    }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve({ status: res.statusCode, data: JSON.parse(raw) });
      });
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

test('Full CRUD, lookup, deterministic document formatting, and linter auto-fix via HTTP API', async () => {
  const db = new LexCiteDB(':memory:');
  const server = http.createServer(createRequestHandler(db));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();

  try {
    // 1. Health check
    const health = await reqJson(port, 'GET', '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.ok, true);

    // 2. Lookup pasted parallel case citation (offline deterministic)
    const lookup = await reqJson(port, 'POST', '/api/lookup', {
      input: 'Mabo v Queensland (No 2) [1992] HCA 23; (1992) 107 ALR 1; (1992) 175 CLR 1',
      offline: true
    });
    assert.equal(lookup.status, 200);
    assert.equal(lookup.data.result.type, 'case-reported-round');
    assert.equal(lookup.data.result.fields.reporter, 'CLR');

    // 3. Create source in SQLite
    const created = await reqJson(port, 'POST', '/api/sources', {
      ...lookup.data.result,
      fields: { ...lookup.data.result.fields, shortTitle: 'Mabo [No 2]' }
    });
    assert.equal(created.status, 201);
    const id = created.data.source.id;

    // 4. Format document footnotes (First + Ibid)
    const doc = await reqJson(port, 'POST', '/api/format/document', {
      footnotes: [
        { items: [{ sourceId: id, pinpoint: '42', judge: 'Brennan J' }] },
        { items: [{ sourceId: id, pinpoint: '58' }] }
      ]
    });
    assert.equal(doc.status, 200);
    assert.equal(doc.data.footnotes[0].html, '<i>Mabo v Queensland [No 2]</i> (1992) 175 CLR 1, 42 (Brennan J) (\u2018<i>Mabo [No 2]</i>\u2019).');
    assert.equal(doc.data.footnotes[1].html, 'Ibid 58.');
    assert.equal(doc.data.bibliography.sections[0].code, 'A');
    assert.equal(doc.data.bibliography.sections[0].title, 'Cases');

    // 5. Create dirty source -> lint -> apply auto-fix -> verify clean
    const dirty = await reqJson(port, 'POST', '/api/sources', {
      type: 'case-reported-round',
      fields: { caseName: 'Alpha v. Beta (No 3)', year: '2020', volume: '270', reporter: 'CLR', firstPage: '10' },
      creators: []
    });
    const lint1 = await reqJson(port, 'GET', '/api/lint');
    assert.equal(lint1.data.report.withIssues.length, 1);

    const applied = await reqJson(port, 'POST', '/api/lint/apply', {
      fixes: lint1.data.report.withIssues.map((x) => ({ id: x.id, fix: x.fix }))
    });
    assert.equal(applied.data.appliedCount, 1);

    const fixed = await reqJson(port, 'GET', `/api/sources/${dirty.data.source.id}`);
    assert.equal(fixed.data.source.fields.caseName, 'Alpha v Beta [No 3]');

    const lint2 = await reqJson(port, 'GET', '/api/lint');
    assert.equal(lint2.data.report.withIssues.length, 0);

    // 6. Multi-essay drafts + collection scoping
    const col = await reqJson(port, 'POST', '/api/collections', { name: 'Torts' });
    const createdEssay = await reqJson(port, 'POST', '/api/essays', {
      title: 'Torts Problem Question',
      collectionId: col.data.collection.id,
      footnotes: [{ id: 'f1', items: [{ sourceId: id, pinpoint: '15' }] }]
    });
    assert.equal(createdEssay.status, 201);
    assert.equal(createdEssay.data.essay.collectionId, col.data.collection.id);
    const listed = await reqJson(port, 'GET', '/api/essays');
    assert.ok(listed.data.essays.some((e) => e.id === createdEssay.data.essay.id && e.footnoteCount === 1));
    // Verify Bibliography endpoint syncs directly with a specific Essay Draft!
    const draftBib = await reqJson(port, 'GET', `/api/bibliography?essayId=${encodeURIComponent(createdEssay.data.essay.id)}`);
    assert.equal(draftBib.status, 200);
    assert.equal(draftBib.data.essay.id, createdEssay.data.essay.id);
    assert.equal(draftBib.data.bibliography.sections.length, 1);
    assert.equal(draftBib.data.bibliography.sections[0].code, 'A');
    assert.equal(draftBib.data.bibliography.sections[0].title, 'Cases');
    const delEssay = await reqJson(port, 'DELETE', `/api/essays/${createdEssay.data.essay.id}`);
    assert.equal(delEssay.data.deleted, true);
  } finally {
    server.close();
    db.close();
  }
});
