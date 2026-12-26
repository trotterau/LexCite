import { SOURCE_TYPES, SOURCE_GROUPS, TYPE_BY_ID, BIBLIOGRAPHY_SECTIONS, validateSource } from '/engine/schema.mjs';
import { renderSourcePreview, summarizeSource } from '/engine/formatter.mjs';
import { formatDocument } from '/engine/document.mjs';
import { lintFootnoteItems } from '/engine/linter.mjs';

const state = {
  sources: [],
  allActiveSources: [],
  collections: [],
  tags: [],
  counts: { active: 0, unfiled: 0, trash: 0, pdfs: 0 },
  attachments: [],
  essays: [],
  essay: { id: 'default', title: 'My Law Essay', collectionId: '', footnotes: [] },
  essayBibScope: 'draft',  // 'draft' | 'col:<id>' | 'all'
  activeView: 'library',
  inspectorOpen: true,
  selectedId: null,
  selectedIds: new Set(),
  selectionAnchorId: null,
  selectedPdfId: null,
  navView: 'all',          // 'all' | 'recent' | 'unfiled' | 'trash' | 'collection' | 'tag'
  filterCollection: '',
  filterTag: '',
  filterCategory: '',      // '' | '0'..'4'
  searchQuery: '',
  inFiles: false,
  sortBy: 'createdAt',
  sortDir: -1,
  customOrder: [],
  lintScope: '',           // '' (Entire Library) | '__unfiled__' | '<collectionId>'
  lintReport: null
};

const freshDraftIds = new Set();
let touchedFieldKeys = new Set();
let draggingRowIds = [];

try {
  const savedOrder = JSON.parse(localStorage.getItem('lexcite.customOrder') || '[]');
  if (Array.isArray(savedOrder)) state.customOrder = savedOrder;
  const savedSort = localStorage.getItem('lexcite.sortBy');
  if (savedSort === 'custom' && state.customOrder.length) state.sortBy = 'custom';
} catch {}

const $ = (id) => document.getElementById(id);
let saveTimer = null;
let pendingSaveTask = null;
let dupTimer = null;
let searchTimer = null;

/* ---------------- API Helpers ---------------- */
async function api(path, opts = {}) {
  let res;
  try {
    res = await fetch(path, {
      headers: opts.rawBody ? (opts.headers || {}) : { 'Content-Type': 'application/json' },
      ...opts,
      body: opts.rawBody ? opts.rawBody : (opts.body ? JSON.stringify(opts.body) : undefined)
    });
  } catch (err) {
    recordDiagError('API Network', `${opts.method || 'GET'} ${String(path).split('?')[0]} — unreachable`);
    throw new Error('Cannot reach the local LexCite server. Check that LexCite is running and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const cleanPath = String(path).split('?')[0].replace(/\/[a-f0-9]{8,}\b/gi, '/:id');
    const msg = data.error || `Request failed (HTTP ${res.status})`;
    recordDiagError('API Error', `${opts.method || 'GET'} ${cleanPath} -> HTTP ${res.status}: ${String(msg).slice(0, 140)}`);
    throw new Error(msg);
  }
  return data;
}

function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.add('hidden'), 2600);
}

async function copyRich(html, text) {
  try {
    await navigator.clipboard.write([
      new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([text], { type: 'text/plain' })
      })
    ]);
  } catch {
    await navigator.clipboard.writeText(text);
  }
  toast('Copied formatted AGLC4 text (with italics).');
}

/* ---------------- Native macOS Liquid Glass Bridge ---------------- */
function postNative(payload) {
  try {
    window.webkit?.messageHandlers?.lexciteBridge?.postMessage(payload);
  } catch {}
}

function getCurrentSidebarWidth() {
  const key = state.activeView === 'pdfs' ? '--pdf-left' : '--lib-left';
  const raw = getComputedStyle(document.documentElement).getPropertyValue(key);
  const parsed = parseFloat(raw);
  if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  return state.activeView === 'pdfs' ? DEFAULT_PANES['pdf-left'] : DEFAULT_PANES['lib-left'];
}

function syncNativeSidebarPill(animated = false) {
  if (!window.webkit?.messageHandlers?.lexciteBridge) return;
  if (state.activeView !== 'library' && state.activeView !== 'pdfs') {
    postNative({ type: 'sidebarPill', visible: false, animated: false });
    return;
  }
  const activeEl = state.activeView === 'pdfs'
    ? document.querySelector('#pdfsList .pdf-item.active')
    : document.querySelector('.sidebar .side-item.active');
  if (!activeEl) {
    postNative({ type: 'sidebarPill', visible: false, animated: false });
    return;
  }
  const r = activeEl.getBoundingClientRect();
  if (!r.width || !r.height) {
    postNative({ type: 'sidebarPill', visible: false, animated: false });
    return;
  }
  postNative({
    type: 'sidebarPill',
    visible: true,
    animated: Boolean(animated),
    x: r.left,
    y: r.top,
    w: r.width,
    h: r.height
  });
}

function syncNativeSidebar(overrideWidth = null) {
  const visible = state.activeView === 'library' || state.activeView === 'pdfs';
  const width = overrideWidth != null ? overrideWidth : getCurrentSidebarWidth();
  const midEl = state.activeView === 'pdfs'
    ? document.querySelector('.pdf-stage')
    : $('centerDropZone');
  let midLeft = visible ? width + 1 : 0;
  let midWidth = window.innerWidth - midLeft;
  if (visible && midEl) {
    const rect = midEl.getBoundingClientRect();
    if (rect.width > 0) {
      midLeft = Math.round(rect.left);
      midWidth = Math.round(rect.width);
    }
  }
  postNative({ type: 'layout', visible, width, midLeft, midWidth });
  requestAnimationFrame(() => syncNativeSidebarPill(false));
}

function showGlassDialog({ title, message = '', input = false, placeholder = '', defaultValue = '', okLabel = 'OK', cancelLabel = 'Cancel', danger = false }) {
  return new Promise((resolve) => {
    const backdrop = $('lexDialogBackdrop');
    const form = $('lexDialogForm');
    const titleEl = $('lexDialogTitle');
    const msgEl = $('lexDialogMsg');
    const inputEl = $('lexDialogInput');
    const okBtn = $('lexDialogOk');
    const cancelBtn = $('lexDialogCancel');
    if (!backdrop || !form) {
      resolve(input ? prompt(message || title, defaultValue) : confirm(message || title));
      return;
    }

    const prevFocus = document.activeElement;
    titleEl.textContent = title || 'LexCite';
    msgEl.textContent = message || '';
    msgEl.classList.toggle('hidden', !message);
    inputEl.classList.toggle('hidden', !input);
    if (input) {
      inputEl.placeholder = placeholder || '';
      inputEl.value = defaultValue || '';
    }
    okBtn.textContent = okLabel;
    okBtn.className = danger ? 'btn-danger-sm' : 'btn-blue btn-sm';
    cancelBtn.textContent = cancelLabel;
    backdrop.classList.remove('hidden');

    const finish = (val) => {
      backdrop.classList.add('hidden');
      form.onsubmit = null;
      cancelBtn.onclick = null;
      backdrop.onclick = null;
      document.removeEventListener('keydown', onKey);
      if (prevFocus && typeof prevFocus.focus === 'function') prevFocus.focus();
      resolve(val);
    };

    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        finish(input ? null : false);
      }
    };

    form.onsubmit = (e) => {
      e.preventDefault();
      finish(input ? inputEl.value : true);
    };
    cancelBtn.onclick = () => finish(input ? null : false);
    backdrop.onclick = (e) => { if (e.target === backdrop) finish(input ? null : false); };
    document.addEventListener('keydown', onKey);

    setTimeout(() => {
      if (input) { inputEl.focus(); inputEl.select(); }
      else okBtn.focus();
    }, 10);
  });
}

function lexConfirm(message, opts = {}) {
  return showGlassDialog({ title: opts.title || 'Confirm', message, okLabel: opts.okLabel || 'OK', cancelLabel: opts.cancelLabel || 'Cancel', danger: Boolean(opts.danger) });
}

function lexPrompt(title, defaultValue = '', opts = {}) {
  return showGlassDialog({ title, message: opts.message || '', input: true, defaultValue, placeholder: opts.placeholder || '', okLabel: opts.okLabel || 'Save' });
}

function initLiquidGlassEffects() {
  const GLASS_SELECTOR = [
    '.btn-blue', '.btn-subtle', '.btn-danger-sm', '.btn-tool',
    '.filter-pill', '.subtab', '.chip', '.side-item', '.side-tag-btn',
    '.copy-ico-btn', '.title-ico-btn', '.title-auto-btn', '.in-files-btn',
    '.win-pill', '.win-icon-btn', '.seg-tab', '.tp-opt',
    '.zfield-input', '.search-wrap', '.cite-card-pin input', '.notes-area',
    '.tag-add-input', '.magic-bar input', '.creator-row input', '.creator-row select',
    '.fn-item-row input', '.fn-item-row select'
  ].join(',');

  let lastEl = null;
  let lastRect = null;
  let rafId = 0;
  let pendingEvt = null;

  document.addEventListener('pointermove', (e) => {
    pendingEvt = e;
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      const ev = pendingEvt;
      if (!ev) return;
      const el = ev.target?.closest?.(GLASS_SELECTOR);
      if (lastEl && lastEl !== el) {
        lastEl.classList.remove('glass-hover');
        lastEl = null;
        lastRect = null;
      }
      if (!el) return;
      if (el !== lastEl || !lastRect) {
        lastRect = el.getBoundingClientRect();
      }
      if (!lastRect.width || !lastRect.height) return;
      const x = ev.clientX - lastRect.left;
      const y = ev.clientY - lastRect.top;
      const px = Math.max(0, Math.min(100, (x / lastRect.width) * 100));
      const py = Math.max(0, Math.min(100, (y / lastRect.height) * 100));
      const angle = (Math.atan2(y - lastRect.height / 2, x - lastRect.width / 2) * 180) / Math.PI + 90;
      el.style.setProperty('--gx', `${px.toFixed(1)}%`);
      el.style.setProperty('--gy', `${py.toFixed(1)}%`);
      el.style.setProperty('--ga', `${angle.toFixed(1)}deg`);
      el.classList.add('glass-hover');
      lastEl = el;
    });
  }, { passive: true });

  document.addEventListener('pointerleave', () => {
    if (lastEl) {
      lastEl.classList.remove('glass-hover');
      lastEl = null;
      lastRect = null;
    }
  });

  // Keep native macOS toolbar bar locked to the middle section on any pane/window resize
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => syncNativeSidebar());
    const centerEl = $('centerDropZone');
    const pdfStage = document.querySelector('.pdf-stage');
    if (centerEl) ro.observe(centerEl);
    if (pdfStage) ro.observe(pdfStage);
  }
  window.addEventListener('resize', () => { lastRect = null; syncNativeSidebar(); });
  document.querySelector('.sidebar')?.addEventListener('scroll', () => syncNativeSidebarPill(false), { passive: true });
  $('pdfsList')?.addEventListener('scroll', () => syncNativeSidebarPill(false), { passive: true });
}

function syncNativeState() {
  const magicOpen = Boolean($('quickAddForm') && !$('quickAddForm').classList.contains('hidden'));
  postNative({
    type: 'state',
    view: state.activeView || 'library',
    pdfCount: state.counts.pdfs || 0,
    lintCount: state.lintReport?.withIssues?.length || 0,
    magicOpen,
    inspectorOpen: Boolean(state.inspectorOpen)
  });
}

function setInspectorOpen(open, persist = true) {
  state.inspectorOpen = Boolean(open);
  document.body.classList.toggle('inspector-collapsed', !state.inspectorOpen);
  if (persist) {
    try { localStorage.setItem('lexcite.inspectorOpen', state.inspectorOpen ? '1' : '0'); } catch {}
  }
  syncNativeState();
  requestAnimationFrame(() => syncNativeSidebar());
  setTimeout(() => syncNativeSidebar(), 190);
}

async function exportLibrary(fmt) {
  const stamp = new Date().toISOString().slice(0, 10);
  try {
    if (fmt === 'bibtex' || fmt === 'ris') {
      const res = await fetch(`/api/export?format=${encodeURIComponent(fmt)}`);
      if (!res.ok) throw new Error(`Export failed (HTTP ${res.status})`);
      const text = await res.text();
      const ext = fmt === 'bibtex' ? 'bib' : 'ris';
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `lexcite-library-${stamp}.${ext}`;
      a.click();
      toast(`Exported ${fmt.toUpperCase()} (.${ext})`);
      return;
    }
    const data = await api(`/api/export?format=${encodeURIComponent(fmt)}`);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fmt === 'csl' ? `lexcite-csl-${stamp}.json` : `lexcite-backup-${stamp}.json`;
    a.click();
    toast(fmt === 'csl' ? 'Exported CSL-JSON' : 'Exported LexCite JSON backup');
  } catch (err) {
    toast(err.message || 'Export failed');
  }
}

window.__lexciteNative = {
  switchView: (name) => switchView(name),
  openAbout: (forceCheck = false) => openAboutModal(Boolean(forceCheck)),
  newSource: () => {
    if (state.activeView !== 'library') switchView('library');
    if (!state.inspectorOpen) setInspectorOpen(true);
    $('btnNewManual')?.click();
  },
  toggleMagic: () => {
    if (state.activeView !== 'library') switchView('library');
    $('btnToggleMagic')?.click();
  },
  toggleInspector: () => {
    setInspectorOpen(!state.inspectorOpen);
  },
  importPdf: () => {
    $('globalPdfInput')?.click();
  },
  focusSearch: () => {
    if (state.activeView !== 'library') switchView('library');
    const inp = $('searchInput');
    if (inp) { inp.focus(); inp.select(); }
  },
  exportFormat: (fmt) => exportLibrary(fmt)
};

/* ---------------- Initialization ---------------- */
async function init() {
  populateTypeSelect();
  initResizableLayout();
  try {
    const savedInsp = localStorage.getItem('lexcite.inspectorOpen');
    if (savedInsp === '0') setInspectorOpen(false, false);
  } catch {}
  bindEvents();
  initLiquidGlassEffects();
  syncNativeSidebar();
  syncNativeState();
  await reloadAll();
  if (state.sources.length) selectSource(state.sources[0].id);
  refreshLintBadge();
  initAppMetaAndUpdates();
}

/* ---------------- About, Error Reporting & GitHub Releases Auto-Update ---------------- */
const appMeta = {
  version: '1.0.5',
  author: 'trotterau',
  githubRepo: 'trotterau/LexCite',
  platform: navigator.platform || 'unknown',
  health: null,
  recentErrors: [],
  lastUpdate: null
};

function recordDiagError(kind, detail) {
  const clean = String(detail || 'Unknown error').replace(/\s+/g, ' ').trim().slice(0, 220);
  const stamp = new Date().toISOString().slice(11, 19) + 'Z';
  appMeta.recentErrors.push(`[${stamp}] ${kind}: ${clean}`);
  if (appMeta.recentErrors.length > 6) appMeta.recentErrors.shift();
}

window.addEventListener('error', (ev) => {
  const file = ev.filename ? ev.filename.split('/').pop() : 'ui';
  recordDiagError('JS Error', `${ev.message || 'Unknown error'} (${file}:${ev.lineno || 0})`);
});
window.addEventListener('unhandledrejection', (ev) => {
  const r = ev.reason;
  const msg = (r && r.message) ? String(r.message) : String(r || 'Unhandled promise rejection');
  recordDiagError('Promise Error', msg);
});

function detectAppMode() {
  if (document.documentElement.classList.contains('macos-native-toolbar')) return 'macOS Native App (LexCite.app)';
  if (window.lexciteDesktop) return `Desktop App (Electron / ${window.lexciteDesktop.platform || 'win32'})`;
  return 'Web Browser';
}

async function initAppMetaAndUpdates() {
  try {
    const h = await api('/api/health');
    appMeta.health = h;
    if (h.version) appMeta.version = h.version;
    if (h.author) appMeta.author = h.author;
    if (h.githubRepo) appMeta.githubRepo = h.githubRepo;
    if (h.platform) appMeta.platform = h.platform;
    const lbl = $('aboutFooterLabel');
    if (lbl) lbl.textContent = `LexCite v${appMeta.version} · ${appMeta.author}`;
    const verEl = $('aboutVersion');
    if (verEl) verEl.textContent = `v${appMeta.version}`;
  } catch { /* non-fatal */ }

  // Non-blocking startup update check against GitHub Releases
  checkForUpdates(false, true).catch(() => {});
}

async function checkForUpdates(force = false, silent = false) {
  const statusEl = $('aboutUpdateStatus');
  const dlBtn = $('btnDownloadUpdate');
  const dot = $('updateDot');
  if (statusEl && !silent) statusEl.textContent = 'Checking GitHub Releases…';
  try {
    const res = await api(`/api/update-check${force ? '?force=1' : ''}`);
    appMeta.lastUpdate = res;
    if (res.currentVersion) {
      appMeta.version = res.currentVersion;
      if ($('aboutVersion')) $('aboutVersion').textContent = `v${res.currentVersion}`;
    }
    if (res.updateAvailable) {
      dot?.classList.remove('hidden');
      if (dlBtn) {
        dlBtn.href = res.releaseUrl || `https://github.com/${appMeta.githubRepo}/releases/latest`;
        dlBtn.textContent = `Download v${res.latestVersion} ↗`;
        dlBtn.classList.remove('hidden');
      }
      if (statusEl) {
        statusEl.textContent = `Update available: LexCite v${res.latestVersion} (you have v${appMeta.version}). Your local library is preserved.`;
      }
      if (silent) {
        toast(`LexCite v${res.latestVersion} is available — click "LexCite · ${appMeta.author}" to update.`);
      }
    } else if (res.ok) {
      dot?.classList.add('hidden');
      dlBtn?.classList.add('hidden');
      if (statusEl) statusEl.textContent = `You’re up to date (LexCite v${appMeta.version}).`;
    } else {
      if (statusEl && !silent) {
        statusEl.textContent = res.error || 'Could not reach GitHub (offline?).';
      }
    }
    return res;
  } catch (err) {
    if (statusEl && !silent) statusEl.textContent = 'Could not check for updates: ' + (err.message || err);
    return null;
  }
}

