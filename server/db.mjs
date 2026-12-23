/**
 * LexCite Local SQLite Library (Pure Node.js `node:sqlite`)
 *
 * Stores typed AGLC4 sources, collections, tags, and essay footnote lists.
 * Zero native build steps; single-file SQLite database for effortless backup or iCloud sync.
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { summarizeSource } from '../engine/formatter.mjs';

export function defaultDataDir() {
  return process.env.LEXCITE_DATA_DIR || path.join(os.homedir(), '.lexcite');
}

function newId() {
  return crypto.randomBytes(6).toString('hex');
}

function nowIso() {
  return new Date().toISOString();
}

export class LexCiteDB {
  constructor(dbPath, filesDir = null) {
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.dbPath = dbPath;
    this.filesDir = filesDir || (dbPath === ':memory:' ? null : path.join(path.dirname(dbPath), 'files'));
    if (this.filesDir) fs.mkdirSync(this.filesDir, { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    this._initSchema();
  }

  _initSchema() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sources (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL,
        fields TEXT NOT NULL DEFAULT '{}',
        creators TEXT NOT NULL DEFAULT '[]',
        tags TEXT NOT NULL DEFAULT '[]',
        notes TEXT NOT NULL DEFAULT '',
        source_url TEXT NOT NULL DEFAULT '',
        title TEXT NOT NULL DEFAULT '',
        creator TEXT NOT NULL DEFAULT '',
        year TEXT NOT NULL DEFAULT '',
        deleted INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS collections (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS source_collections (
        source_id TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
        collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
        PRIMARY KEY (source_id, collection_id)
      );

      CREATE TABLE IF NOT EXISTS attachments (
        id TEXT PRIMARY KEY,
        source_id TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
        filename TEXT NOT NULL,
        content_type TEXT NOT NULL DEFAULT 'application/pdf',
        size INTEGER NOT NULL DEFAULT 0,
        text_content TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS source_links (
        source_id TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
        target_id TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
        relation TEXT NOT NULL DEFAULT 'related',
        PRIMARY KEY (source_id, target_id)
      );

      CREATE TABLE IF NOT EXISTS essays (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        footnotes TEXT NOT NULL DEFAULT '[]',
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sources_type ON sources(type);
      CREATE INDEX IF NOT EXISTS idx_sources_updated ON sources(updated_at);
      CREATE INDEX IF NOT EXISTS idx_attachments_source ON attachments(source_id);
    `);

    // Safe migrations for existing databases
    const cols = this.db.prepare('PRAGMA table_info(sources)').all().map((c) => c.name);
    if (!cols.includes('deleted')) {
      this.db.exec('ALTER TABLE sources ADD COLUMN deleted INTEGER NOT NULL DEFAULT 0');
    }
    if (!cols.includes('custom_title')) {
      this.db.exec("ALTER TABLE sources ADD COLUMN custom_title TEXT NOT NULL DEFAULT ''");
    }
  }

  _hydrateSource(row) {
    if (!row) return null;
    const cols = this.db
      .prepare('SELECT collection_id FROM source_collections WHERE source_id = ?')
      .all(row.id)
      .map((r) => r.collection_id);
    const attachments = this.db
      .prepare('SELECT id, source_id AS sourceId, filename, content_type AS contentType, size, created_at AS createdAt, LENGTH(text_content) AS textLength FROM attachments WHERE source_id = ? ORDER BY created_at DESC')
      .all(row.id);
    const links = this.db
      .prepare(`
        SELECT l.target_id AS targetId, l.relation, s.title, s.year, s.type
        FROM source_links l
        INNER JOIN sources s ON s.id = l.target_id
        WHERE l.source_id = ? AND s.deleted = 0
      `)
      .all(row.id);
    const customTitle = row.custom_title || '';
    const autoTitle = row.title || '';
    return {
      id: row.id,
      type: row.type,
      fields: JSON.parse(row.fields || '{}'),
      creators: JSON.parse(row.creators || '[]'),
      tags: JSON.parse(row.tags || '[]'),
      notes: row.notes || '',
      sourceUrl: row.source_url || '',
      customTitle,
      autoTitle,
      title: customTitle || autoTitle,
      creator: row.creator || '',
      year: row.year || '',
      deleted: Boolean(row.deleted),
      collections: cols,
      attachments,
      links,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  listSources({ q = '', type = '', collectionId = '', tag = '', view = 'active', inFiles = false } = {}) {
    let sql = 'SELECT s.* FROM sources s';
    const params = [];
    const where = [];

    if (view === 'trash') {
      where.push('s.deleted = 1');
    } else {
      where.push('s.deleted = 0');
    }
    if (view === 'unfiled') {
      where.push('NOT EXISTS (SELECT 1 FROM source_collections sc WHERE sc.source_id = s.id)');
    }
    if (collectionId) {
      sql += ' INNER JOIN source_collections sc ON sc.source_id = s.id';
      where.push('sc.collection_id = ?');
      params.push(collectionId);
    }
    if (type) {
      where.push('s.type = ?');
      params.push(type);
    }
    if (where.length) sql += ' WHERE ' + where.join(' AND ');
    sql += view === 'recent' ? ' ORDER BY s.created_at DESC LIMIT 30' : ' ORDER BY s.updated_at DESC';

    let rows = this.db.prepare(sql).all(...params).map((r) => this._hydrateSource(r));

    if (tag) {
      const needle = tag.toLowerCase();
      rows = rows.filter((s) => (s.tags || []).some((t) => t.toLowerCase() === needle));
    }
    if (q && q.trim()) {
      const words = q.toLowerCase().trim().split(/\s+/);
      let fileTextBySource = null;
      if (inFiles) {
        fileTextBySource = new Map();
        for (const a of this.db.prepare('SELECT source_id, text_content FROM attachments').all()) {
          fileTextBySource.set(a.source_id, (fileTextBySource.get(a.source_id) || '') + ' ' + (a.text_content || ''));
        }
      }
      rows = rows.filter((s) => {
        const fileHay = inFiles ? (fileTextBySource?.get(s.id) || '') : '';
        const hay = `${s.title} ${s.creator} ${s.year} ${s.type} ${JSON.stringify(s.fields)} ${(s.tags || []).join(' ')} ${s.notes} ${fileHay}`.toLowerCase();
        return words.every((w) => hay.includes(w));
      });
    }
    return rows;
  }

  getSource(id) {
    const row = this.db.prepare('SELECT * FROM sources WHERE id = ?').get(id);
    return this._hydrateSource(row);
  }

  createSource(data) {
    const id = data.id && /^[a-zA-Z0-9_-]{4,40}$/.test(data.id) ? data.id : newId();
    const fields = data.fields || {};
    const creators = data.creators || [];
    const tags = Array.isArray(data.tags) ? data.tags.map((t) => String(t).trim()).filter(Boolean) : [];
    const customTitle = String(data.customTitle || '').trim();
    const summary = summarizeSource({ type: data.type, fields, creators });
    const now = nowIso();

    this.db.prepare(`
      INSERT INTO sources (id, type, fields, creators, tags, notes, source_url, title, custom_title, creator, year, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      data.type,
      JSON.stringify(fields),
      JSON.stringify(creators),
      JSON.stringify(tags),
      String(data.notes || ''),
      String(data.sourceUrl || ''),
      summary.title,
      customTitle,
      summary.creator,
      summary.year,
      now,
      now
    );

    if (Array.isArray(data.collections)) {
      this._setSourceCollections(id, data.collections);
    }
    return this.getSource(id);
  }

  updateSource(id, patch) {
    const existing = this.getSource(id);
    if (!existing) return null;

    const type = patch.type ?? existing.type;
    const fields = patch.fields ?? existing.fields;
    const creators = patch.creators ?? existing.creators;
    const tags = patch.tags !== undefined
      ? patch.tags.map((t) => String(t).trim()).filter(Boolean)
      : existing.tags;
    const notes = patch.notes !== undefined ? String(patch.notes) : existing.notes;
    const sourceUrl = patch.sourceUrl !== undefined ? String(patch.sourceUrl) : existing.sourceUrl;
    const customTitle = patch.customTitle !== undefined ? String(patch.customTitle).trim() : (existing.customTitle || '');
    const summary = summarizeSource({ type, fields, creators });
    const now = nowIso();

    this.db.prepare(`
      UPDATE sources
      SET type = ?, fields = ?, creators = ?, tags = ?, notes = ?, source_url = ?, title = ?, custom_title = ?, creator = ?, year = ?, updated_at = ?
      WHERE id = ?
    `).run(
      type,
      JSON.stringify(fields),
      JSON.stringify(creators),
      JSON.stringify(tags),
      notes,
      sourceUrl,
      summary.title,
      customTitle,
      summary.creator,
      summary.year,
      now,
      id
    );

    if (Array.isArray(patch.collections)) {
      this._setSourceCollections(id, patch.collections);
    }
    return this.getSource(id);
  }

  /**
   * Deterministically find existing active sources matching a candidate citation
   * (by citation identifier, DOI/URL, or normalized title/caseName + year).
   */
  findDuplicates(candidate, excludeId = '') {
    const f = candidate?.fields || {};
    const norm = (s) => String(s || '').toLowerCase().replace(/[\u2018\u2019'".,:;()\[\]]+/g, ' ').replace(/\s+/g, ' ').trim();
    const normUrl = (u) => String(u || '').trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
    const extractDoi = (u) => {
      const m = String(u || '').match(/\b(10\.\d{4,9}\/[^\s"<>()\[\]]+)/i);
      return m ? m[1].toLowerCase().replace(/[.,;:)\]}]+$/, '') : '';
    };

    const candTitle = norm(f.caseName || f.title || f.titleEnglish || f.titleOriginal || '');
    const candYear = String(f.year || '').trim();
    const candUrl = normUrl(f.url || candidate?.sourceUrl || '');
    const candDoi = extractDoi(f.url || candidate?.sourceUrl || '');
    const candMnc = (f.year && f.court && f.judgmentNumber) ? norm(`${f.year} ${f.court} ${f.judgmentNumber}`) : '';
    const candRep = (f.year && f.reporter && f.firstPage) ? norm(`${f.year} ${f.volume || ''} ${f.reporter} ${f.firstPage}`) : '';
    const candAct = (f.title && f.year && f.jurisdiction) ? norm(`${f.title} ${f.year} ${f.jurisdiction}`) : '';
    const candDoc = f.docNumber ? norm(f.docNumber) : '';

    if (!candTitle && !candUrl && !candDoi && !candMnc && !candRep && !candAct && !candDoc) return [];

    const active = this.listSources({ view: 'active' });
    const matches = [];
    for (const s of active) {
      if (excludeId && s.id === excludeId) continue;
      const sf = s.fields || {};
      const sTitle = norm(sf.caseName || sf.title || sf.titleEnglish || sf.titleOriginal || s.autoTitle || '');
      const sYear = String(sf.year || s.year || '').trim();
      const sUrl = normUrl(sf.url || s.sourceUrl || '');
      const sDoi = extractDoi(sf.url || s.sourceUrl || '');
      const sMnc = (sf.year && sf.court && sf.judgmentNumber) ? norm(`${sf.year} ${sf.court} ${sf.judgmentNumber}`) : '';
      const sRep = (sf.year && sf.reporter && sf.firstPage) ? norm(`${sf.year} ${sf.volume || ''} ${sf.reporter} ${sf.firstPage}`) : '';
      const sAct = (sf.title && sf.year && sf.jurisdiction) ? norm(`${sf.title} ${sf.year} ${sf.jurisdiction}`) : '';
      const sDoc = sf.docNumber ? norm(sf.docNumber) : '';

      let reason = '';
      if (candDoi && sDoi && candDoi === sDoi) reason = `Same DOI (${candDoi})`;
      else if (candMnc && sMnc && candMnc === sMnc) reason = `Same medium neutral citation ([${f.year}] ${f.court} ${f.judgmentNumber})`;
      else if (candRep && sRep && candRep === sRep) reason = `Same law report citation (${f.year} ${f.volume || ''} ${f.reporter} ${f.firstPage})`.replace(/\s+/g, ' ');
      else if (candAct && sAct && candAct === sAct) reason = `Same legislation (${f.title} ${f.year} (${f.jurisdiction}))`;
      else if (candDoc && sDoc && candDoc === sDoc) reason = `Same document number (${f.docNumber})`;
      else if (candUrl && sUrl && candUrl === sUrl && candUrl.length > 12) reason = 'Same URL';
      else if (candTitle && sTitle && candTitle === sTitle && candTitle.length >= 4 && (!candYear || !sYear || candYear === sYear)) {
        reason = candYear ? `Same title and year (${candYear})` : 'Same title';
      }

      if (reason) {
        matches.push({ id: s.id, title: s.title, year: s.year, type: s.type, reason });
      }
    }
    return matches;
  }

  deleteSource(id, permanent = false) {
    if (permanent) {
      const atts = this.db.prepare('SELECT id, filename FROM attachments WHERE source_id = ?').all(id);
      for (const a of atts) this._deleteAttachmentFile(a.id, a.filename);
      const res = this.db.prepare('DELETE FROM sources WHERE id = ?').run(id);
      return res.changes > 0;
    }
    const res = this.db.prepare('UPDATE sources SET deleted = 1, updated_at = ? WHERE id = ?').run(nowIso(), id);
    return res.changes > 0;
  }

  restoreSource(id) {
    const res = this.db.prepare('UPDATE sources SET deleted = 0, updated_at = ? WHERE id = ?').run(nowIso(), id);
    return res.changes > 0;
  }

  /* -------- PDF / File Attachments -------- */
  attachmentPath(attId, filename) {
    if (!this.filesDir) return null;
    const safeName = path.basename(String(filename || 'document.pdf')).replace(/[^a-zA-Z0-9._ -]/g, '_');
    return path.join(this.filesDir, attId, safeName);
  }

  _deleteAttachmentFile(attId, filename) {
    const p = this.attachmentPath(attId, filename);
    if (p) fs.rmSync(path.dirname(p), { recursive: true, force: true });
  }

  addAttachment(sourceId, { filename, contentType = 'application/pdf', buffer, textContent = '' }) {
    if (!this.getSource(sourceId)) throw new Error('Source not found');
    const id = newId();
    const safeName = path.basename(String(filename || 'document.pdf')).replace(/[^a-zA-Z0-9._ -]/g, '_');
    const diskPath = this.attachmentPath(id, safeName);
    if (diskPath && Buffer.isBuffer(buffer)) {
      fs.mkdirSync(path.dirname(diskPath), { recursive: true });
      fs.writeFileSync(diskPath, buffer);
    }
    this.db.prepare(`
      INSERT INTO attachments (id, source_id, filename, content_type, size, text_content, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, sourceId, safeName, contentType, buffer ? buffer.length : 0, String(textContent || ''), nowIso());
    this.db.prepare('UPDATE sources SET updated_at = ? WHERE id = ?').run(nowIso(), sourceId);
    return this.getAttachment(id);
  }

  getAttachment(id) {
    const row = this.db.prepare(`
      SELECT a.id, a.source_id AS sourceId, a.filename, a.content_type AS contentType, a.size, a.created_at AS createdAt,
             s.title AS sourceTitle, s.type AS sourceType, s.year AS sourceYear
      FROM attachments a
      INNER JOIN sources s ON s.id = a.source_id
      WHERE a.id = ?
    `).get(id);
    if (!row) return null;
    return { ...row, filePath: this.attachmentPath(row.id, row.filename) };
  }

  listAllAttachments() {
    return this.db.prepare(`
      SELECT a.id, a.source_id AS sourceId, a.filename, a.content_type AS contentType, a.size, a.created_at AS createdAt,
             s.title AS sourceTitle, s.type AS sourceType, s.year AS sourceYear, s.creator AS sourceCreator
      FROM attachments a
      INNER JOIN sources s ON s.id = a.source_id
      WHERE s.deleted = 0
      ORDER BY a.created_at DESC
    `).all();
  }

  deleteAttachment(id) {
    const att = this.getAttachment(id);
    if (!att) return false;
    this._deleteAttachmentFile(att.id, att.filename);
    return this.db.prepare('DELETE FROM attachments WHERE id = ?').run(id).changes > 0;
  }

  /* -------- Linked Sources -------- */
  linkSources(sourceId, targetId, relation = 'related') {
    if (!sourceId || !targetId || sourceId === targetId) return false;
    this.db.prepare('INSERT OR REPLACE INTO source_links (source_id, target_id, relation) VALUES (?, ?, ?)').run(sourceId, targetId, String(relation || 'related'));
    this.db.prepare('INSERT OR REPLACE INTO source_links (source_id, target_id, relation) VALUES (?, ?, ?)').run(targetId, sourceId, String(relation || 'related'));
    return true;
  }

  unlinkSources(sourceId, targetId) {
    this.db.prepare('DELETE FROM source_links WHERE (source_id = ? AND target_id = ?) OR (source_id = ? AND target_id = ?)').run(sourceId, targetId, targetId, sourceId);
    return true;
  }

  listTags() {
    const counts = new Map();
    for (const r of this.db.prepare('SELECT tags FROM sources WHERE deleted = 0').all()) {
      for (const t of JSON.parse(r.tags || '[]')) {
        const clean = String(t).trim();
        if (clean) counts.set(clean, (counts.get(clean) || 0) + 1);
      }
    }
    return [...counts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name));
  }

  counts() {
    const active = this.db.prepare('SELECT COUNT(*) AS n FROM sources WHERE deleted = 0').get().n;
    const unfiled = this.db.prepare('SELECT COUNT(*) AS n FROM sources s WHERE s.deleted = 0 AND NOT EXISTS (SELECT 1 FROM source_collections sc WHERE sc.source_id = s.id)').get().n;
    const trash = this.db.prepare('SELECT COUNT(*) AS n FROM sources WHERE deleted = 1').get().n;
    const pdfs = this.db.prepare('SELECT COUNT(*) AS n FROM attachments a INNER JOIN sources s ON s.id = a.source_id WHERE s.deleted = 0').get().n;
    return { active, unfiled, trash, pdfs };
  }

  _setSourceCollections(sourceId, collectionIds) {
    this.db.prepare('DELETE FROM source_collections WHERE source_id = ?').run(sourceId);
    const ins = this.db.prepare('INSERT OR IGNORE INTO source_collections (source_id, collection_id) VALUES (?, ?)');
    for (const cid of collectionIds) {
      if (cid) ins.run(sourceId, cid);
    }
  }

  /* -------- Collections -------- */
  listCollections() {
    return this.db.prepare(`
      SELECT c.id, c.name, c.created_at AS createdAt, COUNT(s.id) AS count
      FROM collections c
      LEFT JOIN source_collections sc ON sc.collection_id = c.id
      LEFT JOIN sources s ON s.id = sc.source_id AND s.deleted = 0
      GROUP BY c.id
      ORDER BY c.name COLLATE NOCASE ASC
    `).all();
  }

  createCollection(name) {
    const id = newId();
    const clean = String(name || '').trim();
    if (!clean) throw new Error('Collection name is required.');
    this.db.prepare('INSERT INTO collections (id, name, created_at) VALUES (?, ?, ?)').run(id, clean, nowIso());
    return { id, name: clean, count: 0 };
  }

  deleteCollection(id) {
    return this.db.prepare('DELETE FROM collections WHERE id = ?').run(id).changes > 0;
  }

  /* -------- Saved Essays (multi-essay + collection scoping) -------- */
  _ensureEssayCollectionCol() {
    if (this._checkedEssayCol) return;
    const cols = this.db.prepare("PRAGMA table_info('essays')").all().map((r) => r.name);
    if (!cols.includes('collection_id')) {
      this.db.exec("ALTER TABLE essays ADD COLUMN collection_id TEXT NOT NULL DEFAULT ''");
    }
    this._checkedEssayCol = true;
  }

  listEssays() {
    this._ensureEssayCollectionCol();
    const rows = this.db.prepare('SELECT id, title, collection_id, footnotes, updated_at FROM essays ORDER BY updated_at DESC').all();
    if (!rows.length) {
      const def = this.saveEssay('default', { title: 'My Law Essay', collectionId: '', footnotes: [] });
      return [{ id: def.id, title: def.title, collectionId: def.collectionId, footnoteCount: 0, updatedAt: def.updatedAt }];
    }
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      collectionId: r.collection_id || '',
      footnoteCount: JSON.parse(r.footnotes || '[]').length,
      updatedAt: r.updated_at
    }));
  }

  getEssay(id = 'default') {
    this._ensureEssayCollectionCol();
    const row = this.db.prepare('SELECT * FROM essays WHERE id = ?').get(id);
    if (!row) return { id, title: 'My Law Essay', collectionId: '', footnotes: [] };
    return {
      id: row.id,
      title: row.title,
      collectionId: row.collection_id || '',
      footnotes: JSON.parse(row.footnotes || '[]'),
      updatedAt: row.updated_at
    };
  }

  createEssay({ title = 'Untitled Essay', collectionId = '', footnotes = [] } = {}) {
    return this.saveEssay(newId(), { title: String(title || 'Untitled Essay').trim() || 'Untitled Essay', collectionId, footnotes });
  }

  saveEssay(id = 'default', { title = 'My Law Essay', collectionId = '', footnotes = [] } = {}) {
    this._ensureEssayCollectionCol();
    const now = nowIso();
    this.db.prepare(`
      INSERT INTO essays (id, title, collection_id, footnotes, updated_at) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET title = excluded.title, collection_id = excluded.collection_id, footnotes = excluded.footnotes, updated_at = excluded.updated_at
    `).run(id, title, String(collectionId || ''), JSON.stringify(footnotes), now);
    return this.getEssay(id);
  }

  deleteEssay(id) {
    this._ensureEssayCollectionCol();
    return this.db.prepare('DELETE FROM essays WHERE id = ?').run(id).changes > 0;
  }

  /* -------- Starter Library Seed (only when DB is brand new & empty) -------- */
  seedIfEmpty() {
    const count = this.db.prepare('SELECT COUNT(*) AS n FROM sources').get().n;
    if (count > 0) return false;

    const colConst = this.createCollection('Constitutional Law');
    const colProp = this.createCollection('Property & Equity');

    const s1 = this.createSource({
      type: 'case-reported-round',
      fields: {
        caseName: 'Mabo v Queensland [No 2]',
        year: '1992',
        volume: '175',
        reporter: 'CLR',
        firstPage: '1',
        court: 'High Court of Australia',
        shortTitle: 'Mabo [No 2]'
      },
      creators: [],
      tags: ['native title', 'high court'],
      collections: [colConst.id, colProp.id]
    });

    const s2 = this.createSource({
      type: 'case-mnc',
      fields: {
        caseName: 'Re Culleton [No 2]',
        year: '2017',
        court: 'HCA',
        judgmentNumber: '4',
        shortTitle: 'Re Culleton [No 2]'
      },
      creators: [],
      tags: ['s 44', 'high court'],
      collections: [colConst.id]
    });

    const s3 = this.createSource({
      type: 'act',
      fields: {
        title: 'Income Tax Assessment Act',
        year: '1997',
        jurisdiction: 'Cth',
        shortTitle: 'ITAA 1997'
      },
      creators: [],
      tags: ['tax', 'statute'],
      collections: [colConst.id]
    });

    const s4 = this.createSource({
      type: 'book',
      fields: {
        title: 'Australian Constitutional Law and Theory',
        edition: '7',
        publisher: 'Federation Press',
        year: '2018'
      },
      creators: [
        { role: 'author', first: 'George', last: 'Williams' },
        { role: 'author', first: 'Sean', last: 'Brennan' },
        { role: 'author', first: 'Andrew', last: 'Lynch' }
      ],
      tags: ['textbook'],
      collections: [colConst.id]
    });

    const s5 = this.createSource({
      type: 'journal-article',
      fields: {
        title: 'The High Court and the Constitution',
        year: '2018',
        volume: '41',
        issue: '2',
        journal: 'Melbourne University Law Review',
        firstPage: '123'
      },
      creators: [{ role: 'author', first: 'Cheryl', last: 'Saunders' }],
      tags: ['article', 'mulr'],
      collections: [colConst.id]
    });

    const s6 = this.createSource({
      type: 'treaty',
      fields: {
        title: 'Rome Statute of the International Criminal Court',
        dateOpened: '17 July 1998',
        treatySeries: '2187 UNTS 90',
        dateInForce: '1 July 2002',
        shortTitle: 'Rome Statute'
      },
      creators: [],
      tags: ['international'],
      collections: []
    });

    this.saveEssay('default', {
      title: 'Sample Constitutional Law Essay',
      footnotes: [
        { id: 'fn-1', items: [{ sourceId: s1.id, pinpoint: '42', judge: 'Brennan J' }] },
        { id: 'fn-2', items: [{ sourceId: s1.id, pinpoint: '58' }] },
        { id: 'fn-3', items: [{ sourceId: s4.id, pinpoint: '112' }, { sourceId: s5.id, pinpoint: '130' }] },
        { id: 'fn-4', items: [{ sourceId: s1.id, pinpoint: '63' }] },
        { id: 'fn-5', items: [{ sourceId: s3.id, pinpoint: 's 20-110(1)(a)' }] },
        { id: 'fn-6', items: [{ sourceId: s6.id, pinpoint: 'art 5' }] }
      ]
    });

    return true;
  }

  close() {
    this.db.close();
  }
}
