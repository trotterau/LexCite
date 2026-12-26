/**
 * LexCite Microsoft Word Office.js Taskpane (WordApi 1.5+)
 *
 * Architecture:
 *  - Each inserted footnote body is wrapped in a hidden-appearance Word ContentControl
 *    carrying tag: `lexcite-fn:<base64-utf8-json>` with `{ items: [{ sourceId, pinpoint, judge, prefix, suffix }] }`.
 *  - "Refresh All Footnotes" scans `context.document.body.footnotes` in exact document order,
 *    preserving manual non-LexCite footnotes as opaque barriers (so manual footnotes never
 *    break `(n X)` numbering or falsely trigger `Ibid`), runs the 100% deterministic
 *    `formatDocument()` engine, and rewrites each LexCite footnote with exact Word HTML italics.
 *  - "Insert / Update Bib (A–E)" generates the AGLC4 r 1.13 Section A–E bibliography for all
 *    LexCite sources cited in the document inside a tagged `lexcite-bibliography` ContentControl.
 */

import { renderSourcePreview } from '/engine/formatter.mjs';
import { formatDocument } from '/engine/document.mjs';
import { caseNameInText } from '/engine/rules.mjs';

const FN_TAG_PREFIX = 'lexcite-fn:';
const BIB_TAG = 'lexcite-bibliography';

const state = {
  inWord: false,
  mode: 'library', // 'library' | 'docfns'
  sources: [],
  collections: [],
  selectedId: null,
  basket: [],
  basketCollapsed: false,
  density: 'standard',
  dockSize: null,
  dockWidth: null,
  basketHeight: null,
  docFootnotes: [], // [{ index, noteNumber, isLexCite, items, html, text, paraText }]
  editingFnIndex: null,
  editingItems: [],
  deleteConfirmArmed: false,
  docEditorSize: null
};

const WIDE_BREAKPOINT = 580;

function isWideLayout() {
  return window.innerWidth >= WIDE_BREAKPOINT;
}

function loadLayoutPrefs() {
  try {
    const d = localStorage.getItem('lexcite.tp.density');
    if (d === 'compact' || d === 'standard' || d === 'roomy') state.density = d;
    const dh = Number(localStorage.getItem('lexcite.tp.dockHeight'));
    if (Number.isFinite(dh) && dh >= 100) state.dockSize = dh;
    const dw = Number(localStorage.getItem('lexcite.tp.dockWidth'));
    if (Number.isFinite(dw) && dw >= 245) state.dockWidth = dw;
    const bh = Number(localStorage.getItem('lexcite.tp.basketHeight'));
    if (Number.isFinite(bh) && bh >= 64) state.basketHeight = bh;
  } catch {}
}

function applyDensity(density) {
  state.density = density;
  document.body.dataset.density = density;
  document.querySelectorAll('.tp-density-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.density === density);
  });
  try { localStorage.setItem('lexcite.tp.density', density); } catch {}
}

function syncDockLayout() {
  const hasCite = Boolean(state.selectedId && currentSource());
  const hasBasket = state.basket.length > 0;
  const hasDock = hasCite || hasBasket;

  const dock = $('composerDock');
  const mainSplit = $('splitLibraryCite');
  const innerSplit = $('splitCiteBasket');
  const citePane = $('citeControls');
  const basketPane = $('basketCard');
  const workspace = $('tpWorkspace');

  citePane.classList.toggle('hidden', !hasCite);
  basketPane.classList.toggle('hidden', !hasBasket);
  basketPane.classList.toggle('collapsed', state.basketCollapsed);
  $('btnToggleBasket')?.setAttribute('aria-expanded', String(!state.basketCollapsed));
  dock.classList.toggle('hidden', !hasDock);
  mainSplit.classList.toggle('hidden', !hasDock);
  innerSplit.classList.toggle('hidden', !(hasCite && hasBasket && !state.basketCollapsed));

  if (!hasDock) {
    dock.style.height = '';
    dock.style.width = '';
    return;
  }

  const wide = isWideLayout();
  if (wide) {
    dock.style.height = '';
    dock.classList.remove('is-auto');
    if (state.dockWidth) {
      const maxW = Math.max(260, (workspace?.clientWidth || 640) - 220);
      dock.style.width = `${Math.min(Math.max(245, state.dockWidth), maxW)}px`;
    } else {
      dock.style.width = '';
    }
  } else {
    dock.style.width = '';
    const wsH = workspace?.clientHeight || window.innerHeight - 90;
    const maxDockH = Math.max(120, wsH - 125);
    if (!hasCite && hasBasket && state.basketCollapsed) {
      dock.classList.add('is-auto');
      dock.style.height = '';
    } else if (state.dockSize) {
      dock.classList.remove('is-auto');
      dock.style.height = `${Math.min(Math.max(115, state.dockSize), maxDockH)}px`;
    } else {
      // Smart default: guarantee the Library keeps comfortable breathing room
      dock.classList.remove('is-auto');
      const target = hasCite && hasBasket
        ? Math.round(wsH * 0.54)
        : (hasCite ? Math.min(255, Math.round(wsH * 0.48)) : Math.min(148, Math.round(wsH * 0.32)));
      dock.style.height = `${Math.min(Math.max(110, target), maxDockH)}px`;
    }
  }

  // Size basket pane safely so it never crushes the cite composer
  if (!hasBasket) {
    basketPane.style.height = '';
  } else if (state.basketCollapsed) {
    basketPane.style.height = '';
  } else if (!hasCite) {
    basketPane.style.height = '100%';
  } else {
    const dockH = dock.clientHeight || 260;
    const maxBasketH = Math.max(76, dockH - 120);
    const desired = state.basketHeight || Math.min(118, Math.round(dockH * 0.36));
    basketPane.style.height = `${Math.min(Math.max(68, desired), maxBasketH)}px`;
  }
}

