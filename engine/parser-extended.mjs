/**
 * LexCite Extended Deterministic AGLC4 Raw-Citation Parsers
 *
 * Parses full pasted AGLC4 citations for:
 *  - Treaties (Ch 8)
 *  - Full UN Documents & Resolutions (Ch 9)
 *  - ICC / ICTY / ECCC / SCSL Cases & Basic Documents (Ch 12)
 *  - EU Legislation (OJ) & EU Court of Justice Cases (Ch 14)
 *  - German & French Cases (Ch 17–18)
 *  - US Reported Cases & Restatements (Ch 25)
 *  - Domestic Court Orders (r 2.3.4), Practice Notes (r 3.9.4), Hansard (r 7.5.1), Submissions (r 7.5.2)
 *  - Edited Book Chapters (r 6.6), Books (Ch 6), Reports (r 7.1), Working/Conference Papers (r 7.2)
 *  - Online Newspapers (r 7.11), Web Pages & Blog Posts (r 7.15), Online Videos/Social Media
 */

import {
  cleanSpace, cleanLegislativePinpoint, normalizeCaseName, formatDateFull, formatYear
} from './rules.mjs';

const DATE_RE_SRC = '(?:\\d{1,2}\\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\\s+\\d{4}|(?:January|February|March|April|May|June|July|August|September|October|November|December)\\s+\\d{4}|\\d{4})';

/** AGLC4 r 1.2 introductory signals (ordered longest-first so "See especially" / "But see" match before "See"). */
const SIGNAL_RE = /^(See(?:,\s*eg,|\s+eg,|\s+especially|\s+also|\s+generally)?|But\s+(?:see(?:\s+also)?|cf)|Compare|With|Cf|Contra|Eg,)\s+/i;

/** Trailing discursive commentary clauses (anchored at comma + discourse introducer outside parens/quotes). */
const TRAILING_COMMENTARY_RE = /^,\s+(?:in\s+which\b|where\s+(?:the\s+|his\s+|her\s+|their\s+|it\s+|a\s+|an\s+|this\s+|that\s+|such\s+|Justice\b|Chief\s+Justice\b|Lord\b|Lady\b|Baroness\b|[A-Z][a-z]+\s+(?:CJ|ACJ|J|JA|JJA|JJ|LJ|LJJ|MR|LC|P)\b)|(?:noting|observing|explaining|holding|stating|arguing|suggesting|concluding|emphasising|discussing|finding|confirming|reiterating|referring|pointing\s+out|accepting|rejecting)\s+(?:that|the)\b|which\s+(?:held|noted|found|confirmed|observed|explained|stated|rejected|accepted|considered|discussed|was\s+amended|was\s+enacted|was\s+repealed|was\s+later|deals\s+with)\b|who\s+(?:held|noted|found|observed|explained|stated|argued|suggested|preferred|wrote|concluded|agreed)\b).*$/;

/**
 * Find the index of a top-level trailing commentary clause (not inside parens/brackets/quotes).
 */
function detachTrailingCommentary(s) {
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\u2018') inSingle = true;
    else if (ch === '\u2019' && inSingle) inSingle = false;
    else if (ch === '\u201c' || ch === '"') inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
      else if (ch === ',' && depth === 0) {
        const rest = s.slice(i);
        if (TRAILING_COMMENTARY_RE.test(rest)) {
          return {
            text: s.slice(0, i).trim(),
            commentary: cleanSpace(rest.replace(/^,\s*/, ''))
          };
        }
      }
    }
  }
  return { text: s, commentary: '' };
}

/**
 * Safely split a multi-source footnote at top-level semicolons (AGLC4 r 1.1.3),
 * strictly preserving:
 *  - UK Nominate + English Reports / Revised Reports parallel pairs ("1 My & K 126; 39 ER 629")
 *  - AustLII / parallel law report citations ("; (1992) 175 CLR 1", "; 270 CLR 152", "; [1992] HCA 23")
 *  - Conjoined / multi-proceeding case names ("Re Blockchain Tech Pty Ltd; Chen v Zhao [2024] NSWSC 123")
 *  - Parenthetical content, bracketed content, quoted strings, and multi-timestamp video pinpoints
 */
export function splitMultiSourceCitations(raw) {
  const s = cleanSpace(raw);
  if (!s || !s.includes(';')) return [s].filter(Boolean);

  // Locate candidate top-level semicolon indices (depth 0 outside (), [], <>, quotes)
  const semiIdxs = [];
  let pDepth = 0;
  let bDepth = 0;
  let aDepth = 0;
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\u2018') inSingle = true;
    else if (ch === '\u2019' && inSingle) inSingle = false;
    else if (ch === '\u201c' || ch === '"') inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === '(') pDepth++;
      else if (ch === ')') pDepth = Math.max(0, pDepth - 1);
      else if (ch === '[') bDepth++;
      else if (ch === ']') bDepth = Math.max(0, bDepth - 1);
      else if (ch === '<') aDepth++;
      else if (ch === '>') aDepth = Math.max(0, aDepth - 1);
      else if (ch === ';' && pDepth === 0 && bDepth === 0 && aDepth === 0) {
        semiIdxs.push(i);
      }
    }
  }
  if (!semiIdxs.length) return [s];

  const hasAuthorityEnd = (seg) => {
    // A completed authority segment contains a year/citation/statute/UN/treaty/date marker
    return /\b(?:1[5-9]\d{2}|20\d{2})\b/.test(seg) ||
      /\b(?:Constitution|UN\s+Doc|n\s+\d+|ibid)\b/i.test(seg) ||
      /https?:\/\//i.test(seg);
  };

  const isParallelOrPinpointContinuation = (after) => {
    const t = after.trim();
    // UK Nominate + ER/RR parallel: "39 ER 629", "165 ER 1560", "65 RR 729"
    if (/^\d{1,3}\s+(?:ER|RR)\s+\d+/i.test(t)) return true;
    // AustLII / Jade parallel citations without case name: "(1992) 175 CLR 1", "[1992] HCA 23", "270 CLR 152", "414 ALR 1"
    if (/^(?:\(\d{4}\)\s+)?(?:LR\s+)?\d{1,4}\s+[A-Z][A-Za-z.]*(?:\s+[A-Z][A-Za-z.]*){0,2}\s+\d+\b/.test(t)) return true;
    if (/^\[\d{4}\]\s+(?:\d+\s+)?[A-Z][A-Za-z0-9]*(?:\s+[A-Z][A-Za-z]*){0,2}\s+\d+\b/.test(t)) return true;
    // Multi-timestamp video pinpoints ("0:05:10; 0:12:30") or bare section/page pinpoints ("s 5; s 8")
    if (/^\d{1,2}:\d{2}(?::\d{2})?\b/.test(t)) return true;
    if (/^(?:ss?|regs?|rr?|cls?|pts?|divs?|schs?|arts?|paras?)\.?\s+\d/i.test(t)) return true;
    return false;
  };

  const parts = [];
  let start = 0;
  for (const idx of semiIdxs) {
    const left = s.slice(start, idx).trim();
    const right = s.slice(idx + 1).trim();
    if (!left || !right) continue;
    // Guard 1: Left side has no completed citation/year -> conjoined case name ("Re X; Y v Z [2024] NSWSC 1")
    if (!hasAuthorityEnd(left)) continue;
    // Guard 2: Right side is a parallel report citation (ER/RR/CLR/ALR/HCA) or bare timestamp/pinpoint
    if (isParallelOrPinpointContinuation(right)) continue;
    parts.push(left);
    start = idx + 1;
  }
  const tail = s.slice(start).trim();
  if (tail) parts.push(tail);
  return parts.length ? parts : [s];
}

/**
 * Preprocess a raw pasted citation:
 *  - Clean whitespace & de-hyphenate PDF line wraps
 *  - Strip & capture leading AGLC4 r 1.2 editorial signals
 *  - Detach & capture trailing discursive commentary clauses (", in which ...", ", noting that ...")
 *  - Strip trailing period
 *  - Extract trailing short title definition "(‘Short Title’)" / "('Short Title')"
 *  - Extract trailing "<https://...>" and ", archived at <https://...>"
 */