function buildDiagnosticsMarkdown() {
  const h = appMeta.health || {};
  const selectedSrc = state.sources.find((s) => s.id === state.selectedId);
  const selectedType = selectedSrc?.type || 'none';
  const lines = [
    `- **App Version:** v${appMeta.version}`,
    `- **App Mode:** ${detectAppMode()}`,
    `- **Platform / Viewport:** ${appMeta.platform} (${window.innerWidth}×${window.innerHeight})`,
    `- **Active View:** ${state.activeView || 'library'}`,
    `- **Selected Source Type:** \`${selectedType}\``,
    `- **Library Stats:** ${(state.allActiveSources || state.sources || []).length} sources, ${(state.collections || []).length} collections, ${(state.essays || []).length} essay drafts`,
    `- **Word Add-in Status:** HTTPS=${h.httpsPort ? 'active' : 'inactive'}, Cert=${h.certSource || 'none'}, Manifest=${h.wordManifestInstalled ? 'installed' : 'not installed'}`,
    `- **Recent Errors (sanitized):**`
  ];
  if (appMeta.recentErrors.length) {
    lines.push('```text');
    for (const e of appMeta.recentErrors) lines.push(e);
    lines.push('```');
  } else {
    lines.push('  None captured in this session');
  }
  return lines.join('\n');
}

function openExternalUrl(url) {
  if (!url) return;
  if (window.webkit?.messageHandlers?.lexciteBridge) {
    postNative({ type: 'openExternal', url });
    return;
  }
  const win = window.open(url, '_blank', 'noopener');
  if (!win) {
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
}

function buildSelectedCitationMarkdown() {
  const src = state.sources.find((s) => s.id === state.selectedId);
  if (!src) return '';
  const typeDef = TYPE_BY_ID[src.type];
  const preview = renderSourcePreview(src, {
    pinpoint: $('previewPinpoint')?.value?.trim() || '',
    judge: $('previewJudge')?.value?.trim() || ''
  });
  const payload = {
    type: src.type,
    rule: typeDef?.rule || '',
    fields: src.fields || {},
    creators: src.creators || []
  };
  return [
    '### Selected Citation (user opted in — personal notes excluded)',
    `- **Source Type:** \`${src.type}\`${typeDef?.rule ? ` (AGLC4 ${typeDef.rule})` : ''}`,
    `- **Rendered Footnote:** ${preview?.first?.text || '_(empty)_'}`,
    `- **Rendered Bibliography:** ${preview?.bibliography?.text || '_(empty)_'}`,
    '```json',
    JSON.stringify(payload, null, 2).slice(0, 1400),
    '```'
  ].join('\n');
}

function buildBugReportUrl() {
  const includeCitation = Boolean($('chkIncludeCitation')?.checked);
  const latestErr = appMeta.recentErrors[appMeta.recentErrors.length - 1] || '';
  const src = state.sources.find((s) => s.id === state.selectedId);
  const title = includeCitation && src
    ? `AGLC4 / Citation issue (${src.type}, v${appMeta.version})`
    : (latestErr
      ? `Bug (v${appMeta.version}): ${latestErr.replace(/^\[[^\]]+\]\s*/, '').slice(0, 72)}`
      : `Bug report / Feedback (LexCite v${appMeta.version})`);
  const bodyLines = [
    '### What happened?',
    '_(Describe what you clicked, pasted, or expected to see.)_',
    '',
    '### Steps to reproduce',
    '1. ',
    '2. ',
    '',
    '### Expected result (include AGLC4 rule # if this is a citation issue)',
    ''
  ];
  if (includeCitation) {
    const citeBlock = buildSelectedCitationMarkdown();
    if (citeBlock) bodyLines.push(citeBlock, '');
  }
  bodyLines.push(
    '### Sanitized Diagnostics',
    buildDiagnosticsMarkdown()
  );
  const params = new URLSearchParams({
    title,
    body: bodyLines.join('\n')
  });
  return `https://github.com/${appMeta.githubRepo}/issues/new?${params.toString()}`;
}

function openAboutModal(forceUpdateCheck = false) {
  const bd = $('aboutModalBackdrop');
  if (!bd) return;
  if ($('aboutVersion')) $('aboutVersion').textContent = `v${appMeta.version}`;
  const chk = $('chkIncludeCitation');
  const lbl = $('chkIncludeCitationLabel');
  const wrap = chk?.closest('.about-optin');
  const src = state.sources.find((s) => s.id === state.selectedId);
  if (chk) {
    chk.checked = false;
    chk.disabled = !src;
  }
  wrap?.classList.toggle('disabled', !src);
  if (lbl) {
    lbl.textContent = src
      ? `Include selected citation (“${(src.title || src.type).slice(0, 38)}”) — fields & output, never notes`
      : 'Include currently selected citation (select a source in Library first)';
  }
  bd.classList.remove('hidden');
  if (forceUpdateCheck || !appMeta.lastUpdate) {
    checkForUpdates(forceUpdateCheck, false);
  }
}

function closeAboutModal() {
  $('aboutModalBackdrop')?.classList.add('hidden');
}

/* ---------------- Resizable Panes & Table Columns (saved to localStorage) ---------------- */
const DEFAULT_PANES = { 'lib-left': 224, 'lib-right': 405, 'pdf-left': 240, 'pdf-right': 320 };
const DEFAULT_COLS = { title: 45, creator: 22, year: 9, type: 12, createdAt: 12 };
let suppressNextSortClick = false;

function applyPaneWidths(w) {
  const root = document.documentElement;
  root.style.setProperty('--lib-left', `${w['lib-left'] || DEFAULT_PANES['lib-left']}px`);
  root.style.setProperty('--lib-right', `${w['lib-right'] || DEFAULT_PANES['lib-right']}px`);
  root.style.setProperty('--pdf-left', `${w['pdf-left'] || DEFAULT_PANES['pdf-left']}px`);
  root.style.setProperty('--pdf-right', `${w['pdf-right'] || DEFAULT_PANES['pdf-right']}px`);
  syncNativeSidebar();
}

function applyColWidths(cols) {
  const table = $('sourceTable');
  if (!table) return;
  table.querySelectorAll('colgroup col').forEach((col) => {
    const k = col.dataset.col;
    if (cols[k] != null) col.style.width = typeof cols[k] === 'number' ? `${cols[k]}%` : cols[k];
  });
}

function loadLayoutPrefs() {
  try {
    const p = JSON.parse(localStorage.getItem('lexcite.panes') || '{}');
    applyPaneWidths({ ...DEFAULT_PANES, ...p });
  } catch { applyPaneWidths(DEFAULT_PANES); }
  try {
    const c = JSON.parse(localStorage.getItem('lexcite.cols') || '{}');
    applyColWidths({ ...DEFAULT_COLS, ...c });
  } catch { applyColWidths(DEFAULT_COLS); }
}

function savePaneWidths(patch) {
  let cur = { ...DEFAULT_PANES };
  try { cur = { ...cur, ...JSON.parse(localStorage.getItem('lexcite.panes') || '{}') }; } catch {}
  Object.assign(cur, patch);
  localStorage.setItem('lexcite.panes', JSON.stringify(cur));
}

function saveColWidths() {
  const table = $('sourceTable');
  if (!table) return;
  const out = {};
  table.querySelectorAll('colgroup col').forEach((col) => { out[col.dataset.col] = col.style.width; });
  localStorage.setItem('lexcite.cols', JSON.stringify(out));
}

function initResizableLayout() {
  loadLayoutPrefs();

  // 1. Pane Splitters
  document.querySelectorAll('.pane-resizer').forEach((handle) => {
    handle.addEventListener('mousedown', (e) => {
      e.preventDefault();
      const key = handle.dataset.resize;
      const isRight = key.endsWith('-right');
      const min = isRight ? 260 : 160;
      const leftVar = key.startsWith('pdf-') ? '--pdf-left' : '--lib-left';
      const leftW = parseInt(getComputedStyle(document.documentElement).getPropertyValue(leftVar), 10) || 224;
      const max = isRight ? Math.max(280, Math.min(720, window.innerWidth - leftW - 300)) : Math.min(420, Math.max(180, window.innerWidth - 580));
      const startX = e.clientX;
      const startVal = parseInt(getComputedStyle(document.documentElement).getPropertyValue(`--${key}`), 10) || DEFAULT_PANES[key];

      handle.classList.add('dragging');
      document.body.classList.add('is-resizing');

      const onMove = (ev) => {
        const dx = ev.clientX - startX;
        const next = Math.max(min, Math.min(max, isRight ? startVal - dx : startVal + dx));
        document.documentElement.style.setProperty(`--${key}`, `${next}px`);
        syncNativeSidebar(!isRight ? next : null);
      };
      const onUp = () => {
        handle.classList.remove('dragging');
        document.body.classList.remove('is-resizing');
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        const finalVal = parseInt(getComputedStyle(document.documentElement).getPropertyValue(`--${key}`), 10);
        if (finalVal) savePaneWidths({ [key]: finalVal });
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });
  });

  // 2. Table Column Resizers
  const table = $('sourceTable');
  if (table) {
    table.querySelectorAll('thead th .col-resizer').forEach((handle) => {
      handle.addEventListener('mousedown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const th = handle.closest('th');
        const nextTh = th.nextElementSibling;
        if (!nextTh) return;
        const col = table.querySelector(`colgroup col[data-col="${th.dataset.col}"]`);
        const nextCol = table.querySelector(`colgroup col[data-col="${nextTh.dataset.col}"]`);
        if (!col || !nextCol) return;

        const tableW = table.getBoundingClientRect().width || 600;
        const startX = e.clientX;
        const startW = th.getBoundingClientRect().width;
        const nextStartW = nextTh.getBoundingClientRect().width;

        // Lock all columns to current px widths before adjusting pair cleanly
        const allThs = [...table.querySelectorAll('thead th')];
        const startPx = allThs.map((h) => h.getBoundingClientRect().width);
        allThs.forEach((h, i) => {
          const c = table.querySelector(`colgroup col[data-col="${h.dataset.col}"]`);
          if (c) c.style.width = `${(startPx[i] / tableW) * 100}%`;
        });

        document.body.classList.add('is-resizing');
        suppressNextSortClick = true;

        const onMove = (ev) => {
          const dx = ev.clientX - startX;
          const minPx = 56;
          const clampedDx = Math.max(-(startW - minPx), Math.min(nextStartW - minPx, dx));
          col.style.width = `${((startW + clampedDx) / tableW) * 100}%`;
          nextCol.style.width = `${((nextStartW - clampedDx) / tableW) * 100}%`;
        };
        const onUp = () => {
          document.body.classList.remove('is-resizing');
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
          saveColWidths();
          setTimeout(() => { suppressNextSortClick = false; }, 50);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      });
    });
  }

  // 3. Reset layout button
  const resetBtn = $('btnResetLayout');
  if (resetBtn) {
    resetBtn.onclick = () => {
      localStorage.removeItem('lexcite.panes');
      localStorage.removeItem('lexcite.cols');
      applyPaneWidths(DEFAULT_PANES);
      applyColWidths(DEFAULT_COLS);
      toast('Layout reset to defaults.');
    };
  }
}

/* ---------------- Collapsible Grouped Source Type Picker ---------------- */
const ALWAYS_EXPANDED_GROUPS = new Set([
  'Cases',
  'Legislation',
  'Journal Articles & Books'
]);
const pickerExpandedGroups = new Set(ALWAYS_EXPANDED_GROUPS);
const pickerExpandedCountries = new Set();

function foreignCountryOf(typeDef) {
  const idx = typeDef.name.indexOf(' — ');
  return idx > 0 ? typeDef.name.slice(0, idx) : 'Other Foreign';
}

function shortSubName(typeDef) {
  const idx = typeDef.name.indexOf(' — ');
  return idx > 0 ? typeDef.name.slice(idx + 3) : typeDef.name;
}

function updateTypePickerButton(typeId) {
  const schema = TYPE_BY_ID[typeId] || SOURCE_TYPES[0];
  const txt = $('typePickerText');
  if (txt) txt.textContent = `${schema.name} (r ${schema.aglcRule})`;
}

function selectSourceType(typeId) {
  closeTypePicker();
  const src = currentSource();
  if (!src || src.type === typeId) return;
  src.type = typeId;
  touchedFieldKeys = new Set();
  renderEditor(src);
  scheduleSave(src, true);
}

function renderTypePickerList(query = '') {
  const host = $('typePickerList');
  if (!host) return;
  host.innerHTML = '';
  const q = query.trim().toLowerCase();
  const currentTypeId = currentSource()?.type || '';
  let matchCount = 0;

  for (const grp of SOURCE_GROUPS) {
    const items = SOURCE_TYPES.filter((t) => {
      if (t.group !== grp) return false;
      if (!q) return true;
      return `${t.name} ${t.group} r ${t.aglcRule} ${t.id}`.toLowerCase().includes(q);
    });
    if (!items.length) continue;
    matchCount += items.length;

    const isExpanded = Boolean(q) || pickerExpandedGroups.has(grp);
    const head = document.createElement('button');
    head.type = 'button';
    head.className = 'tp-grp-head';
    head.innerHTML = `<span class="tp-grp-left"><span class="tp-grp-chev">${isExpanded ? '▾' : '▸'}</span><span>${escapeHtml(grp)}</span></span><span class="tp-grp-count">${items.length}</span>`;
    head.onclick = (e) => {
      e.stopPropagation();
      if (pickerExpandedGroups.has(grp)) pickerExpandedGroups.delete(grp);
      else pickerExpandedGroups.add(grp);
      renderTypePickerList($('typePickerSearch')?.value || '');
    };
    host.appendChild(head);

    if (!isExpanded) continue;

    // Sub-group Foreign Jurisdictions by country so you never scroll past 46 items at once!
    if (grp === 'Foreign Jurisdictions (Ch 15–26)') {
      const byCountry = new Map();
      for (const t of items) {
        const c = foreignCountryOf(t);
        if (!byCountry.has(c)) byCountry.set(c, []);
        byCountry.get(c).push(t);
      }
      for (const [country, cItems] of byCountry.entries()) {
        const cOpen = Boolean(q) || pickerExpandedCountries.has(country) || cItems.some((x) => x.id === currentTypeId);
        const subHead = document.createElement('button');
        subHead.type = 'button';
        subHead.className = 'tp-sub-head';
        subHead.innerHTML = `<span class="tp-grp-left"><span class="tp-grp-chev">${cOpen ? '▾' : '▸'}</span><span>${escapeHtml(country)}</span></span><span class="tp-grp-count">${cItems.length}</span>`;
        subHead.onclick = (e) => {
          e.stopPropagation();
          if (pickerExpandedCountries.has(country)) pickerExpandedCountries.delete(country);
          else pickerExpandedCountries.add(country);
          renderTypePickerList($('typePickerSearch')?.value || '');
        };
        host.appendChild(subHead);

        if (!cOpen) continue;
        for (const t of cItems) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.setAttribute('role', 'option');
          btn.setAttribute('aria-selected', t.id === currentTypeId ? 'true' : 'false');
          btn.dataset.typeId = t.id;
          btn.className = 'tp-opt sub-opt' + (t.id === currentTypeId ? ' selected' : '');
          btn.innerHTML = `<span>${escapeHtml(shortSubName(t))}</span><span class="tp-opt-rule">r ${escapeHtml(t.aglcRule)}</span>`;
          btn.onclick = (e) => { e.stopPropagation(); selectSourceType(t.id); };
          host.appendChild(btn);
        }
      }
    } else {
      for (const t of items) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute('role', 'option');
        btn.setAttribute('aria-selected', t.id === currentTypeId ? 'true' : 'false');
        btn.dataset.typeId = t.id;
        btn.className = 'tp-opt' + (t.id === currentTypeId ? ' selected' : '');
        btn.innerHTML = `<span>${escapeHtml(t.name)}</span><span class="tp-opt-rule">r ${escapeHtml(t.aglcRule)}</span>`;
        btn.onclick = (e) => { e.stopPropagation(); selectSourceType(t.id); };
        host.appendChild(btn);
      }
    }
  }

  if (matchCount === 0) {
    host.innerHTML = '<div class="tp-empty">No matching AGLC4 source types.</div>';
  }
}

let pickerKbIndex = -1;
function moveTypePickerKb(delta) {
  const opts = [...document.querySelectorAll('#typePickerList .tp-opt')];
  if (!opts.length) return;
  opts.forEach((o) => o.classList.remove('kb-active'));
  if (pickerKbIndex < 0) {
    const selIdx = opts.findIndex((o) => o.classList.contains('selected'));
    pickerKbIndex = selIdx >= 0 ? selIdx + delta : (delta > 0 ? 0 : opts.length - 1);
  } else {
    pickerKbIndex += delta;
  }
  pickerKbIndex = ((pickerKbIndex % opts.length) + opts.length) % opts.length;
  const active = opts[pickerKbIndex];
  active.classList.add('kb-active');
  active.scrollIntoView({ block: 'nearest' });
}

function openTypePicker() {
  const menu = $('typePickerMenu');
  if (!menu) return;
  pickerKbIndex = -1;
  const cur = TYPE_BY_ID[currentSource()?.type];
  if (cur) pickerExpandedGroups.add(cur.group);
  menu.classList.remove('hidden');
  $('typePickerBtn')?.setAttribute('aria-expanded', 'true');
  const search = $('typePickerSearch');
  if (search) {
    search.value = '';
    renderTypePickerList('');
    setTimeout(() => search.focus(), 10);
  } else {
    renderTypePickerList('');
  }
}

function closeTypePicker() {
  pickerKbIndex = -1;
  $('typePickerMenu')?.classList.add('hidden');
  $('typePickerBtn')?.setAttribute('aria-expanded', 'false');
}