function initSplitters() {
  const mainSplit = $('splitLibraryCite');
  const innerSplit = $('splitCiteBasket');
  const dock = $('composerDock');
  const basketPane = $('basketCard');
  const workspace = $('tpWorkspace');

  if (mainSplit) {
    mainSplit.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      mainSplit.setPointerCapture(e.pointerId);
      mainSplit.classList.add('dragging');
      const wide = isWideLayout();
      const startX = e.clientX;
      const startY = e.clientY;
      const startW = dock.getBoundingClientRect().width;
      const startH = dock.getBoundingClientRect().height;

      const onMove = (ev) => {
        if (wide) {
          const maxW = Math.max(260, workspace.clientWidth - 210);
          const nextW = Math.min(Math.max(245, Math.round(startW - (ev.clientX - startX))), maxW);
          state.dockWidth = nextW;
          dock.style.width = `${nextW}px`;
        } else {
          const maxH = Math.max(120, workspace.clientHeight - 110);
          const nextH = Math.min(Math.max(110, Math.round(startH - (ev.clientY - startY))), maxH);
          state.dockSize = nextH;
          dock.style.height = `${nextH}px`;
        }
      };
      const onUp = (ev) => {
        mainSplit.classList.remove('dragging');
        try { mainSplit.releasePointerCapture(ev.pointerId); } catch {}
        mainSplit.removeEventListener('pointermove', onMove);
        mainSplit.removeEventListener('pointerup', onUp);
        mainSplit.removeEventListener('pointercancel', onUp);
        try {
          if (wide && state.dockWidth) localStorage.setItem('lexcite.tp.dockWidth', String(state.dockWidth));
          if (!wide && state.dockSize) localStorage.setItem('lexcite.tp.dockHeight', String(state.dockSize));
        } catch {}
        syncDockLayout();
      };
      mainSplit.addEventListener('pointermove', onMove);
      mainSplit.addEventListener('pointerup', onUp);
      mainSplit.addEventListener('pointercancel', onUp);
    });
    mainSplit.addEventListener('dblclick', () => {
      if (isWideLayout()) {
        state.dockWidth = null;
        try { localStorage.removeItem('lexcite.tp.dockWidth'); } catch {}
      } else {
        state.dockSize = null;
        try { localStorage.removeItem('lexcite.tp.dockHeight'); } catch {}
      }
      syncDockLayout();
    });
  }

  if (innerSplit) {
    innerSplit.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      innerSplit.setPointerCapture(e.pointerId);
      innerSplit.classList.add('dragging');
      const startY = e.clientY;
      const startH = basketPane.getBoundingClientRect().height;

      const onMove = (ev) => {
        const maxH = Math.max(76, dock.clientHeight - 115);
        const nextH = Math.min(Math.max(68, Math.round(startH - (ev.clientY - startY))), maxH);
        state.basketHeight = nextH;
        basketPane.style.height = `${nextH}px`;
      };
      const onUp = (ev) => {
        innerSplit.classList.remove('dragging');
        try { innerSplit.releasePointerCapture(ev.pointerId); } catch {}
        innerSplit.removeEventListener('pointermove', onMove);
        innerSplit.removeEventListener('pointerup', onUp);
        innerSplit.removeEventListener('pointercancel', onUp);
        try {
          if (state.basketHeight) localStorage.setItem('lexcite.tp.basketHeight', String(state.basketHeight));
        } catch {}
      };
      innerSplit.addEventListener('pointermove', onMove);
      innerSplit.addEventListener('pointerup', onUp);
      innerSplit.addEventListener('pointercancel', onUp);
    });
    innerSplit.addEventListener('dblclick', () => {
      state.basketHeight = null;
      try { localStorage.removeItem('lexcite.tp.basketHeight'); } catch {}
      syncDockLayout();
    });
  }

  window.addEventListener('resize', () => {
    syncDockLayout();
    syncDocFnLayout();
  });

  // Splitter inside Edit Footnotes view
  const docSplit = $('splitDocFnEditor');
  const docEditor = $('docFnEditorPane');
  const docWs = $('docFnsWorkspace');
  if (docSplit && docEditor && docWs) {
    docSplit.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      docSplit.setPointerCapture(e.pointerId);
      docSplit.classList.add('dragging');
      const wide = isWideLayout();
      const startX = e.clientX;
      const startY = e.clientY;
      const startW = docEditor.getBoundingClientRect().width;
      const startH = docEditor.getBoundingClientRect().height;
      const onMove = (ev) => {
        if (wide) {
          const maxW = Math.max(260, docWs.clientWidth - 200);
          const nextW = Math.min(Math.max(250, Math.round(startW - (ev.clientX - startX))), maxW);
          state.dockWidth = nextW;
          docEditor.style.width = `${nextW}px`;
        } else {
          const maxH = Math.max(150, docWs.clientHeight - 105);
          const nextH = Math.min(Math.max(140, Math.round(startH - (ev.clientY - startY))), maxH);
          state.docEditorSize = nextH;
          docEditor.style.height = `${nextH}px`;
        }
      };
      const onUp = (ev) => {
        docSplit.classList.remove('dragging');
        try { docSplit.releasePointerCapture(ev.pointerId); } catch {}
        docSplit.removeEventListener('pointermove', onMove);
        docSplit.removeEventListener('pointerup', onUp);
        docSplit.removeEventListener('pointercancel', onUp);
      };
      docSplit.addEventListener('pointermove', onMove);
      docSplit.addEventListener('pointerup', onUp);
      docSplit.addEventListener('pointercancel', onUp);
    });
    docSplit.addEventListener('dblclick', () => {
      state.docEditorSize = null;
      syncDocFnLayout();
    });
  }
}

const $ = (id) => document.getElementById(id);

function setStatus(msg) {
  $('tpStatus').textContent = msg;
}

function encodePayload(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return FN_TAG_PREFIX + btoa(bin);
}