export function preprocessRawCitation(raw) {
  let s = cleanSpace(raw).replace(/\.$/, '').trim();

  let signal = '';
  const sigM = s.match(SIGNAL_RE);
  if (sigM) {
    signal = cleanSpace(sigM[1]);
    s = s.slice(sigM[0].length).trim();
  }

  // Detach trailing discursive commentary first (", in which Gageler J ...")
  const detached = detachTrailingCommentary(s);
  s = detached.text;
  const commentary = detached.commentary;

  // Extract archived URL first
  let archivedAt = '';
  const archM = s.match(/,\s*archived\s+at\s*<(https?:\/\/[^>]+)>\s*$/i);
  if (archM) {
    archivedAt = cleanSpace(archM[1]);
    s = s.slice(0, archM.index).trim();
  }

  // Extract trailing short title: (‘Short Title’) or ('Short Title')
  let shortTitle = '';
  const stM = s.match(/\s*\(\s*['\u2018]([^'\u2018\u2019]+)['\u2019]\s*\)\s*$/);
  if (stM) {
    shortTitle = cleanSpace(stM[1]);
    s = s.slice(0, stM.index).trim();
  }

  // Extract trailing <URL>
  let url = '';
  const urlM = s.match(/\s*<(https?:\/\/[^>]+)>\s*$/i);
  if (urlM) {
    url = cleanSpace(urlM[1]);
    s = s.slice(0, urlM.index).trim();
  }

  // Sometimes shortTitle appeared before <URL> or after it; check once more
  if (!shortTitle) {
    const stM2 = s.match(/\s*\(\s*['\u2018]([^'\u2018\u2019]+)['\u2019]\s*\)\s*$/);
    if (stM2) {
      shortTitle = cleanSpace(stM2[1]);
      s = s.slice(0, stM2.index).trim();
    }
  }

  return { text: s.replace(/\.$/, '').trim(), signal, shortTitle, url, archivedAt, commentary };
}

function withShort(fields, shortTitle) {
  return shortTitle ? { ...fields, shortTitle } : fields;
}

/* ---------------- CH 8: TREATIES ---------------- */

export function parseTreatyCitation(raw) {
  const { text, shortTitle, url } = preprocessRawCitation(raw);
  if (!/,\s*(?:opened for signature|signed)\s+/i.test(text)) return null;

  const m = text.match(
    /^(.+?),\s*(opened for signature|signed)\s+(\d{1,2}\s+[A-Za-z]+\s+\d{4})(?:,\s*([^(]+))?(?:\s*\((entered into force\s+[^)]+|signed and entered into force\s+[^)]+|not yet in force)\))?(?:\s+(.+))?$/i
  );
  if (!m) return null;

  const title = cleanSpace(m[1]);
  const verb = m[2].toLowerCase();
  const dateStr = formatDateFull(m[3]);
  const series = cleanSpace(m[4] || '');
  const status = cleanSpace(m[5] || '');
  const pinpoint = cleanSpace(m[6] || '');

  const fields = { title };
  if (verb.startsWith('opened')) fields.dateOpened = dateStr;
  else fields.dateSigned = dateStr;
  if (series) fields.treatySeries = series;
  if (/^not yet in force$/i.test(status)) {
    fields.dateInForce = 'not yet in force';
  } else if (/^entered into force\s+/i.test(status)) {
    fields.dateInForce = formatDateFull(status.replace(/^entered into force\s+/i, ''));
  } else if (/^signed and entered into force\s+/i.test(status)) {
    fields.signedAndInForce = formatDateFull(status.replace(/^signed and entered into force\s+/i, ''));
  }

  return {
    type: 'treaty',
    fields: withShort(fields, shortTitle),
    creators: [],
    pinpoint,
    sourceUrl: url || '',
    notes: ['Parsed treaty per AGLC4 Ch 8.']
  };
}

/* ---------------- CH 9: FULL UN DOCUMENT CITATIONS ---------------- */

export function parseUnDocumentCitation(raw, parseAuthorList) {
  const { text, shortTitle, url } = preprocessRawCitation(raw);
  // Allow 1+ slash segments when explicitly prefixed by "UN Doc" / "Doc No" / "Sales No" (e.g. "UN Doc A/810"),
  // and 2+ slash segments when unprefixed (e.g. "A/RES/60/1").
  const docM = text.match(/\b(?:(UN\s+Doc|Doc\s+No|Sales\s+No)\s+((?:A|S|E|ST|TD|UNEP|UNHCR|CCPR|CERD|CEDAW|CAT|CRC|CRPD|CMW|CED|HRC)(?:\/[A-Z0-9.-]+)+(?:\([IVX0-9A-Z]+\))?)|((?:A|S|E|ST|TD|UNEP|UNHCR|CCPR|CERD|CEDAW|CAT|CRC|CRPD|CMW|CED|HRC)(?:\/[A-Z0-9.-]+){2,}(?:\([IVX0-9A-Z]+\))?))/);
  if (!docM) return null;

  const docSeries = cleanSpace(docM[1] || 'UN Doc');
  const docNumber = docM[2] || docM[3];

  // Bare UN symbol only -> let detectInput return { kind: 'un' } for backward compatibility
  const stripped = text.replace(/^(?:UN\s+Doc|Doc\s+No|Sales\s+No)\s+/i, '').trim();
  if (stripped === docNumber) return null;
  const beforeDoc = text.slice(0, docM.index).replace(/,\s*$/, '').trim();
  const afterDoc = text.slice(docM.index + docM[0].length).trim();

  // Extract (Date[, adopted Date]) and trailing Annex/pinpoint from afterDoc
  let date = '';
  let adoptedDate = '';
  let pinpoint = '';
  let annex = '';
  const brM = afterDoc.match(/^\(([^)]+)\)(?:\s+(.+))?$/);
  if (brM) {
    const inner = cleanSpace(brM[1]);
    const adM = inner.match(/^(.+?),\s*adopted\s+(.+)$/i);
    if (adM) {
      date = formatDateFull(adM[1]);
      adoptedDate = formatDateFull(adM[2]);
    } else {
      date = formatDateFull(inner);
    }
    const tail = cleanSpace(brM[2] || '');
    if (/^Annex\b/i.test(tail)) {
      const am = tail.match(/^(Annex(?:\s+[IVX0-9A-Z]+)?)(?:\s+(.+))?$/i);
      annex = am ? cleanSpace(am[1]) : tail;
      pinpoint = am ? cleanSpace(am[2] || '') : '';
    } else {
      pinpoint = tail;
    }
  } else {
    pinpoint = afterDoc;
  }

  // Split beforeDoc by commas into author (optional), title, resolutionNumber, officialRecords
  const segs = beforeDoc.split(/\s*,\s*/).filter(Boolean);
  let creators = [];
  let title = '';
  let resolutionNumber = '';
  const officialParts = [];

  let idx = 0;
  // Detect institutional / Special Rapporteur author at start
  if (segs.length >= 2) {
    if (/Special Rapporteur$/i.test(segs[1]) && segs.length >= 3) {
      creators = [{ role: 'author', first: '', last: `${segs[0]}, ${segs[1]}`, single: true }];
      idx = 2;
    } else if (/^(?:International Law Commission|General Assembly|Security Council|Human Rights Council|Economic and Social Council|Secretary-General|United Nations\b|World Health Organization)/i.test(segs[0])) {
      creators = [{ role: 'author', first: '', last: segs[0], single: true }];
      idx = 1;
    }
  }

  // Collect title (may contain commas only rarely; stop at GA Res / SC Res / UN GAOR / sess / mtg / Comm / Agenda / Supp)
  const metaRe = /^(?:GA\s+Res|SC\s+Res|HRC\s+Res|ECOSOC\s+Res|UN\s+(?:GAOR|SCOR|ESCOR)|\d+(?:st|nd|rd|th)\s+(?:sess|pt|mtg|plen|Comm)|Agenda\s+Items?|Supp\s+No)/i;
  const titleParts = [];
  while (idx < segs.length && !metaRe.test(segs[idx])) {
    titleParts.push(segs[idx]);
    idx++;
  }
  title = titleParts.join(', ');

  for (; idx < segs.length; idx++) {
    const seg = segs[idx];
    if (/^(?:GA|SC|HRC|ECOSOC)\s+Res\b/i.test(seg)) {
      resolutionNumber = seg;
    } else {
      officialParts.push(seg);
    }
  }

  return {
    type: 'un-document',
    fields: withShort({
      title,
      resolutionNumber,
      officialRecords: officialParts.join(', '),
      docSeries,
      docNumber,
      date,
      adoptedDate,
      annex
    }, shortTitle),
    creators,
    pinpoint,
    sourceUrl: url || '',
    notes: ['Parsed UN document per AGLC4 Ch 9.']
  };
}

/* ---------------- CH 14: EU LEGISLATION (OJ) ---------------- */

export function parseEuLegislationCitation(raw) {
  const { text, shortTitle, url } = preprocessRawCitation(raw);
  const m = text.match(
    /^((?:Regulation|Directive|Council Directive|Commission (?:Regulation|Directive|Decision)|Decision)\b.+?)\s+\[(\d{4})\]\s+(OJ\s+[LC]\s+[^\s,]+)(?:,?\s+(.+))?$/i
  );
  if (!m) return null;
  return {
    type: 'eu-oj',
    fields: withShort({
      title: cleanSpace(m[1]),
      year: m[2],
      ojSeries: cleanSpace(m[3])
    }, shortTitle),
    creators: [],
    pinpoint: cleanSpace(m[4] || ''),
    sourceUrl: url || '',
    notes: ['Parsed EU Official Journal instrument per AGLC4 r 14.1.2.']
  };
}

/* ---------------- SPECIALIZED CASES: COURT ORDERS, ICC, EU, GERMAN, US ---------------- */

export function parseSpecializedCaseCitation(raw) {
  const { text, shortTitle, url } = preprocessRawCitation(raw);

  // 0a. Transcript of Proceedings (AGLC4 rr 2.7.1 & 2.7.2):
  //     Transcript of Proceedings, Case Name (Court, ProceedingNo, Judges, Date) Pinpoint
  //     Transcript of Proceedings, Case Name [2015] HCATrans 111, 150–65
  let m = text.match(/^Transcript\s+of\s+Proceedings,\s*(.+?)\s+\[(\d{4})\]\s+HCATrans\s+(\d+)(?:,\s*(.+))?$/i);
  if (m) {
    return {
      type: 'transcript-hca',
      fields: withShort({
        caseName: normalizeCaseName(m[1]),
        year: m[2],
        transNumber: m[3]
      }, shortTitle),
      creators: [],
      pinpoint: cleanSpace(m[4] || ''),
      sourceUrl: url || '',
      notes: ['Parsed High Court transcript (HCATrans) per AGLC4 r 2.7.2.']
    };
  }
  m = text.match(/^Transcript\s+of\s+Proceedings,\s*(.+?)\s*\(([^,]+),\s*([^,]+),\s*(.+?),\s*(\d{1,2}\s+[A-Za-z]+\s+\d{4})\)(?:\s+(.+))?$/i);
  if (m) {
    return {
      type: 'transcript',
      fields: withShort({
        caseName: normalizeCaseName(m[1]),
        court: cleanSpace(m[2]),
        proceedingNumber: cleanSpace(m[3]),
        judicialOfficer: cleanSpace(m[4]),
        date: formatDateFull(m[5])
      }, shortTitle),
      creators: [],
      pinpoint: cleanLegislativePinpoint(m[6] || ''),
      sourceUrl: url || '',
      notes: ['Parsed transcript of proceedings per AGLC4 r 2.7.1.']
    };
  }

  // 0b. UK Nominate Reports + English Reports (AGLC4 r 24.1.2):
  //     Wilson v Moore (1833) 1 My & K 126; 39 ER 629, 636–7 (Leach MR)
  //     The Juliana (1822) 2 Dodson’s Admiralty Reports 504; 165 ER 1560, 1567 (Lord Stowell)
  m = text.match(/^(.+?)\s*\((\d{4})\)\s+(?:(\d{1,3})\s+)?([^;]+?)\s+(\d{1,5});\s*(\d{1,3})\s+ER\s+(\d{1,5})(?:,\s*(.+))?$/);
  if (m) {
    return {
      type: 'uk-nominate',
      fields: withShort({
        caseName: normalizeCaseName(m[1]),
        year: m[2],
        nomVolume: cleanSpace(m[3] || ''),
        nomReporter: cleanSpace(m[4]),
        nomPage: m[5],
        erVolume: m[6],
        erPage: m[7]
      }, shortTitle),
      creators: [],
      pinpoint: cleanSpace(m[8] || ''),
      sourceUrl: url || '',
      notes: ['Parsed UK Nominate + English Reports case per AGLC4 r 24.1.2.']
    };
  }

  // 0c. Scottish Case without year brackets (AGLC4 r 24.1.4):
  //     BP Petroleum Development Ltd v Esso Petroleum Co Ltd 1987 SLT 345, 348 (Lord Ross)
  m = text.match(/^(.+?)\s+((?:18|19|20)\d{2})\s+(SLT|SC(?:\s*\(HL\))?|JC|SCLR)\s+(\d{1,5})(?:,\s*(.+))?$/);
  if (m && !/,\s*['\u2018\u201c"].+['\u2019\u201d"]\s*$/.test(m[1])) {
    return {
      type: 'uk-scottish',
      fields: withShort({
        caseName: normalizeCaseName(m[1]),
        year: m[2],
        reporter: cleanSpace(m[3]),
        firstPage: m[4]
      }, shortTitle),
      creators: [],
      pinpoint: cleanSpace(m[5] || ''),
      sourceUrl: url || '',
      notes: ['Parsed Scottish case per AGLC4 r 24.1.4.']
    };
  }

  // 0d. US Unreported / Slip Opinion (AGLC4 r 25.1.7):
  //     Dobbs v Jackson Women’s Health Organization (Supreme Court of the United States, 19-1392, 24 June 2022) slip op [pin]
  m = text.match(/^(.+?)\s*\(([^,]+),\s*([^,]+),\s*(\d{1,2}\s+[A-Za-z]+\s+\d{4})\)\s+slip\s+op(?:\s+(.+))?$/i);
  if (m) {
    return {
      type: 'us-case-unreported',
      fields: withShort({
        caseName: normalizeCaseName(m[1]),
        court: cleanSpace(m[2]),
        docketNumber: cleanSpace(m[3]),
        date: formatDateFull(m[4]),
        slipOp: true
      }, shortTitle),
      creators: [],
      pinpoint: cleanSpace(m[5] || ''),
      sourceUrl: url || '',
      notes: ['Parsed United States unreported slip opinion per AGLC4 r 25.1.7.']
    };
  }

  // 1. Court Order (AGLC4 r 2.3.4): Order of Matthews J in Andrianakis v Uber Technologies Inc (Supreme Court of Victoria, S ECI 2019 01926, 19 April 2024) Annexures A–C
  m = text.match(
    /^Order\s+of\s+(.+?)\s+in\s+(.+?)\s*\(([^,]+),\s*([^,]+),\s*(\d{1,2}\s+[A-Za-z]+\s+\d{4})\)(?:\s+(.+))?$/i
  );
  if (m) {
    return {
      type: 'court-order',
      fields: withShort({
        judicialOfficer: cleanSpace(m[1]),
        caseName: normalizeCaseName(m[2]),
        court: cleanSpace(m[3]),
        proceedingNumber: cleanSpace(m[4]),
        date: formatDateFull(m[5])
      }, shortTitle),
      creators: [],
      pinpoint: cleanLegislativePinpoint(m[6] || ''),
      sourceUrl: url || '',
      notes: ['Parsed court order per AGLC4 r 2.3.4.']
    };
  }

  // 2. ICC / ICTY / ICTR / ECCC / SCSL / STL Basic Documents (AGLC4 r 12.1.2)
  m = text.match(
    /^(International Criminal Court|ICTY|ICTR|Special Court for Sierra Leone),\s*(.+?),\s*(?:Doc\s+No\s+)?([A-Z0-9/-]+)\s*\(adopted\s+([^)]+)\)(?:\s+(.+))?$/i
  );
  if (m) {
    return {
      type: 'icc-rules',
      fields: withShort({
        tribunal: cleanSpace(m[1]),
        title: cleanSpace(m[2]),
        docNumber: cleanSpace(m[3]),
        adoptedDate: formatDateFull(m[4])
      }, shortTitle),
      creators: [],
      pinpoint: cleanSpace(m[5] || ''),
      sourceUrl: url || '',
      notes: ['Parsed international criminal tribunal basic document per AGLC4 r 12.1.2.']
    };
  }

  // 3. International Criminal Tribunal / Court Cases (AGLC4 Ch 12)
  m = text.match(
    /^(.+?)\s*\(((?:International Criminal Court|International Criminal Tribunal[^,]*|Extraordinary Chambers in the Courts of Cambodia|Special Court for Sierra Leone|Special Tribunal for Lebanon|International Residual Mechanism for Criminal Tribunals)),\s*([^,]+),\s*((?:Case\s+No\s+)?[^,]+),\s*(\d{1,2}\s+[A-Za-z]+\s+\d{4})\)(?:\s+(.+))?$/i
  );
  if (m) {
    return {
      type: 'icc-case',
      fields: withShort({
        caseName: cleanSpace(m[1]),
        tribunal: cleanSpace(m[2]),
        chamber: cleanSpace(m[3]),
        caseNumber: cleanSpace(m[4]),
        date: formatDateFull(m[5])
      }, shortTitle),
      creators: [],
      pinpoint: cleanLegislativePinpoint(m[6] || ''),
      sourceUrl: url || '',
      notes: ['Parsed international criminal decision per AGLC4 Ch 12.']
    };
  }

  // 4. EU Court of Justice / General Court Case (AGLC4 r 14.2.1):
  //    Henning Veedfald v Århus Amtskommune (C-203/99) [2001] ECR I-3586, I-3595
  m = text.match(
    /^(.+?)\s*\(([CT]-\d+\/\d+)\)\s*\[(\d{4})\]\s*(ECR)\s+([I]{1,2}-\d+|\d+)(?:,\s*(.+))?$/i
  );
  if (m) {
    return {
      type: 'eu-court',
      fields: withShort({
        caseName: cleanSpace(m[1]),
        caseNumber: cleanSpace(m[2]),
        reported: true,
        year: m[3],
        reporter: m[4].toUpperCase(),
        firstPage: cleanSpace(m[5])
      }, shortTitle),
      creators: [],
      pinpoint: cleanLegislativePinpoint(m[6] || ''),
      sourceUrl: url || '',
      notes: ['Parsed EU Court of Justice decision per AGLC4 r 14.2.1.']
    };
  }

  // 5. German Case (AGLC4 r 18.1):
  //    [Popular Name, ]Bundesgerichtshof [German Federal Court of Justice], VI ZR 107/08, 16 June 2009[, Title][,] reported in (2009) 181 BGHZ 253, [18]
  if (/\b(?:Bundesgerichtshof|Bundesverfassungsgericht|Bundesverwaltungsgericht|Verwaltungsgericht|Oberlandesgericht|Landgericht|Amtsgericht|Bundesarbeitsgericht|Bundessozialgericht|Bundesfinanzhof|Finanzgericht|Arbeitsgericht|Sozialgericht|BGHZ|BVerfGE|BGHSt|BVerwGE)\b/.test(text)) {
    const deM = text.match(
      /^(?:(.+?),\s+)?((?:Bundesgerichtshof|Bundesverfassungsgericht|Bundesverwaltungsgericht|Verwaltungsgericht|Oberlandesgericht|Landgericht|Amtsgericht|Bundesarbeitsgericht|Bundessozialgericht|Bundesfinanzhof|Finanzgericht|Arbeitsgericht|Sozialgericht)[^,\[]*)(?:\s*\[([^\]]+)\])?,\s*([^,]+),\s*(\d{1,2}\s+[A-Za-z]+\s+\d{4})(?:,\s*(?!reported\s+in)(.+?))?(?:,?\s+reported\s+in\s+(\(\d{4}\)\s+\d+\s+[A-Za-z]+\s+\d+))?(?:,\s*(.+))?$/i
    );
    if (deM) {
      return {
        type: 'de-case',
        fields: withShort({
          caseName: cleanSpace(deM[1] || deM[6] || ''),
          courtOriginal: cleanSpace(deM[2]),
          courtEnglish: cleanSpace(deM[3] || ''),
          caseNumber: cleanSpace(deM[4]),
          date: formatDateFull(deM[5]),
          reportedIn: cleanSpace(deM[7] || '')
        }, shortTitle),
        creators: [],
        pinpoint: cleanSpace(deM[8] || ''),
        sourceUrl: url || '',
        notes: ['Parsed German case per AGLC4 r 18.1.']
      };
    }
  }

  // 6. US Reported Case (AGLC4 r 25.1):
  //    Marbury v Madison, 5 US 137 (1803)
  //    Mracek v Bryn Mawr Hospital, 363 Fed Appx 925 (3rd Cir, 2010)
  //    Seattle-First National Bank v Tabert, 542 P 2d 774, 779 [6] (Wash, 1975)
  //    Dodge v Ford Motor Co, 204 Mich 459, 507 (Ostrander J, ...) (1919)
  const usRep = '(?:US|S\\s*Ct|L\\s*Ed(?:\\s*2d)?|F\\s*(?:2d|3d|4th)|Fed\\s*Appx|F\\s*Supp(?:\\s*(?:2d|3d))?|P\\s*(?:2d|3d)|A\\s*(?:2d|3d)|NE\\s*(?:2d|3d)|NW\\s*(?:2d|3d)|SE\\s*(?:2d|3d)|SW\\s*(?:2d|3d)|So\\s*(?:2d|3d)|Cal\\s*(?:Rptr|App)?(?:\\s*(?:2d|3d|4th|5th))?|Mass|NY(?:\\s*(?:2d|3d|Supp(?:\\s*(?:2d|3d))?))?|Mich|Ill(?:\\s*(?:2d|App(?:\\s*(?:2d|3d))?))?|Tex|Ohio(?:\\s*St(?:\\s*(?:2d|3d))?)?|Pa|Fla|Ga|Va|NC|NJ|Conn|Del|Wash(?:\\s*2d)?|Or|Minn|Wis|Ind|Mo|Md|La|Ala|Ariz|Colo|Ky|Tenn|SC|Okla|Kan|Iowa|Neb|Utah|Nev|NM|Ark|Miss|Me|NH|Vt|RI|W\\s*Va|ND|SD|Mont|Idaho|Wyo)';
  const usRe = new RegExp(`^(.+?),\\s*(\\d{1,4})\\s+(${usRep})\\s+(\\d{1,5})(?:,\\s*(.+?))?\\s*\\((?:([^,()]+),\\s*)?(\\d{4})\\)$`);
  m = text.match(usRe);
  if (m) {
    return {
      type: 'us-case',
      fields: withShort({
        caseName: cleanSpace(m[1]),
        volume: m[2],
        reporter: cleanSpace(m[3]),
        firstPage: m[4],
        court: cleanSpace(m[6] || ''),
        year: m[7]
      }, shortTitle),
      creators: [],
      pinpoint: cleanSpace(m[5] || ''),
      sourceUrl: url || '',
      notes: ['Parsed United States reported case per AGLC4 r 25.1.']
    };
  }

  return null;
}

/* ---------------- HANSARD, PRACTICE NOTES, SUBMISSIONS, US RESTATEMENTS ---------------- */

export function parseParliamentaryAndRulesCitation(raw, parseAuthorList) {
  const { text, shortTitle, url, archivedAt } = preprocessRawCitation(raw);

  // 0a. Australian Constitutional Convention Debates (AGLC4 r 7.5.4):
  //     Official Report of the National Australasian Convention Debates, Sydney, 6 April 1891, 786 (Munro Dibbs)
  let m = text.match(
    /^((?:Official\s+(?:Report|Record)\s+of\s+(?:the\s+)?(?:National\s+Australasian\s+Convention\s+Debates|the\s+Debates\s+of\s+the\s+Australasian\s+Federal\s+Convention))),\s*([^,]+),\s*(\d{1,2}\s+[A-Za-z]+\s+\d{4}),\s*([^(]+?)(?:\s*\(([^)]+)\))?$/i
  );
  if (m) {
    return {
      type: 'convention-debates',
      fields: withShort({
        title: cleanSpace(m[1]),
        location: cleanSpace(m[2]),
        date: formatDateFull(m[3]),
        speaker: cleanSpace(m[5] || '')
      }, shortTitle),
      creators: [],
      pinpoint: cleanSpace(m[4] || ''),
      sourceUrl: url || '',
      notes: ['Parsed Constitutional Convention Debates per AGLC4 r 7.5.4.']
    };
  }

  // 0b. Government Gazette Notice & Bare Gazette (AGLC4 r 3.9.1):
  //     Governor, ‘Title’ in New South Wales, New South Wales Government Gazette, No 180, 24 December 1990, 11457, 11457
  m = text.match(
    /^(?:([^,]+?),\s*)?['\u2018](.+?)['\u2019]\s+in\s+([^,]+),\s*([^,]*?Gazette[^,]*),\s*(No\s+[^,]+),\s*(\d{1,2}\s+[A-Za-z]+\s+\d{4}),\s*(\d+)(?:,\s*(.+))?$/i
  );
  if (m) {
    return {
      type: 'gazette',
      fields: withShort({
        author: cleanSpace(m[1] || ''),
        noticeTitle: cleanSpace(m[2]),
        jurisdiction: cleanSpace(m[3]),
        gazetteTitle: cleanSpace(m[4]),
        number: cleanSpace(m[5]),
        date: formatDateFull(m[6]),
        firstPage: cleanSpace(m[7])
      }, shortTitle),
      creators: [],
      pinpoint: cleanSpace(m[8] || ''),
      sourceUrl: url || '',
      notes: ['Parsed Government Gazette notice per AGLC4 r 3.9.1.']
    };
  }

  // 0c. UK Command Paper (AGLC4 r 24.4.3):
  //     Department of Trade and Industry (UK), Company Law Reform (Cm 6456, 2005) 20–1
  m = text.match(
    /^(?:(.+?),\s+)?([^(]+?)\s*\(((?:C|Cd|Cmd|Cmnd|Cm|CP)\s+\d+),\s*(\d{4})\)(?:\s+(.+))?$/
  );
  if (m) {
    return {
      type: 'uk-command',
      fields: withShort({
        author: cleanSpace(m[1] || ''),
        title: cleanSpace(m[2]),
        paperNumber: cleanSpace(m[3]),
        year: m[4]
      }, shortTitle),
      creators: [],
      pinpoint: cleanSpace(m[5] || ''),
      sourceUrl: url || '',
      notes: ['Parsed UK Command Paper per AGLC4 r 24.4.3.']
    };
  }

  // 0d. Foreign Statutes: Canadian (r 15.2), German (r 18.2), Pre-1963 UK/Imperial Regnal (r 24.2), US Codes (r 25.2) & Session Laws (r 25.3)
  // Canadian Statute: Canadian Human Rights Act, RSC 1985, c H-6, ss 3, 15(1)(a)
  m = text.match(
    /^(.+?),\s*(R?S(?:C|O|BC|A|Q|M|S|NS|NB|NL|PEI|NWT|Y)|CSNu)\s+(\d{4})(?:\s*\(([^)]+)\))?,\s*c\s+([^,\s]+)(?:,\s*(.+))?$/
  );
  if (m) {
    return {
      type: 'ca-statute',
      fields: withShort({
        title: cleanSpace(m[1]),
        volumeJur: m[2],
        year: m[3],
        sessionOrSupp: cleanSpace(m[4] || ''),
        chapter: cleanSpace(m[5])
      }, shortTitle),
      creators: [],
      pinpoint: cleanLegislativePinpoint(m[6] || ''),
      sourceUrl: url || '',
      notes: ['Parsed Canadian statute per AGLC4 r 15.2.']
    };
  }

  // German Basic Law (r 18.2.3): Grundgesetz für die Bundesrepublik Deutschland [Basic Law for the Federal Republic of Germany] art 93(1)
  m = text.match(/^(Grundgesetz[^[\]]*?)\s*\[([^\]]+)\](?:\s+(.+))?$/i);
  if (m) {
    return {
      type: 'de-constitution',
      fields: withShort({
        titleOriginal: cleanSpace(m[1]),
        titleEnglish: cleanSpace(m[2])
      }, shortTitle),
      creators: [],
      pinpoint: cleanSpace(m[3] || ''),
      sourceUrl: url || '',
      notes: ['Parsed German Basic Law per AGLC4 r 18.2.3.']
    };
  }

  // German Code / Statute (r 18.2.2): Bundesverfassungsgerichtsgesetz [German Federal Constitutional Court Act] (Germany) § 4(1)
  m = text.match(/^([^[\]]+?)\s*\[([^\]]+)\]\s*\(Germany\)(?:\s+(.+))?$/i);
  if (m) {
    return {
      type: 'de-code',
      fields: withShort({
        titleOriginal: cleanSpace(m[1]),
        titleEnglish: cleanSpace(m[2])
      }, shortTitle),
      creators: [],
      pinpoint: cleanSpace(m[3] || ''),
      sourceUrl: url || '',
      notes: ['Parsed German code/statute per AGLC4 r 18.2.']
    };
  }

  // Pre-1963 UK / Imperial Act with Regnal Year (AGLC4 r 24.2.2):
  // Proclamation by the Crown Act 1539, 31 Hen 8, c 8
  // Commonwealth of Australia Constitution Act 1900 (Imp) 63 & 64 Vict, c 12, s 9
  m = text.match(
    /^(.+?)\s+(\d{4})(?:,\s+|\s+\((Imp|UK|Scot|NI)\)\s+)(\d+(?:\s*&\s*\d+)?\s+(?:Edw|Hen|Eliz|Vict|Geo|Will|Anne|Car|Jac|Rich|Phil|Mary)[^,]*,\s*c\s+\d+)(?:,\s*(.+))?$/i
  );
  if (m) {
    return {
      type: 'uk-act',
      fields: withShort({
        title: cleanSpace(m[1]),
        year: m[2],
        jurisdiction: cleanSpace(m[3] || ''),
        regnalCitation: cleanSpace(m[4])
      }, shortTitle),
      creators: [],
      pinpoint: cleanSpace(m[5] || ''),
      sourceUrl: url || '',
      notes: ['Parsed pre-1963 UK/Imperial statute per AGLC4 r 24.2.2.']
    };
  }

  // US Federal & State Codes (AGLC4 r 25.2):
  // Employee Retirement Income Security Act of 1974, 29 USC §§ 1001–461 (2024)
  // Fla Stat § 1001.42(8)(c)(3) (2025)
  // Delaware General Corporation Law, 8 Del Code Ann § 220 (2025)
  m = text.match(
    /^(?:(.+?),\s+)?(?:(\d+)\s+)?(USCA?|USCS|Fla Stat|Del Code Ann|[A-Z][a-z]+\s+(?:Code|Stat|Rev\s+Stat|Gen\s+Laws|Comp\s+Stat)(?:\s+Ann)?)\s+(§§?\s*.+?)\s*\((?:([A-Za-z]+)\s+)?(\d{4})\)(?:\s+(.+))?$/
  );
  if (m) {
    return {
      type: 'us-statute',
      fields: withShort({
        title: cleanSpace(m[1] || ''),
        codeTitle: cleanSpace(m[2] || ''),
        codeName: cleanSpace(m[3]),
        sections: cleanSpace(m[4]),
        publisher: cleanSpace(m[5] || ''),
        year: m[6]
      }, shortTitle),
      creators: [],
      pinpoint: cleanSpace(m[7] || ''),
      sourceUrl: url || '',
      notes: ['Parsed United States statute (Code) per AGLC4 r 25.2.']
    };
  }

  // US Session Laws (AGLC4 r 25.3):
  // Reedy Creek Improvement Act, ch 67-764, 1967 Fla Laws 256
  // USA PATRIOT Act, Pub L No 107-56, 115 Stat 272 (2001)
  m = text.match(
    /^(.+?),\s*((?:Pub\s+L\s+No|ch)\s+[^,]+),\s*(\d{1,4})\s+(Stat|[A-Z][a-z.]*\s+Laws)\s+(\d+)(?:,\s*([^(]+?))?(?:\s*\((\d{4})\))?$/i
  );
  if (m) {
    return {
      type: 'us-session-law',
      fields: withShort({
        title: cleanSpace(m[1]),
        lawNumber: cleanSpace(m[2]),
        volume: m[3],
        sessionSeries: cleanSpace(m[4]),
        firstPage: m[5],
        year: m[7] || ''
      }, shortTitle),
      creators: [],
      pinpoint: cleanLegislativePinpoint(m[6] || ''),
      sourceUrl: url || '',
      notes: ['Parsed United States session law per AGLC4 r 25.3.']
    };
  }

  // 1. Hansard / Parliamentary Debates (AGLC4 r 7.5.1)
  m = text.match(
    /^([^,]+),\s*Parliamentary Debates,\s*([^,]+),\s*(\d{1,2}\s+[A-Za-z]+\s+\d{4}),\s*([^(]+?)(?:\s*\(([^)]+)\))?$/i
  );
  if (m) {
    return {
      type: 'hansard',
      fields: withShort({
        jurisdiction: cleanSpace(m[1]),
        chamber: cleanSpace(m[2]),
        date: formatDateFull(m[3]),
        speaker: cleanSpace(m[5] || '')
      }, shortTitle),
      creators: [],
      pinpoint: cleanSpace(m[4] || ''),
      sourceUrl: url || '',
      notes: ['Parsed Parliamentary Debates (Hansard) per AGLC4 r 7.5.1.']
    };
  }

  // 2. Practice Note / Practice Direction (AGLC4 r 3.9.4)
  m = text.match(
    /^([^,]*?(?:Court|Tribunal)[^,]*),\s*((?:General\s+)?Practice\s+(?:Note|Direction)\b[^,]*),\s*(\d{1,2}\s+[A-Za-z]+\s+\d{4})(?:,\s*(.+))?$/i
  );
  if (m) {
    return {
      type: 'practice-direction',
      fields: withShort({
        court: cleanSpace(m[1]),
        title: cleanSpace(m[2]),
        date: formatDateFull(m[3])
      }, shortTitle),
      creators: [],
      pinpoint: cleanSpace(m[4] || ''),
      sourceUrl: url || '',
      notes: ['Parsed Practice Note / Direction per AGLC4 r 3.9.4.']
    };
  }

  // 3. Written Submission to Inquiry (AGLC4 r 7.5.2)
  m = text.match(
    /^(.+?),\s*Submission(?:\s+No\s*([^\s]+))?\s+to\s+([^,]+),\s*(.+?)\s*\(([^)]+)\)(?:\s+(.+))?$/i
  );
  if (m) {
    return {
      type: 'submission-inquiry',
      fields: withShort({
        submissionNumber: cleanSpace(m[2] || ''),
        body: cleanSpace(m[3]),
        inquiryName: cleanSpace(m[4]),
        date: formatDateFull(m[5]),
        url,
        archivedAt
      }, shortTitle),
      creators: parseAuthorList(m[1], 'author'),
      pinpoint: cleanLegislativePinpoint(m[6] || ''),
      sourceUrl: url || '',
      notes: ['Parsed submission to inquiry per AGLC4 r 7.5.2.']
    };
  }

  // 4. US Restatement (AGLC4 r 25.7 — supports First/Second/Third/Fourth and Tentative Drafts, year or Month Year)
  m = text.match(
    /^(?:(American Law Institute),\s*)?(Restatement\s+\((?:First|Second|Third|Fourth|Tentative Draft[^)]*)\)\s+of\s+[^(]+?)\s*\(((?:[A-Za-z]+\s+)?\d{4})\)(?:\s+(.+))?$/i
  );
  if (m) {
    return {
      type: 'us-restatement',
      fields: withShort({
        title: cleanSpace(m[2]),
        year: formatDateFull(m[3])
      }, shortTitle),
      creators: m[1] ? [{ role: 'author', first: '', last: cleanSpace(m[1]), single: true }] : [],
      pinpoint: cleanSpace(m[4] || ''),
      sourceUrl: url || '',
      notes: ['Parsed US Restatement per AGLC4 r 25.7.']
    };
  }

  return null;
}