function populateTypeSelect() {
  const btn = $('typePickerBtn');
  if (btn) {
    btn.onclick = (e) => {
      e.stopPropagation();
      const hidden = $('typePickerMenu')?.classList.contains('hidden');
      if (hidden) openTypePicker();
      else closeTypePicker();
    };
  }
  const search = $('typePickerSearch');
  if (search) {
    search.oninput = () => { pickerKbIndex = -1; renderTypePickerList(search.value); };
    search.onclick = (e) => e.stopPropagation();
    search.onkeydown = (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); moveTypePickerKb(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); moveTypePickerKb(-1); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        const opts = [...document.querySelectorAll('#typePickerList .tp-opt')];
        const pick = (pickerKbIndex >= 0 ? opts[pickerKbIndex] : opts[0]);
        if (pick?.dataset.typeId) selectSourceType(pick.dataset.typeId);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeTypePicker();
        $('typePickerBtn')?.focus();
      }
    };
  }
  document.addEventListener('click', (e) => {
    if (!$('typePicker')?.contains(e.target)) closeTypePicker();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeTypePicker();
  });
}

async function reloadAll() {
  const params = new URLSearchParams();
  if (state.navView === 'trash') params.set('view', 'trash');
  else if (state.navView === 'unfiled') params.set('view', 'unfiled');
  else if (state.navView === 'recent') params.set('view', 'recent');
  if (state.filterCollection) params.set('collectionId', state.filterCollection);
  if (state.filterTag) params.set('tag', state.filterTag);
  if (state.searchQuery.trim()) params.set('q', state.searchQuery.trim());
  if (state.inFiles) params.set('inFiles', '1');

  const activeEssayId = state.essay?.id || 'default';
  const [sRes, allRes, cRes, esListRes, eRes, aRes] = await Promise.all([
    api('/api/sources?' + params.toString()),
    api('/api/sources'),
    api('/api/collections'),
    api('/api/essays'),
    api(`/api/essays/${encodeURIComponent(activeEssayId)}`),
    api('/api/attachments')
  ]);

  state.sources = sRes.sources || [];
  state.allActiveSources = allRes.sources || [];
  state.counts = sRes.counts || state.counts;
  state.tags = sRes.tags || [];
  state.collections = cRes.collections || [];
  state.essays = esListRes.essays || [];
  state.essay = eRes.essay || { id: 'default', title: 'My Law Essay', collectionId: '', footnotes: [] };
  state.attachments = aRes.attachments || [];

  $('countAll').textContent = String(state.counts.active || 0);
  $('countUnfiled').textContent = String(state.counts.unfiled || 0);
  $('countTrash').textContent = String(state.counts.trash || 0);
  $('pdfCountBadge').textContent = String(state.counts.pdfs || 0);
  $('tagCountLabel').textContent = String(state.tags.length);

  renderSidebar();
  renderTable();
  syncNativeState();

  if (state.selectedId) {
    const still = state.sources.find((s) => s.id === state.selectedId);
    if (still) renderEditor(still);
    else selectSource(state.sources[0]?.id || null);
  }
}

/* ---------------- Sidebar & Zotero Table ---------------- */
function renderSidebar() {
  document.querySelectorAll('.side-item[data-nav]').forEach((btn) => {
    btn.classList.toggle('active', state.navView === btn.dataset.nav && !state.filterCollection && !state.filterTag);
  });

  const cHost = $('collectionList');
  cHost.innerHTML = '';
  const folderSvg = '<svg class="sf-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h2.8l1.4 1.5h4.8A1.5 1.5 0 0 1 14 6v5.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 11.5v-7z"/></svg>';
  for (const c of state.collections) {
    const btn = document.createElement('button');
    btn.className = 'side-item' + (state.filterCollection === c.id ? ' active' : '');
    btn.innerHTML = `<span class="side-lbl"><span class="side-ico">${folderSvg}</span><span class="side-txt">${escapeHtml(c.name)}</span></span><span class="side-count">${c.count}</span>`;
    btn.onclick = () => {
      state.navView = 'collection';
      state.filterCollection = c.id;
      state.filterTag = '';
      reloadAll();
    };
    cHost.appendChild(btn);
  }

  const tHost = $('tagSidebarList');
  tHost.innerHTML = '';
  for (const t of state.tags) {
    const btn = document.createElement('button');
    btn.className = 'side-tag-btn' + (state.filterTag === t.name ? ' active' : '');
    btn.textContent = `${t.name} (${t.count})`;
    btn.onclick = () => {
      state.filterTag = state.filterTag === t.name ? '' : t.name;
      state.navView = state.filterTag ? 'tag' : 'all';
      state.filterCollection = '';
      reloadAll();
    };
    tHost.appendChild(btn);
  }

  // Center heading
  if (state.filterCollection) {
    const col = state.collections.find((c) => c.id === state.filterCollection);
    $('centerHeading').textContent = col ? col.name : 'Collection';
  } else if (state.filterTag) {
    $('centerHeading').textContent = `Tag: ${state.filterTag}`;
  } else if (state.navView === 'recent') $('centerHeading').textContent = 'Recently added';
  else if (state.navView === 'unfiled') $('centerHeading').textContent = 'Unfiled';
  else if (state.navView === 'trash') $('centerHeading').textContent = 'Trash';
  else $('centerHeading').textContent = 'My Library';
  requestAnimationFrame(() => syncNativeSidebarPill(true));
}

const ROW_SVGS = {
  case: '<svg class="sf-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2.5v11M5 13.5h6M3.5 5.5h9M3.5 5.5 2 9h3L3.5 5.5zm9 0L11 9h3l-1.5-3.5z"/></svg>',
  leg: '<svg class="sf-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10.2 4.3C9.9 3.3 9 2.7 8 2.7c-1.2 0-2 .7-2 1.6 0 .9.8 1.4 2 1.9l.5.2c1.4.6 2.2 1.2 2.2 2.3 0 1.2-1 2.1-2.5 2.1-1.3 0-2.3-.7-2.6-1.8M5.8 11.7c.3 1 1.2 1.6 2.2 1.6 1.2 0 2-.7 2-1.6 0-.9-.8-1.4-2-1.9l-.5-.2c-1.4-.6-2.2-1.2-2.2-2.3 0-1.2 1-2.1 2.5-2.1 1.3 0 2.3.7 2.6 1.8"/></svg>',
  treaty: '<svg class="sf-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="5.5"/><path d="M2.5 8h11M8 2.5a8.5 8.5 0 0 1 0 11M8 2.5a8.5 8.5 0 0 0 0 11"/></svg>',
  book: '<svg class="sf-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3.2A1.2 1.2 0 0 1 4.2 2H13v11.5H4.2A1.2 1.2 0 0 1 3 12.3V3.2z"/><path d="M3 11.2h10"/></svg>',
  doc: '<svg class="sf-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 2h5l3 3v9a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z"/><path d="M9.5 2v3h3M5.5 8h5M5.5 10.5h3.5"/></svg>'
};

function shortTypeInfo(typeId) {
  const s = TYPE_BY_ID[typeId];
  if (!s) return { label: 'Source', icon: ROW_SVGS.doc };
  if (s.bibSection === 1) return { label: 'Case', icon: ROW_SVGS.case };
  if (s.bibSection === 2) return { label: 'Legislation', icon: ROW_SVGS.leg };
  if (s.bibSection === 3) return { label: 'Treaty', icon: ROW_SVGS.treaty };
  if (s.bibSection === 0) return { label: typeId === 'book' || typeId === 'book-edited' ? 'Book' : typeId === 'journal-article' ? 'Article' : 'Secondary', icon: ROW_SVGS.book };
  return { label: 'Other', icon: ROW_SVGS.doc };
}

function formatShortTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' }).toLowerCase();
  }
  return d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });
}

function saveCustomOrder() {
  try {
    localStorage.setItem('lexcite.customOrder', JSON.stringify(state.customOrder || []));
    localStorage.setItem('lexcite.sortBy', state.sortBy || 'createdAt');
  } catch {}
}

function visibleSources() {
  let list = state.sources.slice();
  if (state.filterCategory !== '') {
    list = list.filter((s) => String(TYPE_BY_ID[s.type]?.bibSection) === state.filterCategory);
  }
  const key = state.sortBy;
  const dir = state.sortDir;
  if (key === 'custom') {
    const idxMap = new Map(state.customOrder.map((id, i) => [id, i]));
    list.sort((a, b) => {
      const ia = idxMap.has(a.id) ? idxMap.get(a.id) : 999999;
      const ib = idxMap.has(b.id) ? idxMap.get(b.id) : 999999;
      if (ia !== ib) return ia - ib;
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });
    return list;
  }
  list.sort((a, b) => {
    const va = String(a[key] || '').toLowerCase();
    const vb = String(b[key] || '').toLowerCase();
    return va.localeCompare(vb, 'en-AU') * dir;
  });
  return list;
}

function updateSortIndicators() {
  $('customOrderPill')?.classList.toggle('hidden', state.sortBy !== 'custom');
  document.querySelectorAll('#sourceTable thead th.sortable').forEach((th) => {
    const active = th.dataset.sort === state.sortBy;
    const ind = th.querySelector('.sort-ind');
    if (active) {
      th.setAttribute('aria-sort', state.sortDir === 1 ? 'ascending' : 'descending');
      if (ind) ind.textContent = state.sortDir === 1 ? '▴' : '▾';
    } else {
      th.setAttribute('aria-sort', 'none');
      if (ind) ind.textContent = '';
    }
  });
}

function getSelectedSources() {
  const rows = visibleSources();
  const inVis = rows.filter((s) => state.selectedIds.has(s.id));
  if (inVis.length) return inVis;
  const cur = currentSource();
  return cur ? [cur] : [];
}

function updateMultiSelectBar() {
  const bar = $('multiSelectBar');
  if (!bar) return;
  const visIds = new Set(visibleSources().map((s) => s.id));
  for (const id of [...state.selectedIds]) {
    if (!visIds.has(id)) state.selectedIds.delete(id);
  }
  const count = state.selectedIds.size;
  bar.classList.toggle('hidden', count < 2);
  if (count < 2) return;
  $('multiSelectCount').textContent = `${count} selected`;
  const inTrash = state.navView === 'trash';
  $('btnBulkTrash')?.classList.toggle('hidden', inTrash);
  $('btnBulkRestore')?.classList.toggle('hidden', !inTrash);
  $('btnBulkDeleteForever')?.classList.toggle('hidden', !inTrash);
  $('btnBulkDuplicate')?.classList.toggle('hidden', inTrash);
}

function ensureCustomOrderFromVisible() {
  const vis = visibleSources().map((s) => s.id);
  const rest = state.customOrder.filter((id) => !vis.includes(id));
  state.customOrder = [...vis, ...rest];
  state.sortBy = 'custom';
}

function reorderSelectedRows(mode) {
  const selIds = new Set(getSelectedSources().map((s) => s.id));
  if (!selIds.size) return;
  ensureCustomOrderFromVisible();
  const vis = visibleSources().map((s) => s.id);
  const order = vis.slice();

  if (mode === 'up') {
    for (let i = 1; i < order.length; i++) {
      if (selIds.has(order[i]) && !selIds.has(order[i - 1])) {
        [order[i - 1], order[i]] = [order[i], order[i - 1]];
      }
    }
  } else if (mode === 'down') {
    for (let i = order.length - 2; i >= 0; i--) {
      if (selIds.has(order[i]) && !selIds.has(order[i + 1])) {
        [order[i + 1], order[i]] = [order[i], order[i + 1]];
      }
    }
  } else if (mode === 'top') {
    const picked = order.filter((id) => selIds.has(id));
    const others = order.filter((id) => !selIds.has(id));
    order.splice(0, order.length, ...picked, ...others);
  } else if (mode === 'bottom') {
    const picked = order.filter((id) => selIds.has(id));
    const others = order.filter((id) => !selIds.has(id));
    order.splice(0, order.length, ...others, ...picked);
  }

  const visSet = new Set(order);
  state.customOrder = [...order, ...state.customOrder.filter((id) => !visSet.has(id))];
  state.sortBy = 'custom';
  saveCustomOrder();
  renderTable();
}

function reorderRowsBeforeTarget(movingIds, targetId, after = false) {
  const moveSet = new Set(movingIds);
  if (!moveSet.size || moveSet.has(targetId)) return;
  ensureCustomOrderFromVisible();
  const vis = visibleSources().map((s) => s.id);
  const picked = vis.filter((id) => moveSet.has(id));
  const remaining = vis.filter((id) => !moveSet.has(id));
  let idx = remaining.indexOf(targetId);
  if (idx < 0) return;
  if (after) idx += 1;
  remaining.splice(idx, 0, ...picked);
  const visSet = new Set(remaining);
  state.customOrder = [...remaining, ...state.customOrder.filter((id) => !visSet.has(id))];
  state.sortBy = 'custom';
  saveCustomOrder();
  renderTable();
}

async function bulkTrashSources(ids) {
  if (!ids.length) return;
  await flushPendingSave();
  await Promise.all(ids.map((id) => api(`/api/sources/${id}`, { method: 'DELETE' })));
  for (const id of ids) { state.selectedIds.delete(id); freshDraftIds.delete(id); }
  if (state.selectedId && ids.includes(state.selectedId)) state.selectedId = null;
  await reloadAll();
  if (!state.selectedId) selectSource(state.sources[0]?.id || null);
  toast(ids.length === 1 ? 'Moved to Trash.' : `Moved ${ids.length} sources to Trash.`);
}

async function bulkRestoreSources(ids) {
  if (!ids.length) return;
  await Promise.all(ids.map((id) => api(`/api/sources/${id}/restore`, { method: 'POST' })));
  for (const id of ids) state.selectedIds.delete(id);
  if (state.selectedId && ids.includes(state.selectedId)) state.selectedId = null;
  await reloadAll();
  if (!state.selectedId) selectSource(state.sources[0]?.id || null);
  toast(ids.length === 1 ? 'Restored to My Library.' : `Restored ${ids.length} sources to My Library.`);
}

async function bulkDeleteForever(ids) {
  if (!ids.length) return;
  const label = ids.length === 1
    ? `Permanently delete "${state.sources.find((s) => s.id === ids[0])?.title || 'this source'}" and its attached PDFs? This cannot be undone.`
    : `Permanently delete ${ids.length} selected sources and their attached PDFs? This cannot be undone.`;
  if (!(await lexConfirm(label, { title: 'Delete Forever', okLabel: 'Delete Forever', danger: true }))) return;
  await Promise.all(ids.map((id) => api(`/api/sources/${id}?permanent=1`, { method: 'DELETE' })));
  for (const id of ids) { state.selectedIds.delete(id); freshDraftIds.delete(id); }
  if (state.selectedId && ids.includes(state.selectedId)) state.selectedId = null;
  await reloadAll();
  if (!state.selectedId) selectSource(state.sources[0]?.id || null);
  toast(ids.length === 1 ? 'Permanently deleted.' : `Permanently deleted ${ids.length} sources.`);
}

async function bulkDuplicateSources(sources) {
  if (!sources.length) return;
  await flushPendingSave();
  const createdIds = [];
  for (const src of sources) {
    const baseTitle = src.title || '(Untitled)';
    const { source } = await api('/api/sources', {
      method: 'POST',
      body: {
        type: src.type,
        fields: structuredClone(src.fields || {}),
        creators: structuredClone(src.creators || []),
        tags: structuredClone(src.tags || []),
        notes: src.notes || '',
        sourceUrl: src.sourceUrl || '',
        customTitle: `${baseTitle} (Copy)`,
        collections: structuredClone(src.collections || [])
      }
    });
    createdIds.push(source.id);
  }
  await reloadAll();
  if (createdIds.length === 1) {
    selectSource(createdIds[0]);
  } else if (createdIds.length > 1) {
    state.selectedIds = new Set(createdIds);
    state.selectionAnchorId = createdIds[0];
    selectSource(createdIds[0], { keepMulti: true });
  }
  toast(createdIds.length === 1 ? 'Duplicated source.' : `Duplicated ${createdIds.length} sources.`);
}

function bulkCopyFootnotes(sources) {
  if (!sources.length) return;
  const previews = sources.map((s) => renderSourcePreview(s, {}));
  const html = previews.length === 1
    ? previews[0].first.html
    : previews.map((p, i) => `<p>${i + 1}. ${p.first.html}</p>`).join('');
  const text = previews.length === 1
    ? previews[0].first.text
    : previews.map((p, i) => `${i + 1}. ${p.first.text}`).join('\n');
  copyRich(html, text);
}

function bulkCopyBibliographies(sources) {
  if (!sources.length) return;
  const previews = sources.map((s) => renderSourcePreview(s, {}));
  const html = previews.length === 1
    ? previews[0].bibliography.html
    : previews.map((p) => `<p>${p.bibliography.html}</p>`).join('');
  const text = previews.map((p) => p.bibliography.text).join('\n');
  copyRich(html, text);
}

