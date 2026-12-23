/**
 * LexCite Document-Level AGLC4 State Machine & Bibliography Builder
 *
 * Processes an ordered sequence of essay footnotes deterministically:
 *  - Tracks first-reference footnote number per source
 *  - Applies AGLC4 r 1.4.3 (Ibid strictly only when prior footnote had 1 source & same ID)
 *  - Applies AGLC4 rr 1.4.1, 1.4.4, 2.1.14, 3.5 (subsequent refs with (n X) & short titles)
 *  - Automatically detects author collisions across the document:
 *      * Same author, multiple works -> adds Title / Short Title (r 1.4.1)
 *      * Different authors, same surname -> adds Given Name/Initials (r 1.4.1)
 *  - Supports multi-source footnotes separated by "; " (r 1.1)
 *  - Supports secondary "citing" chains ("A, citing B.") (r 1.5)
 *  - Generates the AGLC4 r 1.13 5-section sorted Bibliography (Sections A–E)
 */

import {
  plain, flatten, joinGroups, ensureTerminalPeriod, stripTerminalPeriod,
  toPlainText, toHtml, toWordHtml
} from './tokens.mjs';
import { cleanSpace, formatPinpoint, bibSortKey, normalizeCaseName } from './rules.mjs';
import { BIBLIOGRAPHY_SECTIONS, TYPE_BY_ID } from './schema.mjs';
import {
  formatCore, formatSubsequentCore, formatIbidCore, formatQuoteClauseTokens, authorSignature
} from './formatter.mjs';

/** Helper for AGLC4 r 2.5: detect whether two case names have identical or reversed parties (A v B vs B v A). */
function sameOrReversedParties(nameA, nameB) {
  const a = normalizeCaseName(nameA).replace(/\s*\[No\s+\d+\]\s*$/i, '').toLowerCase();
  const b = normalizeCaseName(nameB).replace(/\s*\[No\s+\d+\]\s*$/i, '').toLowerCase();
  if (!a || !b) return false;
  if (a === b) return true;
  const pa = a.split(' v ');
  const pb = b.split(' v ');
  return pa.length === 2 && pb.length === 2 && pa[0] === pb[1] && pa[1] === pb[0];
}

/**
 * Analyze all cited sources in a document to compute deterministic disambiguation flags
 * and whether each source is cited more than once.
 */
function analyzeDocument(footnotes, sourceMap) {
  const citeCounts = new Map();
  const citedIds = [];

  for (const fn of footnotes) {
    const items = fn.items || [];
    for (let j = 0; j < items.length; j++) {
      const item = items[j];
      const isIntraNoteAt = j > 0 && (
        Boolean(item.intraNoteAt) ||
        (item.sourceId === items[j - 1]?.sourceId && !item.citing && !items[j - 1]?.citing)
      );
      const ids = [...(isIntraNoteAt ? [] : [item.sourceId]), ...(item.citing ? [item.citing.sourceId] : [])].filter(Boolean);
      for (const id of ids) {
        if (!sourceMap.has(id)) continue;
        if (!citeCounts.has(id)) citedIds.push(id);
        citeCounts.set(id, (citeCounts.get(id) || 0) + 1);
      }
    }
  }

  // Group secondary sources by first-author surname & full author signature
  const bySurname = new Map(); // surname -> Set<fullKey>
  const byFullAuthor = new Map(); // fullKey -> Set<sourceId>
  for (const id of citedIds) {
    const src = sourceMap.get(id);
    const sig = authorSignature(src);
    if (!sig) continue;
    if (!bySurname.has(sig.surname)) bySurname.set(sig.surname, new Set());
    bySurname.get(sig.surname).add(sig.fullKey);
    if (!byFullAuthor.has(sig.fullKey)) byFullAuthor.set(sig.fullKey, new Set());
    byFullAuthor.get(sig.fullKey).add(id);
  }

  const disambig = new Map();
  for (const id of citedIds) {
    const src = sourceMap.get(id);
    const sig = authorSignature(src);
    if (!sig) {
      disambig.set(id, { addGiven: false, addTitle: false });
      continue;
    }
    const diffAuthorsSameSurname = (bySurname.get(sig.surname)?.size || 0) > 1;
    const sameAuthorMultiWorks = (byFullAuthor.get(sig.fullKey)?.size || 0) > 1;
    disambig.set(id, {
      addGiven: diffAuthorsSameSurname,
      addTitle: sameAuthorMultiWorks
    });
  }

  return { citeCounts, citedIds, disambig };
}

