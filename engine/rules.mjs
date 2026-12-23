/**
 * LexCite Pure AGLC4 Formatting Rules (4th Edition)
 *
 * Pure, deterministic helpers for dates, author names, initials, ordinals,
 * case names, authorised report priority, pinpoints, and bibliography sort keys.
 */

import { tok, plain, italic, sup } from './tokens.mjs';

export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export const JURISDICTIONS = {
  cth: 'Cth', nsw: 'NSW', vic: 'Vic', qld: 'Qld', wa: 'WA',
  sa: 'SA', tas: 'Tas', act: 'ACT', nt: 'NT',
  uk: 'UK', imp: 'Imp', ni: 'NI', scot: 'Scot', wales: 'Wales',
  nz: 'NZ', can: 'Can', us: 'US',
  'hong kong': 'Hong Kong', hk: 'Hong Kong',
  singapore: 'Singapore', sg: 'Singapore',
  malaysia: 'Malaysia', my: 'Malaysia',
  'south africa': 'South Africa', za: 'South Africa',
  france: 'France', fr: 'France',
  germany: 'Germany', de: 'Germany',
  prc: 'People\u2019s Republic of China',
  roc: 'Republic of China',
  macau: 'Macau'
};

/**
 * AGLC4 r 2.2.2 & Appendix A — Authorised & widely cited report series priority order
 * (never parallel citations). Lower index = higher preference.
 */
export const AUTHORISED_REPORTS = [
  'CLR', 'FCR', 'NSWLR', 'VR', 'Qd R', 'SASR', 'WAR', 'Tas R', 'ACTR', 'ACTLR', 'NTLR', 'NTR',
  'SR (NSW)', 'NSWR', 'St R Qd', 'SALR', 'Tas LR', 'Tas SR', 'VLR', 'WALR',
  'Fam LR', 'FamLR', 'FLR', 'ACSR', 'A Crim R', 'IPR', 'IR', 'LGERA', 'ATR', 'EOC', 'ATPR',
  'NZLR', 'SCR', 'FC', 'DLR', 'SLR(R)', 'SLR', 'HKCFAR', 'HKLRD', 'MLJ', 'SA', 'BCLR',
  'AC', 'QB', 'KB', 'Ch', 'Fam', 'P', 'WLR', 'ALJR', 'ALR', 'All ER', 'Cr App R', 'Lloyd’s Rep'
];

/** Expanded Appendix A known report abbreviations for parsing & linting. */
export const APPENDIX_A_REPORTS = new Set([
  ...AUTHORISED_REPORTS,
  'AAR', 'ABC', 'ABLR', 'ACLC', 'AIPC', 'ALD', 'ANZ Ins Cas', 'AR', 'ASC', 'ASIC', 'ATPR',
  'Aust Torts Reports', 'BPR', 'CCH', 'CLJ', 'CMLR', 'Cr App R (S)', 'DLT', 'ECR', 'EHRR',
  'ER', 'F', 'F 2d', 'F 3d', 'F Supp', 'F Supp 2d', 'FLC', 'FSR', 'HKC', 'HKLR', 'ICJ Rep',
  'ICSID Rep', 'ILM', 'ILR', 'JC', 'LGRA', 'LGR', 'MVR', 'NSWCCR', 'NZAR', 'NZBLC', 'NZFLR',
  'OR', 'PCIJ', 'QPLR', 'RIAA', 'RPC', 'SC', 'SC (HL)', 'SCLR', 'SLT', 'US', 'WACA', 'WN (NSW)'
]);

/** Report series where the year identifies the volume (square brackets, AGLC4 r 2.2.1). */
export const SQUARE_BRACKET_SERIES = new Set([
  'AC', 'QB', 'KB', 'Ch', 'Fam', 'P', 'WLR', 'All ER', 'Qd R', 'VR', 'NZLR',
  'SCR', 'FC', 'HKLRD', 'MLJ', 'SLR', 'SLR(R)', 'BCLR', 'SALR', 'ECR', 'ICJ Rep', 'ATS'
]);

/**
 * AGLC4 r 2.3.1 & Appendix B — Official Australian Medium Neutral Court Identifiers
 * and the year each court adopted medium neutral citations (pre-adoption MNCs are disallowed!).
 */
