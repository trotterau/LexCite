/**
 * LexCite Deterministic Legal Citation Parser & Metadata Normaliser
 *
 * Parses pasted citations, DOIs, ISBNs, UN document symbols, AustLII/legislation URLs,
 * and external metadata (Crossref, Open Library, HTML meta) into typed LexCite sources.
 * Enforces AGLC4 r 2.1 (case names) and r 2.2.2 (authorised report hierarchy, no parallel cites).
 */

import {
  cleanSpace, cleanLegislativePinpoint, normalizeCaseName, normalizeJurisdiction, formatDateFull,
  formatYear, formatInitials, AUTHORISED_REPORTS, SQUARE_BRACKET_SERIES, COURT_IDENTIFIERS
} from './rules.mjs';
import {
  preprocessRawCitation,
  splitMultiSourceCitations,
  parseTreatyCitation,
  parseUnDocumentCitation,
  parseEuLegislationCitation,
  parseSpecializedCaseCitation,
  parseParliamentaryAndRulesCitation,
  parseSecondaryCitation,
  parseAcademicStyleCitation
} from './parser-extended.mjs';

const LEGIS_HOSTS = {
  'legislation.gov.au': 'Cth',
  'legislation.nsw.gov.au': 'NSW',
  'legislation.vic.gov.au': 'Vic',
  'legislation.qld.gov.au': 'Qld',
  'legislation.wa.gov.au': 'WA',
  'legislation.sa.gov.au': 'SA',
  'legislation.tas.gov.au': 'Tas',
  'legislation.act.gov.au': 'ACT',
  'legislation.nt.gov.au': 'NT'
};

const ORG_RE = /\b(department|commission|council|ltd|limited|pty|inc|university|office|government|bureau|committee|authority|association|institute|society|australia|australian|parliament|court|tribunal|ministry|agency|board|centre|center|foundation|group|press|union|nations|organisation|organization|attorney-general|asx|asic|ato)\b/i;

/* ---------------- Identifier Detectors ---------------- */

export function extractDOI(str) {
  const m = String(str || '').match(/\b(10\.\d{4,9}\/[^\s"<>()\[\]]+)/i);
  return m ? m[1].replace(/[.,;:)\]}]+$/, '') : '';
}

export function isValidISBN(digits) {
  if (digits.length === 10) {
    let sum = 0;
    for (let i = 0; i < 10; i++) {
      const v = digits[i] === 'X' || digits[i] === 'x' ? 10 : Number(digits[i]);
      if (Number.isNaN(v)) return false;
      sum += v * (10 - i);
    }
    return sum % 11 === 0;
  }
  if (digits.length === 13) {
    let sum = 0;
    for (let i = 0; i < 13; i++) {
      const v = Number(digits[i]);
      if (Number.isNaN(v)) return false;
      sum += v * (i % 2 ? 3 : 1);
    }
    return sum % 10 === 0;
  }
  return false;
}

export function extractISBN(str) {
  const m = String(str || '').match(/(?:isbn(?:-1[03])?:?\s*)?\b((?:97[89][\s-]?)?(?:\d[\s-]?){9}[\dXx])\b/i);
  if (!m) return '';
  const digits = m[1].replace(/[\s-]/g, '').toUpperCase();
  return isValidISBN(digits) ? digits : '';
}

export function extractUnSymbol(str) {
  const s = String(str || '');
  // Allow single-slash UN symbols when explicitly preceded by "UN Doc" / "Doc No" / "Sales No" (e.g. "UN Doc A/810")
  const prefixed = s.match(/\b(?:UN\s+Doc|Doc\s+No|Sales\s+No)\s+((?:A|S|E|ST|TD|UNEP|UNHCR|CCPR|CERD|CEDAW|CAT|CRC|CRPD|CMW|CED|HRC)(?:\/[A-Z0-9.-]+)+(?:\([IVX0-9A-Z]+\))?)/);
  if (prefixed) return prefixed[1];
  const m = s.match(/\b((?:A|S|E|ST|TD|UNEP|UNHCR|CCPR|CERD|CEDAW|CAT|CRC|CRPD|CMW|CED|HRC)(?:\/[A-Z0-9.-]+){2,}(?:\([IVX0-9A-Z]+\))?)/);
  return m ? m[1] : '';
}

/* ---------------- Name Parsing ---------------- */

export function parsePersonName(raw) {
  const s = cleanSpace(raw).replace(/^by\s+/i, '');
  if (!s) return null;
  if (ORG_RE.test(s) && s.split(' ').length > 1 && !/,/.test(s)) {
    return { role: 'author', first: '', last: s, single: true };
  }
  const comma = s.match(/^([^,]+),\s*(.+)$/);
  if (comma) {
    return { role: 'author', first: formatInitials(comma[2]), last: cleanSpace(comma[1]), single: false };
  }
  const parts = s.split(' ');
  if (parts.length === 1) return { role: 'author', first: '', last: s, single: true };
  let last = parts.pop();
  while (parts.length > 1 && /^(van|von|de|del|der|di|da|le|la|st|mc|mac)$/i.test(parts[parts.length - 1])) {
    last = `${parts.pop()} ${last}`;
  }
  return { role: 'author', first: formatInitials(parts.join(' ')), last, single: false };
}