function decodePayload(tag) {
  if (!tag || !tag.startsWith(FN_TAG_PREFIX)) return null;
  try {
    const bin = atob(tag.slice(FN_TAG_PREFIX.length));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

async function api(path, opts = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

/* ---------------- Library Loading & UI ---------------- */
async function loadLibrary() {
  const [sRes, cRes] = await Promise.all([api('/api/sources'), api('/api/collections')]);
  state.sources = sRes.sources;
  state.collections = cRes.collections;

  const colSel = $('tpCollection');
  const prev = colSel.value;
  colSel.innerHTML = '<option value="">All collections</option>';
  for (const c of state.collections) {
    const o = document.createElement('option');
    o.value = c.id;
    o.textContent = c.name;
    colSel.appendChild(o);
  }
  colSel.value = prev;

  const citeSrcSel = $('tpCitingSource');
  if (citeSrcSel) {
    const prevCite = citeSrcSel.value;
    citeSrcSel.innerHTML = '<option value="">Pick target source…</option>';
    for (const s of state.sources) {
      const o = document.createElement('option');
      o.value = s.id;
      o.textContent = s.title || '(Untitled)';
      citeSrcSel.appendChild(o);
    }
    citeSrcSel.value = prevCite;
  }
  renderList();
}

function renderList() {
  const q = $('tpSearch').value.toLowerCase().trim();
  const cid = $('tpCollection').value;
  const rows = state.sources.filter((s) => {
    if (cid && !(s.collections || []).includes(cid)) return false;
    if (q) {
      const hay = `${s.title} ${s.creator} ${s.year} ${s.type} ${(s.tags || []).join(' ')}`.toLowerCase();
      if (!q.split(/\s+/).every((w) => hay.includes(w))) return false;
    }
    return true;
  });

  const host = $('tpSourceList');
  host.innerHTML = '';
  for (const s of rows) {
    const div = document.createElement('div');
    div.className = 'tp-row' + (s.id === state.selectedId ? ' active' : '');
    div.innerHTML = `
      <div class="tp-row-title">${escapeHtml(s.title || '(Untitled)')}</div>
      <div class="tp-row-meta">${escapeHtml([s.creator, s.year, s.type].filter(Boolean).join(' · '))}</div>`;
    div.onclick = () => selectSource(s.id);
    host.appendChild(div);
  }
}

function currentSource() {
  return state.sources.find((s) => s.id === state.selectedId) || null;
}

function selectSource(id) {
  state.selectedId = id;
  renderList();
  const src = currentSource();
  syncDockLayout();
  if (!src) return;
  $('selectedTitle').textContent = src.title;
  updatePreview();
}

function currentCiteItem() {
  const src = currentSource();
  if (!src) return null;
  const mode = $('tpCaseNameMode')?.value || 'auto';
  const item = {
    sourceId: src.id,
    pinpoint: $('tpPinpoint').value.trim(),
    judge: $('tpJudge').value.trim(),
    prefix: ($('tpPrefix')?.value || '').trim(),
    suffix: ($('tpSuffix')?.value || '').trim(),
    quoteClause: ($('tpQuoteClause')?.value || '').trim(),
    legislativeStatus: ($('tpLegStatus')?.value || '').trim(),
    caseNameMode: mode,
    omitCaseName: mode === 'omit'
  };
  const rel = $('tpCitingRel')?.value || '';
  const targetId = $('tpCitingSource')?.value || '';
  if (rel && targetId) {
    item.citing = {
      relation: rel,
      sourceId: targetId,
      pinpoint: ($('tpCitingPinpoint')?.value || '').trim()
    };
  }
  return item;
}

function updateMiscBadge(item) {
  const badge = $('tpMiscBadge');
  if (!badge || !item) return;
  let count = 0;
  if (item.prefix) count++;
  if (item.suffix) count++;
  if (item.quoteClause) count++;
  if (item.caseNameMode && item.caseNameMode !== 'auto') count++;
  if (item.legislativeStatus) count++;
  if (item.citing) count++;
  badge.textContent = String(count);
  badge.classList.toggle('hidden', count === 0);
}

function updatePreview() {
  const src = currentSource();
  if (!src) return;
  const item = currentCiteItem();
  updateMiscBadge(item);
  if (item?.citing || item?.prefix || item?.suffix || item?.legislativeStatus) {
    const res = formatDocument([{ id: 'p', items: [item] }], state.sources);
    $('tpPreview').innerHTML = res.footnotes[0]?.html || '';
    return;
  }
  const p = renderSourcePreview(src, {
    pinpoint: item.pinpoint,
    judge: item.judge,
    quoteClause: item.quoteClause,
    omitCaseName: item.omitCaseName
  });
  $('tpPreview').innerHTML = p.first.html;
}

function renderBasket() {
  $('basketCount').textContent = String(state.basket.length);
  const host = $('basketList');
  host.innerHTML = '';
  state.basket.forEach((it, idx) => {
    const src = state.sources.find((s) => s.id === it.sourceId);
    const row = document.createElement('div');
    row.className = 'tp-basket-item';
    row.innerHTML = `<span>${escapeHtml(src?.title || it.sourceId)} ${it.pinpoint ? `(${escapeHtml(it.pinpoint)})` : ''}</span>`;
    const rm = document.createElement('button');
    rm.className = 'tp-link';
    rm.textContent = '×';
    rm.title = 'Remove from basket';
    rm.onclick = () => { state.basket.splice(idx, 1); renderBasket(); };
    row.appendChild(rm);
    host.appendChild(row);
  });
  if (state.basket.length === 0) state.basketCollapsed = false;
  syncDockLayout();
}

/* ---------------- Microsoft Word Integration (WordApi 1.5+) ---------------- */

async function insertFootnoteItems(items) {
  if (!items || !items.length) return;
  if (!state.inWord) {
    // Browser preview fallback: copy formatted citation to clipboard
    const res = formatDocument([{ id: 'preview', items }], state.sources);
    const fn = res.footnotes[0];
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': new Blob([fn.html], { type: 'text/html' }),
          'text/plain': new Blob([fn.text], { type: 'text/plain' })
        })
      ]);
      setStatus('Copied footnote (open inside Word to insert directly).');
    } catch {
      setStatus(fn.text);
    }
    return;
  }

  try {
    setStatus('Inserting footnote…');
    const resolvedItems = items.map((it) => ({ ...it }));
    let autoOmittedCount = 0;

    await window.Word.run(async (context) => {
      const range = context.document.getSelection();

      // AGLC4 r 2.1.1: Auto-detect whether the case name is already written in the current Word paragraph!
      let paraText = '';
      try {
        const para = range.paragraphs.getFirst();
        para.load('text');
        await context.sync();
        paraText = para.text || '';
      } catch {
        // Fallback safely if cursor is in a non-paragraph context
      }

      if (paraText) {
        for (const it of resolvedItems) {
          const mode = it.caseNameMode || 'auto';
          if (mode === 'auto') {
            const src = state.sources.find((s) => s.id === it.sourceId);
            if (src?.fields?.caseName && caseNameInText(src.fields.caseName, paraText)) {
              it.omitCaseName = true;
              autoOmittedCount++;
            } else {
              it.omitCaseName = false;
            }
          }
        }
      }

      const tag = encodePayload({ items: resolvedItems });
      const note = range.insertFootnote('');
      const cc = note.body.insertContentControl();
      cc.tag = tag;
      cc.title = 'LexCite AGLC4';
      cc.appearance = window.Word.ContentControlAppearance.hidden;
      await context.sync();
    });

    // Clear pinpoint/prefix after insertion and refresh entire document deterministically
    $('tpPinpoint').value = '';
    $('tpJudge').value = '';
    if ($('tpPrefix')) $('tpPrefix').value = '';
    if ($('tpSuffix')) $('tpSuffix').value = '';
    if ($('tpQuoteClause')) $('tpQuoteClause').value = '';
    if ($('tpLegStatus')) $('tpLegStatus').value = '';
    if ($('tpCaseNameMode')) $('tpCaseNameMode').value = 'auto';
    if ($('tpCitingRel')) {
      $('tpCitingRel').value = '';
      $('tpCitingSource')?.classList.add('hidden');
      $('tpCitingPinpoint')?.classList.add('hidden');
      if ($('tpCitingPinpoint')) $('tpCitingPinpoint').value = '';
    }
    updatePreview();
    state.basket = [];
    renderBasket();
    await refreshAllFootnotes();
    if (autoOmittedCount > 0) {
      setStatus('Inserted footnote (auto-omitted case name already in sentence per r 2.1.15).');
    }
  } catch (err) {
    console.error(err);
    setStatus('Word error: ' + (err.message || err));
  }
}

/**
 * Deterministically recompute every LexCite footnote in the active Word document
 * (exact Ibid, (n X), short titles, and same-author disambiguation) and return the
 * formatted document result (including Section A–E bibliography).
 */