async function bulkAddToEssay(sources) {
  if (!sources.length) return;
  state.essay.footnotes = state.essay.footnotes || [];
  for (const s of sources) {
    state.essay.footnotes.push({ id: `fn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, items: [{ sourceId: s.id, pinpoint: '' }] });
  }
  const id = state.essay.id || 'default';
  await api(`/api/essays/${encodeURIComponent(id)}`, { method: 'PUT', body: state.essay });
  toast(`Added ${sources.length === 1 ? `"${sources[0].title}"` : `${sources.length} sources`} to Essay “${state.essay.title || 'My Law Essay'}”.`);
}

async function bulkToggleCollection(sources, colId) {
  if (!sources.length) return;
  const allHave = sources.every((s) => (s.collections || []).includes(colId));
  await Promise.all(sources.map((s) => {
    const cur = Array.isArray(s.collections) ? s.collections.slice() : [];
    const next = allHave ? cur.filter((x) => x !== colId) : (cur.includes(colId) ? cur : [...cur, colId]);
    s.collections = next;
    return api(`/api/sources/${s.id}`, {
      method: 'PUT',
      body: {
        type: s.type, fields: s.fields || {}, creators: s.creators || [], tags: s.tags || [],
        notes: s.notes || '', sourceUrl: s.sourceUrl || '', customTitle: s.customTitle || '', collections: next
      }
    });
  }));
  await reloadAll();
  const colName = state.collections.find((c) => c.id === colId)?.name || 'collection';
  toast(allHave ? `Removed from “${colName}”.` : `Added to “${colName}”.`);
}

/* ---------------- Native-Style Liquid Glass Right-Click Context Menu ---------------- */
function closeRowContextMenu() {
  const menu = $('rowContextMenu');
  if (!menu) return;
  menu.classList.add('hidden');
  menu.innerHTML = '';
}

function openRowContextMenu(e, clickedSource) {
  e.preventDefault();
  e.stopPropagation();
  if (!state.selectedIds.has(clickedSource.id)) {
    state.selectedIds = new Set([clickedSource.id]);
    state.selectionAnchorId = clickedSource.id;
    selectSource(clickedSource.id, { keepMulti: true });
  }

  const selected = getSelectedSources();
  const ids = selected.map((s) => s.id);
  const n = selected.length;
  const inTrash = state.navView === 'trash';
  const menu = $('rowContextMenu');
  if (!menu) return;
  menu.innerHTML = '';

  const ICO = {
    copy: '<svg class="sf-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="5.5" y="5.5" width="8" height="8.5" rx="1.5"/><path d="M10.5 5.5V3.5a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 3.5V10A1.5 1.5 0 0 0 4 11.5h1.5"/></svg>',
    dup: '<svg class="sf-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7.5" height="7.5" rx="1.5"/><path d="M10.5 6.5h1.5A1.5 1.5 0 0 1 13.5 8v4A1.5 1.5 0 0 1 12 13.5H8A1.5 1.5 0 0 1 6.5 12v-1.5"/></svg>',
    essay: '<svg class="sf-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 2.5h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z"/><path d="M5.5 6h5M5.5 8.5h5M5.5 11h3"/></svg>',
    folder: '<svg class="sf-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h2.8l1.4 1.5h4.8A1.5 1.5 0 0 1 14 6v5.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 11.5v-7z"/></svg>',
    up: '<svg class="sf-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 12.5V3.5m0 0-3.5 3.5M8 3.5l3.5 3.5"/></svg>',
    down: '<svg class="sf-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3.5v9m0 0-3.5-3.5M8 12.5l3.5-3.5"/></svg>',
    edit: '<svg class="sf-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11.2 2.8 13.2 4.8 5.4 12.6 2.5 13.5l.9-2.9 7.8-7.8z"/></svg>',
    restore: '<svg class="sf-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8a4.5 4.5 0 1 0 1.2-3.1L3 6.5"/><path d="M3 3.5v3h3"/></svg>',
    trash: '<svg class="sf-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4.5h10M6 4.5V3.2a.7.7 0 0 1 .7-.7h2.6a.7.7 0 0 1 .7.7v1.3M4.5 4.5l.6 8.3a1.2 1.2 0 0 0 1.2 1.2h3.4a1.2 1.2 0 0 0 1.2-1.2l.6-8.3"/></svg>'
  };

  const addBtn = ({ icon, label, kbd = '', danger = false, disabled = false, onClick }) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ctx-item' + (danger ? ' danger' : '');
    b.disabled = disabled;
    b.setAttribute('role', 'menuitem');
    b.innerHTML = `<span class="ctx-item-left">${icon}<span>${escapeHtml(label)}</span></span>${kbd ? `<span class="ctx-item-kbd">${escapeHtml(kbd)}</span>` : ''}`;
    b.onclick = () => { closeRowContextMenu(); onClick(); };
    menu.appendChild(b);
    return b;
  };
  const addSep = () => {
    const s = document.createElement('div');
    s.className = 'ctx-sep';
    menu.appendChild(s);
  };

  addBtn({ icon: ICO.copy, label: n > 1 ? `Copy ${n} Footnotes` : 'Copy Footnote', onClick: () => bulkCopyFootnotes(selected) });
  addBtn({ icon: ICO.copy, label: n > 1 ? `Copy ${n} Bibliography Entries` : 'Copy Bibliography', onClick: () => bulkCopyBibliographies(selected) });

  if (!inTrash) {
    addSep();
    addBtn({ icon: ICO.dup, label: n > 1 ? `Duplicate ${n} Items` : 'Duplicate', onClick: () => bulkDuplicateSources(selected) });
    addBtn({ icon: ICO.essay, label: n > 1 ? `Add ${n} Items to Essay Draft` : 'Add to Essay Draft', onClick: () => bulkAddToEssay(selected) });

    if (state.collections.length) {
      const colToggle = document.createElement('button');
      colToggle.type = 'button';
      colToggle.className = 'ctx-item';
      colToggle.innerHTML = `<span class="ctx-item-left">${ICO.folder}<span>Collections</span></span><span class="ctx-item-kbd">▸</span>`;
      const sub = document.createElement('div');
      sub.className = 'ctx-sub-list hidden';
      for (const col of state.collections) {
        const allIn = selected.every((s) => (s.collections || []).includes(col.id));
        const someIn = !allIn && selected.some((s) => (s.collections || []).includes(col.id));
        const cb = document.createElement('button');
        cb.type = 'button';
        cb.className = 'ctx-item';
        cb.innerHTML = `<span class="ctx-item-left"><span class="ctx-check">${allIn ? '✓' : (someIn ? '–' : '')}</span><span>${escapeHtml(col.name)}</span></span>`;
        cb.onclick = () => { closeRowContextMenu(); bulkToggleCollection(selected, col.id); };
        sub.appendChild(cb);
      }
      colToggle.onclick = (ev) => {
        ev.stopPropagation();
        const hidden = sub.classList.toggle('hidden');
        colToggle.querySelector('.ctx-item-kbd').textContent = hidden ? '▸' : '▾';
      };
      menu.appendChild(colToggle);
      menu.appendChild(sub);
    }

    addSep();
    addBtn({ icon: ICO.up, label: 'Move Up', onClick: () => reorderSelectedRows('up') });
    addBtn({ icon: ICO.down, label: 'Move Down', onClick: () => reorderSelectedRows('down') });
    addBtn({ icon: ICO.up, label: 'Move to Top', onClick: () => reorderSelectedRows('top') });
    addBtn({ icon: ICO.down, label: 'Move to Bottom', onClick: () => reorderSelectedRows('bottom') });

    if (n === 1) {
      addSep();
      addBtn({ icon: ICO.edit, label: 'Rename…', onClick: () => { selectSource(ids[0]); beginTitleRename(); } });
    }

    addSep();
    addBtn({ icon: ICO.trash, label: n > 1 ? `Move ${n} Items to Trash` : 'Move to Trash', kbd: '⌫', danger: true, onClick: () => bulkTrashSources(ids) });
  } else {
    addSep();
    addBtn({ icon: ICO.restore, label: n > 1 ? `Restore ${n} Items` : 'Restore', onClick: () => bulkRestoreSources(ids) });
    addBtn({ icon: ICO.trash, label: n > 1 ? `Delete ${n} Items Forever` : 'Delete Forever', kbd: '⌫', danger: true, onClick: () => bulkDeleteForever(ids) });
  }

  menu.classList.remove('hidden');
  const rect = menu.getBoundingClientRect();
  const x = Math.min(e.clientX, window.innerWidth - rect.width - 10);
  const y = Math.min(e.clientY, window.innerHeight - rect.height - 10);
  menu.style.left = `${Math.max(8, x)}px`;
  menu.style.top = `${Math.max(8, y)}px`;
}

function renderTable() {
  updateSortIndicators();
  const rows = visibleSources();
  $('centerSubcount').textContent = `${rows.length} ${rows.length === 1 ? 'source' : 'sources'}`;
  const tbody = $('sourceTableBody');
  tbody.innerHTML = '';

  if (!rows.length) {
    updateMultiSelectBar();
    tbody.innerHTML = '<tr><td colspan="5" class="empty-table-cell">No sources here yet. Click <strong>+ New</strong>, use <strong>Magic Wand (⌘K)</strong> to paste a citation, or drop a PDF onto this table.</td></tr>';
    return;
  }

  if (state.selectedId && !state.selectedIds.size && rows.some((r) => r.id === state.selectedId)) {
    state.selectedIds.add(state.selectedId);
  }

  rows.forEach((s, rowIdx) => {
    const info = shortTypeInfo(s.type);
    const tr = document.createElement('tr');
    const isSel = state.selectedIds.has(s.id) || s.id === state.selectedId;
    tr.setAttribute('role', 'row');
    tr.setAttribute('tabindex', s.id === state.selectedId || (!state.selectedId && rowIdx === 0) ? '0' : '-1');
    tr.setAttribute('aria-selected', isSel ? 'true' : 'false');
    tr.draggable = true;
    tr.dataset.sourceId = s.id;
    if (isSel) tr.className = 'selected';
    const hasPdf = (s.attachments || []).length > 0;
    const missingReqs = (!s.deleted && !freshDraftIds.has(s.id)) ? validateSource(s) : [];
    const warnHtml = missingReqs.length
      ? `<span class="row-warn-badge" title="Missing required field(s): ${escapeHtml(missingReqs.join(', '))}" aria-label="Incomplete required fields">!</span>`
      : '';
    tr.innerHTML = `
      <td>
        <div class="row-title-cell">
          <span class="row-ico">${info.icon}</span>
          <span class="row-title-text">${escapeHtml(s.title || '(no title)')}</span>
          ${warnHtml}
          ${hasPdf ? '<span class="row-pdf-badge">PDF</span>' : ''}
        </div>
      </td>
      <td class="row-muted">${escapeHtml(s.creator || '—')}</td>
      <td class="row-muted">${escapeHtml(s.year || '—')}</td>
      <td class="row-muted">${escapeHtml(info.label)}</td>
      <td class="row-muted">${escapeHtml(formatShortTime(s.createdAt))}</td>
    `;

    // Multi-select click: plain, ⌘/Ctrl toggle, ⇧ range select
    tr.onclick = (e) => {
      closeRowContextMenu();
      if (e.shiftKey && state.selectionAnchorId) {
        const anchorIdx = rows.findIndex((r) => r.id === state.selectionAnchorId);
        if (anchorIdx >= 0) {
          const [lo, hi] = anchorIdx < rowIdx ? [anchorIdx, rowIdx] : [rowIdx, anchorIdx];
          if (!(e.metaKey || e.ctrlKey)) state.selectedIds.clear();
          for (let i = lo; i <= hi; i++) state.selectedIds.add(rows[i].id);
          selectSource(s.id, { keepMulti: true });
          return;
        }
      }
      if (e.metaKey || e.ctrlKey) {
        if (state.selectedIds.has(s.id)) {
          state.selectedIds.delete(s.id);
          const nextId = state.selectedId === s.id ? ([...state.selectedIds][0] || null) : state.selectedId;
          selectSource(nextId, { keepMulti: true });
        } else {
          state.selectedIds.add(s.id);
          state.selectionAnchorId = s.id;
          selectSource(s.id, { keepMulti: true });
        }
        return;
      }
      state.selectedIds = new Set([s.id]);
      state.selectionAnchorId = s.id;
      selectSource(s.id, { keepMulti: true });
    };

    tr.oncontextmenu = (e) => openRowContextMenu(e, s);

    // Drag-and-drop row re-arranging
    tr.ondragstart = (e) => {
      draggingRowIds = state.selectedIds.has(s.id) ? getSelectedSources().map((x) => x.id) : [s.id];
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('application/x-lexcite-row', JSON.stringify(draggingRowIds));
    };
    tr.ondragover = (e) => {
      if (!draggingRowIds.length) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      const rect = tr.getBoundingClientRect();
      const after = (e.clientY - rect.top) > rect.height * 0.5;
      tr.classList.toggle('drag-over-top', !after);
      tr.classList.toggle('drag-over-bottom', after);
    };
    tr.ondragleave = () => {
      tr.classList.remove('drag-over-top', 'drag-over-bottom');
    };
    tr.ondrop = (e) => {
      if (!draggingRowIds.length) return;
      e.preventDefault();
      e.stopPropagation();
      const rect = tr.getBoundingClientRect();
      const after = (e.clientY - rect.top) > rect.height * 0.5;
      tr.classList.remove('drag-over-top', 'drag-over-bottom');
      const moving = draggingRowIds.slice();
      draggingRowIds = [];
      reorderRowsBeforeTarget(moving, s.id, after);
    };
    tr.ondragend = () => {
      draggingRowIds = [];
      tbody.querySelectorAll('.drag-over-top, .drag-over-bottom').forEach((el) => el.classList.remove('drag-over-top', 'drag-over-bottom'));
    };

    // Keyboard navigation, Shift+Arrow range select, Cmd+A select all, Delete/Backspace bulk delete
    tr.onkeydown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        state.selectedIds = new Set(rows.map((r) => r.id));
        if (!state.selectionAnchorId && rows[0]) state.selectionAnchorId = rows[0].id;
        renderTable();
      } else if (e.key === 'ArrowDown' && rowIdx < rows.length - 1) {
        e.preventDefault();
        const next = rows[rowIdx + 1];
        if (e.shiftKey) {
          state.selectedIds.add(next.id);
          selectSource(next.id, { keepMulti: true });
        } else {
          state.selectedIds = new Set([next.id]);
          state.selectionAnchorId = next.id;
          selectSource(next.id, { keepMulti: true });
        }
        tbody.children[rowIdx + 1]?.focus();
      } else if (e.key === 'ArrowUp' && rowIdx > 0) {
        e.preventDefault();
        const prev = rows[rowIdx - 1];
        if (e.shiftKey) {
          state.selectedIds.add(prev.id);
          selectSource(prev.id, { keepMulti: true });
        } else {
          state.selectedIds = new Set([prev.id]);
          state.selectionAnchorId = prev.id;
          selectSource(prev.id, { keepMulti: true });
        }
        tbody.children[rowIdx - 1]?.focus();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        selectSource(s.id);
        document.querySelector('#fieldsForm .zfield-input')?.focus();
      } else if (e.key === 'Escape' && state.selectedIds.size > 1) {
        e.preventDefault();
        state.selectedIds = new Set(state.selectedId ? [state.selectedId] : []);
        renderTable();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        const ids = getSelectedSources().map((x) => x.id);
        if (!ids.length) return;
        if (state.navView === 'trash') bulkDeleteForever(ids);
        else bulkTrashSources(ids);
      }
    };
    tbody.appendChild(tr);
  });

  updateMultiSelectBar();
}

/* ---------------- Right Inspector & Live AST Preview ---------------- */
const DOT_COLORS = { 1: '#c084fc', 2: '#eab308', 3: '#38bdf8', 4: '#fb7185', 5: '#4ade80', 6: '#fb923c', 7: '#9ca3af' };

function fieldColorsFor(schema) {
  const map = { creators: 2, editors: 2, pinpoint: 7 };
  const palette = [1, 3, 4, 5, 6, 2];
  let i = 0;
  for (const f of schema.fields) map[f.key] = palette[i++ % palette.length];
  return map;
}

function currentSource() {
  return state.sources.find((s) => s.id === state.selectedId) || null;
}

function selectSource(id, opts = {}) {
  if (state.selectedId && state.selectedId !== id) {
    flushPendingSave();
    freshDraftIds.delete(state.selectedId);
    touchedFieldKeys = new Set();
    // Reset per-source transient inputs so nothing bleeds across sources
    if ($('previewPinpoint')) $('previewPinpoint').value = '';
    if ($('addTagInput')) $('addTagInput').value = '';
    cancelTitleRename();
    setHoverField(null);
    setFocusField(null);
  }
  state.selectedId = id;
  if (!opts.keepMulti) {
    state.selectedIds = id ? new Set([id]) : new Set();
    state.selectionAnchorId = id || null;
  }
  renderTable();
  const src = currentSource();
  $('editorEmpty').classList.toggle('hidden', Boolean(src));
  $('editorContent').classList.toggle('hidden', !src);
  if (src) renderEditor(src);
}

function syncInspectorTitleDisplay(src) {
  const sum = summarizeSource(src);
  src.autoTitle = sum.title;
  src.creator = sum.creator;
  src.year = sum.year;
  src.title = (src.customTitle && src.customTitle.trim()) ? src.customTitle.trim() : sum.title;
  $('inspectorTitle').textContent = src.title || '(no title)';
  const resetBtn = $('btnResetAutoTitle');
  if (resetBtn) resetBtn.classList.toggle('hidden', !src.customTitle);
  // Update active table row title/creator/year live without rebuilding DOM or losing input focus
  const selRow = document.querySelector('#sourceTableBody tr.selected');
  if (selRow) {
    const titleEl = selRow.querySelector('.row-title-text');
    if (titleEl) titleEl.textContent = src.title || '(no title)';
    const cells = selRow.querySelectorAll('td');
    if (cells[1]) cells[1].textContent = src.creator || '—';
    if (cells[2]) cells[2].textContent = src.year || '—';
  }
}

function startTitleRename() {
  const src = currentSource();
  if (!src) return;
  const h2 = $('inspectorTitle');
  const inp = $('inspectorTitleInput');
  if (!h2 || !inp) return;
  h2.classList.add('hidden');
  inp.classList.remove('hidden');
  inp.value = src.customTitle || (src.title === '(Untitled)' ? '' : src.title) || '';
  inp.focus();
  inp.select();
}

function cancelTitleRename() {
  const h2 = $('inspectorTitle');
  const inp = $('inspectorTitleInput');
  if (h2) h2.classList.remove('hidden');
  if (inp) inp.classList.add('hidden');
}

function commitTitleRename() {
  const src = currentSource();
  const inp = $('inspectorTitleInput');
  if (!src || !inp || inp.classList.contains('hidden')) return;
  const next = inp.value.trim();
  // If user enters the exact auto-derived title or leaves blank, clear customTitle so automatic updates stay active
  src.customTitle = (next && next !== src.autoTitle) ? next : '';
  cancelTitleRename();
  syncInspectorTitleDisplay(src);
  scheduleSave(src, true);
  toast(src.customTitle ? `Renamed to "${src.customTitle}".` : 'Title synced automatically from fields.');
}

async function checkDuplicateBanner(src) {
  const banner = $('duplicateBanner');
  if (!banner || !src || src.deleted) return;
  try {
    const { duplicates } = await api('/api/sources/duplicates', {
      method: 'POST',
      body: { type: src.type, fields: src.fields, creators: src.creators, sourceUrl: src.sourceUrl, excludeId: src.id }
    });
    if (duplicates?.length) {
      const d = duplicates[0];
      $('duplicateBannerText').textContent = `Possible duplicate of “${d.title}”${d.year ? ` (${d.year})` : ''} — ${d.reason}.`;
      $('btnViewDuplicate').onclick = () => selectSource(d.id);
      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }
  } catch {
    banner.classList.add('hidden');
  }
}

function isFieldRequiredNow(src, field) {
  if (!field?.required) return false;
  const f = src?.fields || {};
  if (src.type === 'journal-article' && field.key === 'firstPage' && String(f.status || '').trim() !== '') return false;
  if (src.type === 'hk-legislation' && field.key === 'chapter' && String(f.year || '').trim() !== '') return false;
  return true;
}

function updateFieldValidationUI(src) {
  if (!src) return;
  const schema = TYPE_BY_ID[src.type] || SOURCE_TYPES[0];
  const fieldByKey = Object.fromEntries(schema.fields.map((f) => [f.key, f]));
  const isFresh = freshDraftIds.has(src.id);

  document.querySelectorAll('#fieldsForm .zfield-row[data-field]').forEach((row) => {
    const key = row.dataset.field;
    const field = fieldByKey[key];
    if (!field || field.kind === 'boolean') return;
    const req = isFieldRequiredNow(src, field);
    const val = String(src.fields?.[key] ?? '').trim();
    const isMissing = req && val === '';
    // Never show an error while the user is actively focused/typing in this field!
    const isFocused = focusedFieldKey === key;
    const shouldWarn = !src.deleted && isMissing && !isFocused && (!isFresh || touchedFieldKeys.has(key));
    row.classList.toggle('field-missing', shouldWarn);
    const msg = row.querySelector('.field-req-msg');
    if (msg) msg.classList.toggle('hidden', !shouldWarn);
    const inp = row.querySelector('input');
    if (inp) inp.setAttribute('aria-invalid', shouldWarn ? 'true' : 'false');
  });
}

function renderEditor(src) {
  const schema = TYPE_BY_ID[src.type] || SOURCE_TYPES[0];
  const colors = fieldColorsFor(schema);

  cancelTitleRename();
  $('trashBanner').classList.toggle('hidden', !src.deleted);
  $('inspectorTypeLabel').textContent = schema.name;
  $('inspectorRuleLabel').textContent = `AGLC4 r ${schema.aglcRule}`;
  syncInspectorTitleDisplay(src);
  $('notesCountPill').textContent = src.notes && src.notes.trim() ? '1' : '';
  updateTypePickerButton(schema.id);
  $('previewPinpoint').placeholder = schema.pinpointExample ? `e.g. ${schema.pinpointExample}` : 'Pinpoint';
  checkDuplicateBanner(src);

  // Render compact 2-column Zotero Fields (core fields upfront, specialist/misc fields bundled in collapsible drawer)
  const form = $('fieldsForm');
  form.innerHTML = '';
  const buildFieldRow = (field) => {
    const row = document.createElement('div');
    const cIdx = colors[field.key] || 1;
    row.className = `zfield-row hc-${cIdx}`;
    row.dataset.field = field.key;
    const lbl = document.createElement('label');
    lbl.className = 'zfield-label';
    const isNonEssential = field.kind !== 'boolean' && !field.misc && !isFieldRequiredNow(src, field);
    const alreadySaysOptional = /\boptional\b/i.test(field.label);
    const optHtml = (isNonEssential && !alreadySaysOptional) ? ' <span class="opt-tag">(optional)</span>' : '';
    lbl.innerHTML = `<span>${escapeHtml(field.label)}${optHtml}</span><span class="zdot" style="background:${DOT_COLORS[cIdx]}"></span>`;

    // Hovering anywhere on the row highlights the exact rendered span in Footnote & Bibliography!
    row.onmouseenter = () => setHoverField(field.key);
    row.onmouseleave = () => setHoverField(null);

    if (field.kind === 'boolean') {
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = Boolean(src.fields?.[field.key]);
      cb.style.width = '16px';
      cb.style.height = '16px';
      cb.onfocus = () => setFocusField(field.key);
      cb.onblur = () => setFocusField(null);
      cb.onchange = () => {
        src.fields[field.key] = cb.checked;
        updateLivePreview(src);
        scheduleSave(src);
      };
      row.append(lbl, cb);
    } else {
      const ctrl = document.createElement('div');
      ctrl.className = 'zfield-ctrl';

      const inp = document.createElement('input');
      inp.type = 'text';
      inp.className = 'zfield-input';
      inp.value = src.fields?.[field.key] ?? '';
      inp.placeholder = field.placeholder ? `e.g. ${field.placeholder}` : '';
      if (field.required) inp.setAttribute('aria-required', 'true');

      const errMsg = document.createElement('div');
      errMsg.className = 'field-req-msg hidden';
      errMsg.textContent = `${field.label} is required (AGLC4 r ${schema.aglcRule})`;

      inp.onfocus = () => {
        setFocusField(field.key);
        // Hide warning while actively typing in this field
        row.classList.remove('field-missing');
        errMsg.classList.add('hidden');
        inp.setAttribute('aria-invalid', 'false');
      };
      inp.onblur = () => {
        touchedFieldKeys.add(field.key);
        setFocusField(null);
        updateFieldValidationUI(src);
        flushPendingSave();
      };
      inp.oninput = () => {
        src.fields[field.key] = inp.value;
        syncInspectorTitleDisplay(src);
        updateLivePreview(src);
        // Re-evaluate other fields (e.g. forthcoming status) without showing an error on the active input
        updateFieldValidationUI(src);
        scheduleSave(src);
      };
      inp.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === 'Escape') {
          e.preventDefault();
          src.fields[field.key] = inp.value;
          syncInspectorTitleDisplay(src);
          updateLivePreview(src);
          scheduleSave(src);
          flushPendingSave();
          touchedFieldKeys.add(field.key);
          setFocusField(null);
          inp.blur();
        }
      };
      ctrl.append(inp, errMsg);
      row.append(lbl, ctrl);
    }
    return row;
  };

  const primaryFields = schema.fields.filter((f) => !f.misc);
  const miscFields = schema.fields.filter((f) => Boolean(f.misc));
  for (const field of primaryFields) form.appendChild(buildFieldRow(field));

  if (miscFields.length) {
    const filledMisc = miscFields.filter((f) => {
      const v = src.fields?.[f.key];
      return f.kind === 'boolean' ? Boolean(v) : (v != null && String(v).trim() !== '');
    }).length;
    const details = document.createElement('details');
    details.className = 'misc-drawer';
    if (filledMisc > 0) details.open = true;
    const sum = document.createElement('summary');
    sum.innerHTML = `<span>Miscellaneous / optional fields</span><span class="misc-count-pill">${filledMisc > 0 ? `${filledMisc} set · ` : ''}${miscFields.length}</span>`;
    const body = document.createElement('div');
    body.className = 'misc-drawer-body';
    for (const field of miscFields) body.appendChild(buildFieldRow(field));
    details.append(sum, body);
    form.appendChild(details);
  }

  // Creators
  const cSec = $('creatorsSection');
  if (schema.creatorRoles?.length) {
    cSec.classList.remove('hidden');
    renderCreatorsEditor(src, schema);
  } else {
    cSec.classList.add('hidden');
  }
  updateFieldValidationUI(src);

  // Source URL & PDFs
  $('metaSourceUrl').value = src.sourceUrl || '';
  $('openSourceUrl').href = src.sourceUrl || '#';
  $('openSourceUrl').classList.toggle('hidden', !src.sourceUrl);
  renderAttachments(src);

  // Linked Sources
  renderLinkedSources(src);

  // Collections & Tags
  renderEditorCollections(src);
  renderEditorTags(src);

  // Notes & Timestamps
  $('metaNotes').value = src.notes || '';
  $('inspectorTimestamps').textContent = `Added ${formatFullDate(src.createdAt)} · Modified ${formatFullDate(src.updatedAt)}`;

  updateLivePreview(src);
}

function renderCreatorsEditor(src, schema) {
  const host = $('creatorsList');
  host.innerHTML = '';
  src.creators = src.creators || [];
  src.creators.forEach((c, idx) => {
    const row = document.createElement('div');
    row.className = 'creator-row';
    row.onmouseenter = () => setHoverField('creators');
    row.onmouseleave = () => setHoverField(null);
    const roleSel = document.createElement('select');
    for (const r of schema.creatorRoles) {
      const opt = document.createElement('option');
      opt.value = r.role;
      opt.textContent = r.label;
      if ((c.role || 'author') === r.role) opt.selected = true;
      roleSel.appendChild(opt);
    }
    roleSel.onchange = () => { c.role = roleSel.value; updateLivePreview(src); scheduleSave(src); };

    const commitCreatorOnEnter = (el) => {
      el.onfocus = () => setFocusField('creators');
      el.onblur = () => { setFocusField(null); flushPendingSave(); };
      el.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === 'Escape') {
          e.preventDefault();
          syncInspectorTitleDisplay(src);
          updateLivePreview(src);
          scheduleSave(src);
          flushPendingSave();
          setFocusField(null);
          el.blur();
        }
      };
    };

    const firstInp = document.createElement('input');
    firstInp.placeholder = c.single ? '(Body)' : 'Given';
    firstInp.value = c.first || '';
    firstInp.disabled = Boolean(c.single);
    firstInp.oninput = () => { c.first = firstInp.value; syncInspectorTitleDisplay(src); updateLivePreview(src); scheduleSave(src); };
    commitCreatorOnEnter(firstInp);

    const lastInp = document.createElement('input');
    lastInp.placeholder = c.single ? 'Organisation' : 'Surname';
    lastInp.value = c.last || '';
    lastInp.oninput = () => { c.last = lastInp.value; syncInspectorTitleDisplay(src); updateLivePreview(src); scheduleSave(src); };
    commitCreatorOnEnter(lastInp);

    const lbl = document.createElement('label');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = Boolean(c.single);
    cb.onchange = () => {
      c.single = cb.checked;
      if (c.single) c.first = '';
      renderCreatorsEditor(src, schema);
      updateLivePreview(src);
      scheduleSave(src);
    };
    lbl.append(cb, 'Org');

    const del = document.createElement('button');
    del.className = 'copy-ico-btn';
    del.textContent = '×';
    del.onclick = () => {
      src.creators.splice(idx, 1);
      renderCreatorsEditor(src, schema);
      updateLivePreview(src);
      scheduleSave(src);
    };

    row.append(roleSel, firstInp, lastInp, lbl, del);
    host.appendChild(row);
  });
}

function renderAttachments(src) {
  const host = $('attachmentsList');
  host.innerHTML = '';
  const pdfIco = '<svg class="sf-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 2h5l3 3v9a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z"/><path d="M9.5 2v3h3"/></svg>';
  for (const att of src.attachments || []) {
    const row = document.createElement('div');
    row.className = 'att-row';
    const kb = att.size ? `${Math.max(1, Math.round(att.size / 1024))} KB` : '';
    row.innerHTML = `
      <span class="att-name" title="Open in LexCite PDF Reader">${pdfIco} ${escapeHtml(att.filename)}</span>
      <div class="row-gap">
        <span class="att-meta">${kb}</span>
        <button type="button" class="copy-ico-btn" data-act="del" title="Remove PDF">×</button>
      </div>`;
    row.querySelector('.att-name').onclick = () => openPdfInReader(att.id);
    row.querySelector('[data-act="del"]').onclick = async () => {
      if (!(await lexConfirm(`Remove "${att.filename}" from this source?`, { title: 'Remove PDF', okLabel: 'Remove', danger: true }))) return;
      await api(`/api/attachments/${att.id}`, { method: 'DELETE' });
      toast('PDF removed.');
      await reloadAll();
    };
    host.appendChild(row);
  }
}

function renderLinkedSources(src) {
  const sel = $('linkTargetSelect');
  sel.innerHTML = '<option value="">Link a related case, Act or article…</option>';
  const linkedIds = new Set((src.links || []).map((l) => l.targetId));
  for (const other of state.allActiveSources) {
    if (other.id === src.id || linkedIds.has(other.id)) continue;
    const o = document.createElement('option');
    o.value = other.id;
    o.textContent = `${other.title} (${other.year || other.type})`;
    sel.appendChild(o);
  }

  const host = $('linkedSourcesList');
  host.innerHTML = '';
  for (const l of src.links || []) {
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.innerHTML = `<span class="link-jump">${escapeHtml(l.title)}</span><button class="chip-x" title="Unlink">×</button>`;
    chip.querySelector('.link-jump').onclick = () => {
      const exists = state.sources.find((x) => x.id === l.targetId);
      if (exists) selectSource(l.targetId);
      else { state.navView = 'all'; state.filterCollection = ''; state.filterTag = ''; reloadAll().then(() => selectSource(l.targetId)); }
    };
    chip.querySelector('.chip-x').onclick = async () => {
      await api(`/api/sources/${src.id}/links/${l.targetId}`, { method: 'DELETE' });
      await reloadAll();
    };
    host.appendChild(chip);
  }
}

function renderEditorCollections(src) {
  const host = $('editorCollections');
  host.innerHTML = '';
  for (const col of state.collections) {
    const selected = (src.collections || []).includes(col.id);
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip' + (selected ? ' selected' : '');
    chip.textContent = col.name;
    chip.onclick = () => {
      src.collections = src.collections || [];
      if (selected) src.collections = src.collections.filter((x) => x !== col.id);
      else src.collections.push(col.id);
      renderEditorCollections(src);
      scheduleSave(src, 'meta');
    };
    host.appendChild(chip);
  }
}

function renderEditorTags(src) {
  const host = $('editorTagsList');
  host.innerHTML = '';
  (src.tags || []).forEach((tag, idx) => {
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.innerHTML = `<span>${escapeHtml(tag)}</span><button type="button" class="chip-x" aria-label="Remove tag">×</button>`;
    chip.querySelector('.chip-x').onclick = () => {
      src.tags.splice(idx, 1);
      renderEditorTags(src);
      scheduleSave(src, 'meta');
    };
    host.appendChild(chip);
  });
}

function updateLivePreview(src) {
  const schema = TYPE_BY_ID[src.type] || SOURCE_TYPES[0];
  const colors = fieldColorsFor(schema);
  const pin = $('previewPinpoint').value.trim();
  const p = renderSourcePreview(src, { pinpoint: pin }, colors);
  const sec = BIBLIOGRAPHY_SECTIONS[p.bibSection];
  $('previewFirst').innerHTML = p.first.annotatedHtml || '<span class="muted-inline">Fill fields below…</span>';
  $('previewSubsequent').innerHTML = p.subsequent.html;
  $('previewIbid').innerHTML = p.ibid.html;
  $('previewBibSection').textContent = `Bibliography · ${sec.code} ${sec.title}`;
  $('previewBib').innerHTML = p.bibliography.annotatedHtml || p.bibliography.html;
  $('btnCopyFootnote').onclick = () => copyRich(p.first.html, p.first.text);
  $('btnCopyBib').onclick = () => copyRich(p.bibliography.html, p.bibliography.text);

  // Two-way highlight: hover/click rendered spans in Footnote or Bibliography to highlight/focus their field!
  document.querySelectorAll('#previewFirst .mk, #previewBib .mk').forEach((span) => {
    const fk = span.dataset.field;
    if (!fk) return;
    span.onmouseenter = () => setHoverField(fk);
    span.onmouseleave = () => setHoverField(null);
    span.onclick = () => {
      if (fk === 'pinpoint') { $('previewPinpoint').focus(); return; }
      const inp = document.querySelector(`#fieldsForm .zfield-row[data-field="${fk}"] input`);
      if (inp) inp.focus();
    };
  });

  applyActiveHighlight();
}