export function parseAuthorList(raw, role = 'author') {
  if (Array.isArray(raw)) {
    return raw
      .map((a) => {
        if (!a) return null;
        if (typeof a === 'string') return parsePersonName(a);
        if (a.family || a.last) {
          return {
            role: a.role || role,
            first: formatInitials(a.given || a.first || ''),
            last: cleanSpace(a.family || a.last),
            single: Boolean(a.single || !(a.given || a.first)),
            ...(a.etAl ? { etAl: true } : {})
          };
        }
        return parsePersonName(a.name || a.literal || '');
      })
      .filter(Boolean)
      .map((c) => ({ ...c, role: c.role || role }));
  }

  let str = cleanSpace(raw);
  if (!str) return [];

  // Preserve corporate/institutional authors intact (e.g. "Department of Industry, Science and Resources (Cth)")
  if (ORG_RE.test(str) && !/\bet\s+al\b/i.test(str) && !/\s+and\s+[A-Z][a-z]+\s+[A-Z]/.test(str)) {
    return [{ role, first: '', last: str, single: true }];
  }

  let hasEtAl = false;
  if (/\s+et\s+al\.?$/i.test(str)) {
    hasEtAl = true;
    str = str.replace(/\s+et\s+al\.?$/i, '').trim();
  }

  // Split on semicolons / " and " / " & ", then split comma-separated full names ("A B, C D")
  const primaryChunks = str.split(/\s*(?:;|\band\b|&)\s*/i).filter(Boolean);
  const nameChunks = [];
  for (const chunk of primaryChunks) {
    if (chunk.includes(',') && !ORG_RE.test(chunk)) {
      const sub = chunk.split(/\s*,\s*/).filter(Boolean);
      // Only treat commas as separating distinct people when each piece looks like a full name ("First Last")
      if (sub.length >= 2 && sub.every((p) => /\s/.test(p))) {
        nameChunks.push(...sub);
        continue;
      }
    }
    nameChunks.push(chunk);
  }

  const parsed = nameChunks
    .map(parsePersonName)
    .filter(Boolean)
    .map((c) => ({ ...c, role }));

  if (hasEtAl && parsed.length) {
    parsed[0].etAl = true;
  }
  return parsed;
}

/* ---------------- Case & Report Parsing ---------------- */

/** Rank report series per AGLC4 r 2.2.2 (authorised reports first). */
export function reportPriority(series) {
  const idx = AUTHORISED_REPORTS.indexOf(cleanSpace(series));
  return idx >= 0 ? idx : 999;
}

/**
 * Parse a single citation segment like:
 *  - "[1992] HCA 23" -> mnc
 *  - "(1992) 175 CLR 1" -> round
 *  - "175 CLR 1" (inheriting year) -> round
 *  - "[2009] 1 Qd R 82" or "[1932] AC 562" -> square
 */
function normalizeReporterDots(seg) {
  return cleanSpace(seg)
    // Collapse dotted initials in report series: "C.L.R." -> "CLR", "A.L.R." -> "ALR", "Q.B." -> "QB", "All E.R." -> "All ER"
    .replace(/\b(?:[A-Z]\.){2,}/g, (m) => m.replace(/\./g, ''))
    .replace(/\b(All|Qd|St|Tas|Fam|Cr|App|Rep|Ch|Ed)\.\s+/g, '$1 ');
}