export const MNC_START_YEARS = {
  HCA: 1998, HCASL: 2008, HMAT: 2016,
  FCA: 1999, FCAFC: 2002, FCCA: 2013, FamCA: 1998, FamCAFC: 2008,
  FMCA: 2000, FMCAfam: 2000, FedCFamC1A: 2021, FedCFamC1F: 2021, FedCFamC2F: 2021, FedCFamC2G: 2021,
  ACompT: 2000, AATA: 1999, ART: 2024, FWC: 2013, FWCFB: 2013, FWA: 2009, FWAFB: 2009, AICmr: 2011,
  NSWSC: 1999, NSWCA: 1999, NSWCCA: 1999, NSWDC: 2007, NSWLEC: 1999, NSWLC: 2009,
  NSWIRComm: 1999, NSWCATAD: 2014, NSWCATAP: 2014, NSWCATCD: 2014, NSWCATGD: 2014, NSWCATOD: 2014,
  VSC: 1998, VSCA: 1998, VCC: 2008, VCAT: 1998,
  QSC: 1998, QCA: 1998, QDC: 1999, QCAT: 2009, QPEC: 1999, QIC: 2000,
  SASC: 1999, SASCFC: 2010, SASCA: 2021, SADC: 1999, SACAT: 2015,
  WASC: 1999, WASCA: 2005, WADC: 1999, WASAT: 2005,
  TASSC: 1999, TASFC: 2010, TASCCA: 2010, TASCAT: 2021,
  ACTSC: 1998, ACTCA: 2002, ACAT: 2009,
  NTSC: 1999, NTCA: 2000, NTCCA: 2000, NTCAT: 2014,
  UKSC: 2009, UKHL: 2001, UKPC: 2001, EWCA: 2001, EWHC: 2001,
  NZSC: 2004, NZCA: 2007, NZHC: 2012,
  SCC: 2000, HKCFA: 2018, SGCA: 2000, SGHC: 2000, ZACC: 1995
};

/** Medium neutral court identifiers (AGLC4 r 2.3.1 + UK/NZ/HK/SG/CA/ZA). */
export const COURT_IDENTIFIERS = new Set([
  'HCA', 'HCASL', 'HMAT', 'FCA', 'FCAFC', 'FCCA', 'FedCFamC1A', 'FedCFamC1F', 'FedCFamC2F', 'FedCFamC2G',
  'FamCA', 'FamCAFC', 'FMCA', 'FMCAfam', 'ACompT',
  'NSWSC', 'NSWCA', 'NSWCCA', 'NSWDC', 'NSWLEC', 'NSWLC', 'NSWIRComm',
  'NSWCATAD', 'NSWCATAP', 'NSWCATCD', 'NSWCATGD', 'NSWCATOD',
  'VSC', 'VSCA', 'VCC', 'VCAT', 'QSC', 'QCA', 'QDC', 'QCAT', 'QPEC', 'QIC',
  'SASC', 'SASCFC', 'SASCA', 'SADC', 'SACAT',
  'WASC', 'WASCA', 'WADC', 'WASAT',
  'TASSC', 'TASFC', 'TASCCA', 'TASCC', 'TASCAT',
  'ACTSC', 'ACTCA', 'ACAT', 'NTSC', 'NTCA', 'NTCCA', 'NTCAT',
  'AATA', 'ART', 'FWC', 'FWCFB', 'FWA', 'FWAFB', 'AICmr',
  'UKSC', 'UKHL', 'UKPC', 'EWCA', 'EWHC', 'HCJAC', 'HCJT', 'CSIH', 'CSOH',
  'NICA', 'NICh', 'NIFam', 'NIQB', 'NICC',
  'NZSC', 'NZCA', 'NZHC', 'NZEmpC', 'NZEnvC', 'NZFC', 'NZDC', 'NZLC',
  'HKCFA', 'HKCA', 'HKCFI', 'HKDC', 'HKFC',
  'SGCA', 'SGHC', 'SGDC', 'SGMC', 'SGJC', 'SGSCT',
  'SCC', 'ONCA', 'ONSC', 'BCCA', 'BCSC', 'ABCA', 'ABQB', 'QCCA', 'QCCS',
  'ZACC', 'ZASCA', 'ZAGPJHC', 'ZAWCHC'
]);

/**
 * Honorifics stripped from author names per AGLC4 rr 4.1.1 & 4.1.5.
 * Note: 'Sir', 'Dame', peerage titles ('Lord', 'Baroness', 'Viscount'), and sitting judicial
 * titles ('Justice', 'Chief Justice', 'Associate Justice') are intentionally PRESERVED!
 */
const HONORIFIC_PREFIX = /^(?:(?:The\s+)?(?:Rt\s+)?Hon(?:ourable)?\.?|Assoc(?:iate)?\.?\s+Prof(?:essor)?\.?|Prof(?:essor)?\.?|Dr\.?|Mr\.?|Mrs\.?|Ms\.?|Miss|Mx\.?)\s+/i;
const POSTNOMINAL_SUFFIX = /,?\s+\b(?:AM|AO|AC|SC|QC|KC|OAM|PSM|MP|MLC|MHA|PhD|LLB|LLM|JD|SJD|FAAL)\b\.?$/i;

/**
 * Clean whitespace cleanly without touching semantic punctuation.
 * Normalises \r\n / \n and de-hyphenates broken PDF line wraps (e.g. "Equal-\nity" -> "Equality")
 * while strictly protecting URLs, en dashes, page ranges, and statutory hyphens (e.g. "pt 3-5").
 */