async function refreshAllFootnotes() {
  if (!state.inWord) {
    setStatus('Open inside Microsoft Word to refresh document footnotes.');
    return null;
  }

  setStatus('Syncing all footnotes…');
  await loadLibrary();

  let docResult = null;
  await window.Word.run(async (context) => {
    const footnotes = context.document.body.footnotes;
    footnotes.load('items');
    await context.sync();

    const controlsByFn = [];
    for (const fn of footnotes.items) {
      const ccs = fn.body.contentControls;
      ccs.load('items/tag');
      controlsByFn.push({ fn, ccs });
    }
    await context.sync();

    // Build ordered footnote sequence (manual footnotes act as opaque barriers preserving exact note numbers!)
    const sequence = [];
    const lexciteTargets = [];

    // Best-effort check of each footnote's body paragraph so "Refresh All Footnotes" also honours r 2.1.1 auto-omit!
    const refParas = [];
    for (let i = 0; i < controlsByFn.length; i++) {
      let para = null;
      try {
        para = controlsByFn[i].fn.reference.paragraphs.getFirst();
        para.load('text');
      } catch {
        para = null;
      }
      refParas.push(para);
    }
    try { await context.sync(); } catch { /* ignore if Word build lacks fn.reference */ }

    for (let i = 0; i < controlsByFn.length; i++) {
      const { ccs } = controlsByFn[i];
      const match = ccs.items.find((cc) => cc.tag && cc.tag.startsWith(FN_TAG_PREFIX));
      if (match) {
        const payload = decodePayload(match.tag);
        const paraText = refParas[i]?.text || '';
        const items = (payload?.items || []).map((it) => {
          const copy = { ...it };
          if (paraText && copy.caseNameMode !== 'include' && copy.caseNameMode !== 'omit') {
            const src = state.sources.find((s) => s.id === copy.sourceId);
            if (src?.fields?.caseName && caseNameInText(src.fields.caseName, paraText)) {
              copy.omitCaseName = true;
            } else if (copy.caseNameMode === 'auto') {
              copy.omitCaseName = false;
            }
          }
          return copy;
        });
        sequence.push({ id: `word-fn-${i + 1}`, items });
        lexciteTargets.push({ index: i, cc: match });
      } else {
        // Manual student footnote: keeps exact 1-based Word numbering and blocks Ibid on the next note
        sequence.push({ id: `manual-fn-${i + 1}`, items: [] });
      }
    }

    docResult = formatDocument(sequence, state.sources, { shortTitleOnlyWhenRepeated: true });

    for (const target of lexciteTargets) {
      const rendered = docResult.footnotes[target.index];
      if (!rendered) continue;
      target.cc.insertHtml(rendered.wordHtml, window.Word.InsertLocation.replace);
    }

    await context.sync();
    updateDocFootnotesFromScan(sequence, docResult, refParas);
    setStatus(`Synced ${lexciteTargets.length} AGLC4 footnote(s) (${footnotes.items.length} total).`);
  });

  return docResult;
}

/* ---------------- Edit Existing Footnotes in Word ---------------- */

function updateDocFnBadge() {
  const badge = $('docFnCount');
  if (!badge) return;
  const count = state.docFootnotes.filter((f) => f.isLexCite).length;
  badge.textContent = String(count);
  badge.classList.toggle('hidden', count === 0);
}

function updateDocFootnotesFromScan(sequence, docResult, refParas = []) {
  state.docFootnotes = sequence.map((seq, idx) => {
    const isLexCite = !seq.id.startsWith('manual-fn-');
    const rendered = docResult?.footnotes?.[idx];
    return {
      index: idx,
      noteNumber: idx + 1,
      isLexCite,
      items: (seq.items || []).map((it) => ({ ...it, citing: it.citing ? { ...it.citing } : undefined })),
      html: rendered?.html || '',
      text: rendered?.text || '',
      paraText: refParas[idx]?.text || ''
    };
  });
  updateDocFnBadge();
  if (state.mode === 'docfns') {
    renderDocFootnotesList();
  }
}

function syncDocFnLayout() {
  const editorPane = $('docFnEditorPane');
  const split = $('splitDocFnEditor');
  const ws = $('docFnsWorkspace');
  const hasEditor = state.editingFnIndex !== null;
  editorPane?.classList.toggle('hidden', !hasEditor);
  split?.classList.toggle('hidden', !hasEditor);
  if (!hasEditor || !editorPane || !ws) return;

  if (isWideLayout()) {
    editorPane.style.height = '';
    editorPane.style.width = state.dockWidth ? `${state.dockWidth}px` : '';
  } else {
    editorPane.style.width = '';
    const wsH = ws.clientHeight || window.innerHeight - 115;
    const maxH = Math.max(160, wsH - 105);
    const target = state.docEditorSize || Math.round(wsH * 0.62);
    editorPane.style.height = `${Math.min(Math.max(150, target), maxH)}px`;
  }
}

function switchMode(nextMode) {
  state.mode = nextMode === 'docfns' ? 'docfns' : 'library';
  $('tabModeLibrary')?.classList.toggle('active', state.mode === 'library');
  $('tabModeDocFns')?.classList.toggle('active', state.mode === 'docfns');
  $('tabModeLibrary')?.setAttribute('aria-selected', String(state.mode === 'library'));
  $('tabModeDocFns')?.setAttribute('aria-selected', String(state.mode === 'docfns'));
  $('tpWorkspace')?.classList.toggle('hidden', state.mode !== 'library');
  $('docFnsWorkspace')?.classList.toggle('hidden', state.mode !== 'docfns');

  if (state.mode === 'docfns') {
    scanDocumentFootnotes({ autoJumpCursor: true }).catch((e) => setStatus(e.message));
  } else {
    syncDockLayout();
  }
}