function parseCaseCiteToken(seg, fallbackYear = '') {
  const s = normalizeReporterDots(seg);
  let m;
  // Medium neutral citation: [2017] HCA 4, UK [2018] EWHC 1208 (QB), or [2018] EWCA Civ 123
  if ((m = s.match(/^\[(\d{4})\]\s+(EWCA\s+(?:Civ|Crim)|[A-Za-z][A-Za-z0-9]*)\s+(\d{1,5})\b(?:\s*\(([A-Za-z.]+)\))?/))) {
    const courtId = cleanSpace(m[2]);
    if (COURT_IDENTIFIERS.has(courtId) || /^EWCA\s+(?:Civ|Crim)$/i.test(courtId)) {
      const div = m[4] ? m[4].replace(/\./g, '') : '';
      return { kind: 'mnc', year: m[1], court: courtId, judgmentNumber: m[3], division: div };
    }
  }
  // Round-bracket report: (2004) 216 CLR 388, (1874) LR 9 Ch App 244, (1996) 29 OR (3d) 371
  if ((m = s.match(/^\((\d{4})\)\s+((?:LR\s+)?\d{1,4})\s+([A-Z][A-Za-z]*(?:\s+[A-Z][A-Za-z]*){0,2}(?:\s*\(\d+(?:st|nd|rd|th|d)\))?)\s+(\d{1,5})\b/))) {
    return { kind: 'round', year: m[1], volume: cleanSpace(m[2]), reporter: cleanSpace(m[3]), firstPage: m[4] };
  }
  // Square-bracket report: [2009] 1 Qd R 82 or [1932] AC 562
  if ((m = s.match(/^\[(\d{4})\]\s+(?:(\d{1,2})\s+)?([A-Z][A-Za-z]*(?:\s+[A-Z][A-Za-z]*){0,2})\s+(\d{1,5})\b/))) {
    const rep = cleanSpace(m[3]);
    if (!COURT_IDENTIFIERS.has(rep)) {
      return { kind: 'square', year: m[1], volume: m[2] || '', reporter: rep, firstPage: m[4] };
    }
  }
  // Parallel shorthand without year: "175 CLR 1" (common on AustLII: "[1992] HCA 23; 175 CLR 1")
  if (fallbackYear && (m = s.match(/^(\d{1,4})\s+([A-Z][A-Za-z]*(?:\s+[A-Z][A-Za-z]*){0,2})\s+(\d{1,5})\b/))) {
    const rep = cleanSpace(m[2]);
    if (SQUARE_BRACKET_SERIES.has(rep)) {
      return { kind: 'square', year: fallbackYear, volume: m[1], reporter: rep, firstPage: m[3] };
    }
    return { kind: 'round', year: fallbackYear, volume: m[1], reporter: rep, firstPage: m[3] };
  }
  return null;
}

/**
 * Parse a full case citation string (including AustLII multi-citation titles with parallel cites & dates).
 * Selects the highest-priority authorised report per AGLC4 r 2.2.2, falling back to MNC or unreported.
 */