export function cleanSpace(s) {
  let str = String(s == null ? '' : s);
  if (!str) return '';
  if (/[\r\n]/.test(str)) {
    const urls = [];
    // Mask angle-bracketed URLs (rejoining PDF line wraps inside URLs while keeping hyphens!) and bare URLs
    str = str.replace(/<https?:\/\/[^>]+>|https?:\/\/[^\s<>]+/gi, (m) => {
      urls.push(m.replace(/\r?\n\s*/g, ''));
      return `\u0000URL${urls.length - 1}\u0000`;
    });
    // Rejoin lowercase word breaks split by a line-end hyphen ("Equal-\nity" -> "Equality")
    str = str.replace(/([a-z])-\r?\n([a-z])/g, '$1$2');
    // Collapse line breaks and spaces cleanly
    str = str.replace(/[\r\n \t\u00a0]+/g, ' ');
    if (urls.length) {
      str = str.replace(/\u0000URL(\d+)\u0000/g, (_, idx) => urls[Number(idx)]);
    }
    return str.trim();
  }
  return str.replace(/[ \t\u00a0]+/g, ' ').trim();
}

/**
 * Strip non-AGLC4 full stops on legislative pinpoint abbreviations (r 3.1.4 & r 1.6.1):
 * "s. 180(1)" -> "s 180(1)", "ss. 3–5" -> "ss 3–5", "pt. 3-5" -> "pt 3-5", "reg. 2.01" -> "reg 2.01".
 * Safely applied only to pinpoint strings, never to titles or URLs.
 */