async function scanDocumentFootnotes({ autoJumpCursor = false } = {}) {
  if (!state.inWord) {
    state.docFootnotes = [];
    updateDocFnBadge();
    renderDocFootnotesList();
    return null;
  }

  setStatus('Scanning document footnotes…');
  if (!state.sources.length) await loadLibrary();

  let cursorCcId = null;
  let scannedSequence = [];
  let scannedParas = [];

  await window.Word.run(async (context) => {
    let selCc = null;
    try {
      selCc = context.document.getSelection().parentContentControlOrNullObject;
      selCc.load('isNullObject,id,tag');
    } catch { selCc = null; }

    const footnotes = context.document.body.footnotes;
    footnotes.load('items');
    await context.sync();

    if (selCc && !selCc.isNullObject && selCc.tag && selCc.tag.startsWith(FN_TAG_PREFIX)) {
      cursorCcId = selCc.id;
    }

    const controlsByFn = [];
    const refParas = [];
    for (const fn of footnotes.items) {
      const ccs = fn.body.contentControls;
      ccs.load('items/id,items/tag');
      controlsByFn.push({ fn, ccs });
      let para = null;
      try {
        para = fn.reference.paragraphs.getFirst();
        para.load('text');
      } catch { para = null; }
      refParas.push(para);
    }
    await context.sync();
    scannedParas = refParas;

    let cursorFnIndex = null;
    for (let i = 0; i < controlsByFn.length; i++) {
      const { ccs } = controlsByFn[i];
      const match = ccs.items.find((cc) => cc.tag && cc.tag.startsWith(FN_TAG_PREFIX));
      if (match) {
        if (cursorCcId !== null && match.id === cursorCcId && cursorFnIndex === null) {
          cursorFnIndex = i;
        }
        const payload = decodePayload(match.tag);
        const items = (payload?.items || []).map((it) => ({ ...it }));
        scannedSequence.push({ id: `word-fn-${i + 1}`, items });
      } else {
        scannedSequence.push({ id: `manual-fn-${i + 1}`, items: [] });
      }
    }

    const docResult = formatDocument(scannedSequence, state.sources, { shortTitleOnlyWhenRepeated: true });
    updateDocFootnotesFromScan(scannedSequence, docResult, scannedParas);

    if (autoJumpCursor && cursorFnIndex !== null) {
      openDocFnEditor(cursorFnIndex);
    } else if (state.editingFnIndex !== null) {
      if (!state.docFootnotes[state.editingFnIndex]?.isLexCite) {
        closeDocFnEditor();
      }
    }
  });

  const lexCount = state.docFootnotes.filter((f) => f.isLexCite).length;
  setStatus(`Found ${lexCount} LexCite footnote(s) (${state.docFootnotes.length} total).`);
  return state.docFootnotes;
}

function renderDocFootnotesList() {
  const host = $('docFnList');
  if (!host) return;
  host.innerHTML = '';

  if (!state.inWord) {
    host.innerHTML = '<div class="tp-empty-state">Open LexCite inside Microsoft Word to inspect and edit inserted footnotes.</div>';
    return;
  }
  if (!state.docFootnotes.length) {
    host.innerHTML = '<div class="tp-empty-state">No footnotes in this Word document yet.<br/>Insert one from the <strong>Library</strong> tab, then edit it anytime here.</div>';
    return;
  }

  for (const fn of state.docFootnotes) {
    const row = document.createElement('div');
    row.className = 'tp-docfn-row'
      + (fn.isLexCite ? '' : ' manual')
      + (fn.index === state.editingFnIndex ? ' active' : '');
    if (fn.isLexCite) {
      const countLabel = fn.items.length > 1 ? `${fn.items.length} sources combined` : '';
      row.innerHTML = `
        <span class="tp-docfn-num">${fn.noteNumber}</span>
        <div class="tp-docfn-body">
          <div class="tp-docfn-text">${fn.html || '<em>(Empty citation)</em>'}</div>
          ${countLabel ? `<div class="tp-docfn-meta">${escapeHtml(countLabel)}</div>` : ''}
        </div>`;
      row.onclick = () => openDocFnEditor(fn.index);
    } else {
      row.innerHTML = `
        <span class="tp-docfn-num">${fn.noteNumber}</span>
        <div class="tp-docfn-body">
          <div class="tp-docfn-meta">Manual Word footnote (preserved automatically)</div>
        </div>`;
    }
    host.appendChild(row);
  }
}

function openDocFnEditor(fnIndex) {
  const fn = state.docFootnotes[fnIndex];
  if (!fn || !fn.isLexCite) return;
  state.editingFnIndex = fnIndex;
  state.editingItems = (fn.items || []).map((it) => ({
    ...it,
    citing: it.citing ? { ...it.citing } : undefined
  }));
  state.deleteConfirmArmed = false;
  resetDeleteFnBtn();

  $('editFnTitle').textContent = `Edit Footnote ${fn.noteNumber}`;
  populateEditAddSelect();
  renderDocFootnotesList();
  renderEditFnItems();
  updateEditFnPreview();
  syncDocFnLayout();
}

function closeDocFnEditor() {
  state.editingFnIndex = null;
  state.editingItems = [];
  state.deleteConfirmArmed = false;
  resetDeleteFnBtn();
  renderDocFootnotesList();
  syncDocFnLayout();
}

function resetDeleteFnBtn() {
  const btn = $('btnDeleteDocFn');
  if (!btn) return;
  btn.textContent = 'Delete fn';
  btn.classList.remove('confirming');
}

function populateEditAddSelect() {
  const sel = $('editFnAddSelect');
  if (!sel) return;
  sel.innerHTML = '<option value="">+ Add another source to this footnote…</option>';
  for (const s of state.sources) {
    const o = document.createElement('option');
    o.value = s.id;
    o.textContent = `${s.title || '(Untitled)'}${s.year ? ` (${s.year})` : ''}`;
    sel.appendChild(o);
  }
}

function updateEditFnPreview() {
  const host = $('editFnPreview');
  if (!host || state.editingFnIndex === null) return;
  if (!state.editingItems.length) {
    host.innerHTML = '<em style="color:var(--muted)">No sources left — add one below or click Delete fn.</em>';
    return;
  }
  const simSequence = state.docFootnotes.map((fn, idx) => ({
    id: fn.isLexCite ? `word-fn-${idx + 1}` : `manual-fn-${idx + 1}`,
    items: idx === state.editingFnIndex ? state.editingItems : (fn.isLexCite ? fn.items : [])
  }));
  const res = formatDocument(simSequence, state.sources, { shortTitleOnlyWhenRepeated: true });
  host.innerHTML = res.footnotes[state.editingFnIndex]?.html || '';
}

function countItemMiscOptions(it) {
  let c = 0;
  if (it.prefix) c++;
  if (it.suffix) c++;
  if (it.quoteClause) c++;
  if (it.caseNameMode && it.caseNameMode !== 'auto') c++;
  if (it.legislativeStatus) c++;
  if (it.citing?.relation && it.citing?.sourceId) c++;
  return c;
}