export function parseCaseCitation(raw) {
  // Check specialized case formats first (Court Order, ICC/ECCC, EU Court, German, US)
  const specialized = parseSpecializedCaseCitation(raw);
  if (specialized) return specialized;

  const prep = preprocessRawCitation(raw);
  let t = prep.text.replace(/\s+-\s+AustLII.*$/i, '').replace(/\.$/, '');
  let shortTitle = prep.shortTitle;
  if (!t) return null;

  // Jade citation bar reordering: "[2023] HCA 30 — Vanderstock v Victoria (2023) 98 ALJR 208; 414 ALR 1"
  const jadeM = t.match(/^(\[\d{4}\]\s+(?:EWCA\s+(?:Civ|Crim)|[A-Za-z][A-Za-z0-9]*)\s+\d{1,5}(?:\s*\([A-Za-z.]+\))?)\s*[\u2014\u2013-]\s+(.+)$/);
  if (jadeM) {
    const leadMnc = cleanSpace(jadeM[1]);
    const restAfterDash = cleanSpace(jadeM[2]);
    // If restAfterDash already has a reported/MNC citation, append leadMnc as parallel cite; otherwise attach after caseName
    t = /(?:\[\d{4}\]|\(\d{4}\)\s+(?:LR\s+)?\d+\s+[A-Z])/.test(restAfterDash)
      ? `${restAfterDash}; ${leadMnc}`
      : `${restAfterDash} ${leadMnc}`;
  }

  // Strip trailing decision date in parentheses: "(3 June 1992)"
  let decisionDate = '';
  const tailDate = t.match(/\s*\((\d{1,2}\s+[A-Za-z]+\s+\d{4})\)\s*$/);
  if (tailDate) {
    decisionDate = formatDateFull(tailDate[1]);
    t = t.slice(0, tailDate.index).trim();
  }

  // Capture trailing unquoted popular/short case name after a page/judgment number:
  // e.g. "Commonwealth v Tasmania (1983) 158 CLR 1 (Tasmanian Dam Case)"
  if (!shortTitle) {
    const popM = t.match(/^(.+\b\d{1,5})\s+\(([^()]{3,60})\)\s*$/);
    if (popM) {
      const cand = cleanSpace(popM[2]);
      const isUkDiv = /^(?:QB|KB|Ch|Fam|Admin|Admlty|Comm|Pat|TCC|IPEC|Mercantile|Costs)$/i.test(cand);
      const isJudge = /\b(?:CJ|ACJ|JA|JJA|JJ|J|LJ|LJJ|MR|LC|V-C|CB|P|AJA|AJ|DCJ|SCJ|Justice|President|Lord|Lady|Baroness)\b/.test(cand);
      const isCourt = /\b(?:Court|Tribunal|House of Lords|Privy Council|Supreme|Chancery|Division|Bench)\b/i.test(cand);
      const isDateOrSeries = /\d{4}|^\d+(?:st|nd|rd|th|d)$|^No\.?\s*\d+$/i.test(cand);
      const looksPopular = (/\bCase\b/i.test(cand) || /\s/.test(cand)) && /^[A-Z]/.test(cand);
      if (looksPopular && !isUkDiv && !isJudge && !isCourt && !isDateOrSeries && !/,\s*\d+$/.test(popM[1])) {
        shortTitle = cand;
        t = popM[1].trim();
      }
    }
  }

  // Unreported case without MNC: "Ross v Chambers (Supreme Court of the Northern Territory, Kriewaldt J, 5 April 1956)"
  // Guard: never steal secondary works with a quoted title (e.g. Speech at Supreme Court Conference)
  const unrep = !/,\s*['\u2018\u201c"].+['\u2019\u201d"]/.test(t)
    ? t.match(/^(.+?)\s+\(([^()]*?(?:Court|Tribunal)[^()]*?),\s*(?:([^(),]+?\s+(?:CJ|ACJ|JA|JJA|JJ|J|P|AJA|AJ|DCJ)),\s*)?(\d{1,2}\s+[A-Za-z]+\s+\d{4})\)(?:\s+(.+))?$/i)
    : null;
  if (unrep) {
    return {
      type: 'case-unreported',
      fields: {
        caseName: normalizeCaseName(unrep[1]),
        court: cleanSpace(unrep[2]),
        judges: cleanSpace(unrep[3] || ''),
        date: formatDateFull(unrep[4]),
        ...(shortTitle ? { shortTitle } : {})
      },
      creators: [],
      pinpoint: cleanSpace(unrep[5] || ''),
      ...(prep.signal ? { signal: prep.signal } : {}),
      ...(prep.commentary ? { commentary: prep.commentary } : {})
    };
  }

  // Split case name from citation segment(s) — ALSO allow bare citations without case name (AGLC4 r 2.1.1)!
  let rawCaseName = '';
  let rest = '';
  let caseNameOmitted = false;
  if (/^(?:\[\d{4}\]|\(\d{4}\)\s+(?:LR\s+)?\d+\s+[A-Z])/.test(t)) {
    rawCaseName = '';
    rest = t;
    caseNameOmitted = true;
  } else {
    const splitIdx = t.search(/\s+(?=\[\d{4}\]|\(\d{4}\)\s+(?:LR\s+)?\d+\s+[A-Z])/);
    if (splitIdx < 1) return null;
    rawCaseName = t.slice(0, splitIdx);
    // Guard: never steal a journal article ("Author, ‘Article Title’ (2026) 48 Sydney Law Review 22067")
    if (/,\s*['\u2018\u201c"].+['\u2019\u201d"]\s*$/.test(rawCaseName) || /['\u2018\u201c"].+['\u2019\u201d"]\s*$/.test(rawCaseName)) {
      return null;
    }
    rest = t.slice(splitIdx).trim();
  }

  const caseName = normalizeCaseName(rawCaseName);

  // Extract optional pinpoint after the last citation segment (separated by comma)
  const rawSegments = rest.split(/\s*;\s*/).filter(Boolean);
  let fallbackYear = '';
  const parsedCites = [];
  let pinpoint = '';

  for (let i = 0; i < rawSegments.length; i++) {
    const seg = rawSegments[i];
    const yrMatch = seg.match(/[\[(](\d{4})[\])]/);
    if (yrMatch && !fallbackYear) fallbackYear = yrMatch[1];
    const parsed = parseCaseCiteToken(seg, fallbackYear);
    if (parsed) {
      parsedCites.push(parsed);
      // Check for trailing pinpoint after comma on the last segment
      if (i === rawSegments.length - 1) {
        const commaIdx = seg.indexOf(',');
        if (commaIdx > 0) pinpoint = cleanSpace(seg.slice(commaIdx + 1));
      }
    }
  }

  if (!parsedCites.length) return null;

  const reported = parsedCites.filter((c) => c.kind === 'round' || c.kind === 'square');
  const mnc = parsedCites.find((c) => c.kind === 'mnc');

  if (reported.length) {
    reported.sort((a, b) => reportPriority(a.reporter) - reportPriority(b.reporter));
    const best = reported[0];
    // Extract trailing courtNote if present at end of pinpoint, e.g. "389 (Granger J) (Ontario Court (General Division))"
    let courtNote = '';
    if (pinpoint && /\)$/.test(pinpoint)) {
      let depth = 0;
      let startIdx = -1;
      for (let idx = pinpoint.length - 1; idx >= 0; idx--) {
        if (pinpoint[idx] === ')') depth++;
        else if (pinpoint[idx] === '(') {
          depth--;
          if (depth === 0) { startIdx = idx; break; }
        }
      }
      if (startIdx > 0) {
        const cand = pinpoint.slice(startIdx + 1, -1).trim();
        if (/\b(?:Court|Tribunal|House of Lords|Privy Council|Supreme|Chancery|Division|Bench)\b/i.test(cand) && !/\b(?:CJ|ACJ|JA|JJA|JJ|J|LJ|LJJ|MR|LC|V-C|CB)\b/.test(cand)) {
          courtNote = cand;
          pinpoint = pinpoint.slice(0, startIdx).trim();
        }
      }
    }
    const extraMeta = {
      ...(caseNameOmitted ? { caseNameOmitted: true } : {}),
      ...(prep.signal ? { signal: prep.signal } : {}),
      ...(prep.commentary ? { commentary: prep.commentary } : {})
    };
    const notes = [];
    if (reported.length > 1) notes.push(`Selected authorised/preferred report (${best.reporter}) per AGLC4 r 2.2.2; dropped parallel citations.`);
    if (caseNameOmitted) notes.push('Case name omitted from pasted citation (AGLC4 r 2.1.1 — add case name if not stated in body text).');

    if (best.kind === 'square') {
      return {
        type: 'case-reported-square',
        fields: {
          caseName,
          year: best.year,
          volume: best.volume || '',
          reporter: best.reporter,
          firstPage: best.firstPage,
          ...(courtNote ? { courtNote } : {}),
          ...(shortTitle ? { shortTitle } : {})
        },
        creators: [],
        pinpoint,
        ...extraMeta,
        notes
      };
    }
    return {
      type: 'case-reported-round',
      fields: {
        caseName,
        year: best.year,
        volume: best.volume,
        reporter: best.reporter,
        firstPage: best.firstPage,
        ...(courtNote ? { courtNote } : {}),
        ...(shortTitle ? { shortTitle } : {})
      },
      creators: [],
      pinpoint,
      ...extraMeta,
      notes
    };
  }

  if (mnc) {
    const notes = [];
    if (decisionDate) notes.push(`Decision date: ${decisionDate}`);
    if (caseNameOmitted) notes.push('Case name omitted from pasted citation (AGLC4 r 2.1.1 — add case name if not stated in body text).');
    return {
      type: 'case-mnc',
      fields: {
        caseName,
        year: mnc.year,
        court: mnc.court,
        judgmentNumber: mnc.judgmentNumber,
        ...(mnc.division ? { division: mnc.division } : {}),
        ...(shortTitle ? { shortTitle } : {})
      },
      creators: [],
      pinpoint,
      ...(caseNameOmitted ? { caseNameOmitted: true } : {}),
      ...(prep.signal ? { signal: prep.signal } : {}),
      ...(prep.commentary ? { commentary: prep.commentary } : {}),
      notes
    };
  }

  return null;
}

/* ---------------- Legislation Parsing ---------------- */

export function parseLegislationCitation(raw, defaultJurisdiction = '') {
  const prep = preprocessRawCitation(raw);
  const t = prep.text.replace(/\s+-\s+AustLII.*$/i, '').replace(/\.$/, '');
  const shortTitle = prep.shortTitle;
  if (!t) return null;

  if (/^Australian Constitution\b/i.test(t)) {
    const pin = cleanLegislativePinpoint(t.replace(/^Australian Constitution\b\s*,?\s*/i, ''));
    return { type: 'constitution', fields: { title: 'Australian Constitution', ...(shortTitle ? { shortTitle } : {}) }, creators: [], pinpoint: pin };
  }

  // Explanatory Memorandum
  const em = t.match(/^((?:Revised |Supplementary )?Explanatory (?:Memorandum|Statement|Notes?)),\s+(.+?)\s+(\d{4})\s*\(([^)]+)\)(?:\s+(.+))?$/i);
  if (em) {
    return {
      type: 'explanatory-memorandum',
      fields: {
        docType: cleanSpace(em[1]),
        billTitle: cleanSpace(em[2]),
        year: em[3],
        jurisdiction: normalizeJurisdiction(em[4]),
        ...(shortTitle ? { shortTitle } : {})
      },
      creators: [],
      pinpoint: cleanSpace(em[5] || '')
    };
  }

  // US Federal Rules (e.g. Federal Rules of Civil Procedure (US) r 23(c)(2)(B))
  const usRule = t.match(/^(.+?\bRules\b[^()]*)\s*\(US\)(?:\s+(.+))?$/i);
  if (usRule) {
    return {
      type: 'delegated-legislation',
      fields: {
        title: cleanSpace(usRule[1]),
        year: '',
        jurisdiction: 'US',
        ...(shortTitle ? { shortTitle } : {})
      },
      creators: [],
      pinpoint: cleanSpace(usRule[2] || '')
    };
  }

  // Act, Delegated Legislation, or Bill: "Title 1997 (Cth) s 5" (also tolerates comma before pinpoint, missing parens around jur & "s." full stop)
  const m = t.match(/^(.+?\b(?:Act|Regulations?|Rules|Bill|Ordinance|Determination|By-?laws?|Order|Instrument|Standards?|Guidelines?|Proclamation|Scheme|Charter)(?:\s*\(No\.?\s*\d+\))?)\s+((?:18|19|20)\d{2})(?:\s*(?:\((Cth|NSW|Vic|Qld|WA|SA|Tas|ACT|NT|UK|NZ|Imp)\)|(Cth|NSW|Vic|Qld|WA|SA|Tas|ACT|NT|UK|NZ|Imp)(?=\s|,|$)))?(?:\s*,?\s+((?:ss?|regs?|rr?|cls?|pts?|chs?|divs?|schs?|arts?|sub-regs?|sub-rr?)\.?\b.*))?$/i);
  if (!m) return null;

  const title = cleanSpace(m[1]);
  const year = m[2];
  const jur = normalizeJurisdiction(m[3] || m[4] || defaultJurisdiction);
  const pinpoint = cleanLegislativePinpoint(m[5] || '');
  const baseFields = { title, year, jurisdiction: jur, ...(shortTitle ? { shortTitle } : {}) };
  const extraMeta = {
    ...(prep.signal ? { signal: prep.signal } : {}),
    ...(prep.commentary ? { commentary: prep.commentary } : {})
  };

  // Classify by trailing legislative headword so "Bill of Rights Act" and "Public Order Act" stay Acts!
  const isTrailingAct = /\bAct(?:\s*\(No\.?\s*\d+\))?$/i.test(title);
  if (!isTrailingAct && /\bBill\b/i.test(title)) {
    return { type: 'bill', fields: baseFields, creators: [], pinpoint, ...extraMeta };
  }
  if (!isTrailingAct && /\b(Regulations?|Rules|Ordinance|Determination|By-?laws?|Order|Instrument|Standards?|Guidelines?|Proclamation|Scheme|Charter)\b/i.test(title)) {
    return { type: 'delegated-legislation', fields: baseFields, creators: [], pinpoint, ...extraMeta };
  }
  if (jur === 'UK') {
    return { type: 'uk-act', fields: { title, year, ...(shortTitle ? { shortTitle } : {}) }, creators: [], pinpoint, ...extraMeta };
  }
  return { type: 'act', fields: baseFields, creators: [], pinpoint, ...extraMeta };
}