/* ---------------- SECONDARY SOURCES (CHAPTERS, NEWSPAPERS, WEBPAGES/BLOGS, VIDEOS, PAPERS, REPORTS, BOOKS) ---------------- */

export function parseSecondaryCitation(raw, parseAuthorList) {
  const { text, shortTitle, url, archivedAt } = preprocessRawCitation(raw);
  const Q_OPEN = "['\u2018\u201c\"]";
  const Q_CLOSE = "['\u2019\u201d\"]";

  // 0a. Online & Print Dictionaries (AGLC4 r 7.6):
  //     Macquarie Dictionary (online at 27 March 2026) ‘accommodation’ (def 10)
  //     Oxford English Dictionary (online) ‘adjustment’ (def 1.a)
  let m = text.match(
    new RegExp(`^([^(]+?Dictionary)\\s*\\((online(?:\\s+at\\s+([^)]+))?|[^)]+)\\)\\s*${Q_OPEN}(.+?)${Q_CLOSE}(?:\\s*\\(([^)]+)\\))?$`, 'i')
  );
  if (m) {
    const isOnline = /^online/i.test(m[2]);
    let edition = '';
    let year = '';
    if (!isOnline) {
      const parts = m[2].split(/\s*,\s*/).map(cleanSpace);
      if (parts.length && /^\d{4}$/.test(parts[parts.length - 1])) year = parts.pop();
      edition = parts.join(', ');
    }
    return {
      type: 'dictionary',
      fields: withShort({
        dictionaryTitle: cleanSpace(m[1]),
        online: isOnline,
        accessDate: isOnline ? formatDateFull(m[3] || '') : '',
        edition,
        year,
        entry: cleanSpace(m[4])
      }, shortTitle),
      creators: [],
      pinpoint: cleanSpace(m[5] || ''),
      sourceUrl: url || '',
      notes: ['Parsed dictionary entry per AGLC4 r 7.6.']
    };
  }

  // 0b. Online Looseleaf Service (AGLC4 r 7.8):
  //     Westlaw AU, Corporations Legislation (online at 11 July 2025) Corporations Act 2001, ‘2D Officers and Employees’ [181.40]
  m = text.match(/^([^,]+),\s*([^(]+?)\s*\(online\s+at\s+([^)]+)\)(?:\s+(.+))?$/i);
  if (m && !/^['\u2018]/.test(m[2].trim()) && !/Dictionary$/i.test(m[2].trim())) {
    return {
      type: 'looseleaf',
      fields: withShort({
        publisher: cleanSpace(m[1]),
        title: cleanSpace(m[2]),
        online: true,
        service: formatDateFull(m[3])
      }, shortTitle),
      creators: [],
      pinpoint: cleanSpace(m[4] || ''),
      sourceUrl: url || '',
      notes: ['Parsed online looseleaf service per AGLC4 r 7.8.']
    };
  }

  // 1a. Edited Book Chapter (AGLC4 r 6.6.1, incl. optional book translator "tr Name"):
  //     Author, ‘Chapter Title’ in Editors (eds), Book Title[, tr Translator] (Publisher, [Edition,] Year) FirstPage[, Pinpoint]
  const chapRe = new RegExp(
    `^(.+?),\\s*${Q_OPEN}(.+?)${Q_CLOSE}\\s+in\\s+(.+?)\\s*\\((eds?)\\),?\\s+(.+?)(?:,\\s*tr\\s+([^(]+?))?\\s*\\(([^)]+)\\)(?:\\s+(?:vol\\s+(\\d+[A-Za-z]?),?\\s*)?(\\d{1,5})(?:,\\s*(.+))?)?$`,
    'i'
  );
  m = text.match(chapRe);
  if (m) {
    const pubParts = m[7].split(/\s*,\s*/).map(cleanSpace).filter(Boolean);
    let year = '';
    let edition = '';
    let publisher = '';
    if (pubParts.length && /^(?:\d{4}(?:[\-\u2013]\d{2,4})?|forthcoming)$/i.test(pubParts[pubParts.length - 1])) {
      year = pubParts.pop();
    }
    if (pubParts.length && /\bed\b/i.test(pubParts[pubParts.length - 1])) {
      edition = pubParts.pop();
    }
    publisher = pubParts.join(', ');
    const creators = [...parseAuthorList(m[1], 'author'), ...parseAuthorList(m[3], 'editor')];
    if (m[6]) creators.push(...parseAuthorList(m[6], 'bookTranslator'));
    return {
      type: 'book-chapter',
      fields: withShort({
        title: cleanSpace(m[2]),
        bookTitle: cleanSpace(m[5]),
        publisher,
        edition,
        year,
        volume: m[8] || '',
        firstPage: m[9] || ''
      }, shortTitle),
      creators,
      pinpoint: cleanSpace(m[10] || ''),
      sourceUrl: url || '',
      notes: ['Parsed chapter in edited book per AGLC4 r 6.6.1.']
    };
  }

  // 1b. Chapter in Authored Collection with Editor (AGLC4 r 6.6.2 / r 6.7 Ex 38):
  //     Author, ‘Chapter Title’[, tr ChapTr] in BookAuthor, Book Title, ed Editor[, tr BookTr] (Publisher, Year) FirstPage[, Pinpoint]
  const chapAuthEdRe = new RegExp(
    `^(.+?),\\s*${Q_OPEN}(.+?)${Q_CLOSE}(?:,\\s*tr\\s+(.+?))?\\s+in\\s+(.+?),\\s*([^,]+?),\\s*ed\\s+([^,(]+?)(?:,\\s*tr\\s+([^(]+?))?\\s*\\(([^)]+)\\)(?:\\s+(?:vol\\s+(\\d+[A-Za-z]?),?\\s*)?(\\d{1,5})(?:,\\s*(.+))?)?$`,
    'i'
  );
  m = text.match(chapAuthEdRe);
  if (m) {
    const pubParts = m[8].split(/\s*,\s*/).map(cleanSpace).filter(Boolean);
    let year = '';
    let edition = '';
    if (pubParts.length && /^(?:\d{4}(?:[\-\u2013]\d{2,4})?|forthcoming)$/i.test(pubParts[pubParts.length - 1])) {
      year = pubParts.pop();
    }
    if (pubParts.length && /\bed\b/i.test(pubParts[pubParts.length - 1])) {
      edition = pubParts.pop();
    }
    const publisher = pubParts.join(', ');
    const creators = [
      ...parseAuthorList(m[1], 'author'),
      ...parseAuthorList(m[4], 'bookAuthor'),
      ...parseAuthorList(m[6], 'editor')
    ];
    if (m[3]) creators.push(...parseAuthorList(m[3], 'translator'));
    if (m[7]) creators.push(...parseAuthorList(m[7], 'bookTranslator'));
    return {
      type: 'book-chapter',
      fields: withShort({
        title: cleanSpace(m[2]),
        bookTitle: cleanSpace(m[5]),
        publisher,
        edition,
        year,
        volume: m[9] || '',
        firstPage: m[10] || ''
      }, shortTitle),
      creators,
      pinpoint: cleanSpace(m[11] || ''),
      sourceUrl: url || '',
      notes: ['Parsed chapter in authored/edited collection per AGLC4 r 6.6.2.']
    };
  }

  // 2a. Online Newspaper Article (AGLC4 r 7.11.2):
  //     [Author, ]‘Title’, Newspaper (online, Date) [<URL>]
  const newsRe = new RegExp(
    `^(?:(.+?),\\s*)?${Q_OPEN}(.+?)${Q_CLOSE},\\s*([^(]+?)\\s*\\(online,\\s*([^)]+)\\)(?:\\s+(.+))?$`,
    'i'
  );
  m = text.match(newsRe);
  if (m) {
    return {
      type: 'newspaper',
      fields: withShort({
        title: cleanSpace(m[2]),
        newspaper: cleanSpace(m[3]),
        online: true,
        date: formatDateFull(m[4]),
        url,
        archivedAt
      }, shortTitle),
      creators: m[1] ? parseAuthorList(m[1], 'author') : [],
      pinpoint: cleanSpace(m[5] || ''),
      sourceUrl: url || '',
      notes: ['Parsed online newspaper article per AGLC4 r 7.11.2.']
    };
  }

  // 2b. Print Newspaper Article with City/Place (AGLC4 r 7.11.1):
  //     [Author, ]‘Title’, Newspaper (City, Full Date) Page[, Pinpoint]
  const printNewsRe = new RegExp(
    `^(?:(.+?),\\s*)?${Q_OPEN}(.+?)${Q_CLOSE},\\s*([^(]+?)\\s*\\(([^,)]+),\\s*(\\d{1,2}\\s+[A-Za-z]+\\s+\\d{4})\\)(?:\\s+([A-Za-z]?\\d+)(?:,\\s*(.+))?)?$`,
    'i'
  );
  m = text.match(printNewsRe);
  if (m && !/^(?:Web Page|Blog Post|Forum Post|Online Forum Post|Announcement|Media Release|Press Release|News Release|Speech|Lecture|Address)$/i.test(cleanSpace(m[4]))) {
    return {
      type: 'newspaper',
      fields: withShort({
        title: cleanSpace(m[2]),
        newspaper: cleanSpace(m[3]),
        online: false,
        place: cleanSpace(m[4]),
        date: formatDateFull(m[5]),
        firstPage: cleanSpace(m[6] || '')
      }, shortTitle),
      creators: m[1] ? parseAuthorList(m[1], 'author') : [],
      pinpoint: cleanSpace(m[7] || ''),
      sourceUrl: url || '',
      notes: ['Parsed print newspaper article per AGLC4 r 7.11.1.']
    };
  }

  // 3. Web Page / Blog Post / Announcement (AGLC4 r 7.15):
  //    [Author, ]‘Title’, Website (Web Page|Blog Post|Forum Post|Announcement[, Date]) [<URL>]
  const webRe = new RegExp(
    `^(?:(.+?),\\s*)?${Q_OPEN}(.+?)${Q_CLOSE}(?:,\\s*([^(]+?))?\\s*\\((Web Page|Blog Post|Forum Post|Online Forum Post|Announcement)(?:,\\s*([^)]+))?\\)(?:\\s+(.+))?$`,
    'i'
  );
  m = text.match(webRe);
  if (m) {
    return {
      type: 'webpage',
      fields: withShort({
        title: cleanSpace(m[2]),
        website: cleanSpace(m[3] || ''),
        docType: cleanSpace(m[4]),
        date: formatDateFull(m[5] || ''),
        url,
        archivedAt
      }, shortTitle),
      creators: m[1] ? parseAuthorList(m[1], 'author') : [],
      pinpoint: cleanLegislativePinpoint(m[6] || ''),
      sourceUrl: url || '',
      notes: ['Parsed web page / announcement per AGLC4 r 7.15.']
    };
  }

  // 3b. Speech / Lecture / Address (AGLC4 r 7.2.4):
  //     Author, ‘Title’ (Speech|Lecture|Address|Keynote Address, Institution/Event, Date) [Pinpoint]
  const speechRe = new RegExp(
    `^(.+?),\\s*${Q_OPEN}(.+?)${Q_CLOSE}\\s*\\((Speech|Lecture|Keynote Address|Address|Oration|Remarks),\\s*([^)]+)\\)(?:\\s+(.+))?$`,
    'i'
  );
  m = text.match(speechRe);
  if (m) {
    const restParts = m[4].split(/\s*,\s*/).map(cleanSpace).filter(Boolean);
    let date = '';
    if (restParts.length && new RegExp(`^${DATE_RE_SRC}$`, 'i').test(restParts[restParts.length - 1])) {
      date = formatDateFull(restParts.pop());
    }
    const institution = restParts.join(', ');
    return {
      type: 'speech',
      fields: withShort({
        title: cleanSpace(m[2]),
        speechType: cleanSpace(m[3]),
        institution,
        date,
        url,
        archivedAt
      }, shortTitle),
      creators: parseAuthorList(m[1], 'author'),
      pinpoint: cleanSpace(m[5] || ''),
      sourceUrl: url || '',
      notes: ['Parsed speech / lecture per AGLC4 r 7.2.4.']
    };
  }

  // 4. Online Video / Social Media Post (YouTube, X, Twitter, Facebook, Instagram, LinkedIn):
  //    Author, ‘Title’ (YouTube, 16 July 2025) [<URL>]
  const socRe = new RegExp(
    `^(.+?),\\s*${Q_OPEN}(.+?)${Q_CLOSE}\\s*\\((YouTube|Twitter|X|Facebook|Instagram|LinkedIn|TikTok|Vimeo),\\s*([^)]+)\\)(?:\\s+(.+))?$`,
    'i'
  );
  m = text.match(socRe);
  if (m) {
    return {
      type: 'social-media',
      fields: withShort({
        username: cleanSpace(m[1]),
        title: cleanSpace(m[2]),
        platform: cleanSpace(m[3]),
        date: formatDateFull(m[4]),
        url,
        archivedAt
      }, shortTitle),
      creators: [],
      pinpoint: cleanSpace(m[5] || ''),
      sourceUrl: url || '',
      notes: ['Parsed online video / social media post per AGLC4 r 7.15.']
    };
  }

  // 5. Working Paper / Research Paper / Conference Paper (AGLC4 r 7.2):
  //    Author, ‘Title’ (GW Legal Studies Research Paper No 2023-21, Institution, 6 April 2023) 15
  const wpRe = new RegExp(
    `^(.+?),\\s*${Q_OPEN}(.+?)${Q_CLOSE}\\s*\\(([^,)]+?(?:Working Paper|Research Paper|Discussion Paper|Occasional Paper|Legal Studies Paper|Workshop Paper|Conference Paper|Seminar Paper)[^,)]*),\\s*([^)]+)\\)(?:\\s+(.+))?$`,
    'i'
  );
  m = text.match(wpRe);
  if (m) {
    const typeAndNum = cleanSpace(m[3]);
    const restParts = m[4].split(/\s*,\s*/).map(cleanSpace).filter(Boolean);
    let date = '';
    if (restParts.length && new RegExp(`^${DATE_RE_SRC}$`, 'i').test(restParts[restParts.length - 1])) {
      date = formatDateFull(restParts.pop());
    }
    const institution = restParts.join(', ');
    if (/(?:Workshop|Conference|Seminar)\s+Paper/i.test(typeAndNum)) {
      return {
        type: 'conference-paper',
        fields: withShort({
          title: cleanSpace(m[2]),
          paperType: typeAndNum,
          conference: institution,
          date,
          url,
          archivedAt
        }, shortTitle),
        creators: parseAuthorList(m[1], 'author'),
        pinpoint: cleanSpace(m[5] || ''),
        sourceUrl: url || '',
        notes: ['Parsed conference/workshop paper per AGLC4 r 7.2.4.']
      };
    }
    const numM = typeAndNum.match(/^(.+?)\s+No\.?\s*([^\s,]+)$/i);
    return {
      type: 'working-paper',
      fields: withShort({
        title: cleanSpace(m[2]),
        series: numM ? cleanSpace(numM[1]) : typeAndNum,
        number: numM ? cleanSpace(numM[2]) : '',
        institution,
        date,
        url,
        archivedAt
      }, shortTitle),
      creators: parseAuthorList(m[1], 'author'),
      pinpoint: cleanSpace(m[5] || ''),
      sourceUrl: url || '',
      notes: ['Parsed research/working paper per AGLC4 r 7.2.']
    };
  }

  // 6. Reports, Protocols & Enterprise Agreements (AGLC4 r 7.1):
  //    Author, Title (Report No 5, July 2017) 37
  //    Royal Commission ... (Final Report, 1 February 2019) vol 1, 401
  const repRe = new RegExp(
    `^(?:(.+?),\\s+)?([^(‘’'"]+?)\\s*\\(((?:(?:Final|Interim|Staff|Research|Discussion|Policy|Consultation|Law Com|ALRC|VLRC|BCLI)\\s+)*?(?:Report|Paper|Consultation Paper|Discussion Paper|Policy Paper|Guidance|Law Com|Agreement|Protocol)(?:\\s+No\\.?\\s*[^,)]+)?)(?:,\\s*([^)]+))?\\)(?:\\s+(?:vol\\s+(\\d+[A-Za-z]?)(?:,\\s*|\\s+))?(.+))?$`,
    'i'
  );
  m = text.match(repRe);
  if (m && !/\bv\b/.test(m[2])) {
    const rawType = cleanSpace(m[3]);
    const numM = rawType.match(/^(.+?)\s+No\.?\s*([^\s,]+)$/i);
    return {
      type: 'report',
      fields: withShort({
        title: cleanSpace(m[2]),
        reportType: numM ? cleanSpace(numM[1]) : rawType,
        reportNumber: numM ? cleanSpace(numM[2]) : '',
        date: formatDateFull(m[4] || ''),
        volume: m[5] || '',
        url,
        archivedAt
      }, shortTitle),
      creators: m[1] ? parseAuthorList(m[1], 'author') : [],
      pinpoint: cleanLegislativePinpoint(m[6] || ''),
      sourceUrl: url || '',
      notes: ['Parsed report per AGLC4 r 7.1.']
    };
  }

  // 7. Books (AGLC4 Ch 6, also tolerant of missing commas inside publication bracket like "(Federation Press 2nd ed 2004)"):
  //    Stuart Russell and Peter Norvig, Artificial Intelligence: A Modern Approach (Pearson, 4th ed, 2021) 19–22
  //    Austin Wakeman Scott and William Franklin Fratcher, The Law of Trusts (Little, Brown and Company, 4th ed, 1987–91) vol 3A, 405 §258.3
  const bookRe = /^(?:(.+?),\s+)?([^(‘"“]{3,}?)\s*\(([^()]+?(?:,\s*|\s+)(?:\d{4}(?:[\-\u2013]\d{2,4})?|forthcoming))\)(?:\s+(?:vol\s+(\d+[A-Za-z]?)(?:,\s*|\s+))?(.+))?$/i;
  m = text.match(bookRe);
  if (
    m &&
    !/\bv\b/.test(m[2]) &&
    !/\b(?:Act|Bill|Regulations?|Rules)\s+\d{4}$/i.test(m[2]) &&
    !/\bUN\s+(?:Doc|GAOR|SCOR|ESCOR)\b/i.test(text) &&
    !/\b(?:GA|SC|HRC|ECOSOC)\s+Res\b/i.test(text)
  ) {
    const bracketText = cleanSpace(m[3]);
    let publisher = '';
    let edition = '';
    let year = '';
    let endYear = '';
    if (bracketText.includes(',')) {
      const pubParts = bracketText.split(/\s*,\s*/).map(cleanSpace).filter(Boolean);
      const yearRaw = pubParts.pop() || '';
      year = yearRaw;
      const spanM = yearRaw.match(/^(\d{4})[\-\u2013](\d{2,4})$/);
      if (spanM) {
        year = spanM[1];
        endYear = spanM[2];
      }
      if (pubParts.length && /\bed\b/i.test(pubParts[pubParts.length - 1])) {
        edition = pubParts.pop();
      }
      publisher = pubParts.join(', ');
    } else {
      // Space-separated fallback: "Federation Press 2nd ed 2004"
      const spM = bracketText.match(/^(.+?)\s+(?:(\d+(?:st|nd|rd|th)?\s+(?:rev\s+)?ed\.?)\s+)?(\d{4}(?:[\-\u2013]\d{2,4})?|forthcoming)$/i);
      if (spM) {
        publisher = cleanSpace(spM[1]);
        edition = cleanSpace(spM[2] || '').replace(/\.$/, '');
        year = spM[3];
        const spanM = year.match(/^(\d{4})[\-\u2013](\d{2,4})$/);
        if (spanM) { year = spanM[1]; endYear = spanM[2]; }
      }
    }
    if (publisher && !/^(?:Cth|NSW|Vic|Qld|WA|SA|Tas|ACT|NT|UK|US|NZ)$/i.test(publisher)) {
      let rawAuthor = cleanSpace(m[1] || '');
      let rawTitle = cleanSpace(m[2]);
      // Fix 3+ author books ("A, B and C, Book Title" or "A, B, C and D, Book Title"):
      // non-greedy m[1] stops at the first comma, leaving remaining authors at the start of rawTitle.
      const multiAuth = rawAuthor && rawTitle.match(/^((?:[A-Z][A-Za-z.'\-]+(?:\s+[A-Z][A-Za-z.'\-]+){1,3},\s*)*[A-Z][A-Za-z.'\-]+(?:\s+[A-Z][A-Za-z.'\-]+){1,3}\s+and\s+[A-Z][A-Za-z.'\-]+(?:\s+[A-Z][A-Za-z.'\-]+){1,3}),\s+(.+)$/);
      if (multiAuth && !/:/.test(multiAuth[1])) {
        rawAuthor = `${rawAuthor}, ${cleanSpace(multiAuth[1])}`;
        rawTitle = cleanSpace(multiAuth[2]);
      }
      return {
        type: 'book',
        fields: withShort({
          title: rawTitle,
          publisher,
          edition,
          year: /^forthcoming$/i.test(year) ? 'forthcoming' : formatYear(year),
          endYear,
          volume: m[4] || ''
        }, shortTitle),
        creators: rawAuthor ? parseAuthorList(rawAuthor, 'author') : [],
        pinpoint: cleanSpace(m[5] || ''),
        sourceUrl: url || '',
        notes: ['Parsed book per AGLC4 Ch 6.']
      };
    }
  }

  return null;
}

/* ---------------- GOOGLE SCHOLAR / ACADEMIC EXPORTS (APA, CHICAGO, MLA, RAW SCHOLAR) ---------------- */

/**
 * Parse inverted academic author strings used in APA, Chicago, and MLA exports:
 *  - APA: "Blackham, A." / "Williams, G., & Brennan, S." / "Fredman, S."
 *  - MLA/Chicago: "Glister, Jamie, and Pauline Ridge" / "Blackham, Alysia"
 */
function parseInvertedAcademicAuthors(raw, parseAuthorList) {
  const s = cleanSpace(raw).replace(/\.$/, '').trim();
  if (!s) return [];
  // MLA/Chicago 2-author pattern: "Surname, Given, and Given2 Surname2"
  const mlaTwo = s.match(/^([^,]+),\s*([^,]+),\s*(?:and|&)\s+(.+)$/i);
  if (mlaTwo && !/,/.test(mlaTwo[3])) {
    const first = { role: 'author', first: cleanSpace(mlaTwo[2]).replace(/\./g, ''), last: cleanSpace(mlaTwo[1]), single: false };
    const rest = parseAuthorList(mlaTwo[3], 'author');
    return [first, ...rest];
  }
  // APA multi-author pattern: "Surname, A., & Surname2, B." or "Surname, A., Surname2, B., & Surname3, C."
  if (/,\s*[A-Z]\./.test(s)) {
    const chunks = s.split(/(?:,\s*&\s*|\s*&\s*|(?<=\.)\s*,\s*(?=[A-Z][a-z]+,))/).map(cleanSpace).filter(Boolean);
    if (chunks.length >= 1 && chunks.every((c) => c.includes(','))) {
      return chunks.map((c) => {
        const [last, given] = c.split(/\s*,\s*/);
        return { role: 'author', first: cleanSpace(given || '').replace(/[.\s]+/g, ''), last: cleanSpace(last), single: !given };
      });
    }
  }
  // Single "Surname, Given"
  const singleInv = s.match(/^([^,]+),\s*([^,]+)$/);
  if (singleInv) {
    return [{ role: 'author', first: cleanSpace(singleInv[2]).replace(/\./g, ''), last: cleanSpace(singleInv[1]), single: false }];
  }
  return parseAuthorList(s, 'author');
}

/**
 * Parse standard Google Scholar / academic exports (APA, Chicago, MLA, raw Google Scholar snippet)
 * into deterministic AGLC4 journal-article or book drafts.
 */
export function parseAcademicStyleCitation(raw, parseAuthorList) {
  const { text, signal, shortTitle, url, archivedAt } = preprocessRawCitation(raw);
  if (!text) return null;

  // 1. APA Journal Article:
  //    Blackham, A. (2020). Intersectional discrimination in Australia: An empirical analysis. Melbourne University Law Review, 44(2), 459-495
  let m = text.match(/^(.+?)\s*\((\d{4})\)\.\s+([^.?!]+[.?!]?)\s+([^,]+),\s*(\d{1,4})(?:\(([^)]+)\))?,\s*([A-Za-z]?\d+)(?:[\-\u2013]\d+)?$/);
  if (m) {
    const title = cleanSpace(m[3]).replace(/\.$/, '');
    const creators = parseInvertedAcademicAuthors(m[1], parseAuthorList);
    const notes = ['Converted from APA journal citation into AGLC4 format.'];
    const words = title.split(/\s+/).slice(1);
    const looksSentenceCase = words.length >= 2 && words.filter((w) => /^[a-z]{4,}$/.test(w)).length >= 2;
    const hasInitialOnly = creators.some((c) => c.first && /^[A-Z]{1,3}$/.test(c.first.replace(/\s+/g, '')));
    if (looksSentenceCase || hasInitialOnly) {
      notes.push('Check AGLC4 title-case capitalisation (r 1.7 / r 5.2) and full author given names (r 4.1.1).');
    }
    return {
      type: 'journal-article',
      fields: withShort({
        title,
        year: m[2],
        volume: m[5],
        issue: cleanSpace(m[6] || ''),
        journal: cleanSpace(m[4]),
        firstPage: m[7]
      }, shortTitle),
      creators,
      pinpoint: '',
      sourceUrl: url || '',
      ...(signal ? { signal } : {}),
      notes
    };
  }

  // 2. APA Book:
  //    Fredman, S. (2022). Discrimination law (3rd ed.). Oxford University Press
  m = text.match(/^(.+?)\s*\((\d{4})\)\.\s+([^.(]+?)(?:\s*\(([^)]*?\bed\.?)\))?\.\s+([^.]+)$/);
  if (m && !/\d+\(\d+\)/.test(m[5])) {
    const title = cleanSpace(m[3]);
    const creators = parseInvertedAcademicAuthors(m[1], parseAuthorList);
    const notes = ['Converted from APA book citation into AGLC4 format.'];
    const words = title.split(/\s+/).slice(1);
    const looksSentenceCase = words.length >= 1 && words.some((w) => /^[a-z]{4,}$/.test(w));
    const hasInitialOnly = creators.some((c) => c.first && /^[A-Z]{1,3}$/.test(c.first.replace(/\s+/g, '')));
    if (looksSentenceCase || hasInitialOnly) {
      notes.push('Check AGLC4 title-case capitalisation (r 1.7 / r 6.2) and full author given names (r 4.1.1).');
    }
    return {
      type: 'book',
      fields: withShort({
        title,
        edition: cleanSpace(m[4] || '').replace(/\.$/, ''),
        publisher: cleanSpace(m[5]),
        year: m[2]
      }, shortTitle),
      creators,
      pinpoint: '',
      sourceUrl: url || '',
      ...(signal ? { signal } : {}),
      notes
    };
  }

  // 3. Chicago Journal Article:
  //    Blackham, Alysia. "Extending Reasonable Adjustments." Melbourne University Law Review 49, no. 2 (2026): 263-310
  m = text.match(/^(.+?)\.\s+["\u201c](.+?)[.,]?["\u201d]\s+([A-Z][^0-9(]+?)\s+(\d{1,4})(?:,\s*no\.\s*([^(\s]+))?\s*\((\d{4})\):\s*([A-Za-z]?\d+)(?:[\-\u2013]\d+)?$/);
  if (m) {
    return {
      type: 'journal-article',
      fields: withShort({
        title: cleanSpace(m[2]).replace(/[.,]$/, ''),
        year: m[6],
        volume: m[4],
        issue: cleanSpace(m[5] || ''),
        journal: cleanSpace(m[3]),
        firstPage: m[7]
      }, shortTitle),
      creators: parseInvertedAcademicAuthors(m[1], parseAuthorList),
      pinpoint: '',
      sourceUrl: url || '',
      ...(signal ? { signal } : {}),
      notes: ['Converted from Chicago journal citation into AGLC4 format.']
    };
  }

  // 4. MLA Journal Article:
  //    Glister, Jamie, and Pauline Ridge. "Dishonest Fiduciaries and Knowing Assistants." Melbourne University Law Review 48.2 (2025): 436-482
  m = text.match(/^(.+?)\.\s+["\u201c](.+?)[.,]?["\u201d]\s+([A-Z][^0-9(]+?)\s+(\d{1,4})\.(\d{1,3})\s*\((\d{4})\):\s*([A-Za-z]?\d+)(?:[\-\u2013]\d+)?$/);
  if (m) {
    return {
      type: 'journal-article',
      fields: withShort({
        title: cleanSpace(m[2]).replace(/[.,]$/, ''),
        year: m[6],
        volume: m[4],
        issue: m[5],
        journal: cleanSpace(m[3]),
        firstPage: m[7]
      }, shortTitle),
      creators: parseInvertedAcademicAuthors(m[1], parseAuthorList),
      pinpoint: '',
      sourceUrl: url || '',
      ...(signal ? { signal } : {}),
      notes: ['Converted from MLA journal citation into AGLC4 format.']
    };
  }

  // 5. Raw Google Scholar search snippet:
  //    G Williams, S Brennan, A Lynch - Australian Constitutional Law and Theory, 2018 - Federation Press
  m = text.match(/^(.+?)\s+-\s+([^,]+),\s*(\d{4})\s+-\s+(.+)$/);
  if (m) {
    return {
      type: 'book',
      fields: withShort({
        title: cleanSpace(m[2]),
        publisher: cleanSpace(m[4]),
        year: m[3]
      }, shortTitle),
      creators: parseAuthorList(m[1], 'author'),
      pinpoint: '',
      sourceUrl: url || '',
      ...(signal ? { signal } : {}),
      notes: ['Converted from Google Scholar search snippet into AGLC4 book draft.']
    };
  }

  return null;
}