let hoveredFieldKey = null;
let focusedFieldKey = null;

function setHoverField(key) {
  hoveredFieldKey = key;
  applyActiveHighlight();
}
function setFocusField(key) {
  focusedFieldKey = key;
  applyActiveHighlight();
}

function applyActiveHighlight() {
  const activeKey = hoveredFieldKey || focusedFieldKey;
  const citeCard = document.querySelector('#subtab-info .cite-card');
  if (citeCard) citeCard.classList.toggle('has-active-hl', Boolean(activeKey));

  document.querySelectorAll('#previewFirst .mk, #previewBib .mk').forEach((el) => {
    el.classList.toggle('active-hl', Boolean(activeKey && el.dataset.field === activeKey));
  });
  document.querySelectorAll('#fieldsForm .zfield-row').forEach((row) => {
    row.classList.toggle('hl-active', Boolean(activeKey && row.dataset.field === activeKey));
  });
  $('previewPinpoint').classList.toggle('hl-active', activeKey === 'pinpoint');
}

async function flushPendingSave() {
  if (!pendingSaveTask) return;
  clearTimeout(saveTimer);
  saveTimer = null;
  const task = pendingSaveTask;
  pendingSaveTask = null;
  await task();
}

function scheduleSave(src, immediate = false) {
  clearTimeout(saveTimer);
  const srcId = src.id;
  const payload = {
    type: src.type,
    fields: structuredClone(src.fields || {}),
    creators: structuredClone(src.creators || []),
    tags: structuredClone(src.tags || []),
    notes: src.notes || '',
    sourceUrl: src.sourceUrl || '',
    customTitle: src.customTitle || '',
    collections: structuredClone(src.collections || [])
  };
  const run = async () => {
    pendingSaveTask = null;
    try {
      const res = await api(`/api/sources/${srcId}`, { method: 'PUT', body: payload });
      const liveSrc = state.sources.find((x) => x.id === srcId);
      if (liveSrc) Object.assign(liveSrc, res.source);
      const liveAll = state.allActiveSources.find((x) => x.id === srcId);
      if (liveAll) Object.assign(liveAll, res.source);
      else if (res.source && !res.source.deleted) state.allActiveSources.unshift(res.source);
      if (state.selectedId === srcId && liveSrc) {
        syncInspectorTitleDisplay(liveSrc);
        $('notesCountPill').textContent = liveSrc.notes && liveSrc.notes.trim() ? '1' : '';
        clearTimeout(dupTimer);
        dupTimer = setTimeout(() => checkDuplicateBanner(liveSrc), 300);
      }
      renderTable();
      refreshLintBadge();
      if (immediate === 'meta') {
        // Targeted sidebar refresh (collections/tags/unfiled counts) without re-fetching essays or attachments
        const [sRes, cRes] = await Promise.all([api('/api/sources?view=' + encodeURIComponent(state.navView === 'trash' ? 'trash' : 'all')), api('/api/collections')]);
        state.counts = sRes.counts || state.counts;
        state.tags = sRes.tags || state.tags;
        state.collections = cRes.collections || state.collections;
        $('countAll').textContent = String(state.counts.active || 0);
        $('countUnfiled').textContent = String(state.counts.unfiled || 0);
        $('tagCountLabel').textContent = String(state.tags.length);
        renderSidebar();
        if (state.filterCollection || state.filterTag || state.navView === 'unfiled') {
          reloadAll();
        }
      } else if (immediate) {
        reloadAll();
      }
    } catch (err) {
      toast(`Save failed: ${err.message}`);
    }
  };
  pendingSaveTask = run;
  if (immediate) run();
  else saveTimer = setTimeout(run, 350);
}

