/**
 * LexCite Local Dual HTTP + HTTPS Server
 *
 * - HTTP  (default 38480): LexCite Studio in any browser (zero certificate friction)
 * - HTTPS (default 38443): Microsoft Word Office.js Add-in Taskpane + API
 * - Localhost only (127.0.0.1) — private to your machine.
 */

import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { LexCiteDB, defaultDataDir } from './db.mjs';
import { lookupInput } from './lookup.mjs';
import { resolveHttpsCerts } from './certs.mjs';
import { extractPdfData, identifyFromPdf } from './pdf.mjs';
import { SOURCE_TYPES, SOURCE_GROUPS, BIBLIOGRAPHY_SECTIONS } from '../engine/schema.mjs';
import { renderSourcePreview } from '../engine/formatter.mjs';
import { formatDocument, buildBibliography } from '../engine/document.mjs';
import { lintLibrary } from '../engine/linter.mjs';
import { exportToBibTeX, exportToRIS, exportToCslJson } from '../engine/export.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PKG = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')); }
  catch { return { version: '1.0.0' }; }
})();
export const APP_VERSION = PKG.version || '1.0.0';
export const GITHUB_REPO = 'trotterau/lexcite';

function compareSemver(a, b) {
  const pa = String(a || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  }
  return 0;
}

let cachedUpdateCheck = { checkedAt: 0, payload: null };