/** Introductory signals that begin a new sentence in multi-source footnotes per AGLC4 rr 1.1.3 & 1.2. */
const INTRO_SIGNAL_RE = /^(?:see(?:\s+(?:also|generally|especially|,\s*eg,?))?|cf|but\s+see|contra|compare)\b/i;

function capitalizeFirst(str) {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Format an entire document's footnotes & Section A–E bibliography.
 *
 * @param {Array<{ id?: string, items: Array<{ sourceId, pinpoint?, judge?, prefix?, suffix?, citing?: { sourceId, pinpoint?, judge? } }> }>} footnotes
 * @param {Array<Object>|Map<string, Object>} sources
 * @param {{ shortTitleOnlyWhenRepeated?: boolean }} options
 */
export function formatDocument(footnotes, sources, options = {}) {
  const sourceMap = sources instanceof Map
    ? sources
    : new Map((sources || []).map((s) => [s.id, s]));

  const { citeCounts, citedIds, disambig } = analyzeDocument(footnotes, sourceMap);
  const firstNoteOf = new Map(); // sourceId -> 1-based footnote number
  const renderedFootnotes = [];

  let prevSingleSourceId = null;
  let prevSinglePinpoint = '';

  for (let i = 0; i < footnotes.length; i++) {
    const noteNumber = i + 1;
    const fn = footnotes[i];
    const items = (fn.items || []).filter((it) => it && sourceMap.has(it.sourceId));

    // AGLC4 r 1.4.3 (Examples 24 & 44): Ibid is permitted for the first item when the
    // immediately preceding footnote contained a SINGLE source (no multi-source, no citing chain).
    const canUseIbidForFirst = items.length >= 1 && !items[0].citing && prevSingleSourceId !== null;
    const itemEntries = [];

    for (let j = 0; j < items.length; j++) {
      const it = items[j];
      const src = sourceMap.get(it.sourceId);
      const rawPrefix = cleanSpace(it.prefix);
      const startsNewSentence = j > 0 && Boolean(rawPrefix) && INTRO_SIGNAL_RE.test(rawPrefix);
      const prefix = startsNewSentence ? capitalizeFirst(rawPrefix) : rawPrefix;
      const suffix = cleanSpace(it.suffix);
      const legStatus = cleanSpace(it.legislativeStatus);
      const citeOpts = {
        pinpoint: it.pinpoint || it.locator || '',
        judge: it.judge || '',
        quoteClause: it.quoteClause || '',
        omitCaseName: Boolean(it.omitCaseName)
      };
      const curPin = formatPinpoint(citeOpts);

      let mainTokens;
      const isIntraNoteAt = j > 0 && (
        Boolean(it.intraNoteAt) ||
        (it.sourceId === items[j - 1].sourceId && !it.citing && !items[j - 1].citing)
      );
      const eligibleIbid = j === 0 && canUseIbidForFirst && it.sourceId === prevSingleSourceId;
      // AGLC4 r 1.4.3 (Example 80): if preceding footnote had a pinpoint, and this footnote refers
      // generally (no pinpoint), do NOT use Ibid -> fall back to r 1.4.1 (n X)!
      const blockedByGeneralRef = eligibleIbid && Boolean(prevSinglePinpoint) && !curPin;

      if (isIntraNoteAt) {
        // AGLC4 r 1.4.6: automatic subsequent reference within the same footnote ("at 580 [53]")
        const qToks = formatQuoteClauseTokens(citeOpts.quoteClause);
        mainTokens = joinGroups([
          plain('at'),
          curPin ? plain(curPin, 'pinpoint') : null,
          qToks.length ? qToks : null
        ], ' ');
      } else if (eligibleIbid && !blockedByGeneralRef) {
        // AGLC4 r 1.4.3 (Example 69): never repeat an identical pinpoint after Ibid!
        const ibidCite = (prevSinglePinpoint && curPin === prevSinglePinpoint)
          ? { pinpoint: '', judge: '', quoteClause: citeOpts.quoteClause }
          : citeOpts;
        mainTokens = formatIbidCore(ibidCite, { capitalize: !prefix });
      } else if (firstNoteOf.has(it.sourceId)) {
        mainTokens = formatSubsequentCore(
          src,
          firstNoteOf.get(it.sourceId),
          citeOpts,
          disambig.get(it.sourceId) || {}
        );
      } else {
        const repeated = (citeCounts.get(it.sourceId) || 0) > 1;
        const includeShortTitleDef = options.shortTitleOnlyWhenRepeated ? repeated : true;
        mainTokens = formatCore(src, { bib: false, cite: citeOpts, includeShortTitleDef });
        firstNoteOf.set(it.sourceId, noteNumber);
      }

      // AGLC4 r 3.8: Legislative version status ("as enacted", "as at 1 July 2018")
      if (legStatus) {
        mainTokens = flatten(mainTokens, ', ', plain(legStatus));
      }

      // Secondary referral / Case History (r 2.5) / Legislative History (r 3.8) chain
      if (it.citing && sourceMap.has(it.citing.sourceId)) {
        const cSrc = sourceMap.get(it.citing.sourceId);
        const relation = cleanSpace(it.citing.relation) || 'citing';
        const isCaseHistory = /^(?:affd|revd)$/i.test(relation);
        const autoOmitHistoryName = isCaseHistory &&
          it.citing.omitCaseName !== false &&
          sameOrReversedParties(src.fields?.caseName, cSrc.fields?.caseName);
        const cOpts = {
          pinpoint: it.citing.pinpoint || it.citing.locator || '',
          judge: it.citing.judge || '',
          quoteClause: it.citing.quoteClause || '',
          omitCaseName: Boolean(it.citing.omitCaseName) || autoOmitHistoryName
        };
        let citingTokens;
        if (firstNoteOf.has(cSrc.id)) {
          citingTokens = formatSubsequentCore(cSrc, firstNoteOf.get(cSrc.id), cOpts, disambig.get(cSrc.id) || {});
        } else {
          const repeated = (citeCounts.get(cSrc.id) || 0) > 1;
          const includeShortTitleDef = options.shortTitleOnlyWhenRepeated ? repeated : true;
          citingTokens = formatCore(cSrc, { bib: false, cite: cOpts, includeShortTitleDef });
          firstNoteOf.set(cSrc.id, noteNumber);
        }
        mainTokens = flatten(mainTokens, `, ${relation} `, citingTokens);
      }

      const prefixSep = (isIntraNoteAt && !startsNewSentence && !prefix.endsWith(':')) ? ': ' : ' ';
      const withAffixes = flatten(
        prefix ? [plain(prefix), prefixSep] : null,
        mainTokens,
        suffix ? [' ', plain(suffix)] : null
      );
      itemEntries.push({
        tokens: withAffixes,
        newSentence: startsNewSentence || (isIntraNoteAt && Boolean(prefix))
      });
    }

    // Join items: ". " before a new introductory signal (AGLC4 rr 1.1.3 & 1.2) or discursive intra-note repeat (r 1.4.6), otherwise "; "
    const combined = [];
    for (let j = 0; j < itemEntries.length; j++) {
      if (j > 0) {
        combined.push(itemEntries[j].newSentence ? '. ' : '; ');
      }
      combined.push(itemEntries[j].tokens);
    }
    const joined = ensureTerminalPeriod(flatten(combined));
    renderedFootnotes.push({
      id: fn.id || `fn-${noteNumber}`,
      noteNumber,
      tokens: joined,
      text: toPlainText(joined),
      html: toHtml(joined),
      wordHtml: toWordHtml(joined)
    });

    // Update previous-footnote state for next footnote's Ibid eligibility
    // (AGLC4 r 1.4.3: allowed if the preceding footnote referred to a single unique source)
    const allSameSource = items.length >= 1 &&
      items.every((it) => !it.citing && it.sourceId === items[0].sourceId);
    if (allSameSource) {
      prevSingleSourceId = items[0].sourceId;
      prevSinglePinpoint = items.length === 1
        ? formatPinpoint({ pinpoint: items[0].pinpoint || items[0].locator || '', judge: items[0].judge || '' })
        : '__multi__';
    } else {
      prevSingleSourceId = null;
      prevSinglePinpoint = '';
    }
  }

  // Build Section A–E bibliography for all cited sources
  const bibliography = buildBibliography(citedIds.map((id) => sourceMap.get(id)));

  return { footnotes: renderedFootnotes, bibliography };
}

/**
 * Build an AGLC4 r 1.13 Bibliography grouped into Sections A–E, sorted alphabetically within each section.
 */
export function buildBibliography(sources) {
  const buckets = BIBLIOGRAPHY_SECTIONS.map((s) => ({
    code: s.code,
    title: s.title,
    heading: `${s.code} ${s.title}`,
    entries: []
  }));

  const seen = new Set();
  for (const src of sources || []) {
    if (!src || seen.has(src.id)) continue;
    seen.add(src.id);
    const schema = TYPE_BY_ID[src.type];
    const secIdx = schema ? schema.bibSection : 4;
    const tokens = stripTerminalPeriod(formatCore(src, { bib: true }));
    const text = toPlainText(tokens);
    buckets[secIdx].entries.push({
      sourceId: src.id,
      type: src.type,
      tokens,
      text,
      html: toHtml(tokens),
      wordHtml: toWordHtml(tokens),
      _sort: bibSortKey(src, text)
    });
  }

  for (const b of buckets) {
    b.entries.sort((a, b2) => a._sort.localeCompare(b2._sort, 'en-AU'));
    for (const e of b.entries) delete e._sort;
  }

  // AGLC4 r 1.13 (p 35): omit empty sections with sequential renumbering (e.g. A, B, C, D Other when no Treaties)
  const nonEmpty = buckets
    .filter((b) => b.entries.length > 0)
    .map((b, idx) => {
      const code = String.fromCharCode(65 + idx); // 'A', 'B', 'C', 'D', 'E'
      return {
        ...b,
        canonicalCode: b.code,
        code,
        heading: `${code} ${b.title}`
      };
    });
  const plainText = nonEmpty
    .map((b) => `${b.heading}\n${b.entries.map((e) => e.text).join('\n')}`)
    .join('\n\n');

  const html = nonEmpty
    .map((b) => `<h3>${b.heading}</h3>\n${b.entries.map((e) => `<p>${e.html}</p>`).join('\n')}`)
    .join('\n');

  const wordHtml = nonEmpty
    .map(
      (b) =>
        `<p style="font-weight:bold;margin-top:12pt;margin-bottom:4pt"><i>${b.code} ${b.title}</i></p>` +
        b.entries
          .map((e) => `<p style="margin-left:24pt;text-indent:-24pt;margin-bottom:4pt">${e.wordHtml}</p>`)
          .join('')
    )
    .join('');

  return { sections: nonEmpty, allSections: buckets, text: plainText, html, wordHtml };
}