export function cleanLegislativePinpoint(pin) {
  const s = cleanSpace(pin);
  if (!s) return '';
  return cleanSpace(
    s
      .replace(/\b(ss?|pts?|divs?|regs?|rr?|schs?|cls?|arts?|chs?|ords?|paras?|items?|sub-regs?|sub-rr?)\.\s*(?=\d|[A-Z(\[]|[ivxlcdm]+\b)/gi, '$1 ')
      // Convert parenthetical subsection/paragraph ranges to en dashes: "(1)-(2)" -> "(1)–(2)", "(a)-(c)" -> "(a)–(c)"
      .replace(/(\([A-Za-z0-9]+\))\s*-\s*(\([A-Za-z0-9]+\))/g, '$1\u2013$2')
      // Convert plural legislative range hyphens to en dashes ("ss 385-387" -> "ss 385–387") while protecting singular "pt 3-5"
      .replace(/\b(ss|regs|rr|cls|arts|pts|divs|chs|schs|paras|items|sub-regs|sub-rr)\s+([A-Za-z0-9().]+)-([A-Za-z0-9().]+)/gi, '$1 $2\u2013$3')
  );
}

/**
 * Shorten a numeric page/number span per AGLC4 rr 1.1.7 & 1.10.1:
 *  - Minimum necessary digits in second number: 121–127 -> 121–7, 436–462 -> 436–62
 *  - Keep last two digits when ending in teens (10–19): 11–14, 215–19, 110–14
 *  - Never shorten if digits differ in length (98–105) or end <= start.
 */
export function shortenNumberSpan(startStr, endStr) {
  const a = String(startStr);
  const b = String(endStr);
  if (!/^\d+$/.test(a) || !/^\d+$/.test(b)) return `${a}\u2013${b}`;
  const na = Number(a);
  const nb = Number(b);
  if (nb <= na || a.length !== b.length || a.length < 2) return `${a}\u2013${b}`;
  // Preserve 4-digit years only when handled by formatYearSpan
  if (a.length === 4 && na >= 1500 && na <= 2100) return `${a}\u2013${b}`;

  const lastTwoA = na % 100;
  const lastTwoB = nb % 100;
  // Find first differing digit index
  let diffIdx = 0;
  while (diffIdx < a.length && a[diffIdx] === b[diffIdx]) diffIdx++;
  let tail = b.slice(diffIdx);
  // AGLC4 r 1.10.1: for numbers whose last two digits are 10–19, always include at least the last two digits!
  if ((lastTwoA >= 10 && lastTwoA <= 19) || (lastTwoB >= 10 && lastTwoB <= 19)) {
    if (tail.length < 2) tail = b.slice(-2);
  }
  return `${a}\u2013${tail}`;
}

/**
 * Normalise hyphenated page/paragraph ranges to AGLC4 en dash (–) and shorten numeric page spans
 * per rr 1.1.6, 1.1.7 & 1.10.1, while strictly protecting hyphenated legislation sections
 * (s 20-110(1)), CCH markers (¶82-091), encyclopedia paragraphs ([235-270]), decimals (2.01-2.02),
 * and timestamps (0:54:58–0:55:11).
 */
export function toEnDashRanges(str) {
  let s = cleanSpace(str);
  if (!s) return '';
  // Paragraph bracket spans: "[18]-[19]" -> "[18]–[19]"
  s = s.replace(/\]\s*-\s*\[/g, ']\u2013[');
  // Skip automatic hyphen->en-dash shortening on statutory/CCH/encyclopedia/time strings where hyphens are structural
  if (/(?:^|\s)(?:ss?|regs?|rr?|cls?|schs?|pts?|divs?|chs?|arts?|ords?|paras?|items?|sub-[a-z]+|§+|¶)\s/i.test(s)) {
    return s;
  }
  // Safe standalone numeric page ranges: e.g. "1-21" -> "1–21", "121-127" -> "121–7", "150–165" -> "150–65"
  // Lookbehind excludes [, :, ., /, -, digits; lookahead excludes ], :, ., /, (, digits, letters
  s = s.replace(/(?<![\d[:./\-\u2013])(\d{1,4})\s*[-\u2013]\s*(\d{1,4})(?![\d\]:./(\-A-Za-z])/g, (m, a, b) => {
    return shortenNumberSpan(a, b);
  });
  return s;
}

/** Detect unshortened numeric page ranges for the linter (r 1.1.7). */
export function hasUnshortenedPageSpan(str) {
  const s = cleanSpace(str);
  if (!s) return false;
  return toEnDashRanges(s) !== s;
}

/**
 * Convert ordinal numbers inside text ("54th sess", "1st Cir", "105th Congress", "(4th)")
 * into Rich-Text AST Token[] with superscript suffixes per AGLC4 r 1.10.1.
 */
export function formatOrdinalsTokens(text, fieldName = null, { italic: useItalic = false } = {}) {
  const s = cleanSpace(text);
  if (!s) return [];
  const re = /\b(\d+)(st|nd|rd|th)\b/g;
  const out = [];
  let last = 0;
  let m;
  const makeBase = (t) => (useItalic ? italic(t, fieldName) : plain(t, fieldName));
  const makeSup = (t) => tok(t, { sup: true, ...(useItalic ? { italic: true } : {}), ...(fieldName ? { field: fieldName } : {}) });
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(makeBase(s.slice(last, m.index)));
    out.push(makeBase(m[1]), makeSup(m[2]));
    last = re.lastIndex;
  }
  if (last < s.length) out.push(makeBase(s.slice(last)));
  return out;
}

/**
 * Parse lightweight inline `*italic*` markup inside titles / translation notes (AGLC4 rr 4.2, 26.1.2).
 *  - When `baseItalic = false`: `*IceTV*` -> italic; rest -> plain.
 *  - When `baseItalic = true`:  `*IceTV*` -> plain (toggles italics off inside an italic title!); rest -> italic.
 *  - When `insideSingleQuotes = true`: converts inner balanced single quotes `'...'` / `‘...’`
 *    into curly double quotes `“...”` (preserving apostrophes like Australia’s / O’Connor).
 */
export function parseInlineRichTokens(text, { baseItalic = false, fieldName = null, insideSingleQuotes = false } = {}) {
  let s = cleanSpace(text);
  if (!s) return [];
  if (insideSingleQuotes) {
    // Convert inner single-quoted phrases (preceded by start/space/punct and followed by end/space/punct) to double quotes
    s = s.replace(/(^|[\s(\[—–-])['\u2018]([^'\u2018\u2019]+?)['\u2019](?=$|[\s.,;:!?)\]}—–-])/g, '$1\u201c$2\u201d');
  }
  const mk = (val, isIt) => (isIt ? italic(val, fieldName) : plain(val, fieldName));
  const re = /\*([^*]+?)\*/g;
  const out = [];
  let last = 0;
  let m;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(mk(s.slice(last, m.index), baseItalic));
    out.push(mk(m[1], !baseItalic));
    last = re.lastIndex;
  }
  if (last < s.length) out.push(mk(s.slice(last), baseItalic));
  return out;
}

/**
 * Format dictionary pinpoint tokens with superscript homograph numbers per AGLC4 r 7.6
 * (e.g. "v2, def 2b" -> [plain('v'), sup('2'), plain(', def 2b')]).
 */
export function formatDictionaryPinpointTokens(pinStr, fieldName = 'pinpoint') {
  const s = cleanSpace(pinStr);
  if (!s) return [];
  const re = /\b(v|n|adj|adv|prep|conj|pron|interj)(\d+)\b/g;
  const out = [];
  let last = 0;
  let m;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(plain(s.slice(last, m.index), fieldName));
    out.push(plain(m[1], fieldName), sup(m[2], fieldName));
    last = re.lastIndex;
  }
  if (last < s.length) out.push(plain(s.slice(last), fieldName));
  return out;
}

/** Clean journal title per AGLC4 r 5.5 (omit leading 'The '). */
export function cleanJournalTitle(title) {
  const s = cleanSpace(title);
  return s.replace(/^The\s+(?=\S)/i, '');
}

/** Clean publisher / corporate body name per AGLC4 rr 1.6.1, 4.1.4 & 6.3.1. */
export function cleanPublisher(pub) {
  let s = cleanSpace(pub);
  if (!s) return '';
  // Strip full stops in abbreviations (r 1.6.1: "D. Appleton" -> "D Appleton", "Pty. Ltd." -> "Pty Ltd")
  s = s.replace(/\b([A-Z])\.(?=\s)/g, '$1');
  s = s.replace(/\b(Pty|Ltd|Co|Inc)\./gi, '$1');
  // Strip corporate designations at end (r 6.3.1: "Lawbook Co" -> "Lawbook", "Pty Ltd" -> omitted),
  // but NEVER strip "Company"/"Co" when preceded by "and"/"&" (e.g. "Little, Brown and Company").
  s = s.replace(/(?<!\band|&),?\s+\b(?:Pty|Ltd|Limited|Co|Company|Inc|Incorporated)\b(?:\s+\b(?:Ltd|Limited|Inc)\b)*$/gi, '');
  return cleanSpace(s);
}

/** Strip leading 'The ' & corporate suffixes from corporate body names (r 4.1.4 / 3.9.3 / 7.10). */
export function cleanCorporateBody(name) {
  let s = cleanPublisher(name);
  s = s.replace(/^The\s+(?=\S)/i, '');
  return cleanSpace(s);
}

/**
 * Format AGLC4 initials (r 4.1.1): no spaces and no full stops between initials.
 * Strips disallowed honorifics repeatedly (e.g. "The Hon Justice K. M." -> "Justice KM").
 */
export function formatInitials(given) {
  let g = cleanSpace(given);
  while (HONORIFIC_PREFIX.test(g)) {
    g = g.replace(HONORIFIC_PREFIX, '');
  }
  if (!g) return '';
  // Pure initials like "A. P." or "A P" or "K.M."
  if (/^([A-Z]\.?[\s]*)+$/.test(g)) {
    return g.replace(/[^A-Za-z]/g, '');
  }
  // Mixed given name / title + initials like "Justice K. M." -> "Justice KM", "John A." -> "John A"
  g = g.replace(/\b([A-Z])\.(?=\s|$)/g, '$1');
  let prev;
  do {
    prev = g;
    g = g.replace(/\b([A-Z]) ([A-Z])\b/g, '$1$2');
  } while (g !== prev);
  return g.trim();
}

/**
 * Parse and clean an author object: { first, last, single }
 */
export function normalizeCreator(c) {
  if (!c) return null;
  if (typeof c === 'string') {
    const s = cleanSpace(c);
    if (!s) return null;
    return { first: '', last: s, single: true };
  }
  const single = Boolean(c.single || (!c.first && !c.firstName));
  const rawLast = cleanSpace(c.last ?? c.lastName ?? '');
  const rawFirst = cleanSpace(c.first ?? c.firstName ?? '');
  if (!rawLast && !rawFirst) return null;
  if (single) {
    return { first: '', last: rawLast || rawFirst, single: true };
  }
  const last = rawLast.replace(POSTNOMINAL_SUFFIX, '').trim();
  const first = formatInitials(rawFirst);
  return { first, last, single: !first };
}

/**
 * Format a single creator in normal order ("Given Surname") or inverted ("Surname, Given").
 */
export function formatPerson(c, inverted = false) {
  const n = normalizeCreator(c);
  if (!n) return '';
  if (n.single) return n.last;
  return inverted ? `${n.last}, ${n.first}` : `${n.first} ${n.last}`;
}

/**
 * Format a list of creators under AGLC4 r 4.1.2 & r 1.13:
 *  - 1 author: A
 *  - 2 authors: A and B
 *  - 3 authors: A, B and C  (no Oxford comma!)
 *  - 4+ authors: A et al    (Roman, no full stop)
 *
 * When `bib = true`, ONLY the first author is inverted (Surname, Given).
 * When `short = true` (subsequent footnote r 1.4.1), surnames only (or full single corporate name).
 */
export function formatAuthors(creators, { bib = false, short = false, includeGiven = false } = {}) {
  const list = (creators || []).map(normalizeCreator).filter(Boolean);
  if (!list.length) return '';

  const renderOne = (c, idx) => {
    if (short) {
      if (c.single) return c.last;
      return includeGiven ? `${c.first} ${c.last}` : c.last;
    }
    return formatPerson(c, bib && idx === 0);
  };

  const hasEtAl = (creators || []).some((c) => c && c.etAl);
  if (list.length > 3 || hasEtAl) {
    return `${renderOne(list[0], 0)} et al`;
  }
  if (list.length === 1) {
    return renderOne(list[0], 0);
  }
  if (list.length === 2) {
    return `${renderOne(list[0], 0)} and ${renderOne(list[1], 1)}`;
  }
  return `${renderOne(list[0], 0)}, ${renderOne(list[1], 1)} and ${renderOne(list[2], 2)}`;
}

/**
 * Format an editor suffix per AGLC4 r 6.6: "(ed)" for 1, "(eds)" for 2+.
 */
export function editorSuffix(editors) {
  const arr = editors || [];
  if (arr.some((c) => c && c.etAl)) return ' (eds)';
  const n = arr.map(normalizeCreator).filter(Boolean).length;
  return n > 1 ? ' (eds)' : ' (ed)';
}

/**
 * Parse a date string into { year, month, day, literal } deterministically.
 * Supports:
 *  - ISO: 2014-12-03, 2014-12, 2014
 *  - AGLC4 / AU text: 3 December 2014, 3 Dec 2014, December 2014
 *  - Australian slash: 3/12/2014 (d/m/yyyy)
 *  - US text: December 3, 2014
 *  - Literal: anything else returned verbatim
 */
export function parseDate(raw) {
  const s = cleanSpace(raw);
  if (!s) return null;
  let m;
  // ISO YYYY-MM-DD
  if ((m = s.match(/^(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$/))) {
    return { year: +m[1], month: m[2] ? +m[2] : null, day: m[3] ? +m[3] : null };
  }
  // D Month YYYY (e.g. 5 April 1956, 3 Dec 2014)
  if ((m = s.match(/^(\d{1,2})\s+([A-Za-z]+)\.?,?\s+(\d{4})$/))) {
    const mi = MONTHS.findIndex((x) => x.toLowerCase().startsWith(m[2].toLowerCase().slice(0, 3)));
    if (mi >= 0) return { year: +m[3], month: mi + 1, day: +m[1] };
  }
  // Month D, YYYY
  if ((m = s.match(/^([A-Za-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})$/))) {
    const mi = MONTHS.findIndex((x) => x.toLowerCase().startsWith(m[1].toLowerCase().slice(0, 3)));
    if (mi >= 0) return { year: +m[3], month: mi + 1, day: +m[2] };
  }
  // Month YYYY
  if ((m = s.match(/^([A-Za-z]+)\.?\s+(\d{4})$/))) {
    const mi = MONTHS.findIndex((x) => x.toLowerCase().startsWith(m[1].toLowerCase().slice(0, 3)));
    if (mi >= 0) return { year: +m[2], month: mi + 1, day: null };
  }
  // Australian d/m/yyyy
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) {
    return { year: +m[3], month: +m[2], day: +m[1] };
  }
  return { literal: s };
}

/**
 * Format full AGLC4 date: "3 December 2014" (no leading zero, no comma, full month name).
 * Also cleans stray commas after day of week (r 1.11.1: "Thursday, 6 March 1987" -> "Thursday 6 March 1987").
 */
export function formatDateFull(raw) {
  const s = cleanSpace(raw);
  if (!s) return '';
  const dow = s.match(/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),?\s+(.+)$/i);
  if (dow) {
    const rest = formatDateFull(dow[2]);
    return `${dow[1]} ${rest}`;
  }
  const d = parseDate(s);
  if (!d) return '';
  if (d.literal) return d.literal;
  if (d.day && d.month) return `${d.day} ${MONTHS[d.month - 1]} ${d.year}`;
  if (d.month) return `${MONTHS[d.month - 1]} ${d.year}`;
  return String(d.year);
}

/**
 * Format AGLC4 date span (r 1.11.4):
 *  - Same month & year -> unspaced en dash: "21–22 September 1996"
 *  - Different month or year -> spaced en dash: "1 January – 29 February 1996"
 */
export function formatDateSpan(startRaw, endRaw) {
  const a = parseDate(startRaw);
  const b = parseDate(endRaw);
  if (!a) return formatDateFull(endRaw);
  if (!b) return formatDateFull(startRaw);
  if (!a.literal && !b.literal && a.year && b.year && a.year === b.year && a.month && b.month && a.month === b.month && a.day && b.day) {
    return `${a.day}\u2013${b.day} ${MONTHS[a.month - 1]} ${a.year}`;
  }
  if (!a.literal && !b.literal && a.year && b.year && a.year === b.year && a.month && b.month && a.day && b.day) {
    return `${a.day} ${MONTHS[a.month - 1]} \u2013 ${b.day} ${MONTHS[b.month - 1]} ${b.year}`;
  }
  return `${formatDateFull(startRaw)} \u2013 ${formatDateFull(endRaw)}`;
}

/** Extract 4-digit year string. */
export function formatYear(raw) {
  const d = parseDate(raw);
  if (!d) return '';
  if (d.year) return String(d.year);
  const m = String(d.literal || '').match(/\b(1[5-9]\d\d|20\d\d)\b/);
  return m ? m[1] : d.literal;
}

/**
 * Format AGLC4 multi-volume year span (r 6.3.4):
 * Same century -> "1984–88"; different century -> "1998–2002"; ongoing -> "1975–".
 */
export function formatYearSpan(startYear, endYear) {
  const rawEnd = cleanSpace(endYear);
  const a = formatYear(startYear);
  if (/^(?:ongoing|present|-|\u2013)$/i.test(rawEnd)) {
    return a ? `${a}\u2013` : '';
  }
  const b = formatYear(rawEnd);
  if (!a) return b;
  if (!b || a === b) return a;
  if (/^\d{4}$/.test(a) && /^\d{4}$/.test(b) && a.slice(0, 2) === b.slice(0, 2)) {
    return `${a}\u2013${b.slice(2)}`;
  }
  return `${a}\u2013${b}`;
}

/**
 * Format edition ordinal tokens per AGLC4 rr 6.3.2–6.3.3:
 * Numeric "3" -> [plain("3"), sup("rd"), plain(" ed")]
 * Revised numeric "3 rev ed" / "3rd rev ed" -> [plain("3"), sup("rd"), plain(" rev ed")]
 * Unnumbered revised "rev ed" -> [plain("rev ed")]
 */
export function formatEditionTokens(edition, fieldName = 'edition') {
  const s = cleanSpace(edition);
  if (!s) return [];
  const m = s.match(/^(\d+)(?:st|nd|rd|th)?(?:\s+(rev(?:\.|ised)?))?(?:\s+ed\.?)?$/i);
  if (!m) return [plain(s, fieldName)];
  const n = +m[1];
  const isRev = Boolean(m[2]);
  const mod100 = n % 100;
  let ord = 'th';
  if (mod100 < 11 || mod100 > 13) {
    if (n % 10 === 1) ord = 'st';
    else if (n % 10 === 2) ord = 'nd';
    else if (n % 10 === 3) ord = 'rd';
  }
  return [plain(String(n), fieldName), sup(ord, fieldName), plain(isRev ? ' rev ed' : ' ed', fieldName)];
}

/**
 * Clean a case name per AGLC4 r 2.1:
 *  - "v." / "vs" / "vs." -> "v" (r 2.1.11)
 *  - "(No 2)" / "(No.2)" / "(No. 2)" -> "[No 2]" (r 2.1.13)
 *  - Strip "and Others", "and Another", "& Ors", "& Anor" (r 2.1.1)
 *  - Business corporations & firms (r 2.1.2): Proprietary->Pty, Limited->Ltd, Company->Co,
 *    Incorporated->Inc, (in liquidation)->(in liq), (in provisional liquidation)->(in prov liq),
 *    (administrator appointed)->(admin apptd), (manager appointed)->(mgr apptd),
 *    (receiver appointed)->(rec apptd), strip "trading as ..." / "t/as ..."
 *  - "The Commonwealth of Australia" / "The Commonwealth" -> "Commonwealth" (r 2.1.3)
 *  - "The State of <Australian State>" / "State of <Australian State>" -> "<State>" (r 2.1.3)
 *  - "In re " / "In the matter of " -> "Re " (r 2.1.8)
 *  - " at the relation of " -> " ex rel " (r 2.1.10)
 */
export function normalizeCaseName(name) {
  let s = cleanSpace(name);
  if (!s) return '';
  s = s.replace(/\s+(?:v\.|vs\.?)\s+/gi, ' v ');
  s = s.replace(/\(\s*No\.?\s*(\d+)\s*\)/gi, '[No $1]');
  s = s.replace(/\s+(?:and|&)\s+(?:others|another|ors\.?|anor\.?)\b/gi, '');
  // AGLC4 r 2.1.2: corporate suffix abbreviations & insolvency status (never abbreviate leading adjectives like "Incorporated Law Institute")
  s = s.replace(/\s+(?:trading\s+as|t\/as|t\/a)\s+[^v]+?(?=\s+v\s|$)/gi, '');
  s = s.replace(/(?<=\s)Proprietary\b\.?(?=\s+(?:v\b|Ltd\b|Limited\b|Inc\b|Co\b|Company\b|\(|\[)|$)/g, 'Pty');
  s = s.replace(/(?<=\s)Limited\b\.?(?=\s+(?:v\b|Inc\b|\(|\[)|$)/g, 'Ltd');
  s = s.replace(/(?<=\s)Incorporated\b\.?(?=\s+(?:v\b|\(|\[)|$)/g, 'Inc');
  s = s.replace(/(?<=\s)Company\b\.?(?=\s+(?:v\b|Pty\b|Ltd\b|Inc\b|\(|\[)|$)/g, 'Co');
  s = s.replace(/\b(Pty|Ltd|Co|Inc)\./g, '$1');
  s = s.replace(/\(\s*in\s+provisional\s+liquidation\s*\)/gi, '(in prov liq)');
  s = s.replace(/\(\s*in\s+liquidation\s*\)/gi, '(in liq)');
  s = s.replace(/\(\s*administrator\s+appointed\s*\)/gi, '(admin apptd)');
  s = s.replace(/\(\s*manager\s+appointed\s*\)/gi, '(mgr apptd)');
  s = s.replace(/\(\s*receiver\s+appointed\s*\)/gi, '(rec apptd)');
  // AGLC4 r 2.1.3: Commonwealth & Australian States/Territories as parties
  s = s.replace(/(^|\sv\s)(?:The\s+)?Commonwealth\s+of\s+Australia\b/gi, '$1Commonwealth');
  s = s.replace(/(^|\sv\s)The\s+Commonwealth\b(?!\s+(?:Bank|Games|Parliament|Government|Constitution|Act))/gi, '$1Commonwealth');
  s = s.replace(
    /(^|\sv\s)(?:The\s+)?State\s+of\s+(New South Wales|Victoria|Queensland|South Australia|Western Australia|Tasmania)\b/gi,
    '$1$2'
  );
  // AGLC4 r 2.1.8 & r 2.1.10
  s = s.replace(/^(?:In\s+re|In\s+the\s+matter\s+of)\s+/i, 'Re ');
  s = s.replace(/\s+at\s+the\s+relation\s+of\s+/gi, ' ex rel ');
  return cleanSpace(s);
}

/**
 * Deterministically check whether a case name already appears in a paragraph of body text
 * (for AGLC4 r 2.1.1 auto-omission of case names from footnotes).
 */
export function caseNameInText(caseName, paragraphText) {
  const normName = normalizeCaseName(caseName)
    .replace(/[\u2018\u2019']/g, "'")
    .toLowerCase();
  if (!normName || normName.length < 3) return false;

  const normText = normalizeCaseName(String(paragraphText || ''))
    .replace(/[\u2018\u2019']/g, "'")
    .toLowerCase();
  if (!normText) return false;

  if (normText.includes(normName)) return true;

  // Also check without [No X] suffix in case body text wrote "Mabo v Queensland" and record is "Mabo v Queensland [No 2]"
  // Only match exact full case name (not just a single word) to avoid false positives!
  const strippedPunctName = normName.replace(/[.,;:()\[\]]+/g, ' ').replace(/\s+/g, ' ').trim();
  const strippedPunctText = normText.replace(/[.,;:()\[\]]+/g, ' ').replace(/\s+/g, ' ').trim();
  return Boolean(strippedPunctName) && strippedPunctText.includes(strippedPunctName);
}

/**
 * Normalise jurisdiction string to AGLC4 abbreviation ("NSW", "Cth", "Vic", ...).
 */
export function normalizeJurisdiction(jur) {
  const s = cleanSpace(jur).replace(/^\(|\)$/g, '');
  if (!s) return '';
  const key = s.toLowerCase();
  return JURISDICTIONS[key] || s;
}

/**
 * Format pinpoint string cleanly for a given pinpoint style.
 *  - Handles en dash in paragraph/page ranges when appropriate
 *  - Handles judge parenthetical cleanly: `402 [29] (Gleeson CJ)`
 */
export function formatPinpoint(cite = {}) {
  const pin = cleanSpace(cite.pinpoint ?? cite.locator ?? '');
  const judge = cleanSpace(cite.judge ?? '');
  if (!pin && !judge) return '';
  const formattedPin = toEnDashRanges(pin);
  if (formattedPin && judge) {
    const j = judge.startsWith('(') ? judge : `(${judge})`;
    return `${formattedPin} ${j}`;
  }
  if (judge) return judge.startsWith('(') ? judge : `(${judge})`;
  return formattedPin;
}

/**
 * AGLC4 r 1.13 alphabetical sort key (case-insensitive, ignores leading 'the' & punctuation).
 */
export function sortKey(str) {
  return String(str || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/^[\u2018\u2019'"(«\s]+/, '')
    .replace(/^the\s+/i, '')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * AGLC4 r 1.13 structured bibliography sort comparator key:
 *  - Orders by first author's surname -> first name -> single-author before co-authored ->
 *    subsequent author names -> title (excluding leading 'the').
 *  - Works with no authors sort by first word of title/institution (excluding 'the').
 */
export function bibSortKey(source, renderedText) {
  const authors = (source?.creators || []).filter((c) => (c.role || 'author') === 'author');
  const editors = (source?.creators || []).filter((c) => c.role === 'editor');
  const list = (authors.length ? authors : editors).map(normalizeCreator).filter(Boolean);
  if (!list.length) {
    return `${sortKey(renderedText)}||||`;
  }
  const first = list[0];
  const primarySurname = sortKey(first.last);
  const primaryGiven = first.single ? '' : sortKey(first.first);
  // '0' for single-author work, '1' for co-authored work -> guarantees single-author comes first (r 1.13 p 36)
  const coFlag = list.length > 1 ? '1' : '0';
  const restCreators = list.slice(1).map((c) => sortKey(c.single ? c.last : `${c.first} ${c.last}`)).join(' ');
  const titlePart = sortKey(source?.fields?.title || source?.fields?.caseName || renderedText);
  return `${primarySurname}|${primaryGiven}|${coFlag}|${restCreators}|${titlePart}`;
}