async function checkLatestRelease(force = false) {
  const now = Date.now();
  if (!force && cachedUpdateCheck.payload && now - cachedUpdateCheck.checkedAt < 60 * 60 * 1000) {
    return cachedUpdateCheck.payload;
  }
  const url = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;
  try {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 6000);
    const resp = await fetch(url, {
      signal: ac.signal,
      headers: {
        'Accept': 'application/vnd.github+json',
        'User-Agent': `LexCite/${APP_VERSION}`
      }
    });
    clearTimeout(timer);
    if (resp.status === 404) {
      const payload = {
        ok: true,
        currentVersion: APP_VERSION,
        latestVersion: APP_VERSION,
        updateAvailable: false,
        releaseUrl: `https://github.com/${GITHUB_REPO}/releases`,
        notes: ''
      };
      cachedUpdateCheck = { checkedAt: now, payload };
      return payload;
    }
    if (!resp.ok) throw new Error(`GitHub API HTTP ${resp.status}`);
    const data = await resp.json();
    const latestVersion = String(data.tag_name || data.name || APP_VERSION).replace(/^v/i, '');
    const payload = {
      ok: true,
      currentVersion: APP_VERSION,
      latestVersion,
      updateAvailable: compareSemver(latestVersion, APP_VERSION) > 0,
      releaseUrl: data.html_url || `https://github.com/${GITHUB_REPO}/releases/latest`,
      publishedAt: data.published_at || '',
      notes: String(data.body || '').slice(0, 600)
    };
    cachedUpdateCheck = { checkedAt: now, payload };
    return payload;
  } catch (err) {
    return {
      ok: false,
      offline: true,
      currentVersion: APP_VERSION,
      latestVersion: null,
      updateAvailable: false,
      releaseUrl: `https://github.com/${GITHUB_REPO}/releases`,
      error: err?.name === 'AbortError' ? 'Update check timed out (offline?)' : (err?.message || 'Could not check for updates')
    };
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function readRawBody(req, maxBytes = 60 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (c) => {
      total += c.length;
      if (total > maxBytes) {
        reject(new Error('File too large (max 60 MB)'));
        req.destroy();
      } else {
        chunks.push(c);
      }
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function readBody(req, maxBytes = 4 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (c) => {
      total += c.length;
      if (total > maxBytes) {
        reject(new Error('Request too large'));
        req.destroy();
      } else {
        chunks.push(c);
      }
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); }
      catch { reject(new Error('Invalid JSON payload')); }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data, origin = '') {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(JSON.stringify(data));
}

function serveFile(res, absPath) {
  if (!fs.existsSync(absPath) || fs.statSync(absPath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }
  const ext = path.extname(absPath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': 'no-store'
  });
  fs.createReadStream(absPath).pipe(res);
}

/**
 * Create a testable request handler bound to a LexCiteDB instance.
 */
export function createRequestHandler(db, runtimeInfo = {}) {
  const wefManifestPath = () => {
    if (process.platform === 'win32') {
      return path.join(defaultDataDir(), 'word-manifest', 'lexcite-manifest.xml');
    }
    return path.join(os.homedir(), 'Library', 'Containers', 'com.microsoft.Word', 'Data', 'Documents', 'wef', 'lexcite-manifest.xml');
  };
  return async function handle(req, res) {
    const origin = req.headers.origin || '';
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': origin || '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      });
      return res.end();
    }

    const u = new URL(req.url || '/', 'http://localhost');
    const p = u.pathname;

    try {
      /* ---------------- API ROUTES ---------------- */
      if (p === '/api/health' && req.method === 'GET') {
        const wordManifestInstalled = fs.existsSync(wefManifestPath());
        const officeCertInstalled = fs.existsSync(path.join(os.homedir(), '.office-addin-dev-certs', 'localhost.crt'));
        return sendJson(res, 200, {
          ok: true,
          app: 'LexCite',
          version: APP_VERSION,
          author: 'trotterau',
          githubRepo: GITHUB_REPO,
          platform: process.platform,
          dbPath: db.dbPath,
          httpPort: runtimeInfo.httpPort || null,
          httpsPort: runtimeInfo.httpsPort || null,
          certSource: runtimeInfo.certSource || null,
          wordManifestInstalled,
          officeCertInstalled
        }, origin);
      }

      if (p === '/api/update-check' && req.method === 'GET') {
        const force = u.searchParams.get('force') === '1';
        const result = await checkLatestRelease(force);
        return sendJson(res, 200, result, origin);
      }

      if (p === '/api/word/install-manifest' && req.method === 'POST') {
        const dst = wefManifestPath();
        const activeHttps = runtimeInfo.httpsPort || 38443;
        try {
          fs.mkdirSync(path.dirname(dst), { recursive: true });
          const rawManifest = fs.readFileSync(path.join(ROOT, 'word-addin', 'manifest.xml'), 'utf8');
          const renderedManifest = rawManifest.replace(/https:\/\/localhost:38443/g, `https://localhost:${activeHttps}`);
          fs.writeFileSync(dst, renderedManifest, 'utf8');
          if (process.platform === 'win32') {
            const catalogDir = path.dirname(dst);
            const guid = '{8A4C9F12-7E3B-4D61-9B5A-20261E4C17E0}';
            const regKey = `HKCU\\Software\\Microsoft\\Office\\16.0\\WEF\\TrustedCatalogs\\${guid}`;
            try {
              execFileSync('reg', ['add', regKey, '/v', 'Id', '/t', 'REG_SZ', '/d', guid, '/f'], { stdio: 'ignore' });
              execFileSync('reg', ['add', regKey, '/v', 'Url', '/t', 'REG_SZ', '/d', catalogDir, '/f'], { stdio: 'ignore' });
              execFileSync('reg', ['add', regKey, '/v', 'Flags', '/t', 'REG_DWORD', '/d', '1', '/f'], { stdio: 'ignore' });
            } catch { /* fallback to installer script */ }
          }
          return sendJson(res, 200, { installed: true, path: dst, httpsPort: activeHttps, platform: process.platform }, origin);
        } catch (err) {
          if (err && err.code === 'EPERM') {
            return sendJson(res, 403, {
              error: process.platform === 'win32'
                ? 'Run "Install for Microsoft Word.bat" inside your LexCite folder to register the Word add-in.'
                : 'macOS blocks background apps from writing inside Microsoft Word’s folder. Double-click "Install for Microsoft Word.command" inside your LexCite folder instead (and click Allow when macOS prompts).'
            }, origin);
          }
          throw err;
        }
      }

      if (p === '/api/shutdown' && req.method === 'POST') {
        sendJson(res, 200, { stopping: true }, origin);
        if (typeof runtimeInfo.onShutdown === 'function') {
          setTimeout(() => runtimeInfo.onShutdown(), 150);
        }
        return;
      }

      if (p === '/api/schema' && req.method === 'GET') {
        return sendJson(res, 200, {
          types: SOURCE_TYPES,
          groups: SOURCE_GROUPS,
          bibliographySections: BIBLIOGRAPHY_SECTIONS
        }, origin);
      }

      if (p === '/api/sources' && req.method === 'GET') {
        const items = db.listSources({
          q: u.searchParams.get('q') || '',
          type: u.searchParams.get('type') || '',
          collectionId: u.searchParams.get('collectionId') || '',
          tag: u.searchParams.get('tag') || '',
          view: u.searchParams.get('view') || 'active',
          inFiles: u.searchParams.get('inFiles') === '1'
        });
        return sendJson(res, 200, {
          sources: items,
          counts: db.counts(),
          tags: db.listTags()
        }, origin);
      }

      if (p === '/api/sources/duplicates' && req.method === 'POST') {
        const body = await readBody(req);
        const duplicates = db.findDuplicates(body, body.excludeId || '');
        return sendJson(res, 200, { duplicates }, origin);
      }

      if (p === '/api/sources' && req.method === 'POST') {
        const body = await readBody(req);
        if (!body.type) return sendJson(res, 400, { error: 'Source type is required.' }, origin);
        const created = db.createSource(body);
        return sendJson(res, 201, { source: created }, origin);
      }

      const sourceMatch = p.match(/^\/api\/sources\/([a-zA-Z0-9_-]+)$/);
      if (sourceMatch) {
        const id = sourceMatch[1];
        if (req.method === 'GET') {
          const item = db.getSource(id);
          return item ? sendJson(res, 200, { source: item }, origin) : sendJson(res, 404, { error: 'Not found' }, origin);
        }
        if (req.method === 'PUT') {
          const body = await readBody(req);
          const updated = db.updateSource(id, body);
          return updated ? sendJson(res, 200, { source: updated }, origin) : sendJson(res, 404, { error: 'Not found' }, origin);
        }
        if (req.method === 'DELETE') {
          const permanent = u.searchParams.get('permanent') === '1';
          const ok = db.deleteSource(id, permanent);
          return ok ? sendJson(res, 200, { deleted: true, permanent }, origin) : sendJson(res, 404, { error: 'Not found' }, origin);
        }
      }

      const restoreMatch = p.match(/^\/api\/sources\/([a-zA-Z0-9_-]+)\/restore$/);
      if (restoreMatch && req.method === 'POST') {
        const ok = db.restoreSource(restoreMatch[1]);
        return ok ? sendJson(res, 200, { restored: true }, origin) : sendJson(res, 404, { error: 'Not found' }, origin);
      }

      /* ---- PDF & File Attachments ---- */
      const attUploadMatch = p.match(/^\/api\/sources\/([a-zA-Z0-9_-]+)\/attachments$/);
      if (attUploadMatch && req.method === 'POST') {
        const sourceId = attUploadMatch[1];
        const filename = u.searchParams.get('filename') || 'document.pdf';
        const contentType = req.headers['content-type'] || 'application/pdf';
        const buffer = await readRawBody(req);
        if (!buffer.length) return sendJson(res, 400, { error: 'Empty file upload.' }, origin);
        const pdfData = extractPdfData(buffer);
        const att = db.addAttachment(sourceId, { filename, contentType, buffer, textContent: pdfData.text });
        const suggestion = identifyFromPdf(filename, pdfData);
        return sendJson(res, 201, { attachment: att, extractedChars: pdfData.text.length, suggestion }, origin);
      }

      /* Drop a standalone PDF -> auto-identify citation, create source, and attach PDF */
      if (p === '/api/pdfs/import' && req.method === 'POST') {
        const filename = u.searchParams.get('filename') || 'document.pdf';
        const collectionId = u.searchParams.get('collectionId') || '';
        const buffer = await readRawBody(req);
        if (!buffer.length) return sendJson(res, 400, { error: 'Empty PDF upload.' }, origin);
        const pdfData = extractPdfData(buffer);
        let identified = identifyFromPdf(filename, pdfData);
        if (identified.lookupInput) {
          try {
            const looked = await lookupInput(identified.lookupInput);
            identified = { ...looked, reason: identified.reason };
          } catch { /* keep fallback */ }
        }
        const source = db.createSource({
          type: identified.type || 'report',
          fields: identified.fields || { title: filename.replace(/\.pdf$/i, '') },
          creators: identified.creators || [],
          sourceUrl: identified.sourceUrl || '',
          collections: collectionId ? [collectionId] : []
        });
        const attachment = db.addAttachment(source.id, {
          filename,
          contentType: 'application/pdf',
          buffer,
          textContent: pdfData.text
        });
        return sendJson(res, 201, { source: db.getSource(source.id), attachment, reason: identified.reason || '' }, origin);
      }

      if (p === '/api/attachments' && req.method === 'GET') {
        return sendJson(res, 200, { attachments: db.listAllAttachments() }, origin);
      }

      const attMatch = p.match(/^\/api\/attachments\/([a-zA-Z0-9_-]+)$/);
      if (attMatch) {
        const attId = attMatch[1];
        if (req.method === 'GET') {
          const att = db.getAttachment(attId);
          if (!att || !att.filePath || !fs.existsSync(att.filePath)) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Attachment not found');
            return;
          }
          res.writeHead(200, {
            'Content-Type': att.contentType || 'application/pdf',
            'Content-Disposition': `inline; filename="${att.filename.replace(/"/g, '')}"`,
            'Cache-Control': 'no-store'
          });
          fs.createReadStream(att.filePath).pipe(res);
          return;
        }
        if (req.method === 'DELETE') {
          const ok = db.deleteAttachment(attId);
          return ok ? sendJson(res, 200, { deleted: true }, origin) : sendJson(res, 404, { error: 'Not found' }, origin);
        }
      }

      /* ---- Linked Sources ---- */
      const linkMatch = p.match(/^\/api\/sources\/([a-zA-Z0-9_-]+)\/links$/);
      if (linkMatch && req.method === 'POST') {
        const body = await readBody(req);
        db.linkSources(linkMatch[1], body.targetId, body.relation || 'related');
        return sendJson(res, 200, { source: db.getSource(linkMatch[1]) }, origin);
      }
      const unlinkMatch = p.match(/^\/api\/sources\/([a-zA-Z0-9_-]+)\/links\/([a-zA-Z0-9_-]+)$/);
      if (unlinkMatch && req.method === 'DELETE') {
        db.unlinkSources(unlinkMatch[1], unlinkMatch[2]);
        return sendJson(res, 200, { source: db.getSource(unlinkMatch[1]) }, origin);
      }

      if (p === '/api/collections' && req.method === 'GET') {
        return sendJson(res, 200, { collections: db.listCollections() }, origin);
      }
      if (p === '/api/collections' && req.method === 'POST') {
        const body = await readBody(req);
        return sendJson(res, 201, { collection: db.createCollection(body.name) }, origin);
      }
      const colMatch = p.match(/^\/api\/collections\/([a-zA-Z0-9_-]+)$/);
      if (colMatch && req.method === 'DELETE') {
        return sendJson(res, 200, { deleted: db.deleteCollection(colMatch[1]) }, origin);
      }

      if (p === '/api/essay' && req.method === 'GET') {
        const id = u.searchParams.get('id') || 'default';
        return sendJson(res, 200, { essay: db.getEssay(id) }, origin);
      }
      if (p === '/api/essay' && req.method === 'PUT') {
        const body = await readBody(req);
        const id = body.id || u.searchParams.get('id') || 'default';
        return sendJson(res, 200, { essay: db.saveEssay(id, body) }, origin);
      }
      if (p === '/api/essays' && req.method === 'GET') {
        return sendJson(res, 200, { essays: db.listEssays() }, origin);
      }
      if (p === '/api/essays' && req.method === 'POST') {
        const body = await readBody(req);
        return sendJson(res, 201, { essay: db.createEssay(body) }, origin);
      }
      const essayMatch = p.match(/^\/api\/essays\/([a-zA-Z0-9_-]+)$/);
      if (essayMatch) {
        const id = essayMatch[1];
        if (req.method === 'GET') return sendJson(res, 200, { essay: db.getEssay(id) }, origin);
        if (req.method === 'PUT') {
          const body = await readBody(req);
          return sendJson(res, 200, { essay: db.saveEssay(id, body) }, origin);
        }
        if (req.method === 'DELETE') {
          return sendJson(res, 200, { deleted: db.deleteEssay(id) }, origin);
        }
      }

      if (p === '/api/lookup' && req.method === 'POST') {
        const body = await readBody(req);
        const result = await lookupInput(body.input || '', { offline: Boolean(body.offline) });
        return sendJson(res, 200, { result }, origin);
      }

      if (p === '/api/format/preview' && req.method === 'POST') {
        const body = await readBody(req);
        const preview = renderSourcePreview(body.source, body.cite || {}, body.fieldColors || {});
        return sendJson(res, 200, { preview }, origin);
      }

      if (p === '/api/format/document' && req.method === 'POST') {
        const body = await readBody(req);
        const sources = Array.isArray(body.sources) && body.sources.length
          ? body.sources
          : db.listSources();
        const result = formatDocument(body.footnotes || [], sources, body.options || {});
        return sendJson(res, 200, result, origin);
      }

      if (p === '/api/bibliography' && req.method === 'GET') {
        const essayId = u.searchParams.get('essayId') || '';
        if (essayId) {
          const essay = db.getEssay(essayId);
          const allSources = db.listSources();
          const result = formatDocument(essay.footnotes || [], allSources, { shortTitleOnlyWhenRepeated: true });
          return sendJson(res, 200, {
            bibliography: result.bibliography,
            essay: { id: essay.id, title: essay.title, footnoteCount: (essay.footnotes || []).length }
          }, origin);
        }
        const collectionId = u.searchParams.get('collectionId') || '';
        const sources = db.listSources({ collectionId });
        return sendJson(res, 200, { bibliography: buildBibliography(sources) }, origin);
      }

      if (p === '/api/lint' && req.method === 'GET') {
        const collectionId = u.searchParams.get('collectionId') || '';
        const view = u.searchParams.get('view') || 'all';
        const sources = db.listSources({ collectionId, view });
        const report = lintLibrary(sources);
        return sendJson(res, 200, { report }, origin);
      }

      if (p === '/api/lint/apply' && req.method === 'POST') {
        const body = await readBody(req);
        const applied = [];
        for (const fix of body.fixes || []) {
          if (!fix || !fix.id || !fix.fix) continue;
          const updated = db.updateSource(fix.id, fix.fix);
          if (updated) applied.push(updated.id);
        }
        return sendJson(res, 200, { appliedCount: applied.length, applied }, origin);
      }

      if (p === '/api/export' && req.method === 'GET') {
        const fmt = (u.searchParams.get('format') || 'json').toLowerCase();
        const collectionId = u.searchParams.get('collectionId') || '';
        const sources = db.listSources({ collectionId });
        if (fmt === 'bibtex' || fmt === 'bib') {
          const text = exportToBibTeX(sources);
          res.writeHead(200, {
            'Content-Type': 'application/x-bibtex; charset=utf-8',
            'Content-Disposition': 'attachment; filename="lexcite-library.bib"',
            'Cache-Control': 'no-store'
          });
          res.end(text);
          return;
        }
        if (fmt === 'ris') {
          const text = exportToRIS(sources);
          res.writeHead(200, {
            'Content-Type': 'application/x-research-info-systems; charset=utf-8',
            'Content-Disposition': 'attachment; filename="lexcite-library.ris"',
            'Cache-Control': 'no-store'
          });
          res.end(text);
          return;
        }
        if (fmt === 'csl' || fmt === 'csl-json') {
          return sendJson(res, 200, exportToCslJson(sources), origin);
        }
        return sendJson(res, 200, {
          exportedAt: new Date().toISOString(),
          app: 'LexCite',
          collections: db.listCollections(),
          sources,
          essays: db.listEssays(),
          essay: db.getEssay('default')
        }, origin);
      }

      if (p === '/api/import' && req.method === 'POST') {
        const body = await readBody(req);
        let imported = 0;
        for (const s of body.sources || []) {
          if (!s.type) continue;
          if (!db.getSource(s.id)) {
            db.createSource(s);
            imported++;
          }
        }
        return sendJson(res, 200, { imported }, origin);
      }

      /* ---------------- STATIC ASSETS ---------------- */
      if (p.startsWith('/engine/')) {
        const rel = path.normalize(p.slice('/engine/'.length));
        if (rel.startsWith('..')) return sendJson(res, 403, { error: 'Forbidden' }, origin);
        return serveFile(res, path.join(ROOT, 'engine', rel));
      }

      if (p.startsWith('/word-addin/')) {
        const rel = path.normalize(p.slice('/word-addin/'.length)) || 'taskpane.html';
        if (rel.startsWith('..')) return sendJson(res, 403, { error: 'Forbidden' }, origin);
        return serveFile(res, path.join(ROOT, 'word-addin', rel));
      }

      const webRel = p === '/' ? 'index.html' : path.normalize(p.slice(1));
      if (webRel.startsWith('..')) return sendJson(res, 403, { error: 'Forbidden' }, origin);
      return serveFile(res, path.join(ROOT, 'web', webRel));
    } catch (err) {
      return sendJson(res, 400, { error: err?.message || 'Unexpected error' }, origin);
    }
  };
}