function renderEditFnItems() {
  const host = $('editFnItems');
  if (!host) return;
  host.innerHTML = '';

  const quoteOpts = [
    ['', 'Quotation clause: None (r 1.5.7)'],
    ['(emphasis added)', '(emphasis added)'],
    ['(emphasis in original)', '(emphasis in original)'],
    ['(emphasis altered)', '(emphasis altered)'],
    ['(emphasis omitted)', '(emphasis omitted)'],
    ['(citations omitted)', '(citations omitted)'],
    ['(emphasis added) (citations omitted)', '(emphasis added) (citations omitted)'],
    ['(emphasis in original) (citations omitted)', '(emphasis in original) (citations omitted)']
  ];
  const relGroups = [
    ['Referrals (r 1.3)', ['citing', 'cited in', 'quoting', 'quoted in', 'discussing', 'discussed in']],
    ['Case History (r 2.5)', ['affd', 'revd']],
    ['Legislative History (r 3.8)', ['as amended by', 'later amended by', 'amending', 'as repealed by', 'repealing', 'as inserted by', 'inserting']]
  ];

  state.editingItems.forEach((it, idx) => {
    const card = document.createElement('div');
    card.className = 'tp-edit-card';

    // Header: Source selector + reorder + remove
    const head = document.createElement('div');
    head.className = 'tp-edit-card-head';

    const srcSel = document.createElement('select');
    for (const s of state.sources) {
      const o = document.createElement('option');
      o.value = s.id;
      o.textContent = `${s.title || '(Untitled)'}${s.year ? ` (${s.year})` : ''}`;
      if (s.id === it.sourceId) o.selected = true;
      srcSel.appendChild(o);
    }
    srcSel.onchange = () => { it.sourceId = srcSel.value; updateEditFnPreview(); };
    head.appendChild(srcSel);

    if (state.editingItems.length > 1) {
      const up = document.createElement('button');
      up.type = 'button';
      up.className = 'tp-edit-mini-btn';
      up.textContent = '↑';
      up.title = 'Move earlier in footnote';
      up.disabled = idx === 0;
      up.onclick = () => {
        if (idx === 0) return;
        [state.editingItems[idx - 1], state.editingItems[idx]] = [state.editingItems[idx], state.editingItems[idx - 1]];
        renderEditFnItems();
        updateEditFnPreview();
      };
      const dn = document.createElement('button');
      dn.type = 'button';
      dn.className = 'tp-edit-mini-btn';
      dn.textContent = '↓';
      dn.title = 'Move later in footnote';
      dn.disabled = idx === state.editingItems.length - 1;
      dn.onclick = () => {
        if (idx >= state.editingItems.length - 1) return;
        [state.editingItems[idx], state.editingItems[idx + 1]] = [state.editingItems[idx + 1], state.editingItems[idx]];
        renderEditFnItems();
        updateEditFnPreview();
      };
      head.append(up, dn);
    }

    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'tp-edit-mini-btn danger';
    rm.textContent = '×';
    rm.title = 'Remove this source from footnote';
    rm.onclick = () => {
      state.editingItems.splice(idx, 1);
      renderEditFnItems();
      updateEditFnPreview();
    };
    head.appendChild(rm);
    card.appendChild(head);

    // Pinpoint + Judge
    const grid = document.createElement('div');
    grid.className = 'tp-mini-grid';
    const pinInp = document.createElement('input');
    pinInp.type = 'text';
    pinInp.placeholder = 'Pinpoint (e.g. 42 [18])';
    pinInp.value = it.pinpoint || '';
    pinInp.oninput = () => { it.pinpoint = pinInp.value.trim(); updateEditFnPreview(); };

    const judgeInp = document.createElement('input');
    judgeInp.type = 'text';
    judgeInp.placeholder = 'Judge (e.g. Nettle J)';
    judgeInp.value = it.judge || '';
    judgeInp.oninput = () => { it.judge = judgeInp.value.trim(); updateEditFnPreview(); };
    grid.append(pinInp, judgeInp);
    card.appendChild(grid);

    // Collapsible Options drawer per item
    const miscCount = countItemMiscOptions(it);
    const det = document.createElement('details');
    det.className = 'tp-misc';
    if (miscCount > 0) det.open = true;
    const sum = document.createElement('summary');
    sum.className = 'tp-misc-summary';
    const badge = document.createElement('span');
    badge.className = 'tp-misc-badge' + (miscCount ? '' : ' hidden');
    badge.textContent = String(miscCount);
    const sumLbl = document.createElement('span');
    sumLbl.textContent = 'Options';
    sum.append(sumLbl, badge);
    const refreshBadge = () => {
      const n = countItemMiscOptions(it);
      badge.textContent = String(n);
      badge.classList.toggle('hidden', n === 0);
    };

    const body = document.createElement('div');
    body.className = 'tp-misc-body';

    const affixGrid = document.createElement('div');
    affixGrid.className = 'tp-mini-grid';
    const preInp = document.createElement('input');
    preInp.type = 'text';
    preInp.placeholder = 'Prefix (e.g. See, eg,)';
    preInp.value = it.prefix || '';
    preInp.oninput = () => { it.prefix = preInp.value.trim(); refreshBadge(); updateEditFnPreview(); };
    const sufInp = document.createElement('input');
    sufInp.type = 'text';
    sufInp.placeholder = 'Suffix (optional)';
    sufInp.value = it.suffix || '';
    sufInp.oninput = () => { it.suffix = sufInp.value.trim(); refreshBadge(); updateEditFnPreview(); };
    affixGrid.append(preInp, sufInp);

    const qSel = document.createElement('select');
    qSel.className = 'tp-select';
    for (const [val, lbl] of quoteOpts) {
      const o = document.createElement('option');
      o.value = val;
      o.textContent = lbl;
      if ((it.quoteClause || '') === val) o.selected = true;
      qSel.appendChild(o);
    }
    qSel.onchange = () => { it.quoteClause = qSel.value; refreshBadge(); updateEditFnPreview(); };

    const cnSel = document.createElement('select');
    cnSel.className = 'tp-select';
    const curMode = it.caseNameMode || (it.omitCaseName ? 'omit' : 'auto');
    for (const [val, lbl] of [
      ['auto', 'Case name: Auto-omit if in Word sentence (r 2.1.15)'],
      ['omit', 'Case name: Always omit (already in text)'],
      ['include', 'Case name: Always include in footnote']
    ]) {
      const o = document.createElement('option');
      o.value = val;
      o.textContent = lbl;
      if (curMode === val) o.selected = true;
      cnSel.appendChild(o);
    }
    cnSel.onchange = () => {
      it.caseNameMode = cnSel.value;
      it.omitCaseName = cnSel.value === 'omit';
      refreshBadge();
      updateEditFnPreview();
    };

    const legInp = document.createElement('input');
    legInp.type = 'text';
    legInp.className = 'tp-input-full';
    legInp.placeholder = 'Legislative status (r 3.8, e.g. as enacted)';
    legInp.value = it.legislativeStatus || '';
    legInp.oninput = () => { it.legislativeStatus = legInp.value.trim(); refreshBadge(); updateEditFnPreview(); };

    const relRow = document.createElement('div');
    relRow.className = 'tp-mini-grid';
    const relSel = document.createElement('select');
    relSel.className = 'tp-select-inline';
    const noneOpt = document.createElement('option');
    noneOpt.value = '';
    noneOpt.textContent = 'No secondary ref';
    relSel.appendChild(noneOpt);
    for (const [grpLbl, vals] of relGroups) {
      const og = document.createElement('optgroup');
      og.label = grpLbl;
      for (const v of vals) {
        const o = document.createElement('option');
        o.value = v;
        o.textContent = v;
        if (it.citing?.relation === v) o.selected = true;
        og.appendChild(o);
      }
      relSel.appendChild(og);
    }

    const targetSel = document.createElement('select');
    targetSel.className = 'tp-select-inline' + (it.citing?.relation ? '' : ' hidden');
    const pickOpt = document.createElement('option');
    pickOpt.value = '';
    pickOpt.textContent = 'Pick target source…';
    targetSel.appendChild(pickOpt);
    for (const s of state.sources) {
      const o = document.createElement('option');
      o.value = s.id;
      o.textContent = s.title || '(Untitled)';
      if (it.citing?.sourceId === s.id) o.selected = true;
      targetSel.appendChild(o);
    }

    const targetPin = document.createElement('input');
    targetPin.type = 'text';
    targetPin.className = 'tp-input-full' + (it.citing?.relation ? '' : ' hidden');
    targetPin.placeholder = 'Target source pinpoint (e.g. 532 [1])';
    targetPin.value = it.citing?.pinpoint || '';

    const syncCiting = () => {
      const rel = relSel.value;
      const tid = targetSel.value;
      targetSel.classList.toggle('hidden', !rel);
      targetPin.classList.toggle('hidden', !rel);
      if (rel && tid) {
        it.citing = { relation: rel, sourceId: tid, pinpoint: targetPin.value.trim() };
      } else {
        delete it.citing;
      }
      refreshBadge();
      updateEditFnPreview();
    };
    relSel.onchange = syncCiting;
    targetSel.onchange = syncCiting;
    targetPin.oninput = syncCiting;

    relRow.append(relSel, targetSel);
    body.append(affixGrid, qSel, cnSel, legInp, relRow, targetPin);
    det.append(sum, body);
    card.appendChild(det);
    host.appendChild(card);
  });
}

