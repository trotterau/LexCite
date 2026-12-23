/**
 * PDF Storage, Pure-Node Text/Citation Extraction, In-Files Search, Linked Sources & Trash Tests
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import zlib from 'node:zlib';

import { extractPdfData, identifyFromPdf } from '../server/pdf.mjs';
import { LexCiteDB } from '../server/db.mjs';
import { createRequestHandler } from '../server/server.mjs';

/** Build a valid minimal PDF buffer with FlateDecode compressed text stream & /Info title. */
function makeMinimalPdf({ title = 'Test Legal Judgment', bodyText = 'Murphy v Overton Investments Pty Ltd (2004) 216 CLR 388' } = {}) {
  const streamContent = `BT /F1 12 Tf 72 720 Td (${bodyText}) Tj ET`;
  const compressed = zlib.deflateSync(Buffer.from(streamContent, 'latin1'));
  const parts = [
    Buffer.from('%PDF-1.4\n', 'latin1'),
    Buffer.from(`1 0 obj << /Title (${title}) >> endobj\n`, 'latin1'),
    Buffer.from(`2 0 obj << /Filter /FlateDecode /Length ${compressed.length} >>\nstream\n`, 'latin1'),
    compressed,
    Buffer.from('\nendstream\nendobj\n%%EOF\n', 'latin1')
  ];
  return Buffer.concat(parts);
}

test('Pure-Node PDF extractor reads /Info title, decompresses FlateDecode text, and identifies AGLC4 citations', () => {
  const buf = makeMinimalPdf({
    title: 'Re Culleton (No 2) [2017] HCA 4',
    bodyText: 'Section 44(ii) of the Australian Constitution and disqualification of senators'
  });
  const data = extractPdfData(buf);
  assert.equal(data.title, 'Re Culleton (No 2) [2017] HCA 4');
  assert.ok(data.text.includes('Australian Constitution'));

  const id = identifyFromPdf('judgment.pdf', data);
  assert.equal(id.type, 'case-mnc');
  assert.equal(id.fields.caseName, 'Re Culleton [No 2]');
  assert.equal(id.fields.court, 'HCA');
  assert.equal(id.fields.judgmentNumber, '4');
});

test('PDF import, streaming, In-files full-text search, Linked Sources, and Trash/Restore work end-to-end', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lexcite-pdf-test-'));
  const db = new LexCiteDB(path.join(tmpDir, 'test.sqlite'), path.join(tmpDir, 'files'));
  const server = http.createServer(createRequestHandler(db));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();

  try {
    const pdfBuf = makeMinimalPdf({
      title: 'Kable v Director of Public Prosecutions (NSW)',
      bodyText: 'Institutional integrity of state Supreme Courts under Chapter III'
    });

    // 1. Import standalone PDF with citation in filename
    const importRes = await fetch(`http://127.0.0.1:${port}/api/pdfs/import?filename=${encodeURIComponent('Kable v DPP (NSW) (1996) 189 CLR 51.pdf')}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/pdf' },
      body: pdfBuf
    });
    assert.equal(importRes.status, 201);
    const imported = await importRes.json();
    assert.equal(imported.source.type, 'case-reported-round');
    assert.equal(imported.source.fields.reporter, 'CLR');
    assert.equal(imported.source.attachments.length, 1);

    const attId = imported.attachment.id;
    const srcId = imported.source.id;

    // 2. Stream PDF back from /api/attachments/:id
    const pdfFetch = await fetch(`http://127.0.0.1:${port}/api/attachments/${attId}`);
    assert.equal(pdfFetch.status, 200);
    assert.equal(pdfFetch.headers.get('content-type'), 'application/pdf');
    const returnedBytes = Buffer.from(await pdfFetch.arrayBuffer());
    assert.equal(returnedBytes.subarray(0, 5).toString('latin1'), '%PDF-');

    // 3. Full-text "In files" search finds words ONLY present inside the PDF stream!
    const withoutFiles = await (await fetch(`http://127.0.0.1:${port}/api/sources?q=Institutional+integrity`)).json();
    assert.equal(withoutFiles.sources.length, 0);

    const withFiles = await (await fetch(`http://127.0.0.1:${port}/api/sources?q=Institutional+integrity&inFiles=1`)).json();
    assert.equal(withFiles.sources.length, 1);
    assert.equal(withFiles.sources[0].id, srcId);

    // 4. Link two sources together
    const s2 = db.createSource({ type: 'constitution', fields: { title: 'Australian Constitution' }, creators: [] });
    const linkRes = await fetch(`http://127.0.0.1:${port}/api/sources/${srcId}/links`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetId: s2.id })
    });
    const linked = await linkRes.json();
    assert.equal(linked.source.links.length, 1);
    assert.equal(linked.source.links[0].targetId, s2.id);

    // 5. Soft delete to Trash -> Restore -> Permanent delete
    await fetch(`http://127.0.0.1:${port}/api/sources/${srcId}`, { method: 'DELETE' });
    const trashList = await (await fetch(`http://127.0.0.1:${port}/api/sources?view=trash`)).json();
    assert.equal(trashList.sources.length, 1);

    await fetch(`http://127.0.0.1:${port}/api/sources/${srcId}/restore`, { method: 'POST' });
    const activeList = await (await fetch(`http://127.0.0.1:${port}/api/sources`)).json();
    assert.equal(activeList.sources.length, 2);
  } finally {
    server.close();
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