/* ---------------- PDF Upload & Built-in Reader ---------------- */
async function uploadPdfToSource(sourceId, file) {
  const buf = await file.arrayBuffer();
  toast(`Attaching ${file.name}…`);
  const res = await api(`/api/sources/${sourceId}/attachments?filename=${encodeURIComponent(file.name)}`, {
    method: 'POST',
    rawBody: buf,
    headers: { 'Content-Type': file.type || 'application/pdf' }
  });
  toast(`Attached ${file.name} (${res.extractedChars > 0 ? 'indexed for In-files search' : 'saved'}).`);
  await reloadAll();
}

async function importStandalonePdf(file) {
  const buf = await file.arrayBuffer();
  toast(`Importing & scanning ${file.name}…`);
  const colParam = state.filterCollection ? `&collectionId=${encodeURIComponent(state.filterCollection)}` : '';
  const res = await api(`/api/pdfs/import?filename=${encodeURIComponent(file.name)}${colParam}`, {
    method: 'POST',
    rawBody: buf,
    headers: { 'Content-Type': file.type || 'application/pdf' }
  });
  await reloadAll();
  if (res.source) selectSource(res.source.id);
  toast(res.reason || `Imported ${file.name}`);
  return res;
}

function openPdfInReader(attachmentId) {
  state.selectedPdfId = attachmentId;
  switchView('pdfs');
}

async function deletePdfAttachment(att) {
  if (!att) return;
  if (!(await lexConfirm(`Delete PDF "${att.filename}"? Your source citation in the Library will remain intact.`, { title: 'Delete PDF', okLabel: 'Delete', danger: true }))) return;
  await api(`/api/attachments/${att.id}`, { method: 'DELETE' });
  if (state.selectedPdfId === att.id) {
    state.selectedPdfId = null;
    $('pdfFrame').removeAttribute('src');
  }
  await reloadAll();
  renderPdfsView();
  toast('PDF deleted');
}

function renderPdfsView() {
  const list = $('pdfsList');
  list.innerHTML = '';
  if (!state.attachments.length) {
    list.innerHTML = '<div class="empty-list-msg">No PDFs attached yet. Drag a PDF into the Library or click + Import PDF.</div>';
    $('pdfFrame').classList.add('hidden');
    $('pdfFrame').removeAttribute('src');
    $('pdfEmptyState').classList.remove('hidden');
    $('pdfCiteBody').classList.add('hidden');
    $('pdfCiteEmpty').classList.remove('hidden');
    return;
  }

  if (!state.selectedPdfId || !state.attachments.some((a) => a.id === state.selectedPdfId)) {
    state.selectedPdfId = state.attachments[0].id;
  }

  const pdfDocSvg = '<svg class="sf-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 2h5l3 3v9a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z"/><path d="M9.5 2v3h3"/></svg>';
  const trashSvg = '<svg class="sf-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4.5h10M6 4.5V3.2a.7.7 0 0 1 .7-.7h2.6a.7.7 0 0 1 .7.7v1.3M4.5 4.5l.6 8.3a1.2 1.2 0 0 0 1.2 1.2h3.4a1.2 1.2 0 0 0 1.2-1.2l.6-8.3"/></svg>';

  for (const att of state.attachments) {
    const isAct = att.id === state.selectedPdfId;
    const wrap = document.createElement('div');
    wrap.className = 'pdf-item-wrap' + (isAct ? ' active' : '');

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pdf-item' + (isAct ? ' active' : '');
    btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
    btn.innerHTML = `
      <div class="pdf-item-info">
        <div class="pdf-item-name">${pdfDocSvg}<span>${escapeHtml(att.filename)}</span></div>
        <div class="pdf-item-sub">${escapeHtml(att.sourceTitle || '(Untitled)')}</div>
      </div>`;
    btn.onclick = () => { state.selectedPdfId = att.id; renderPdfsView(); };

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'pdf-item-del';
    delBtn.title = 'Delete PDF';
    delBtn.setAttribute('aria-label', `Delete ${att.filename}`);
    delBtn.innerHTML = trashSvg;
    delBtn.onclick = (e) => {
      e.stopPropagation();
      deletePdfAttachment(att);
    };

    wrap.appendChild(btn);
    wrap.appendChild(delBtn);
    list.appendChild(wrap);
  }
  requestAnimationFrame(() => syncNativeSidebarPill(true));

  const activeAtt = state.attachments.find((a) => a.id === state.selectedPdfId);
  if (activeAtt) {
    $('pdfEmptyState').classList.add('hidden');
    $('pdfFrame').classList.remove('hidden');
    const url = `/api/attachments/${activeAtt.id}`;
    if ($('pdfFrame').getAttribute('src') !== url) $('pdfFrame').setAttribute('src', url);
    if ($('btnDeleteActivePdf')) {
      $('btnDeleteActivePdf').onclick = () => deletePdfAttachment(activeAtt);
    }

    const src = state.allActiveSources.find((s) => s.id === activeAtt.sourceId);
    if (src) {
      $('pdfCiteEmpty').classList.add('hidden');
      $('pdfCiteBody').classList.remove('hidden');
      const schema = TYPE_BY_ID[src.type];
      $('pdfSourceRule').textContent = `AGLC4 r ${schema?.aglcRule || ''}`;
      $('pdfSourceTitle').textContent = src.title || '(no title)';
      $('pdfNotes').value = src.notes || '';
      const updatePdfCite = () => {
        const p = renderSourcePreview(src, { pinpoint: $('pdfPinpoint').value.trim() });
        $('pdfPreviewFn').innerHTML = p.first.html;
        $('btnPdfCopyFn').onclick = () => copyRich(p.first.html, p.first.text);
      };
      $('pdfPinpoint').oninput = updatePdfCite;
      $('pdfPinpoint').onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === 'Escape') {
          e.preventDefault();
          updatePdfCite();
          $('pdfPinpoint').blur();
        }
      };
      updatePdfCite();

      $('pdfNotes').oninput = () => {
        src.notes = $('pdfNotes').value;
        scheduleSave(src);
      };
      $('btnJumpToSource').onclick = () => {
        switchView('library');
        selectSource(src.id);
      };
    }
  }
}

/* ---------------- Essay / Bibliography / Linter / Word Setup ---------------- */
function essaySourcePool() {
  const cid = state.essay?.collectionId || '';
  if (!cid) return state.allActiveSources;
  return state.allActiveSources.filter((s) => (s.collections || []).includes(cid));
}

function renderEssayToolbars() {
  const eSel = $('essaySelect');
  if (eSel) {
    eSel.innerHTML = '';
    const list = state.essays.length ? state.essays : [{ id: state.essay.id || 'default', title: state.essay.title || 'My Law Essay', footnoteCount: (state.essay.footnotes || []).length }];
    for (const es of list) {
      const o = document.createElement('option');
      o.value = es.id;
      o.textContent = `${es.title} (${es.footnoteCount ?? 0})`;
      if (es.id === state.essay.id) o.selected = true;
      eSel.appendChild(o);
    }
  }
  const cSel = $('essayCollectionFilter');
  if (cSel) {
    cSel.innerHTML = '<option value="">Entire Library</option>';
    for (const c of state.collections) {
      const o = document.createElement('option');
      o.value = c.id;
      o.textContent = `${c.name} (${c.count})`;
      if (c.id === (state.essay.collectionId || '')) o.selected = true;
      cSel.appendChild(o);
    }
  }
  if ($('essayHeading')) {
    $('essayHeading').textContent = state.essay.title || 'Essay Footnote Planner';
  }
  if ($('btnDeleteEssay')) {
    $('btnDeleteEssay').disabled = (state.essays || []).length <= 1;
  }
}

const openEssayMiscKeys = new Set();

function renderEssayView() {
  renderEssayToolbars();
  const host = $('essayBuilder');
  host.innerHTML = '';
  const fns = state.essay.footnotes || [];
  const scopedPool = essaySourcePool();
  const allPool = state.allActiveSources;
  const sourceMap = new Map(allPool.map((s) => [s.id, s]));

  if (!fns.length) {
    const colName = state.collections.find((c) => c.id === state.essay.collectionId)?.name;
    host.innerHTML = `<p class="muted-sm" style="padding:14px 4px">No footnotes in this draft yet. ${colName ? `Scoped to <strong>${escapeHtml(colName)}</strong> (${scopedPool.length} sources). ` : ''}Click <strong>+ Add Footnote</strong> above to start.</p>`;
  }

  fns.forEach((fn, idx) => {
    const card = document.createElement('div');
    card.className = 'fn-card';
    card.innerHTML = `
      <div class="fn-card-head">
        <span>Footnote ${idx + 1}</span>
        <div class="row-gap">
          <button class="btn-subtle btn-xs" data-act="add">+ Source</button>
          <button class="btn-subtle btn-xs" data-act="up">↑</button>
          <button class="btn-subtle btn-xs" data-act="down">↓</button>
          <button class="btn-danger-sm" data-act="del">×</button>
        </div>
      </div>`;
    card.querySelector('[data-act="add"]').onclick = () => {
      const pickPool = scopedPool.length ? scopedPool : allPool;
      if (!pickPool.length) return;
      fn.items.push({ sourceId: pickPool[0].id, pinpoint: '' });
      persistAndRenderEssay();
    };
    card.querySelector('[data-act="up"]').onclick = () => { if (idx === 0) return; [fns[idx - 1], fns[idx]] = [fns[idx], fns[idx - 1]]; persistAndRenderEssay(); };
    card.querySelector('[data-act="down"]').onclick = () => { if (idx === fns.length - 1) return; [fns[idx + 1], fns[idx]] = [fns[idx], fns[idx + 1]]; persistAndRenderEssay(); };
    card.querySelector('[data-act="del"]').onclick = () => { fns.splice(idx, 1); persistAndRenderEssay(); };

    (fn.items || []).forEach((it, j) => {
      const wrap = document.createElement('div');
      wrap.className = 'fn-item-wrap';
      const row = document.createElement('div');
      row.className = 'fn-item-row';
      const sel = document.createElement('select');
      // Always show sources in the selected Collection scope (plus the currently chosen source if from outside the collection)
      const optionsPool = scopedPool.slice();
      if (it.sourceId && !optionsPool.some((s) => s.id === it.sourceId)) {
        const curSrc = allPool.find((s) => s.id === it.sourceId);
        if (curSrc) optionsPool.unshift(curSrc);
      }
      for (const s of optionsPool) {
        const o = document.createElement('option');
        o.value = s.id;
        o.textContent = `${s.title} (${s.year || s.type})`;
        if (s.id === it.sourceId) o.selected = true;
        sel.appendChild(o);
      }
      sel.onchange = () => { it.sourceId = sel.value; updateCardLint(); persistAndRenderEssay({ rebuild: false }); };
      const blurOnEnter = (el) => {
        el.onkeydown = (e) => {
          if (e.key === 'Enter' || e.key === 'Escape') {
            e.preventDefault();
            persistAndRenderEssay({ rebuild: false });
            el.blur();
          }
        };
      };
      const pin = Object.assign(document.createElement('input'), { placeholder: 'Pinpoint', value: it.pinpoint || '' });
      pin.oninput = () => { it.pinpoint = pin.value; updateCardLint(); persistAndRenderEssay({ rebuild: false }); };
      blurOnEnter(pin);
      const judge = Object.assign(document.createElement('input'), { placeholder: 'Judge', value: it.judge || '' });
      judge.oninput = () => { it.judge = judge.value; updateCardLint(); persistAndRenderEssay({ rebuild: false }); };
      blurOnEnter(judge);
      const rm = Object.assign(document.createElement('button'), { className: 'copy-ico-btn', textContent: '×' });
      rm.onclick = () => { fn.items.splice(j, 1); if (!fn.items.length) fns.splice(idx, 1); persistAndRenderEssay(); };
      row.append(sel, pin, judge, rm);
      wrap.appendChild(row);

      // Collapsible Miscellaneous Options per citation item (Prefix, Suffix, Quote Clause, Omit Case Name, Referral/History)
      const miscKey = `${fn.id || idx}:${j}`;
      const countItemMisc = () => {
        let c = 0;
        if (it.prefix) c++;
        if (it.suffix) c++;
        if (it.quoteClause) c++;
        if (it.omitCaseName) c++;
        if (it.legislativeStatus) c++;
        if (it.citing?.relation && it.citing?.sourceId) c++;
        return c;
      };

      const misc = document.createElement('details');
      misc.className = 'fn-misc-drawer';
      if (openEssayMiscKeys.has(miscKey)) misc.open = true;
      misc.ontoggle = () => {
        if (misc.open) openEssayMiscKeys.add(miscKey);
        else openEssayMiscKeys.delete(miscKey);
      };
      const sum = document.createElement('summary');
      const updateMiscSummary = () => {
        const c = countItemMisc();
        sum.innerHTML = `<span>Miscellaneous options</span>${c ? `<span class="misc-count-pill">${c} active</span>` : ''}`;
      };
      updateMiscSummary();
      const grid = document.createElement('div');
      grid.className = 'fn-misc-grid';

      const pre = Object.assign(document.createElement('input'), { placeholder: 'Prefix (e.g. See, eg,)', value: it.prefix || '' });
      pre.oninput = () => { it.prefix = pre.value; updateMiscSummary(); updateCardLint(); persistAndRenderEssay({ rebuild: false }); };
      blurOnEnter(pre);
      const suf = Object.assign(document.createElement('input'), { placeholder: 'Suffix (optional)', value: it.suffix || '' });
      suf.oninput = () => { it.suffix = suf.value; updateMiscSummary(); updateCardLint(); persistAndRenderEssay({ rebuild: false }); };
      blurOnEnter(suf);

      const qSel = document.createElement('select');
      qSel.innerHTML = `
        <option value="">Quotation clause (r 1.5.7)</option>
        <option value="(emphasis added)">(emphasis added)</option>
        <option value="(emphasis in original)">(emphasis in original)</option>
        <option value="(emphasis altered)">(emphasis altered)</option>
        <option value="(emphasis omitted)">(emphasis omitted)</option>
        <option value="(citations omitted)">(citations omitted)</option>
        <option value="(emphasis added) (citations omitted)">(emphasis added) (citations omitted)</option>
        <option value="(emphasis in original) (citations omitted)">(emphasis in original) (citations omitted)</option>`;
      qSel.value = it.quoteClause || '';
      qSel.onchange = () => { it.quoteClause = qSel.value; updateMiscSummary(); updateCardLint(); persistAndRenderEssay({ rebuild: false }); };

      const legInp = Object.assign(document.createElement('input'), { placeholder: 'Leg. status (r 3.8, e.g. as enacted)', value: it.legislativeStatus || '' });
      legInp.oninput = () => { it.legislativeStatus = legInp.value; updateMiscSummary(); updateCardLint(); persistAndRenderEssay({ rebuild: false }); };
      blurOnEnter(legInp);

      const relSel = document.createElement('select');
      relSel.innerHTML = `
        <option value="">No secondary ref</option>
        <optgroup label="Referrals (r 1.3)">
          <option value="citing">citing</option>
          <option value="cited in">cited in</option>
          <option value="quoting">quoting</option>
          <option value="quoted in">quoted in</option>
          <option value="discussing">discussing</option>
          <option value="discussed in">discussed in</option>
        </optgroup>
        <optgroup label="Case History (r 2.5)">
          <option value="affd">affd</option>
          <option value="revd">revd</option>
        </optgroup>
        <optgroup label="Legislative History (r 3.8)">
          <option value="as amended by">as amended by</option>
          <option value="later amended by">later amended by</option>
          <option value="amending">amending</option>
          <option value="as repealed by">as repealed by</option>
          <option value="repealing">repealing</option>
          <option value="as inserted by">as inserted by</option>
          <option value="inserting">inserting</option>
        </optgroup>`;
      relSel.value = it.citing?.relation || '';

      const targetSel = document.createElement('select');
      targetSel.innerHTML = '<option value="">Target source…</option>';
      for (const s of allPool) {
        const o = document.createElement('option');
        o.value = s.id;
        o.textContent = `${s.title} (${s.year || s.type})`;
        if (s.id === it.citing?.sourceId) o.selected = true;
        targetSel.appendChild(o);
      }
      const targetPin = Object.assign(document.createElement('input'), {
        className: 'fn-misc-full',
        placeholder: 'Target pinpoint (optional)',
        value: it.citing?.pinpoint || ''
      });
      blurOnEnter(targetPin);
      const toggleCitingInputs = () => {
        const has = Boolean(relSel.value);
        targetSel.classList.toggle('hidden', !has);
        targetPin.classList.toggle('hidden', !has);
      };
      toggleCitingInputs();
      const syncCiting = () => {
        if (relSel.value && targetSel.value) {
          it.citing = { relation: relSel.value, sourceId: targetSel.value, pinpoint: targetPin.value.trim() };
        } else if (relSel.value) {
          it.citing = { relation: relSel.value, sourceId: '', pinpoint: targetPin.value.trim() };
        } else {
          delete it.citing;
        }
        toggleCitingInputs();
        updateMiscSummary();
        updateCardLint();
        persistAndRenderEssay({ rebuild: false });
      };
      relSel.onchange = syncCiting;
      targetSel.onchange = syncCiting;
      targetPin.oninput = syncCiting;

      const omitLbl = document.createElement('label');
      omitLbl.className = 'fn-misc-check';
      const omitCb = Object.assign(document.createElement('input'), { type: 'checkbox', checked: Boolean(it.omitCaseName) });
      omitCb.onchange = () => { it.omitCaseName = omitCb.checked; updateMiscSummary(); updateCardLint(); persistAndRenderEssay({ rebuild: false }); };
      omitLbl.append(omitCb, 'Omit case name (r 2.1.15)');

      grid.append(pre, suf, qSel, legInp, relSel, targetSel, targetPin, omitLbl);
      misc.append(sum, grid);
      wrap.appendChild(misc);
      card.appendChild(wrap);
    });

    // Live footnote-level AGLC4 lint checks (r 1.1.7 spans, r 2.4 judge titles, r 3.3 parallel statutes)
    const warn = document.createElement('div');
    warn.className = 'fn-lint-bar hidden';
    function updateCardLint() {
      const fnIssues = lintFootnoteItems(fn.items || [], sourceMap);
      warn.classList.toggle('hidden', !fnIssues.length);
      warn.innerHTML = fnIssues.map((iss) => `<div><strong>[r ${escapeHtml(iss.rule)}]</strong> ${escapeHtml(iss.message)}</div>`).join('');
    }
    updateCardLint();
    card.appendChild(warn);

    host.appendChild(card);
  });

  renderEssayOutputOnly();
}