/* ---------------- Journal Citation Parsing ---------------- */

export function parseJournalCitation(raw) {
  const prep = preprocessRawCitation(raw);
  const t = prep.text;
  // Supports:
  //  - Standard: Author, ‘Title’ (2002) 96(4) American Journal of International Law 857, 860
  //  - Colon article numbers: Author, ‘Title’ (2025) 25(1) BMC Medical Education 945:1–7, 2
  //  - Volume-less issue journals: Author, ‘Title’ [2001] (76) Australian Construction Law Newsletter 21, 21
  const m = t.match(
    /^(.+?),?\s*['\u2018\u201c"](.+?)['\u2019\u201d"]\s*(?:\((Pt\s+\d+)\)\s*)?[\[(](\d{4})[\])]\s*(?:(?:(\d{1,4})(?:\s*\(([^)]+)\))?|\(([^)]+)\))\s+)?([A-Z][A-Za-z&,:\-\s]{2,}?)\s+((?:[a-zA-Z]?\d+:\s*\d+(?:[\-\u2013]\d+)?)|\d{1,5})(?:,\s*(.+))?$/
  );
  if (!m) return null;
  const issue = cleanSpace(m[6] || m[7] || '');
  const pageOrArt = cleanSpace(m[9]);
  const isOnline = Boolean(prep.url);

  if (isOnline) {
    return {
      type: 'journal-online',
      fields: {
        title: cleanSpace(m[2]),
        year: m[4],
        volume: m[5] || '',
        issue,
        journal: cleanSpace(m[8]),
        articleNumber: pageOrArt,
        url: prep.url,
        archivedAt: prep.archivedAt,
        ...(prep.shortTitle ? { shortTitle: prep.shortTitle } : {})
      },
      creators: parseAuthorList(m[1], 'author'),
      pinpoint: cleanSpace(m[10] || ''),
      sourceUrl: prep.url
    };
  }

  return {
    type: 'journal-article',
    fields: {
      title: cleanSpace(m[2]),
      part: cleanSpace(m[3] || ''),
      year: m[4],
      volume: m[5] || '',
      issue,
      journal: cleanSpace(m[8]),
      firstPage: pageOrArt,
      ...(prep.shortTitle ? { shortTitle: prep.shortTitle } : {})
    },
    creators: parseAuthorList(m[1], 'author'),
    pinpoint: cleanSpace(m[10] || '')
  };
}

/* ---------------- URL & Input Detection ---------------- */

export function parseAustliiUrl(url) {
  const m = String(url).match(/austlii\.edu\.au\/(?:cgi-bin\/viewdoc\/)?au\/cases\/([a-z]+)\/([A-Za-z0-9]+)\/(\d{4})\/(\d+)\.html/i);
  if (!m) return null;
  return {
    type: 'case-mnc',
    fields: {
      caseName: '',
      year: m[3],
      court: m[2].toUpperCase() === m[2] ? m[2] : m[2],
      judgmentNumber: m[4]
    },
    creators: []
  };
}

function detectSingleInput(s) {
  if (!s) return { kind: 'empty', raw: '' };

  if (/^https?:\/\//i.test(s)) {
    let u;
    try { u = new URL(s); } catch { return { kind: 'text', raw: s }; }
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    const doi = extractDOI(s);
    if (doi && /doi\.org$/i.test(host)) return { kind: 'doi', doi, raw: s };
    if (/austlii\.edu\.au$/i.test(host)) {
      const parsed = parseAustliiUrl(s);
      return { kind: 'url', url: s, site: 'austlii', parsed, raw: s };
    }
    if (LEGIS_HOSTS[host]) {
      return { kind: 'url', url: s, site: 'legislation', jurisdiction: LEGIS_HOSTS[host], raw: s };
    }
    return { kind: 'url', url: s, site: 'web', raw: s };
  }

  // Bare DOI (e.g. "10.1093/ojls/gqaa001" or "doi: 10.1093/...") — NOT a full formatted citation that merely ends with <https://doi.org/...>
  const doi = extractDOI(s);
  if (doi && /^(?:doi:\s*)?(?:https?:\/\/(?:dx\.)?doi\.org\/)?10\.\d{4,9}\/\S+$/i.test(s.replace(/\.$/, ''))) {
    return { kind: 'doi', doi, raw: s };
  }

  // Bare ISBN (strip leading "ISBN-13:" / "ISBN-10:" / "ISBN:" label BEFORE counting digits!)
  const isbn = extractISBN(s);
  const isbnBody = s.replace(/^isbn(?:-1[03])?:?\s*/i, '');
  if (isbn && isbnBody.replace(/[^0-9Xx]/g, '').length <= 14) return { kind: 'isbn', isbn, raw: s };

  // Full structured AGLC4 citations (ordered from most specific to most general)
  const parsedTreaty = parseTreatyCitation(s);
  if (parsedTreaty) return { kind: 'citation', parsed: parsedTreaty, raw: s };

  const parsedUn = parseUnDocumentCitation(s, parseAuthorList);
  if (parsedUn) return { kind: 'citation', parsed: parsedUn, raw: s };

  const parsedEuLeg = parseEuLegislationCitation(s);
  if (parsedEuLeg) return { kind: 'citation', parsed: parsedEuLeg, raw: s };

  const parsedCase = parseCaseCitation(s);
  if (parsedCase) return { kind: 'citation', parsed: parsedCase, raw: s };

  const parsedParl = parseParliamentaryAndRulesCitation(s, parseAuthorList);
  if (parsedParl) return { kind: 'citation', parsed: parsedParl, raw: s };

  const parsedLeg = parseLegislationCitation(s);
  if (parsedLeg) return { kind: 'citation', parsed: parsedLeg, raw: s };

  const parsedJournal = parseJournalCitation(s);
  if (parsedJournal) return { kind: 'citation', parsed: parsedJournal, raw: s };

  const parsedSecondary = parseSecondaryCitation(s, parseAuthorList);
  if (parsedSecondary) return { kind: 'citation', parsed: parsedSecondary, raw: s };

  // Google Scholar / Academic exports (APA, Chicago, MLA, raw Google Scholar snippet)
  const parsedAcademic = parseAcademicStyleCitation(s, parseAuthorList);
  if (parsedAcademic) return { kind: 'citation', parsed: parsedAcademic, raw: s };

  // Fallback identifier detectors (bare UN symbol like "UN Doc A/79/10" or embedded DOI)
  const unSym = extractUnSymbol(s);
  if (unSym) return { kind: 'un', symbol: unSym, raw: s };

  if (doi) return { kind: 'doi', doi, raw: s };

  return { kind: 'unknown', raw: s };
}

export function detectInput(raw) {
  const s = cleanSpace(raw);
  if (!s) return { kind: 'empty', raw: '' };

  // Safely split multi-source footnotes separated by top-level semicolons without breaking
  // UK Nominate+ER pairs, parallel reports, conjoined case names, or parenthetical/timestamp content.
  const segments = splitMultiSourceCitations(s);
  if (segments.length > 1) {
    const parsedItems = segments.map((seg) => detectSingleInput(seg)).filter((r) => r.kind === 'citation' && r.parsed);
    if (parsedItems.length >= 2) {
      return {
        kind: 'citation',
        parsed: parsedItems[0].parsed,
        multiSource: true,
        items: parsedItems,
        additionalParsed: parsedItems.slice(1).map((x) => x.parsed),
        raw: s
      };
    }
    if (parsedItems.length === 1) {
      return { ...parsedItems[0], raw: s };
    }
  }

  return detectSingleInput(s);
}

export { splitMultiSourceCitations };

/* ---------------- External Metadata Mappers ---------------- */

export function fromCrossref(json) {
  const w = (json && json.message) || json || {};
  const crType = w.type || '';
  const title = cleanSpace((w.title || [])[0] || '');
  const container = cleanSpace((w['container-title'] || [])[0] || '');
  const dp = (w.issued?.['date-parts']?.[0]) || (w['published-print']?.['date-parts']?.[0]) || (w['published-online']?.['date-parts']?.[0]) || [];
  const year = dp[0] ? String(dp[0]) : '';
  const isoDate = dp.length ? dp.map((x, i) => (i ? String(x).padStart(2, '0') : String(x))).join('-') : '';
  const authors = parseAuthorList(w.author || [], 'author');
  const editors = parseAuthorList(w.editor || [], 'editor');
  const firstPage = cleanSpace(String(w.page || '').split(/[-\u2013]/)[0] || '');

  if (crType === 'book-chapter') {
    return {
      type: 'book-chapter',
      fields: { title, bookTitle: container, publisher: cleanSpace(w.publisher || ''), year, firstPage },
      creators: [...authors, ...editors],
      sourceUrl: w.DOI ? `https://doi.org/${w.DOI}` : (w.URL || '')
    };
  }
  if (crType === 'book' || crType === 'monograph' || crType === 'edited-book') {
    if (crType === 'edited-book' || (!authors.length && editors.length)) {
      return {
        type: 'book-edited',
        fields: { title, publisher: cleanSpace(w.publisher || ''), year },
        creators: editors.length ? editors : authors.map((a) => ({ ...a, role: 'editor' })),
        sourceUrl: w.DOI ? `https://doi.org/${w.DOI}` : (w.URL || '')
      };
    }
    return {
      type: 'book',
      fields: { title, publisher: cleanSpace(w.publisher || ''), year },
      creators: [...authors, ...editors],
      sourceUrl: w.DOI ? `https://doi.org/${w.DOI}` : (w.URL || '')
    };
  }
  if (crType === 'posted-content') {
    const ssrn = /^10\.2139\/ssrn\.(\d+)/i.exec(w.DOI || '');
    return {
      type: 'working-paper',
      fields: {
        title,
        series: ssrn ? 'SSRN Scholarly Paper' : 'Working Paper',
        number: ssrn ? ssrn[1] : '',
        institution: cleanSpace(w.institution?.[0]?.name || (ssrn ? 'Social Science Research Network' : w.publisher || '')),
        date: formatDateFull(isoDate) || year
      },
      creators: authors,
      sourceUrl: w.DOI ? `https://doi.org/${w.DOI}` : (w.URL || '')
    };
  }
  if (crType === 'report') {
    return {
      type: 'report',
      fields: { title, reportType: 'Report', date: formatDateFull(isoDate) || year },
      creators: authors.length ? authors : (w.publisher ? [{ role: 'author', first: '', last: cleanSpace(w.publisher), single: true }] : []),
      sourceUrl: w.DOI ? `https://doi.org/${w.DOI}` : (w.URL || '')
    };
  }
  // Default: journal article (AGLC4 r 5: print journal never includes DOI URL in citation; kept in sourceUrl)
  return {
    type: 'journal-article',
    fields: {
      title,
      year,
      volume: w.volume ? String(w.volume) : '',
      issue: w.issue ? String(w.issue) : '',
      journal: container,
      firstPage
    },
    creators: authors,
    sourceUrl: w.DOI ? `https://doi.org/${w.DOI}` : (w.URL || '')
  };
}

export function fromOpenLibrary(json, isbn) {
  const b = json && (json[`ISBN:${isbn}`] || json[Object.keys(json)[0]]);
  if (!b) return null;
  const title = cleanSpace(b.title + (b.subtitle ? `: ${b.subtitle}` : ''));
  return {
    type: 'book',
    fields: {
      title,
      publisher: cleanSpace(b.publishers?.[0]?.name || ''),
      year: formatYear(b.publish_date || '')
    },
    creators: parseAuthorList((b.authors || []).map((a) => a.name), 'author'),
    sourceUrl: `https://openlibrary.org/isbn/${isbn}`
  };
}