async function saveEditedFootnote() {
  if (!state.inWord || state.editingFnIndex === null) return;
  if (!state.editingItems.length) {
    setStatus('Add at least one source or click "Delete fn" to remove the footnote.');
    return;
  }

  const targetIdx = state.editingFnIndex;
  const newTag = encodePayload({ items: state.editingItems });

  try {
    setStatus(`Saving Footnote ${targetIdx + 1}…`);
    await window.Word.run(async (context) => {
      const footnotes = context.document.body.footnotes;
      footnotes.load('items');
      await context.sync();

      const fn = footnotes.items[targetIdx];
      if (!fn) throw new Error(`Footnote ${targetIdx + 1} no longer exists in Word.`);

      const ccs = fn.body.contentControls;
      ccs.load('items/tag');
      await context.sync();

      const match = ccs.items.find((cc) => cc.tag && cc.tag.startsWith(FN_TAG_PREFIX));
      if (!match) throw new Error(`Footnote ${targetIdx + 1} is no longer a LexCite footnote.`);

      match.tag = newTag;
      await context.sync();
    });

    await refreshAllFootnotes();
    if (state.docFootnotes[targetIdx]?.isLexCite) {
      openDocFnEditor(targetIdx);
    } else {
      closeDocFnEditor();
    }
    setStatus(`Updated Footnote ${targetIdx + 1} and synced document.`);
  } catch (err) {
    console.error(err);
    setStatus('Save error: ' + (err.message || err));
  }
}

async function deleteEditedFootnote() {
  if (!state.inWord || state.editingFnIndex === null) return;
  const targetIdx = state.editingFnIndex;
  const btn = $('btnDeleteDocFn');
  if (!state.deleteConfirmArmed) {
    state.deleteConfirmArmed = true;
    if (btn) {
      btn.textContent = `Sure? Delete fn ${targetIdx + 1}`;
      btn.classList.add('confirming');
    }
    return;
  }

  try {
    setStatus(`Deleting Footnote ${targetIdx + 1}…`);
    await window.Word.run(async (context) => {
      const footnotes = context.document.body.footnotes;
      footnotes.load('items');
      await context.sync();

      const fn = footnotes.items[targetIdx];
      if (!fn) throw new Error(`Footnote ${targetIdx + 1} no longer exists.`);

      if (typeof fn.delete === 'function') {
        fn.delete();
      } else {
        fn.reference.delete();
      }
      await context.sync();
    });

    closeDocFnEditor();
    await refreshAllFootnotes();
    setStatus(`Deleted Footnote ${targetIdx + 1} and renumbered remaining citations.`);
  } catch (err) {
    console.error(err);
    state.deleteConfirmArmed = false;
    resetDeleteFnBtn();
    setStatus('Delete error: ' + (err.message || err));
  }
}

async function insertOrUpdateBibliography() {
  if (!state.inWord) {
    setStatus('Open inside Microsoft Word to insert Section A–E bibliography.');
    return;
  }

  try {
    const docResult = await refreshAllFootnotes();
    if (!docResult || !docResult.bibliography.sections.length) {
      setStatus('No LexCite citations found in this document yet.');
      return;
    }

    const bibHtml =
      '<p style="font-size:13pt;font-weight:bold;margin-top:16pt;margin-bottom:8pt">Bibliography</p>' +
      docResult.bibliography.wordHtml;

    await window.Word.run(async (context) => {
      const existing = context.document.contentControls.getByTag(BIB_TAG);
      existing.load('items');
      await context.sync();

      if (existing.items.length > 0) {
        existing.items[0].insertHtml(bibHtml, window.Word.InsertLocation.replace);
      } else {
        const endRange = context.document.body.insertParagraph('', window.Word.InsertLocation.end).getRange();
        const cc = endRange.insertContentControl();
        cc.tag = BIB_TAG;
        cc.title = 'LexCite AGLC4 Bibliography';
        cc.appearance = window.Word.ContentControlAppearance.boundingBox;
        cc.insertHtml(bibHtml, window.Word.InsertLocation.replace);
      }
      await context.sync();
    });

    setStatus(`Updated Bibliography (${docResult.bibliography.sections.length} AGLC4 section(s)).`);
  } catch (err) {
    console.error(err);
    setStatus('Bibliography error: ' + (err.message || err));
  }
}