function renderEssayOutputOnly() {
  const fns = state.essay.footnotes || [];
  const allPool = state.allActiveSources;
  const result = formatDocument(fns, allPool, { shortTitleOnlyWhenRepeated: true });
  $('essayOutput').innerHTML = result.footnotes.length
    ? result.footnotes.map((f) => `<div class="fn-rendered"><span class="fn-num">${f.noteNumber}</span><div>${f.html}</div></div>`).join('')
    : '<p class="muted-sm">Add a footnote to draft your AGLC4 sequence.</p>';
  $('btnCopyEssay').onclick = () => {
    if (!result.footnotes.length) return toast('No footnotes to copy yet.');
    const html = result.footnotes.map((f) => `<p>${f.noteNumber}. ${f.html}</p>`).join('');
    const text = result.footnotes.map((f) => `${f.noteNumber}. ${f.text}`).join('\n');
    copyRich(html, text);
  };
  renderEssayBibScopeOptions();
  renderEssayBibliography(result);
}

let essaySaveTimer = null;
function persistAndRenderEssay({ rebuild = true } = {}) {
  const curSummary = state.essays.find((x) => x.id === state.essay.id);
  if (curSummary) {
    curSummary.title = state.essay.title;
    curSummary.collectionId = state.essay.collectionId || '';
    curSummary.footnoteCount = (state.essay.footnotes || []).length;
  }
  if (rebuild) renderEssayView();
  else renderEssayOutputOnly();
  clearTimeout(essaySaveTimer);
  const id = state.essay.id || 'default';
  essaySaveTimer = setTimeout(() => api(`/api/essays/${encodeURIComponent(id)}`, { method: 'PUT', body: state.essay }), 300);
}

function renderEssayBibScopeOptions() {
  const sel = $('essayBibScope');
  if (!sel) return;
  const target = state.essayBibScope || 'draft';
  sel.innerHTML = '';

  const draftOpt = document.createElement('option');
  draftOpt.value = 'draft';
  draftOpt.textContent = 'This Essay Draft';
  sel.appendChild(draftOpt);

  for (const c of state.collections) {
    const o = document.createElement('option');
    o.value = `col:${c.id}`;
    o.textContent = `Collection: ${c.name} (${c.count})`;
    sel.appendChild(o);
  }

  const allOpt = document.createElement('option');
  allOpt.value = 'all';
  allOpt.textContent = `Entire Library (${state.allActiveSources.length})`;
  sel.appendChild(allOpt);

  const hasOpt = [...sel.options].some((o) => o.value === target);
  sel.value = hasOpt ? target : 'draft';
  if (!hasOpt) state.essayBibScope = 'draft';
}

async function renderEssayBibliography(liveResult = null) {
  const scope = state.essayBibScope || 'draft';
  const outEl = $('essayBibOutput');
  const subEl = $('essayBibSubtitle');
  const copyBtn = $('btnCopyEssayBib');
  if (!outEl) return;

  if (scope === 'draft') {
    const res = liveResult || formatDocument(state.essay?.footnotes || [], state.allActiveSources, { shortTitleOnlyWhenRepeated: true });
    const bib = res.bibliography;
    const fnCount = (state.essay?.footnotes || []).length;
    if (subEl) {
      subEl.textContent = `AGLC4 Rule 1.13 · Synced live with "${state.essay?.title || 'My Law Essay'}" (${fnCount} footnote${fnCount === 1 ? '' : 's'}).`;
    }
    outEl.innerHTML = bib.html || '<p class="muted-sm">No cited sources yet — add footnotes above to generate your Section A–E bibliography automatically.</p>';
    if (copyBtn) {
      copyBtn.onclick = () => {
        if (!bib.text) return toast('No bibliography entries to copy yet.');
        copyRich(bib.wordHtml || bib.html, bib.text);
      };
    }
    return;
  }

  const cid = scope.startsWith('col:') ? scope.slice('col:'.length) : '';
  try {
    const { bibliography } = await api('/api/bibliography' + (cid ? `?collectionId=${encodeURIComponent(cid)}` : ''));
    if (subEl) {
      const colName = cid ? state.collections.find((c) => c.id === cid)?.name : '';
      subEl.textContent = colName
        ? `AGLC4 Rule 1.13 · All sources in collection "${colName}" (Sections A–E).`
        : 'AGLC4 Rule 1.13 · Entire Library grouped into Sections A–E.';
    }
    outEl.innerHTML = bibliography.html || '<p class="muted-sm">No sources in this selection.</p>';
    if (copyBtn) {
      copyBtn.onclick = () => {
        if (!bibliography.text) return toast('No bibliography entries to copy yet.');
        copyRich(bibliography.wordHtml || bibliography.html, bibliography.text);
      };
    }
  } catch (err) {
    outEl.innerHTML = `<p class="muted-sm">${escapeHtml(err.message || 'Could not load bibliography.')}</p>`;
  }
}

function renderLintScopeOptions() {
  const sel = $('lintCollectionFilter');
  if (!sel) return;
  const target = state.lintScope || '';
  sel.innerHTML = '';

  const allOpt = document.createElement('option');
  allOpt.value = '';
  allOpt.textContent = `Entire Library (${state.counts.active || state.allActiveSources.length})`;
  sel.appendChild(allOpt);

  const unfiledOpt = document.createElement('option');
  unfiledOpt.value = '__unfiled__';
  unfiledOpt.textContent = `Unfiled Sources (${state.counts.unfiled || 0})`;
  sel.appendChild(unfiledOpt);

  for (const c of state.collections) {
    const o = document.createElement('option');
    o.value = c.id;
    o.textContent = `Collection: ${c.name} (${c.count})`;
    sel.appendChild(o);
  }

  const hasOpt = [...sel.options].some((o) => o.value === target);
  sel.value = hasOpt ? target : '';
  if (!hasOpt) state.lintScope = '';
}

async function refreshLintBadge() {
  const { report } = await api('/api/lint');
  state.lintReport = report;
  const n = report.withIssues.length;
  $('lintBadge').textContent = String(n);
  $('lintBadge').classList.toggle('hidden', n === 0);
  syncNativeState();
}

async function renderLinterView() {
  await flushPendingSave();
  renderLintScopeOptions();
  const scope = state.lintScope || '';
  let lintUrl = '/api/lint';
  let scopeLabel = 'Entire Library';
  if (scope === '__unfiled__') {
    lintUrl = '/api/lint?view=unfiled';
    scopeLabel = 'Unfiled Sources';
  } else if (scope) {
    lintUrl = `/api/lint?collectionId=${encodeURIComponent(scope)}`;
    const col = state.collections.find((c) => c.id === scope);
    scopeLabel = col ? `Collection “${col.name}”` : 'Selected Collection';
  }

  const { report } = await api(lintUrl);
  state.lintScopedReport = report;
  refreshLintBadge();
  const fixable = report.withIssues.filter((x) => x.fix);
  $('btnApplyAllFixes').classList.toggle('hidden', !fixable.length);
  $('lintSummary').textContent = `${scopeLabel}: ${report.clean} of ${report.total} sources are 100% AGLC4-clean (${report.withIssues.length} need attention).`;

  const host = $('lintResults');
  host.innerHTML = '';
  if (!report.withIssues.length) {
    host.innerHTML = `<div class="lint-item" style="border-color:var(--ok-border);background:var(--ok-bg)">All ${report.total} source${report.total === 1 ? '' : 's'} in ${escapeHtml(scopeLabel)} pass every deterministic AGLC4 rule.</div>`;
    return;
  }
  for (const item of report.withIssues) {
    const src = state.allActiveSources.find((s) => s.id === item.id) || state.sources.find((s) => s.id === item.id);
    const displayTitle = item.title || src?.title || '(Untitled)';
    const card = document.createElement('div');
    card.className = 'lint-item';
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
        <strong>${escapeHtml(displayTitle)}</strong>
        <div class="row-gap">
          <button class="btn-subtle btn-xs" data-act="open">Inspect</button>
          ${item.fix ? '<button class="btn-blue btn-xs" data-act="fix">Auto-Fix</button>' : ''}
        </div>
      </div>
      ${item.issues.map((i) => `<div class="lint-issue ${i.severity}"><strong>[AGLC4 r ${escapeHtml(i.rule)}]</strong> ${escapeHtml(i.message)}</div>`).join('')}
    `;
    card.querySelector('[data-act="open"]').onclick = async () => {
      switchView('library');
      if (!state.sources.some((s) => s.id === item.id)) {
        state.navView = 'all';
        state.filterCollection = '';
        state.filterTag = '';
        state.searchQuery = '';
        if ($('searchInput')) $('searchInput').value = '';
        await reloadAll();
      }
      selectSource(item.id);
    };
    const fb = card.querySelector('[data-act="fix"]');
    if (fb) {
      fb.onclick = async () => {
        await api('/api/lint/apply', { method: 'POST', body: { fixes: [{ id: item.id, fix: item.fix }] } });
        toast('Applied AGLC4 fix.');
        await reloadAll();
        renderLinterView();
      };
    }
    host.appendChild(card);
  }
}

async function renderWordSetupView() {
  const h = await api('/api/health');
  $('wordDbPath').textContent = h.dbPath || '~/.lexcite/lexcite.sqlite';
  const cards = [
    { title: 'Local Studio Server', ok: true, val: 'Running', sub: `http://localhost:${h.httpPort || 38480}` },
    { title: 'Word HTTPS Endpoint', ok: Boolean(h.httpsPort), val: h.httpsPort ? (h.officeCertInstalled ? 'Trusted & Ready' : 'Running (Trust Cert)') : 'Stopped', sub: h.httpsPort ? `https://localhost:${h.httpsPort}` : '' },
    { title: 'Word Add-in Manifest', ok: Boolean(h.wordManifestInstalled), val: h.wordManifestInstalled ? 'Installed in Word' : 'Not Installed Yet', sub: h.wordManifestInstalled ? 'Word → Home → Add-ins' : 'Click Install below' }
  ];
  $('wordStatusCards').innerHTML = cards.map((c) => `
    <div class="status-card ${c.ok ? 'ok' : 'warn'}">
      <div class="status-card-title">${escapeHtml(c.title)}</div>
      <div class="status-card-val">${c.ok ? '✓ ' : '• '}${escapeHtml(c.val)}</div>
      <div class="status-card-sub">${escapeHtml(c.sub)}</div>
    </div>
  `).join('');
}

/* ---------------- View Switching & Event Wiring ---------------- */
function switchView(name) {
  const valid = new Set(['library', 'essay', 'linter', 'word', 'pdfs']);
  const target = valid.has(name) ? name : 'library';
  if (state.activeView === 'library' && target !== 'library' && state.selectedId) {
    freshDraftIds.delete(state.selectedId);
  }
  state.activeView = target;
  document.querySelectorAll('.seg-tab').forEach((t) => t.classList.toggle('active', t.dataset.view === target));
  $('btnOpenPdfsTab')?.classList.toggle('active', target === 'pdfs');
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('hidden', v.id !== `view-${target}`));
  if (target === 'pdfs') renderPdfsView();
  if (target === 'essay') flushPendingSave().then(() => renderEssayView());
  if (target === 'linter') flushPendingSave().then(() => renderLinterView());
  if (target === 'word') renderWordSetupView();
  syncNativeSidebar();
  syncNativeState();
}