function listenWithFallback(server, startPort, maxAttempts = 16) {
  return new Promise((resolve, reject) => {
    const attempt = (port, remaining) => {
      const onError = (err) => {
        server.removeListener('listening', onListening);
        if (err && err.code === 'EADDRINUSE' && port > 0 && remaining > 1) {
          return attempt(port + 1, remaining - 1);
        }
        reject(err);
      };
      const onListening = () => {
        server.removeListener('error', onError);
        const addr = server.address();
        resolve(typeof addr === 'object' && addr ? addr.port : port);
      };
      server.once('error', onError);
      server.once('listening', onListening);
      server.listen(port, '127.0.0.1');
    };
    attempt(startPort, startPort === 0 ? 1 : maxAttempts);
  });
}

export async function startServer({
  httpPort = Number(process.env.LEXCITE_HTTP_PORT || 38480),
  httpsPort = Number(process.env.LEXCITE_HTTPS_PORT || 38443),
  dataDir = defaultDataDir(),
  enableHttps = true,
  seed = true
} = {}) {
  const dbPath = path.join(dataDir, 'lexcite.sqlite');
  const db = new LexCiteDB(dbPath);
  if (seed) db.seedIfEmpty();
  const runtimeInfo = { httpPort, httpsPort: null, certSource: null, onShutdown: null };
  let httpsServer = null;
  let certInfo = null;

  if (enableHttps) {
    try {
      certInfo = resolveHttpsCerts(dataDir);
      runtimeInfo.certSource = certInfo.source;
      httpsServer = https.createServer({ cert: certInfo.cert, key: certInfo.key }, null);
    } catch (e) {
      console.warn('[LexCite] HTTPS unavailable:', e.message);
    }
  }

  const handler = createRequestHandler(db, runtimeInfo);
  const httpServer = http.createServer(handler);
  if (httpsServer) httpsServer.on('request', handler);

  const boundHttpPort = await listenWithFallback(httpServer, httpPort);
  runtimeInfo.httpPort = boundHttpPort;

  let boundHttpsPort = null;
  if (httpsServer) {
    try {
      boundHttpsPort = await listenWithFallback(httpsServer, httpsPort);
      runtimeInfo.httpsPort = boundHttpsPort;
    } catch (err) {
      console.warn('[LexCite] HTTPS failed to bind:', err.message);
      httpsServer = null;
      runtimeInfo.httpsPort = null;
    }
  }

  // Persist active ports so LexCite.app & Word installer discover fallback ports cleanly on any Mac
  const runtimeFile = path.join(dataDir, 'runtime.json');
  const writeRuntimeFile = () => {
    try {
      fs.mkdirSync(dataDir, { recursive: true });
      fs.writeFileSync(runtimeFile, JSON.stringify({
        httpPort: boundHttpPort,
        httpsPort: boundHttpsPort,
        pid: process.pid,
        startedAt: new Date().toISOString()
      }, null, 2));
    } catch { /* non-fatal */ }
  };
  const cleanupRuntimeFile = () => {
    try {
      const cur = JSON.parse(fs.readFileSync(runtimeFile, 'utf8'));
      if (cur && cur.pid === process.pid) fs.unlinkSync(runtimeFile);
    } catch { /* ignore */ }
  };
  if (httpPort > 0) writeRuntimeFile();

  runtimeInfo.onShutdown = () => {
    cleanupRuntimeFile();
    httpServer.close();
    httpsServer?.close();
    db.close();
    process.exit(0);
  };

  return { db, httpServer, httpsServer, httpPort: boundHttpPort, httpsPort: boundHttpsPort, certInfo };
}

// Run directly when executed as main module
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  startServer().then(({ httpPort, httpsPort, db, certInfo }) => {
    console.log(`\n  LexCite — Deterministic AGLC4 Studio & Word Add-in`);
    console.log(`  Library DB : ${db.dbPath}`);
    console.log(`  Studio UI  : http://localhost:${httpPort}`);
    if (httpsPort) {
      console.log(`  Word Add-in: https://localhost:${httpsPort}/word-addin/taskpane.html (${certInfo?.source})`);
    }
    console.log(`  Press Ctrl+C to stop.\n`);
  });
}