/* ---------------- Bind UI Events & Office.onReady ---------------- */
function bindEvents() {
  $('btnReload').onclick = () => loadLibrary().then(() => setStatus('Library refreshed.'));
  $('btnToggleQuickAdd')?.addEventListener('click', () => {
    const drawer = $('quickAddDrawer');
    const btn = $('btnToggleQuickAdd');
    const open = drawer.classList.toggle('hidden') === false;
    btn.classList.toggle('active', open);
    btn.setAttribute('aria-expanded', String(open));
    if (open) {
      $('tpQuickInput')?.focus();
    }
    syncDockLayout();
  });
  $('tpQuickInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      $('quickAddDrawer')?.classList.add('hidden');
      $('btnToggleQuickAdd')?.classList.remove('active');
      $('btnToggleQuickAdd')?.setAttribute('aria-expanded', 'false');
      syncDockLayout();
    }
  });
  $('btnCloseCite')?.addEventListener('click', () => {
    selectSource(null);
  });
  $('btnToggleBasket')?.addEventListener('click', () => {
    state.basketCollapsed = !state.basketCollapsed;
    syncDockLayout();
  });
  document.querySelectorAll('.tp-density-btn').forEach((btn) => {
    btn.addEventListener('click', () => applyDensity(btn.dataset.density));
  });
  $('tpSearch').oninput = renderList;
  $('tpCollection').onchange = renderList;
  $('tpPinpoint').oninput = updatePreview;
  $('tpJudge').oninput = updatePreview;
  if ($('tpPrefix')) $('tpPrefix').oninput = updatePreview;
  if ($('tpSuffix')) $('tpSuffix').oninput = updatePreview;
  if ($('tpQuoteClause')) $('tpQuoteClause').onchange = updatePreview;
  if ($('tpLegStatus')) $('tpLegStatus').oninput = updatePreview;
  if ($('tpCaseNameMode')) $('tpCaseNameMode').onchange = updatePreview;
  if ($('tpCitingRel')) {
    $('tpCitingRel').onchange = () => {
      const hasRel = Boolean($('tpCitingRel').value);
      $('tpCitingSource')?.classList.toggle('hidden', !hasRel);
      $('tpCitingPinpoint')?.classList.toggle('hidden', !hasRel);
      updatePreview();
    };
  }
  if ($('tpCitingSource')) $('tpCitingSource').onchange = updatePreview;
  if ($('tpCitingPinpoint')) $('tpCitingPinpoint').oninput = updatePreview;

  $('btnInsertNow').onclick = () => {
    const item = currentCiteItem();
    if (item) insertFootnoteItems([item]);
  };
  $('btnAddToBasket').onclick = () => {
    const item = currentCiteItem();
    if (!item) return;
    state.basket.push(item);
    renderBasket();
    setStatus('Added to footnote basket.');
  };
  $('btnClearBasket').onclick = () => { state.basket = []; renderBasket(); };
  $('btnInsertBasket').onclick = () => insertFootnoteItems(state.basket);

  $('btnRefreshFootnotes').onclick = () => refreshAllFootnotes().catch((e) => setStatus(e.message));
  $('btnInsertBib').onclick = () => insertOrUpdateBibliography();

  // Mode switcher & Edit Existing Footnotes events
  $('tabModeLibrary')?.addEventListener('click', () => switchMode('library'));
  $('tabModeDocFns')?.addEventListener('click', () => switchMode('docfns'));
  $('btnScanDocFns')?.addEventListener('click', () => scanDocumentFootnotes({ autoJumpCursor: false }).catch((e) => setStatus(e.message)));
  $('btnEditAtCursor')?.addEventListener('click', () => {
    scanDocumentFootnotes({ autoJumpCursor: true }).then(() => {
      if (state.editingFnIndex === null) {
        setStatus('Place your cursor inside a LexCite footnote in Word, or click any footnote above.');
      }
    }).catch((e) => setStatus(e.message));
  });
  $('btnCloseDocFnEditor')?.addEventListener('click', closeDocFnEditor);
  $('btnCancelDocFn')?.addEventListener('click', closeDocFnEditor);
  $('btnSaveDocFn')?.addEventListener('click', () => saveEditedFootnote());
  $('btnDeleteDocFn')?.addEventListener('click', () => deleteEditedFootnote());
  $('btnEditFnAddItem')?.addEventListener('click', () => {
    const sel = $('editFnAddSelect');
    const sourceId = sel?.value;
    if (!sourceId) return;
    state.editingItems.push({ sourceId, pinpoint: '', judge: '', caseNameMode: 'auto', omitCaseName: false });
    sel.value = '';
    renderEditFnItems();
    updateEditFnPreview();
  });

  $('tpQuickForm').onsubmit = async (e) => {
    e.preventDefault();
    const raw = $('tpQuickInput').value.trim();
    if (!raw) return;
    setStatus('Parsing…');
    try {
      const { result } = await api('/api/lookup', { method: 'POST', body: { input: raw } });
      const { source } = await api('/api/sources', {
        method: 'POST',
        body: { type: result.type, fields: result.fields || {}, creators: result.creators || [], sourceUrl: result.sourceUrl || '' }
      });
      $('tpQuickInput').value = '';
      $('quickAddDrawer')?.classList.add('hidden');
      $('btnToggleQuickAdd')?.classList.remove('active');
      $('btnToggleQuickAdd')?.setAttribute('aria-expanded', 'false');
      if (result.pinpoint) $('tpPinpoint').value = result.pinpoint;
      await loadLibrary();
      selectSource(source.id);
      setStatus(`Added ${source.title}`);
    } catch (err) {
      setStatus(err.message);
    }
  };
}

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function syncWordTheme() {
  try {
    const bg = window.Office?.context?.officeTheme?.bodyBackgroundColor;
    if (bg && /^#[0-9a-f]{6}$/i.test(bg)) {
      const r = parseInt(bg.slice(1, 3), 16);
      const g = parseInt(bg.slice(3, 5), 16);
      const b = parseInt(bg.slice(5, 7), 16);
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      document.documentElement.dataset.theme = lum < 0.5 ? 'dark' : 'light';
    }
  } catch {}
}

function initTaskpaneGlassHover() {
  const SEL = '.tp-btn, .tp-icon-btn';
  let rafId = 0;
  let pendingEvt = null;
  document.addEventListener('pointermove', (e) => {
    pendingEvt = e;
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      const ev = pendingEvt;
      if (!ev) return;
      const el = ev.target?.closest?.(SEL);
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = ev.clientX - rect.left;
      const y = ev.clientY - rect.top;
      el.style.setProperty('--gx', `${Math.max(0, Math.min(100, (x / rect.width) * 100)).toFixed(1)}%`);
      el.style.setProperty('--gy', `${Math.max(0, Math.min(100, (y / rect.height) * 100)).toFixed(1)}%`);
      el.style.setProperty('--ga', `${((Math.atan2(y - rect.height / 2, x - rect.width / 2) * 180) / Math.PI + 90).toFixed(1)}deg`);
    });
  }, { passive: true });
}

function boot(inWord) {
  state.inWord = inWord;
  loadLayoutPrefs();
  applyDensity(state.density);
  initSplitters();
  syncWordTheme();
  initTaskpaneGlassHover();
  const statusText = inWord ? 'Connected to Microsoft Word' : 'Browser preview mode';
  $('hostStatus').textContent = statusText;
  const dot = $('hostDot');
  if (dot) {
    dot.classList.toggle('connected', inWord);
    dot.title = statusText;
  }
  bindEvents();
  syncDockLayout();
  loadLibrary()
    .then(() => {
      if (inWord) scanDocumentFootnotes({ autoJumpCursor: false }).catch(() => {});
    })
    .catch((err) => setStatus('Could not reach LexCite server: ' + err.message));
}

if (typeof window.Office !== 'undefined' && window.Office.onReady) {
  window.Office.onReady((info) => {
    boot(info?.host === window.Office.HostType.Word);
  });
} else {
  boot(false);
}