function bindEvents() {
  // Native macOS full-bleed windowbar drag & double-click zoom
  const wb = $('windowbar');
  if (wb && window.webkit?.messageHandlers?.lexciteWindow) {
    wb.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || e.target.closest('button, a, input, select')) return;
      window.webkit.messageHandlers.lexciteWindow.postMessage('drag');
    });
    wb.addEventListener('dblclick', (e) => {
      if (e.target.closest('button, a, input, select')) return;
      window.webkit.messageHandlers.lexciteWindow.postMessage('zoom');
    });
  }

  document.querySelectorAll('[data-view]').forEach((el) => {
    el.onclick = () => switchView(el.dataset.view);
  });

  // Sidebar nav
  document.querySelectorAll('.side-item[data-nav]').forEach((btn) => {
    btn.onclick = () => {
      state.navView = btn.dataset.nav;
      state.filterCollection = '';
      state.filterTag = '';
      reloadAll();
    };
  });

  $('btnAddCollection').onclick = async () => {
    const name = await lexPrompt('New Collection', '', { placeholder: 'e.g. Torts, Equity, Evidence', okLabel: 'Create' });
    if (!name || !name.trim()) return;
    await api('/api/collections', { method: 'POST', body: { name: name.trim() } });
    const cRes = await api('/api/collections');
    state.collections = cRes.collections || [];
    renderSidebar();
    const cur = currentSource();
    if (cur) renderEditorCollections(cur);
    toast(`Created collection "${name.trim()}".`);
  };

  // Filter strip
  document.querySelectorAll('.filter-pill').forEach((p) => {
    p.onclick = () => {
      document.querySelectorAll('.filter-pill').forEach((x) => x.classList.remove('active'));
      p.classList.add('active');
      state.filterCategory = p.dataset.cat;
      renderTable();
    };
  });

  // Sortable columns
  document.querySelectorAll('.source-table th.sortable').forEach((th) => {
    th.onclick = () => {
      if (suppressNextSortClick) return;
      const k = th.dataset.sort;
      if (state.sortBy === k) state.sortDir *= -1;
      else { state.sortBy = k; state.sortDir = 1; }
      saveCustomOrder();
      renderTable();
    };
  });

  // Multi-select bulk bar buttons & context menu dismissal
  $('btnBulkCopyFn').onclick = () => bulkCopyFootnotes(getSelectedSources());
  $('btnBulkDuplicate').onclick = () => bulkDuplicateSources(getSelectedSources());
  $('btnBulkTrash').onclick = () => bulkTrashSources(getSelectedSources().map((s) => s.id));
  $('btnBulkRestore').onclick = () => bulkRestoreSources(getSelectedSources().map((s) => s.id));
  $('btnBulkDeleteForever').onclick = () => bulkDeleteForever(getSelectedSources().map((s) => s.id));
  $('btnBulkClear').onclick = () => {
    state.selectedIds = new Set(state.selectedId ? [state.selectedId] : []);
    renderTable();
  };
  document.addEventListener('click', (e) => {
    if (!e.target?.closest?.('#rowContextMenu')) closeRowContextMenu();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeRowContextMenu();
  });
  document.querySelector('.table-scroll')?.addEventListener('scroll', closeRowContextMenu, { passive: true });

  // Search + In files toggle
  $('searchInput').oninput = (e) => {
    state.searchQuery = e.target.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => reloadAll(), 180);
  };
  $('btnInFiles').onclick = () => {
    state.inFiles = !state.inFiles;
    $('btnInFiles').classList.toggle('active', state.inFiles);
    reloadAll();
  };

  // Magic-wand paste bar
  $('btnToggleMagic').onclick = () => {
    const hidden = $('quickAddForm').classList.toggle('hidden');
    $('btnToggleMagic').classList.toggle('active', !hidden);
    if (!hidden) $('quickInput').focus();
    syncNativeState();
  };
  $('btnCloseMagic').onclick = () => {
    $('quickAddForm').classList.add('hidden');
    $('btnToggleMagic').classList.remove('active');
    syncNativeState();
  };
  $('quickAddForm').onsubmit = async (e) => {
    e.preventDefault();
    const raw = $('quickInput').value.trim();
    if (!raw) return;
    const statusEl = $('quickStatus');
    const setQuickStatus = (msg, cls = '') => {
      statusEl.className = `magic-status${cls ? ` status-${cls}` : ''}`;
      statusEl.textContent = msg;
    };
    setQuickStatus('Parsing & looking up…');
    try {
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      const { result } = await api('/api/lookup', { method: 'POST', body: { input: raw, offline } });

      // Graceful unparseable paste handling: warn clearly instead of creating a junk record!
      if (result.unparseable) {
        statusEl.className = 'magic-status status-err';
        statusEl.innerHTML = `${escapeHtml(result.warning || 'Could not recognise that citation.')} <button type="button" class="inline-action-btn" id="btnCreateBlankFromMagic">Create blank source</button>`;
        $('btnCreateBlankFromMagic').onclick = () => $('btnNewManual').click();
        return;
      }

      // Duplicate check BEFORE saving!
      const { duplicates } = await api('/api/sources/duplicates', {
        method: 'POST',
        body: { type: result.type, fields: result.fields || {}, creators: result.creators || [], sourceUrl: result.sourceUrl || '' }
      });
      if (duplicates?.length) {
        const d = duplicates[0];
        const ok = await lexConfirm(
          `“${d.title}”${d.year ? ` (${d.year})` : ''}\nMatch: ${d.reason}\n\nAdd another copy anyway, or open the existing source?`,
          { title: 'Possible Duplicate Detected', okLabel: 'Add Anyway', cancelLabel: 'Open Existing' }
        );
        if (!ok) {
          setQuickStatus(`Opened existing source “${d.title}”.`, 'warn');
          selectSource(d.id);
          return;
        }
      }

      await flushPendingSave();
      const toCreate = [result, ...(result.multiSource && Array.isArray(result.additionalParsed) ? result.additionalParsed : [])];
      let firstCreated = null;
      for (const item of toCreate) {
        const { source } = await api('/api/sources', {
          method: 'POST',
          body: {
            type: item.type,
            fields: item.fields || {},
            creators: item.creators || [],
            sourceUrl: item.sourceUrl || '',
            collections: state.filterCollection ? [state.filterCollection] : []
          }
        });
        if (!firstCreated) firstCreated = source;
      }
      $('quickInput').value = '';
      const msgText = [result.warning, ...(result.notes || [])].filter(Boolean).join(' ');
      const statusCls = (result.status === 'offline' || result.status === 'not_found' || result.status === 'partial' || result.warning) ? 'warn' : 'ok';
      setQuickStatus(
        toCreate.length > 1 ? `Added ${toCreate.length} sources from multi-source paste. ${msgText}`.trim() : msgText,
        statusCls
      );
      await reloadAll();
      if (firstCreated) {
        selectSource(firstCreated.id);
        if (result.pinpoint) {
          $('previewPinpoint').value = result.pinpoint;
          updateLivePreview(currentSource());
        }
      }
      toast(toCreate.length > 1 ? `Added ${toCreate.length} sources` : `Added ${firstCreated?.title || firstCreated?.type}`);
    } catch (err) {
      setQuickStatus(err.message || 'Lookup failed — check your connection and try again.', 'err');
    }
  };

  // + New manual source (completely fresh slate — flushes previous source & clears all transient inputs)
  $('btnNewManual').onclick = async () => {
    await flushPendingSave();
    closeTypePicker();
    cancelTitleRename();
    setHoverField(null);
    setFocusField(null);
    if ($('previewPinpoint')) $('previewPinpoint').value = '';
    if ($('addTagInput')) $('addTagInput').value = '';
    if ($('quickInput')) $('quickInput').value = '';
    if ($('quickStatus')) { $('quickStatus').textContent = ''; $('quickStatus').className = 'magic-status'; }
    if ($('duplicateBanner')) $('duplicateBanner').classList.add('hidden');
    // Reset inspector sub-tab to Info
    document.querySelectorAll('.subtab').forEach((x) => x.classList.toggle('active', x.dataset.subtab === 'info'));
    $('subtab-info')?.classList.remove('hidden');
    $('subtab-notes')?.classList.add('hidden');

    const { source } = await api('/api/sources', {
      method: 'POST',
      body: {
        type: 'case-mnc',
        fields: {},
        creators: [],
        tags: [],
        notes: '',
        sourceUrl: '',
        customTitle: '',
        collections: state.filterCollection ? [state.filterCollection] : []
      }
    });
    if (state.navView === 'trash') state.navView = 'all';
    freshDraftIds.add(source.id);
    touchedFieldKeys = new Set();
    await reloadAll();
    selectSource(source.id);
    const firstInput = document.querySelector('#fieldsForm input[type="text"]');
    if (firstInput) firstInput.focus();
  };

  // Inline citation display-title rename handlers
  if ($('inspectorTitle')) $('inspectorTitle').onclick = startTitleRename;
  if ($('btnRenameSource')) $('btnRenameSource').onclick = startTitleRename;
  if ($('inspectorTitleInput')) {
    $('inspectorTitleInput').onkeydown = (e) => {
      if (e.key === 'Enter') { e.preventDefault(); commitTitleRename(); }
      else if (e.key === 'Escape') { e.preventDefault(); cancelTitleRename(); }
    };
    $('inspectorTitleInput').onblur = commitTitleRename;
  }
  if ($('btnResetAutoTitle')) {
    $('btnResetAutoTitle').onclick = () => {
      const src = currentSource();
      if (!src) return;
      src.customTitle = '';
      syncInspectorTitleDisplay(src);
      scheduleSave(src, true);
      toast('Reverted to automatic title from fields.');
    };
  }

  // Standalone PDF Import buttons + Drag-drop on Center Table
  const handleGlobalPdfFiles = async (files) => {
    for (const f of files) {
      if (f.name.toLowerCase().endsWith('.pdf') || f.type === 'application/pdf') {
        const res = await importStandalonePdf(f);
        if (document.getElementById('view-pdfs').classList.contains('hidden') === false && res.attachment) {
          state.selectedPdfId = res.attachment.id;
          renderPdfsView();
        }
      }
    }
  };
  $('btnImportPdf').onclick = () => $('globalPdfInput').click();
  $('btnPdfViewImport').onclick = () => $('globalPdfInput').click();
  $('globalPdfInput').onchange = async (e) => {
    if (e.target.files?.length) await handleGlobalPdfFiles([...e.target.files]);
    e.target.value = '';
  };

  const dzCenter = $('centerDropZone');
  dzCenter.addEventListener('dragover', (e) => {
    if (draggingRowIds.length || !e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    $('dropOverlay').classList.remove('hidden');
  });
  dzCenter.addEventListener('dragleave', (e) => { if (!dzCenter.contains(e.relatedTarget)) $('dropOverlay').classList.add('hidden'); });
  dzCenter.addEventListener('drop', async (e) => {
    if (draggingRowIds.length || !e.dataTransfer?.files?.length) return;
    e.preventDefault();
    $('dropOverlay').classList.add('hidden');
    await handleGlobalPdfFiles([...e.dataTransfer.files]);
  });

  // Attach PDF to selected source (button + dropzone)
  $('btnAttachPdf').onclick = () => $('attachPdfInput').click();
  $('attachPdfInput').onchange = async (e) => {
    const src = currentSource();
    if (src && e.target.files?.length) {
      for (const f of e.target.files) await uploadPdfToSource(src.id, f);
    }
    e.target.value = '';
  };
  const dzInsp = $('pdfDropzone');
  dzInsp.addEventListener('dragover', (e) => { e.preventDefault(); dzInsp.classList.add('dragover'); });
  dzInsp.addEventListener('dragleave', () => dzInsp.classList.remove('dragover'));
  dzInsp.addEventListener('drop', async (e) => {
    e.preventDefault();
    dzInsp.classList.remove('dragover');
    const src = currentSource();
    if (src && e.dataTransfer?.files?.length) {
      for (const f of e.dataTransfer.files) await uploadPdfToSource(src.id, f);
    }
  });

  // Inspector sub-tabs (Info / Notes)
  document.querySelectorAll('.subtab').forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll('.subtab').forEach((x) => x.classList.toggle('active', x === b));
      $('subtab-info').classList.toggle('hidden', b.dataset.subtab !== 'info');
      $('subtab-notes').classList.toggle('hidden', b.dataset.subtab !== 'notes');
    };
  });

  // Inspector field actions (Source Type handled by collapsible #typePicker)
  $('btnLoadExample').onclick = () => {
    const src = currentSource();
    if (!src) return;
    const schema = TYPE_BY_ID[src.type];
    if (!schema?.example) return;
    src.fields = structuredClone(schema.example.fields || {});
    src.creators = structuredClone(schema.example.creators || []);
    $('previewPinpoint').value = [schema.example.cite?.pinpoint, schema.example.cite?.judge ? `(${schema.example.cite.judge})` : ''].filter(Boolean).join(' ');
    renderEditor(src);
    scheduleSave(src, true);
    toast('Loaded official AGLC4 example.');
  };
  $('btnTrashSource').onclick = async () => {
    const src = currentSource();
    if (!src) return;
    await api(`/api/sources/${src.id}`, { method: 'DELETE' });
    state.selectedId = null;
    await reloadAll();
    toast('Moved to Trash.');
  };
  $('btnRestoreSource').onclick = async () => {
    const src = currentSource();
    if (!src) return;
    await api(`/api/sources/${src.id}/restore`, { method: 'POST' });
    state.selectedId = null;
    await reloadAll();
    toast('Restored to My Library.');
  };
  $('btnDeleteForever').onclick = async () => {
    const src = currentSource();
    if (!src || !(await lexConfirm(`Permanently delete "${src.title}" and its attached PDFs? This cannot be undone.`, { title: 'Delete Forever', okLabel: 'Delete Forever', danger: true }))) return;
    await api(`/api/sources/${src.id}?permanent=1`, { method: 'DELETE' });
    state.selectedId = null;
    await reloadAll();
    toast('Permanently deleted.');
  };

  $('btnAddCreator').onclick = () => {
    const src = currentSource();
    if (!src) return;
    const schema = TYPE_BY_ID[src.type];
    src.creators = src.creators || [];
    src.creators.push({ role: schema?.creatorRoles?.[0]?.role || 'author', first: '', last: '', single: false });
    renderCreatorsEditor(src, schema);
    updateLivePreview(src);
    scheduleSave(src);
  };

  $('previewPinpoint').oninput = () => { const s = currentSource(); if (s) updateLivePreview(s); };
  $('previewPinpoint').onmouseenter = () => setHoverField('pinpoint');
  $('previewPinpoint').onmouseleave = () => setHoverField(null);
  $('previewPinpoint').onfocus = () => setFocusField('pinpoint');
  $('previewPinpoint').onblur = () => setFocusField(null);
  $('previewPinpoint').onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === 'Escape') {
      e.preventDefault();
      const s = currentSource();
      if (s) updateLivePreview(s);
      setFocusField(null);
      $('previewPinpoint').blur();
    }
  };
  $('metaSourceUrl').oninput = (e) => {
    const s = currentSource(); if (!s) return;
    s.sourceUrl = e.target.value;
    $('openSourceUrl').href = s.sourceUrl || '#';
    $('openSourceUrl').classList.toggle('hidden', !s.sourceUrl);
    scheduleSave(s);
  };
  $('metaSourceUrl').onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === 'Escape') {
      e.preventDefault();
      flushPendingSave();
      $('metaSourceUrl').blur();
    }
  };
  $('metaSourceUrl').onblur = () => flushPendingSave();
  $('metaNotes').oninput = (e) => {
    const s = currentSource(); if (!s) return;
    s.notes = e.target.value;
    scheduleSave(s);
  };

  $('btnAddLink').onclick = async () => {
    const src = currentSource();
    const targetId = $('linkTargetSelect').value;
    if (!src || !targetId) return;
    await api(`/api/sources/${src.id}/links`, { method: 'POST', body: { targetId } });
    await reloadAll();
    toast('Linked source.');
  };

  $('addTagInput').onkeydown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      $('addTagInput').blur();
      return;
    }
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const src = currentSource();
    const val = $('addTagInput').value.trim();
    if (!src || !val) {
      $('addTagInput').blur();
      return;
    }
    src.tags = src.tags || [];
    if (!src.tags.includes(val)) src.tags.push(val);
    $('addTagInput').value = '';
    renderEditorTags(src);
    scheduleSave(src, 'meta');
    $('addTagInput').blur();
  };

  // Essay / Linter / Word / Export
  $('essaySelect').onchange = async (e) => {
    const { essay } = await api(`/api/essays/${encodeURIComponent(e.target.value)}`);
    state.essay = essay;
    state.essayBibScope = 'draft';
    renderEssayView();
  };
  $('essayCollectionFilter').onchange = (e) => {
    state.essay.collectionId = e.target.value;
    persistAndRenderEssay();
  };
  $('essayBibScope').onchange = (e) => {
    state.essayBibScope = e.target.value;
    renderEssayBibliography();
  };
  $('btnNewEssay').onclick = async () => {
    const name = await lexPrompt('New Essay Draft', '', { placeholder: 'e.g. Torts Problem Question, Equity Essay', okLabel: 'Create' });
    if (!name || !name.trim()) return;
    const { essay } = await api('/api/essays', {
      method: 'POST',
      body: { title: name.trim(), collectionId: state.essay.collectionId || '', footnotes: [] }
    });
    const { essays } = await api('/api/essays');
    state.essays = essays;
    state.essay = essay;
    state.essayBibScope = 'draft';
    renderEssayView();
    toast(`Created draft "${essay.title}".`);
  };
  $('btnRenameEssay').onclick = async () => {
    const next = await lexPrompt('Rename Essay Draft', state.essay.title || 'My Law Essay', { okLabel: 'Rename' });
    if (!next || !next.trim()) return;
    state.essay.title = next.trim();
    persistAndRenderEssay();
  };
  $('btnDeleteEssay').onclick = async () => {
    if ((state.essays || []).length <= 1) return;
    if (!(await lexConfirm(`Delete essay draft "${state.essay.title}"?`, { title: 'Delete Draft', okLabel: 'Delete', danger: true }))) return;
    await api(`/api/essays/${encodeURIComponent(state.essay.id)}`, { method: 'DELETE' });
    const { essays } = await api('/api/essays');
    state.essays = essays;
    const firstId = essays[0]?.id || 'default';
    const { essay } = await api(`/api/essays/${encodeURIComponent(firstId)}`);
    state.essay = essay;
    state.essayBibScope = 'draft';
    renderEssayView();
    toast('Deleted essay draft.');
  };
  $('btnClearEssay').onclick = async () => {
    if (!(await lexConfirm('Remove all footnotes from this draft?', { title: 'Clear Footnotes', okLabel: 'Clear', danger: true }))) return;
    state.essay.footnotes = [];
    persistAndRenderEssay();
  };
  $('btnAddFootnote').onclick = () => {
    const pool = essaySourcePool();
    if (!pool.length) return toast('No sources in this collection yet — switch Collection scope or add a source.');
    state.essay.footnotes = state.essay.footnotes || [];
    state.essay.footnotes.push({ id: 'fn-' + Date.now(), items: [{ sourceId: pool[0].id, pinpoint: '' }] });
    persistAndRenderEssay();
  };
  $('lintCollectionFilter').onchange = (e) => {
    state.lintScope = e.target.value;
    renderLinterView();
  };
  $('btnRunLint').onclick = () => renderLinterView();
  $('btnApplyAllFixes').onclick = async () => {
    const activeReport = state.lintScopedReport || state.lintReport;
    const fixes = (activeReport?.withIssues || []).filter((x) => x.fix).map((x) => ({ id: x.id, fix: x.fix }));
    if (!fixes.length) return;
    const res = await api('/api/lint/apply', { method: 'POST', body: { fixes } });
    toast(`Applied ${res.appliedCount} fix(es).`);
    await reloadAll();
    renderLinterView();
  };

  $('btnRefreshWordStatus').onclick = () => renderWordSetupView();
  $('btnInstallManifest').onclick = async () => {
    if (window.webkit?.messageHandlers?.lexciteBridge) {
      postNative({ type: 'installWord' });
      toast('Opening macOS Word setup in Terminal — approve Touch ID & Allow, then reopen LexCite once.');
      return;
    }
    if (window.lexciteDesktop?.installWord) {
      window.lexciteDesktop.installWord();
      toast('Opening Windows Word setup — click Yes on the certificate prompt, then restart LexCite once.');
      setTimeout(() => renderWordSetupView(), 3000);
      return;
    }
    try {
      await api('/api/word/install-manifest', { method: 'POST' });
      toast('Installed into Microsoft Word! Open Word → Home → Add-ins → Developer Add-ins.');
      renderWordSetupView();
    } catch (err) { toast(err.message); }
  };

  // Export menu (JSON backup, BibTeX, RIS, CSL-JSON)
  const expMenu = $('exportMenu');
  $('btnExport').onclick = (e) => {
    e.stopPropagation();
    expMenu?.classList.toggle('hidden');
  };
  document.addEventListener('click', (e) => {
    if (expMenu && !e.target.closest('#exportMenuWrap')) expMenu.classList.add('hidden');
  });
  document.querySelectorAll('#exportMenu [data-export]').forEach((btn) => {
    btn.onclick = () => {
      expMenu?.classList.add('hidden');
      exportLibrary(btn.dataset.export);
    };
  });

  // About, Support & Updates modal
  $('btnAboutLexCite')?.addEventListener('click', () => openAboutModal(false));
  $('btnCloseAbout')?.addEventListener('click', closeAboutModal);
  $('aboutModalBackdrop')?.addEventListener('click', (e) => {
    if (e.target === $('aboutModalBackdrop')) closeAboutModal();
  });
  $('btnCheckUpdates')?.addEventListener('click', () => {
    if (window.lexciteDesktop?.checkForUpdates) {
      window.lexciteDesktop.checkForUpdates();
    }
    checkForUpdates(true, false);
  });
  $('btnReportBug')?.addEventListener('click', () => {
    try {
      openExternalUrl(buildBugReportUrl());
    } catch (err) {
      recordDiagError('Bug Report', err?.message || String(err));
      toast('Could not prepare bug report: ' + (err?.message || err));
    }
  });
  $('btnCopyDiagnostics')?.addEventListener('click', async () => {
    try {
      const parts = [buildDiagnosticsMarkdown()];
      if ($('chkIncludeCitation')?.checked) {
        const citeBlock = buildSelectedCitationMarkdown();
        if (citeBlock) parts.unshift(citeBlock);
      }
      await navigator.clipboard.writeText(parts.join('\n\n'));
      toast($('chkIncludeCitation')?.checked ? 'Copied diagnostics + selected citation.' : 'Copied sanitized diagnostics to clipboard.');
    } catch {
      toast('Could not copy diagnostics.');
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('aboutModalBackdrop')?.classList.contains('hidden')) {
      closeAboutModal();
    }
  });
}

function formatFullDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('en-AU', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

init().catch((err) => {
  console.error(err);
  toast('Failed to start LexCite UI: ' + err.message);
});
