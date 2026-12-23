/**
 * LexCite Rich-Text AST Token Engine
 *
 * Every AGLC4 citation is constructed as an immutable array of typed tokens:
 *   { text: string, italic?: boolean, sup?: boolean, field?: string }
 *
 * Benefits:
 *  - 100% deterministic italicisation & superscripts (no regex HTML patching)
 *  - Exact field-to-span mapping for color-coded live UI previews
 *  - Clean compilation to Plain Text, Studio HTML, and Microsoft Word HTML
 */

export function tok(text, opts = {}) {
  if (text == null || text === '') return null;
  const s = String(text);
  const out = { text: s };
  if (opts.italic) out.italic = true;
  if (opts.sup) out.sup = true;
  if (opts.field) out.field = opts.field;
  return out;
}

export const plain = (text, field) => tok(text, field ? { field } : {});
export const italic = (text, field) => tok(text, field ? { italic: true, field } : { italic: true });
export const sup = (text, field) => tok(text, field ? { sup: true, field } : { sup: true });

/** Flatten nested arrays and drop empty/null tokens. */
export function flatten(...parts) {
  const out = [];
  for (const p of parts) {
    if (!p) continue;
    if (Array.isArray(p)) {
      for (const x of flatten(...p)) out.push(x);
    } else if (typeof p === 'string') {
      if (p !== '') out.push({ text: p });
    } else if (p.text) {
      out.push(p);
    }
  }
  return out;
}

/** Join non-empty token groups with a separator string or token. */
export function joinGroups(groups, sep = ', ') {
  const valid = groups.map((g) => flatten(g)).filter((g) => g.length > 0);
  const out = [];
  for (let i = 0; i < valid.length; i++) {
    if (i > 0 && sep) out.push(typeof sep === 'string' ? { text: sep } : sep);
    for (const tk of valid[i]) out.push(tk);
  }
  return out;
}

/** Wrap non-empty tokens in prefix and suffix (both Roman by default). */
export function wrap(tokens, prefix = '', suffix = '') {
  const flat = flatten(tokens);
  if (!flat.length) return [];
  const out = [];
  if (prefix) out.push({ text: prefix });
  out.push(...flat);
  if (suffix) out.push({ text: suffix });
  return out;
}

/** Quote tokens in AGLC4 single smart quotation marks (‘...’). */
export function singleQuote(tokens) {
  return wrap(tokens, '\u2018', '\u2019');
}

/** Check the last non-whitespace character of a token list. */
export function lastChar(tokens) {
  const s = toPlainText(tokens).trimEnd();
  return s ? s[s.length - 1] : '';
}

/** Ensure footnote ends with exactly one full stop (AGLC4 r 1.1). */
export function ensureTerminalPeriod(tokens) {
  const flat = flatten(tokens);
  if (!flat.length) return [];
  const txt = toPlainText(flat).trimEnd();
  if (!txt) return [];
  if (/[.!?]$/.test(txt) || /[.!?][\u2019\u201d)'"]$/.test(txt)) {
    return flat;
  }
  return [...flat, { text: '.' }];
}

/** Strip trailing full stop for bibliography entries (AGLC4 r 1.13). */
export function stripTerminalPeriod(tokens) {
  const flat = flatten(tokens).map((x) => ({ ...x }));
  while (flat.length && !flat[flat.length - 1].text.trim()) flat.pop();
  if (flat.length) {
    flat[flat.length - 1].text = flat[flat.length - 1].text.replace(/\.\s*$/, '');
    if (!flat[flat.length - 1].text) flat.pop();
  }
  return flat;
}

/** Escape HTML special characters cleanly. */
export function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Compile tokens to plain UTF-8 text (using Unicode superscripts for sup tokens). */
const SUP_MAP = {
  '0': '\u2070', '1': '\u00b9', '2': '\u00b2', '3': '\u00b3', '4': '\u2074',
  '5': '\u2075', '6': '\u2076', '7': '\u2077', '8': '\u2078', '9': '\u2079',
  's': '\u02e2', 't': '\u1d57', 'n': '\u207f', 'd': '\u1d48', 'r': '\u02b3', 'h': '\u02b0'
};

export function toPlainText(tokens) {
  return flatten(tokens)
    .map((tk) => (tk.sup ? tk.text.replace(/[0-9stndrh]/g, (c) => SUP_MAP[c] || c) : tk.text))
    .join('');
}

/** Compile tokens to clean semantic HTML (for clipboard copy & Microsoft Word insertHtml). */
export function toHtml(tokens) {
  const flat = flatten(tokens);
  // Coalesce adjacent tokens with identical formatting (italic + sup)
  const runs = [];
  for (const tk of flat) {
    const prev = runs[runs.length - 1];
    if (prev && Boolean(prev.italic) === Boolean(tk.italic) && Boolean(prev.sup) === Boolean(tk.sup)) {
      prev.text += tk.text;
    } else {
      runs.push({ text: tk.text, italic: !!tk.italic, sup: !!tk.sup });
    }
  }
  return runs
    .map((r) => {
      let h = escapeHtml(r.text);
      if (r.sup) h = `<sup>${h}</sup>`;
      if (r.italic) h = `<i>${h}</i>`;
      return h;
    })
    .join('')
    .replace(/<\/i><i>/g, '');
}

/** Compile tokens to field-annotated HTML for LexCite Studio's live color-coded preview. */
export function toAnnotatedHtml(tokens, fieldColorMap = {}) {
  const flat = flatten(tokens);
  return flat
    .map((tk) => {
      let inner = escapeHtml(tk.text);
      if (tk.sup) inner = `<sup>${inner}</sup>`;
      if (tk.italic) inner = `<i>${inner}</i>`;
      if (tk.field) {
        const cls = fieldColorMap[tk.field] || 1;
        return `<span class="mk h${cls}" data-field="${escapeHtml(tk.field)}">${inner}</span>`;
      }
      return inner;
    })
    .join('');
}

/** Compile tokens to Microsoft Word-safe HTML (inline styles so Word respects normal/italic reliably). */
export function toWordHtml(tokens) {
  const flat = flatten(tokens);
  const runs = [];
  for (const tk of flat) {
    const prev = runs[runs.length - 1];
    if (prev && Boolean(prev.italic) === Boolean(tk.italic) && Boolean(prev.sup) === Boolean(tk.sup)) {
      prev.text += tk.text;
    } else {
      runs.push({ text: tk.text, italic: !!tk.italic, sup: !!tk.sup });
    }
  }
  return runs
    .map((r) => {
      let h = escapeHtml(r.text);
      if (r.sup) h = `<sup>${h}</sup>`;
      if (r.italic) return `<i style="font-style:italic">${h}</i>`;
      return `<span style="font-style:normal">${h}</span>`;
    })
    .join('');
}
