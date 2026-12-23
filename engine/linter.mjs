/**
 * LexCite Deterministic AGLC4 Library Linter
 *
 * Audits individual sources or an entire library for AGLC4 4th edition rule violations
 * and produces deterministic, reviewable auto-fixes.
 */

import {
  cleanSpace, normalizeCaseName, normalizeJurisdiction, SQUARE_BRACKET_SERIES,
  MNC_START_YEARS, cleanJournalTitle, cleanPublisher, hasUnshortenedPageSpan
} from './rules.mjs';
import { validateSource, TYPE_BY_ID } from './schema.mjs';
import { parseCaseCitation, parseLegislationCitation } from './parser.mjs';

const AU_STATUTE_JUR_ORDER = ['Cth', 'ACT', 'NSW', 'NT', 'Qld', 'SA', 'Tas', 'Vic', 'WA'];

/**
 * Lint a single source record.
 * Returns { id, issues: [{ severity: 'error'|'warn', rule, message }], fix?: { type, fields, creators } }
 */
export function lintSource(source) {
  const issues = [];
  const f = { ...(source.fields || {}) };
  let suggestedType = source.type;
  let hasFix = false;

  // 1. Check required fields per schema
  const missing = validateSource(source);
  if (missing.length) {
    issues.push({
      severity: 'error',
      rule: TYPE_BY_ID[source.type]?.aglcRule || '1',
      message: `Missing required field(s): ${missing.join(', ')}.`
    });
  }

  // 2. Check if a full case or legislation citation is trapped inside caseName / title
  const rawTitle = f.caseName || f.title || '';
  if (rawTitle && (/^case-/.test(source.type) || source.type === 'webpage')) {
    const parsedCase = parseCaseCitation(rawTitle);
    if (parsedCase) {
      issues.push({
        severity: 'error',
        rule: '2.1',
        message: `Full citation appears inside the title/case name. Split into structured ${parsedCase.type} fields.`
      });
      suggestedType = parsedCase.type;
      Object.assign(f, parsedCase.fields);
      delete f.title;
      hasFix = true;
    }
  }
  if (rawTitle && (source.type === 'act' || source.type === 'delegated-legislation' || source.type === 'bill' || source.type === 'webpage')) {
    const parsedLeg = parseLegislationCitation(rawTitle);
    if (parsedLeg && (source.type === 'webpage' || /\d{4}/.test(rawTitle))) {
      issues.push({
        severity: 'error',
        rule: '3.1',
        message: 'Year or jurisdiction is inside the legislation title. Split into separate Title, Year, and Jurisdiction fields.'
      });
      suggestedType = parsedLeg.type;
      Object.assign(f, parsedLeg.fields);
      hasFix = true;
    }
  }

  // 3. AGLC4 r 2.1 case name formatting checks
  if (f.caseName) {
    const cleaned = normalizeCaseName(f.caseName);
    if (cleaned !== f.caseName) {
      issues.push({
        severity: 'warn',
        rule: '2.1',
        message: `Case name should be "${cleaned}" (per rr 2.1.1–2.1.13: "v" without stop, "[No X]", corporate abbreviations, drop "and Others").`
      });
      f.caseName = cleaned;
      hasFix = true;
    }
    // AGLC4 r 2.1.4: Rex / Regina -> R as first party
    if (/^(?:Rex|Regina)\s+v\s+/i.test(f.caseName)) {
      issues.push({
        severity: 'warn',
        rule: '2.1.4',
        message: 'Abbreviate "Rex" or "Regina" to "R" when the Crown is the first-named party.'
      });
      f.caseName = f.caseName.replace(/^(?:Rex|Regina)\s+v\s+/i, 'R v ');
      hasFix = true;
    }
    // AGLC4 r 2.1.7: Attorney-General / Director of Public Prosecutions in footnotes
    if (/\b(?:Attorney-General|Director of Public Prosecutions)\b/.test(f.caseName)) {
      issues.push({
        severity: 'warn',
        rule: '2.1.7',
        message: 'In footnotes, abbreviate "Attorney-General" to "A-G" and "Director of Public Prosecutions" to "DPP" (r 2.1.7).'
      });
    }
    // AGLC4 r 2.1.11: Family law cases using "&" instead of "v"
    if (/^[A-Z][a-z]+\s+&\s+[A-Z][a-z]+$/.test(cleanSpace(f.caseName))) {
      issues.push({
        severity: 'warn',
        rule: '2.1.11',
        message: 'Replace "&" with "v" between party names in family law cases (r 2.1.11).'
      });
    }
  }

  // 3b. AGLC4 r 2.3.1 & Appendix B: Pre-adoption retrospective MNC check
  if (source.type === 'case-mnc' && f.court && f.year) {
    const courtId = cleanSpace(f.court);
    const startYear = MNC_START_YEARS[courtId];
    const yrNum = parseInt(String(f.year), 10);
    if (startYear && yrNum && yrNum < startYear) {
      issues.push({
        severity: 'error',
        rule: '2.3.1',
        message: `Court identifier "${courtId}" only adopted medium neutral citations in ${startYear} (Appendix B). Do not cite retrospective MNCs for ${yrNum}; use an authorised report (r 2.2.2) or unreported citation without MNC (r 2.3.2).`
      });
    }
  }

  // 3c. AGLC4 r 2.4: Judicial officer formatting checks on unreported cases
  if (f.judges) {
    if (/^Per\s+/i.test(cleanSpace(f.judges))) {
      issues.push({ severity: 'warn', rule: '2.4.1', message: 'Do not use "Per" before judicial officers’ names (r 2.4.1).' });
    }
    if (/\barguendo\b/i.test(f.judges)) {
      issues.push({ severity: 'warn', rule: '2.4.4', message: 'Use "(during argument)" rather than "arguendo" (r 2.4.4).' });
    }
    if (/\bJ\s+and\s+[A-Z][A-Za-z'-]+\s+J\b/.test(f.judges)) {
      issues.push({ severity: 'warn', rule: '2.4.5', message: 'Pluralise judicial titles for multiple judges of the same rank (e.g. "Smith and Jones JJ", r 2.4.5).' });
    }
  }

  // 4. AGLC4 r 2.2.7 parallel citations check & r 1.6.1 full stops in report series
  if (f.reporter && /[;,]/.test(f.reporter)) {
    issues.push({
      severity: 'error',
      rule: '2.2.7',
      message: 'Never include parallel citations in the Report series field. Cite only the authorised report (r 2.2.2).'
    });
  }
  if (f.reporter && /\./.test(f.reporter)) {
    const noStops = cleanSpace(f.reporter.replace(/\./g, ''));
    issues.push({
      severity: 'warn',
      rule: '1.6.1',
      message: `Omit full stops in report series abbreviations: "${noStops}" (r 1.6.1).`
    });
    f.reporter = noStops;
    hasFix = true;
  }

  // 5. AGLC4 r 2.2.1 square vs round bracket series check
  if (source.type === 'case-reported-round' && f.reporter && SQUARE_BRACKET_SERIES.has(cleanSpace(f.reporter)) && !f.volume) {
    issues.push({
      severity: 'warn',
      rule: '2.2.1',
      message: `Report series "${f.reporter}" normally uses square brackets around the year (case-reported-square).`
    });
  }

  // 6. AGLC4 r 3.1.3 jurisdiction abbreviation check
  if (f.jurisdiction && (source.type === 'act' || source.type === 'delegated-legislation' || source.type === 'bill')) {
    const normJur = normalizeJurisdiction(f.jurisdiction);
    if (normJur !== f.jurisdiction) {
      issues.push({
        severity: 'warn',
        rule: '3.1.3',
        message: `Jurisdiction should be abbreviated as "${normJur}" (without brackets).`
      });
      f.jurisdiction = normJur;
      hasFix = true;
    }
  }

  // 6b. AGLC4 r 5.5: omit leading "The " from journal titles
  if (f.journal && /^The\s+/i.test(cleanSpace(f.journal))) {
    const cj = cleanJournalTitle(f.journal);
    issues.push({
      severity: 'warn',
      rule: '5.5',
      message: `Omit leading "The" from journal title: "${cj}" (r 5.5).`
    });
    f.journal = cj;
    hasFix = true;
  }

  // 6c. AGLC4 r 6.3.1: strip corporate suffixes & full stops from book publishers
  if (f.publisher && (source.type === 'book' || source.type === 'book-edited' || source.type === 'book-chapter')) {
    const cp = cleanPublisher(f.publisher);
    if (cp && cp !== cleanSpace(f.publisher)) {
      issues.push({
        severity: 'warn',
        rule: '6.3.1',
        message: `Omit corporate suffixes and full stops from publisher name: "${cp}" (r 6.3.1).`
      });
      f.publisher = cp;
      hasFix = true;
    }
  }

  // 7. AGLC4 r 6.3.2 omit 1st edition
  if (f.edition && /^(1|1st|first)(\s+ed\.?)?$/i.test(cleanSpace(f.edition))) {
    issues.push({
      severity: 'warn',
      rule: '6.3.2',
      message: 'Omit first edition numbers in AGLC4 book citations.'
    });
    delete f.edition;
    hasFix = true;
  }

  // 8. Stray whitespace check across fields
  for (const [k, v] of Object.entries(f)) {
    if (typeof v === 'string') {
      const c = cleanSpace(v);
      if (c !== v) {
        f[k] = c;
        hasFix = true;
      }
    }
  }

  return {
    id: source.id,
    title: source.title || '',
    type: source.type,
    collections: source.collections || [],
    issues,
    ok: issues.length === 0,
    fix: hasFix ? { type: suggestedType, fields: f, creators: source.creators || [] } : null
  };
}

/** Lint a collection of sources. */
export function lintLibrary(sources) {
  const results = (sources || []).map(lintSource);
  return {
    total: results.length,
    clean: results.filter((r) => r.ok).length,
    withIssues: results.filter((r) => !r.ok),
    all: results
  };
}

/**
 * Lint a sequence of footnotes for AGLC4 rr 1.1.7, 2.4 & 3.3 compliance
 * (unshortened page spans, disallowed judge prefixes, and parallel Australian statute ordering).
 */
export function lintFootnoteItems(items, sourceMap) {
  const issues = [];
  const auStatutePositions = [];
  for (const it of items || []) {
    if (it.pinpoint && hasUnshortenedPageSpan(it.pinpoint)) {
      issues.push({ severity: 'warn', rule: '1.1.7', message: `Page span "${it.pinpoint}" should use an en-dash and minimum digits (r 1.1.7 / 1.10.1).` });
    }
    if (it.judge) {
      if (/^Per\s+/i.test(cleanSpace(it.judge))) {
        issues.push({ severity: 'warn', rule: '2.4.1', message: 'Do not use "Per" before judicial officers’ names (r 2.4.1).' });
      }
      if (/\barguendo\b/i.test(it.judge)) {
        issues.push({ severity: 'warn', rule: '2.4.4', message: 'Use "(during argument)" rather than "arguendo" (r 2.4.4).' });
      }
      if (/\bJ\s+and\s+[A-Z][A-Za-z'-]+\s+J\b/.test(it.judge)) {
        issues.push({ severity: 'warn', rule: '2.4.5', message: 'Pluralise judicial titles (e.g. "Smith and Jones JJ", r 2.4.5).' });
      }
    }
    const src = sourceMap?.get ? sourceMap.get(it.sourceId) : null;
    if (src && (src.type === 'act' || src.type === 'bill')) {
      const jur = normalizeJurisdiction(src.fields?.jurisdiction);
      const ord = AU_STATUTE_JUR_ORDER.indexOf(jur);
      if (ord >= 0) auStatutePositions.push({ jur, ord });
    }
  }
  for (let i = 1; i < auStatutePositions.length; i++) {
    if (auStatutePositions[i].ord < auStatutePositions[i - 1].ord) {
      issues.push({
        severity: 'warn',
        rule: '3.3',
        message: `Parallel Australian statutes/Bills should be ordered Cth first, then ACT–WA alphabetically (${auStatutePositions[i].jur} should precede ${auStatutePositions[i - 1].jur}, r 3.3).`
      });
      break;
    }
  }
  return issues;
}
