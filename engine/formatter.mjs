/**
 * LexCite Pure Deterministic AGLC4 Formatter
 *
 * Pure functions taking a typed source record -> Rich-Text AST Token[].
 * Every AGLC4 punctuation, italicisation, bracket, date, edition, author,
 * pinpoint, short-title, and bibliography rule is explicitly encoded here.
 */

import {
  plain, italic, flatten, joinGroups, wrap, singleQuote,
  ensureTerminalPeriod, stripTerminalPeriod, toPlainText, toHtml, toAnnotatedHtml, toWordHtml
} from './tokens.mjs';
import {
  cleanSpace, formatAuthors, editorSuffix, formatDateFull, formatYear,
  formatYearSpan, formatEditionTokens, normalizeCaseName, normalizeJurisdiction,
  formatPinpoint, sortKey, normalizeCreator, formatOrdinalsTokens, parseInlineRichTokens,
  formatDictionaryPinpointTokens, cleanJournalTitle, cleanPublisher, cleanCorporateBody
} from './rules.mjs';
import { TYPE_BY_ID } from './schema.mjs';
import { formatIntlCore } from './formatter-intl.mjs';
import { formatForeignCore } from './formatter-foreign.mjs';

function creatorsByRole(source, role) {
  return (source.creators || []).filter((c) => (c.role || 'author') === role);
}

/** Whether a source's short title is italicised (matches title styling per AGLC4 r 1.4.4). */
function isShortTitleItalic(source) {
  const t = source.type;
  if (t === 'un-document') {
    // AGLC4 r 9.5 (Ex 45 & 48, p 157): UN document & resolution short titles are ALWAYS italicised!
    return true;
  }
  return [
    'case-reported-round', 'case-reported-square', 'case-mnc', 'case-unreported', 'case-proceeding',
    'case-admin', 'case-arbitral', 'court-order', 'transcript', 'transcript-hca', 'case-submission',
    'act', 'delegated-legislation', 'constitution', 'non-gov-rules', 'order-ruling', 'practice-direction',
    'book', 'book-edited', 'audiobook', 'report', 'dictionary', 'encyclopedia', 'looseleaf',
    'ip-material', 'constitutive-doc', 'film', 'tv-series', 'podcast',
    'treaty', 'mou', 'un-charter', 'un-committee-decision', 'icj-statute', 'icj-case', 'icj-unreported',
    'intl-arbitral-reported', 'intl-arbitral-unreported', 'icc-rules', 'icc-case', 'icc-case-reported',
    'wto-doc', 'wto-panel', 'eu-oj', 'eu-court', 'echr-case', 'echr-commission', 'supranational-case',
    'ca-statute', 'ca-constitution', 'ca-reg', 'cn-law', 'cn-constitution', 'cn-book',
    'fr-case', 'fr-law', 'fr-code', 'fr-constitution',
    'de-case', 'de-law', 'de-code', 'de-constitution',
    'hk-legislation', 'hk-constitution', 'my-legislation', 'my-constitution',
    'nz-maori-court', 'nz-waitangi', 'nz-statute', 'nz-reg',
    'sg-legislation', 'sg-constitution', 'za-legislation', 'za-trc',
    'uk-nominate', 'uk-scottish', 'uk-act', 'uk-si', 'uk-command', 'uk-paper',
    'us-case', 'us-case-unreported', 'us-statute', 'us-session-law', 'us-constitution', 'us-reg', 'us-restatement',
    'foreign-case', 'foreign-legislation'
  ].includes(t);
}

/**
 * Format AGLC4 r 1.5.7 quotation parenthetical clauses (e.g. "(emphasis added)", "(citations omitted)").
 * Multiple clauses appear in separate sets of parentheses immediately following the pinpoint/judge!
 */
export function formatQuoteClauseTokens(raw) {
  if (!raw) return [];
  const list = Array.isArray(raw) ? raw : [raw];
  const parts = [];
  for (const item of list) {
    const s = cleanSpace(item);
    if (!s) continue;
    // If user passed "(emphasis added) (citations omitted)", keep intact; else wrap in ()
    if (s.startsWith('(') && s.endsWith(')')) {
      parts.push(plain(s, 'quoteClause'));
    } else {
      parts.push(wrap(plain(s, 'quoteClause'), '(', ')'));
    }
  }
  return joinGroups(parts, ' ');
}

/** Render short title definition tag on first reference: (‘Short Title’) or (‘*Short Title*’). */
function shortTitleDefTokens(source) {
  const st = cleanSpace(source.fields?.shortTitle);
  if (!st) return [];
  const inner = isShortTitleItalic(source)
    ? (source.type === 'un-document' ? formatOrdinalsTokens(st, 'shortTitle', { italic: true }) : italic(st, 'shortTitle'))
    : plain(st, 'shortTitle');
  return wrap(singleQuote(inner), '(', ')');
}

/** Append pinpoint to citation tokens using AGLC4 comma vs space rule. */
function appendPinpoint(baseTokens, pinStr, commaBefore) {
  if (!pinStr) return baseTokens;
  return flatten(baseTokens, commaBefore ? ', ' : ' ', plain(pinStr, 'pinpoint'));
}

/** Format URL wrapped in angle brackets per AGLC4 r 4.4 & optional archived permalink per r 4.5. */
function urlTokens(url, archivedAt = '') {
  const u = cleanSpace(url).replace(/^<|>$/g, '');
  const arch = cleanSpace(archivedAt).replace(/^<|>$/g, '');
  if (!u && !arch) return [];
  if (!u && arch) {
    return flatten(', archived at <', plain(arch, 'archivedAt'), '>');
  }
  const base = flatten('<', plain(u, 'url'), '>');
  if (!arch) return base;
  return flatten(base, ', archived at <', plain(arch, 'archivedAt'), '>');
}

/** Format volume & issue tokens per AGLC4 r 5.4 (space before non-numeric issue like 'January'/'Winter'). */
function formatVolIssue(vol, iss) {
  const cleanIss = iss ? iss.replace(/(\d)\s*-\s*(\d)/g, '$1\u2013$2') : '';
  const isNonNumericIss = Boolean(cleanIss) && /[A-Za-z]/.test(cleanIss);
  if (vol) {
    if (!cleanIss) return [plain(vol, 'volume')];
    return isNonNumericIss
      ? flatten(plain(vol, 'volume'), ' ', wrap(plain(cleanIss, 'issue'), '(', ')'))
      : flatten(plain(vol, 'volume'), wrap(plain(cleanIss, 'issue'), '(', ')'));
  }
  return cleanIss ? wrap(plain(cleanIss, 'issue'), '(', ')') : [];
}

/**
 * Core formatter for a single source in either `footnote` or `bib` mode.
 * Returns raw AST Token[] WITHOUT terminal full stop.
 */
export function formatCore(source, { bib = false, cite = {}, includeShortTitleDef = true } = {}) {
  const f = source.fields || {};
  const pin = bib ? '' : formatPinpoint(cite);
  const quoteClause = bib ? [] : formatQuoteClauseTokens(cite.quoteClause);
  const schema = TYPE_BY_ID[source.type];
  const shortDef = (!bib && includeShortTitleDef) ? shortTitleDefTokens(source) : [];

  const withEnd = (coreTokens, { comma = schema?.commaBeforePinpoint, pinHandled = false, afterPin = [], shortHandled = false, quoteHandled = false } = {}) => {
    let out = flatten(coreTokens);
    if (!pinHandled && pin) {
      out = appendPinpoint(out, pin, Boolean(comma));
    }
    // AGLC4 r 1.5.7: parenthetical quotation clauses immediately follow pinpoint/judge, BEFORE (Court) and ('Short Title')!
    if (!quoteHandled && quoteClause.length) {
      out = joinGroups([out, quoteClause], ' ');
    }
    if (afterPin.length) {
      const startsComma = afterPin[0]?.text?.startsWith(',');
      out = startsComma ? flatten(out, afterPin) : joinGroups([out, afterPin], ' ');
    }
    if (!shortHandled && shortDef.length) {
      out = joinGroups([out, shortDef], ' ');
    }
    return out;
  };

  switch (source.type) {
    /* -------------------- CASES -------------------- */
    case 'case-reported-round': {
      const name = cite.omitCaseName ? '' : normalizeCaseName(f.caseName);
      const yr = formatYear(f.year);
      const tokens = joinGroups([
        name ? italic(name, 'caseName') : null,
        yr ? wrap(plain(yr, 'year'), '(', ')') : null,
        f.volume ? plain(cleanSpace(f.volume), 'volume') : null,
        f.reporter ? formatOrdinalsTokens(f.reporter, 'reporter') : null,
        f.firstPage ? plain(cleanSpace(f.firstPage), 'firstPage') : null
      ], ' ');
      const courtAfter = f.courtNote ? wrap(plain(cleanSpace(f.courtNote), 'courtNote'), '(', ')') : [];
      return withEnd(tokens, { comma: true, afterPin: courtAfter });
    }

    case 'case-reported-square': {
      const name = cite.omitCaseName ? '' : normalizeCaseName(f.caseName);
      const yr = formatYear(f.year);
      const tokens = joinGroups([
        name ? italic(name, 'caseName') : null,
        yr ? wrap(plain(yr, 'year'), '[', ']') : null,
        f.volume ? plain(cleanSpace(f.volume), 'volume') : null,
        f.reporter ? formatOrdinalsTokens(f.reporter, 'reporter') : null,
        f.firstPage ? plain(cleanSpace(f.firstPage), 'firstPage') : null
      ], ' ');
      const courtAfter = f.courtNote ? wrap(plain(cleanSpace(f.courtNote), 'courtNote'), '(', ')') : [];
      return withEnd(tokens, { comma: true, afterPin: courtAfter });
    }

    case 'case-mnc': {
      const name = cite.omitCaseName ? '' : normalizeCaseName(f.caseName);
      const yr = formatYear(f.year);
      const tokens = joinGroups([
        name ? italic(name, 'caseName') : null,
        yr ? wrap(plain(yr, 'year'), '[', ']') : null,
        f.court ? plain(cleanSpace(f.court), 'court') : null,
        f.judgmentNumber ? plain(cleanSpace(f.judgmentNumber), 'judgmentNumber') : null,
        f.division ? wrap(plain(cleanSpace(f.division), 'division'), '(', ')') : null
      ], ' ');
      return withEnd(tokens, { comma: true });
    }

    case 'case-unreported': {
      const name = cite.omitCaseName ? '' : normalizeCaseName(f.caseName);
      const dt = formatDateFull(f.date);
      const bracket = wrap(joinGroups([
        f.unreportedPrefix ? plain('Unreported', 'unreportedPrefix') : null,
        f.court ? plain(cleanSpace(f.court), 'court') : null,
        f.judges ? plain(cleanSpace(f.judges), 'judges') : null,
        dt ? plain(dt, 'date') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([name ? italic(name, 'caseName') : null, bracket], ' '), { comma: false });
    }

    case 'case-proceeding': {
      const name = cite.omitCaseName ? '' : normalizeCaseName(f.caseName);
      const dt = formatDateFull(f.dateCommenced);
      const bracket = wrap(joinGroups([
        f.court ? plain(cleanSpace(f.court), 'court') : null,
        f.proceedingNumber ? plain(cleanSpace(f.proceedingNumber), 'proceedingNumber') : null,
        dt ? flatten('commenced ', plain(dt, 'dateCommenced')) : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([name ? italic(name, 'caseName') : null, bracket], ' '), { comma: false });
    }

    case 'court-order': {
      const name = cite.omitCaseName ? '' : normalizeCaseName(f.caseName);
      const dt = formatDateFull(f.date);
      const head = joinGroups([
        f.judicialOfficer ? flatten('Order of ', plain(cleanSpace(f.judicialOfficer), 'judicialOfficer'), name ? ' in' : '') : null,
        name ? italic(name, 'caseName') : null
      ], ' ');
      const bracket = wrap(joinGroups([
        f.court ? plain(cleanSpace(f.court), 'court') : null,
        f.proceedingNumber ? plain(cleanSpace(f.proceedingNumber), 'proceedingNumber') : null,
        dt ? plain(dt, 'date') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([head, bracket], ' '), { comma: false });
    }

    case 'case-admin': {
      // AGLC4 r 2.6.1: keep 'and' where used in administrative decision titles
      const name = cite.omitCaseName ? '' : cleanSpace(f.caseName);
      const yr = formatYear(f.year);
      const sq = Boolean(f.squareYear) || !cleanSpace(f.volume);
      const tokens = joinGroups([
        name ? italic(name, 'caseName') : null,
        yr ? wrap(plain(yr, 'year'), sq ? '[' : '(', sq ? ']' : ')') : null,
        f.volume ? plain(cleanSpace(f.volume), 'volume') : null,
        f.reporterOrCourt ? plain(cleanSpace(f.reporterOrCourt), 'reporterOrCourt') : null,
        f.pageOrNumber ? plain(cleanSpace(f.pageOrNumber), 'pageOrNumber') : null
      ], ' ');
      return withEnd(tokens, { comma: true });
    }

    case 'case-arbitral': {
      // AGLC4 r 2.6.2
      const name = cite.omitCaseName ? '' : normalizeCaseName(f.caseName);
      const dt = formatDateFull(f.date);
      const inner = joinGroups([
        f.awardDescription ? plain(cleanSpace(f.awardDescription), 'awardDescription') : null,
        f.forum ? plain(cleanSpace(f.forum), 'forum') : null,
        f.caseNumber ? plain(cleanSpace(f.caseNumber), 'caseNumber') : null,
        dt ? plain(dt, 'date') : null
      ], ', ');
      const base = name ? joinGroups([italic(name, 'caseName'), wrap(inner, '(', ')')], ' ') : inner;
      const rep = cleanSpace(f.reportedIn);
      const full = rep ? flatten(base, ' reported in ', plain(rep, 'reportedIn')) : base;
      return withEnd(full, { comma: Boolean(rep || !name) });
    }

    case 'transcript': {
      const name = normalizeCaseName(f.caseName);
      const dt = formatDateFull(f.date);
      const head = joinGroups([
        plain('Transcript of Proceedings'),
        name ? italic(name, 'caseName') : null
      ], ', ');
      const bracket = wrap(joinGroups([
        f.court ? plain(cleanSpace(f.court), 'court') : null,
        f.proceedingNumber ? plain(cleanSpace(f.proceedingNumber), 'proceedingNumber') : null,
        f.judicialOfficer ? plain(cleanSpace(f.judicialOfficer), 'judicialOfficer') : null,
        dt ? plain(dt, 'date') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([head, bracket], ' '), { comma: false });
    }

    case 'transcript-hca': {
      const name = normalizeCaseName(f.caseName);
      const yr = formatYear(f.year);
      const head = joinGroups([
        plain('Transcript of Proceedings'),
        name ? italic(name, 'caseName') : null
      ], ', ');
      const trans = joinGroups([
        yr ? wrap(plain(yr, 'year'), '[', ']') : null,
        f.transNumber ? flatten('HCATrans ', plain(cleanSpace(f.transNumber), 'transNumber')) : null
      ], ' ');
      return withEnd(joinGroups([head, trans], ' '), { comma: true });
    }

    case 'case-submission': {
      const name = normalizeCaseName(f.caseName);
      const dt = formatDateFull(f.date);
      const head = joinGroups([
        f.party ? plain(cleanSpace(f.party), 'party') : null,
        f.submissionTitle ? singleQuote(plain(cleanSpace(f.submissionTitle), 'submissionTitle')) : null,
        name ? flatten('Submission in ', italic(name, 'caseName')) : null,
        f.proceedingNumber ? plain(cleanSpace(f.proceedingNumber), 'proceedingNumber') : null,
        dt ? plain(dt, 'date') : null
      ], ', ');
      return withEnd(head, { comma: true });
    }

    /* -------------------- LEGISLATION -------------------- */
    case 'act':
    case 'delegated-legislation': {
      const title = cleanSpace(f.title);
      const yr = formatYear(f.year);
      const jur = normalizeJurisdiction(f.jurisdiction);
      const titleAndYear = joinGroups([
        title ? italic(title, 'title') : null,
        yr ? italic(yr, 'year') : null
      ], italic(' '));
      const base = joinGroups([
        titleAndYear,
        jur ? wrap(plain(jur, 'jurisdiction'), '(', ')') : null
      ], ' ');
      // AGLC4 r 3.1.7: Individual part with own short title (e.g. Competition and Consumer Act 2010 (Cth) sch 2 ('Australian Consumer Law'))
      const partPin = cleanSpace(f.partPinpoint);
      if (!bib && partPin) {
        const withPart = joinGroups([base, plain(partPin, 'partPinpoint'), shortDef.length ? shortDef : null], ' ');
        return withEnd(withPart, { comma: false, shortHandled: true });
      }
      return withEnd(base, { comma: false });
    }

    case 'bill': {
      const title = cleanSpace(f.title);
      const yr = formatYear(f.year);
      const jur = normalizeJurisdiction(f.jurisdiction);
      const tokens = joinGroups([
        title ? plain(title, 'title') : null,
        yr ? plain(yr, 'year') : null,
        jur ? wrap(plain(jur, 'jurisdiction'), '(', ')') : null
      ], ' ');
      return withEnd(tokens, { comma: false });
    }

    case 'constitution': {
      const title = cleanSpace(f.title) || 'Australian Constitution';
      return withEnd([italic(title, 'title')], { comma: false });
    }

    case 'explanatory-memorandum': {
      const dt = cleanSpace(f.docType) || 'Explanatory Memorandum';
      const bill = cleanSpace(f.billTitle);
      const yr = formatYear(f.year);
      const jur = normalizeJurisdiction(f.jurisdiction);
      const billPart = joinGroups([
        bill ? plain(bill, 'billTitle') : null,
        yr ? plain(yr, 'year') : null,
        jur ? wrap(plain(jur, 'jurisdiction'), '(', ')') : null
      ], ' ');
      return withEnd(joinGroups([plain(dt, 'docType'), billPart], ', '), { comma: false });
    }

    case 'gazette': {
      // AGLC4 r 3.9.1 (pp 79):
      //  - Bare gazette: Jurisdiction, *Gazette Title*, No Number, Full Date, Pinpoint.
      //  - Gazette notice: [Author, ]‘Title of Notice’ in Jurisdiction, *Gazette Title*, No Number, Full Date, Starting Page, Pinpoint.
      const dt = formatDateFull(f.date);
      const gazBody = joinGroups([
        f.jurisdiction ? plain(cleanSpace(f.jurisdiction), 'jurisdiction') : null,
        f.gazetteTitle ? italic(cleanSpace(f.gazetteTitle), 'gazetteTitle') : null,
        f.number ? plain(cleanSpace(f.number), 'number') : null,
        dt ? plain(dt, 'date') : null,
        f.firstPage ? plain(cleanSpace(f.firstPage), 'firstPage') : null
      ], ', ');
      if (cleanSpace(f.noticeTitle)) {
        const noticeHead = joinGroups([
          f.author ? plain(cleanSpace(f.author), 'author') : null,
          singleQuote(parseInlineRichTokens(f.noticeTitle, { baseItalic: false, fieldName: 'noticeTitle', insideSingleQuotes: true }))
        ], ', ');
        const full = flatten(noticeHead, ' in ', gazBody);
        return withEnd(full, { comma: true });
      }
      const tokens = joinGroups([
        f.author ? plain(cleanSpace(f.author), 'author') : null,
        gazBody
      ], ', ');
      return withEnd(tokens, { comma: true });
    }

    case 'order-ruling': {
      const dt = formatDateFull(f.date);
      const head = joinGroups([
        f.authority ? plain(cleanSpace(f.authority), 'authority') : null,
        f.title ? italic(cleanSpace(f.title), 'title') : null
      ], ', ');
      const bracket = wrap(joinGroups([
        f.docNumber ? plain(cleanSpace(f.docNumber), 'docNumber') : null,
        dt ? plain(dt, 'date') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([head, bracket], ' '), { comma: false });
    }

    case 'non-gov-rules': {
      const head = joinGroups([
        f.body ? plain(cleanCorporateBody(f.body), 'body') : null,
        f.title ? italic(cleanSpace(f.title), 'title') : null
      ], ', ');
      const dt = !bib && f.asAtDate ? wrap(flatten('at ', plain(formatDateFull(f.asAtDate), 'asAtDate')), '(', ')') : [];
      return withEnd(joinGroups([head, dt], ' '), { comma: false });
    }

    case 'practice-direction': {
      // AGLC4 r 3.9.4 (p 81): BOTH reported & unreported include Court and italicise Number: Title!
      const numTitle = joinGroups([
        f.number ? italic(cleanSpace(f.number), 'number') : null,
        f.title ? italic(cleanSpace(f.title), 'title') : null
      ], italic(': '));
      const courtAndTitle = joinGroups([
        f.court ? plain(cleanSpace(f.court), 'court') : null,
        numTitle
      ], ', ');
      if (cleanSpace(f.reportCitation)) {
        const head = joinGroups([
          courtAndTitle,
          plain(cleanSpace(f.reportCitation), 'reportCitation')
        ], ' ');
        return withEnd(head, { comma: true });
      }
      const dt = formatDateFull(f.date);
      const tokens = joinGroups([
        courtAndTitle,
        dt ? plain(dt, 'date') : null
      ], ', ');
      return withEnd(tokens, { comma: true });
    }

    /* -------------------- JOURNAL ARTICLES & BOOKS -------------------- */
    case 'journal-article': {
      const authors = formatAuthors(creatorsByRole(source, 'author'), { bib });
      const titleCore = f.title
        ? singleQuote(parseInlineRichTokens(f.title, { baseItalic: false, fieldName: 'title', insideSingleQuotes: true }))
        : [];
      const titleEng = cleanSpace(f.titleEnglish) ? wrap(plain(cleanSpace(f.titleEnglish), 'titleEnglish'), '[', ']') : [];
      const titleWithPart = joinGroups([
        titleCore,
        titleEng,
        f.part ? wrap(plain(cleanSpace(f.part), 'part'), '(', ')') : null
      ], ' ');
      const head = joinGroups([authors ? plain(authors, 'creators') : null, titleWithPart], ', ');

      const yr = formatYear(f.year);
      const vol = cleanSpace(f.volume);
      const iss = cleanSpace(f.issue);
      const yearBracket = yr ? (vol ? wrap(plain(yr, 'year'), '(', ')') : wrap(plain(yr, 'year'), '[', ']')) : [];
      const volIss = formatVolIssue(vol, iss);
      const journalName = cleanJournalTitle(f.journal);

      const pubPart = joinGroups([
        yearBracket,
        volIss,
        journalName ? italic(journalName, 'journal') : null,
        f.firstPage ? plain(cleanSpace(f.firstPage), 'firstPage') : null,
        f.status ? wrap(plain(cleanSpace(f.status), 'status'), '(', ')') : null
      ], ' ');

      const full = joinGroups([head, pubPart], ' ');
      return withEnd(full, { comma: Boolean(f.firstPage) });
    }

    case 'journal-symposium': {
      const head = joinGroups([
        plain('Symposium'),
        f.title ? singleQuote(parseInlineRichTokens(f.title, { baseItalic: false, fieldName: 'title', insideSingleQuotes: true })) : null
      ], ', ');
      const yr = formatYear(f.year);
      const vol = cleanSpace(f.volume);
      const iss = cleanSpace(f.issue);
      const yearBracket = yr ? (vol ? wrap(plain(yr, 'year'), '(', ')') : wrap(plain(yr, 'year'), '[', ']')) : [];
      const volIss = formatVolIssue(vol, iss);
      const journalName = cleanJournalTitle(f.journal);
      const pubPart = joinGroups([
        yearBracket,
        volIss,
        journalName ? italic(journalName, 'journal') : null,
        f.firstPage ? plain(cleanSpace(f.firstPage), 'firstPage') : null
      ], ' ');
      return withEnd(joinGroups([head, pubPart], ' '), { comma: Boolean(f.firstPage) });
    }

    case 'journal-online': {
      const authors = formatAuthors(creatorsByRole(source, 'author'), { bib });
      const head = joinGroups([
        authors ? plain(authors, 'creators') : null,
        f.title ? singleQuote(parseInlineRichTokens(f.title, { baseItalic: false, fieldName: 'title', insideSingleQuotes: true })) : null
      ], ', ');
      const yr = formatYear(f.year);
      const vol = cleanSpace(f.volume);
      const iss = cleanSpace(f.issue);
      const yearBracket = yr ? (vol ? wrap(plain(yr, 'year'), '(', ')') : wrap(plain(yr, 'year'), '[', ']')) : [];
      const volIss = formatVolIssue(vol, iss);
      const artNum = cleanSpace(f.articleNumber);
      // In bibliography, drop range suffix on e-journal article numbers like "1:1-18" -> "1"
      const artShown = bib ? artNum.replace(/:\d+[\u2013-]\d+$/, '') : artNum;
      const journalName = cleanJournalTitle(f.journal);
      const pubPart = joinGroups([
        yearBracket,
        volIss,
        journalName ? italic(journalName, 'journal') : null,
        artShown ? plain(artShown, 'articleNumber') : null
      ], ' ');
      const full = joinGroups([head, pubPart], ' ');
      return withEnd(full, { comma: Boolean(artShown), afterPin: urlTokens(f.url, f.archivedAt) });
    }

    case 'book': {
      const authorCreators = creatorsByRole(source, 'author');
      const authors = formatAuthors(authorCreators, { bib });
      const editors = formatAuthors(creatorsByRole(source, 'editor'), { bib: false });
      const translators = formatAuthors(creatorsByRole(source, 'translator'), { bib: false });
      const titleTokens = joinGroups([
        f.title ? parseInlineRichTokens(f.title, { baseItalic: true, fieldName: 'title' }) : null,
        cleanSpace(f.titleEnglish) ? wrap(plain(cleanSpace(f.titleEnglish), 'titleEnglish'), '[', ']') : null
      ], ' ');
      const head = joinGroups([
        authors ? plain(authors, 'creators') : null,
        titleTokens,
        editors ? flatten('ed ', plain(editors, 'editors')) : null,
        translators ? flatten('tr ', plain(translators, 'translators')) : null
      ], ', ');
      const yrSpan = formatYearSpan(f.year, f.endYear);
      // AGLC4 r 6.3.1 (Ex 8 & 12, p 100): clean publisher & omit if identical to corporate author
      const cleanedPub = cleanPublisher(f.publisher);
      const singleAuthName = authorCreators.length === 1 ? cleanSpace(formatAuthors(authorCreators, { bib: false })) : '';
      const pubShown = (cleanedPub && singleAuthName && cleanedPub.toLowerCase() === cleanCorporateBody(singleAuthName).toLowerCase())
        ? ''
        : cleanedPub;
      const pubBracket = wrap(joinGroups([
        pubShown ? plain(pubShown, 'publisher') : null,
        f.edition ? formatEditionTokens(f.edition) : null,
        yrSpan ? plain(yrSpan, 'year') : null
      ], ', '), '(', ')');
      const rawVol = cleanSpace(f.volume);
      const volPart = rawVol
        ? (/^(?:vol|bk|pt)\b/i.test(rawVol) ? [plain(rawVol, 'volume')] : flatten('vol ', plain(rawVol, 'volume')))
        : [];
      const full = joinGroups([head, pubBracket, volPart], ' ');
      // AGLC4 r 6.7 Ex 39: [trans of: *Original Title* (Original Year)] after pinpoint
      const transOf = cleanSpace(f.originalTitle)
        ? wrap(
          flatten(
            'trans of: ',
            parseInlineRichTokens(f.originalTitle, { baseItalic: true, fieldName: 'originalTitle' }),
            cleanSpace(f.originalYear) ? [' ', wrap(plain(formatYear(f.originalYear), 'originalYear'), '(', ')')] : null
          ),
          '[', ']'
        )
        : [];
      return withEnd(full, { comma: Boolean(rawVol), afterPin: transOf });
    }

    case 'book-edited': {
      const edsList = creatorsByRole(source, 'editor');
      const eds = formatAuthors(edsList, { bib });
      const edTag = eds ? flatten(plain(eds, 'creators'), editorSuffix(edsList)) : [];
      const head = joinGroups([
        edTag,
        f.title ? parseInlineRichTokens(f.title, { baseItalic: true, fieldName: 'title' }) : null
      ], ', ');
      const yr = formatYear(f.year);
      const pubShown = cleanPublisher(f.publisher);
      const pubBracket = wrap(joinGroups([
        pubShown ? plain(pubShown, 'publisher') : null,
        f.edition ? formatEditionTokens(f.edition) : null,
        yr ? plain(yr, 'year') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([head, pubBracket], ' '), { comma: false });
    }

    case 'book-chapter': {
      const authors = formatAuthors(creatorsByRole(source, 'author'), { bib });
      const bookAuthors = formatAuthors(creatorsByRole(source, 'bookAuthor'), { bib: false });
      const edsList = creatorsByRole(source, 'editor');
      const eds = formatAuthors(edsList, { bib: false });
      const translators = formatAuthors(creatorsByRole(source, 'translator'), { bib: false });
      const bookTranslators = formatAuthors(creatorsByRole(source, 'bookTranslator'), { bib: false });
      const head = joinGroups([
        authors ? plain(authors, 'creators') : null,
        f.title ? singleQuote(parseInlineRichTokens(f.title, { baseItalic: false, fieldName: 'title', insideSingleQuotes: true })) : null,
        translators ? flatten('tr ', plain(translators, 'translators')) : null
      ], ', ');
      const bookTitleTok = f.bookTitle ? parseInlineRichTokens(f.bookTitle, { baseItalic: true, fieldName: 'bookTitle' }) : null;
      let inBook;
      if (bookAuthors) {
        // AGLC4 r 6.6.2 / r 6.7 Ex 38: in BookAuthor, *Book Title*, ed Editor[, tr BookTranslator]
        inBook = flatten(
          'in ',
          joinGroups([
            plain(bookAuthors, 'bookAuthors'),
            bookTitleTok,
            eds ? flatten('ed ', plain(eds, 'editors')) : null,
            bookTranslators ? flatten('tr ', plain(bookTranslators, 'bookTranslators')) : null
          ], ', ')
        );
      } else {
        inBook = flatten(
          'in ',
          joinGroups([
            eds ? flatten(plain(eds, 'editors'), editorSuffix(edsList)) : null,
            bookTitleTok,
            bookTranslators ? flatten('tr ', plain(bookTranslators, 'bookTranslators')) : null
          ], ', ')
        );
      }
      const yr = formatYear(f.year);
      const pubShown = cleanPublisher(f.publisher);
      const pubBracket = wrap(joinGroups([
        pubShown ? plain(pubShown, 'publisher') : null,
        f.edition ? formatEditionTokens(f.edition) : null,
        yr ? plain(yr, 'year') : null
      ], ', '), '(', ')');
      const rawVol = cleanSpace(f.volume);
      const volPart = rawVol
        ? (/^(?:vol|bk|pt)\b/i.test(rawVol) ? [plain(rawVol, 'volume')] : flatten('vol ', plain(rawVol, 'volume')))
        : [];
      const volAndPage = joinGroups([
        volPart,
        f.firstPage ? plain(cleanSpace(f.firstPage), 'firstPage') : null
      ], rawVol && f.firstPage ? ', ' : ' ');
      const full = joinGroups([head, inBook, pubBracket, volAndPage], ' ');
      return withEnd(full, { comma: Boolean(f.firstPage || rawVol) });
    }

    case 'audiobook': {
      const authors = formatAuthors(creatorsByRole(source, 'author'), { bib });
      const head = joinGroups([
        authors ? plain(authors, 'creators') : null,
        f.title ? italic(cleanSpace(f.title), 'title') : null
      ], ', ');
      const yr = formatYear(f.year);
      const pubBracket = wrap(joinGroups([
        plain('Audiobook'),
        f.publisher ? plain(cleanSpace(f.publisher), 'publisher') : null,
        yr ? plain(yr, 'year') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([head, pubBracket], ' '), { comma: false });
    }

    /* -------------------- REPORTS, PAPERS & PARLIAMENTARY -------------------- */
    case 'report': {
      const authors = formatAuthors(creatorsByRole(source, 'author'), { bib });
      const head = joinGroups([
        authors ? plain(authors, 'creators') : null,
        f.title ? parseInlineRichTokens(f.title, { baseItalic: true, fieldName: 'title' }) : null
      ], ', ');
      const typeNum = joinGroups([
        f.reportType ? plain(cleanSpace(f.reportType), 'reportType') : null,
        f.reportNumber ? flatten('No ', plain(cleanSpace(f.reportNumber), 'reportNumber')) : null
      ], ' ');
      const dt = formatDateFull(f.date);
      const bracket = wrap(joinGroups([typeNum, dt ? plain(dt, 'date') : null], ', '), '(', ')');
      const rawVol = cleanSpace(f.volume);
      const volPart = rawVol
        ? (/^(?:vol|bk|pt)\b/i.test(rawVol) ? [plain(rawVol, 'volume')] : flatten('vol ', plain(rawVol, 'volume')))
        : [];
      return withEnd(joinGroups([head, bracket, volPart], ' '), {
        comma: Boolean(rawVol),
        afterPin: bib ? [] : urlTokens(f.url, f.archivedAt)
      });
    }

    case 'working-paper': {
      const authors = formatAuthors(creatorsByRole(source, 'author'), { bib });
      const head = joinGroups([
        authors ? plain(authors, 'creators') : null,
        f.title ? singleQuote(parseInlineRichTokens(f.title, { baseItalic: false, fieldName: 'title', insideSingleQuotes: true })) : null
      ], ', ');
      const seriesNum = joinGroups([
        f.series ? plain(cleanSpace(f.series), 'series') : null,
        f.number ? flatten('No ', plain(cleanSpace(f.number), 'number')) : null
      ], ' ');
      const dt = formatDateFull(f.date);
      const bracket = wrap(joinGroups([
        seriesNum,
        f.institution ? plain(cleanSpace(f.institution), 'institution') : null,
        dt ? plain(dt, 'date') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([head, bracket], ' '), { comma: false, afterPin: bib ? [] : urlTokens(f.url, f.archivedAt) });
    }

    case 'conference-paper': {
      const authors = formatAuthors(creatorsByRole(source, 'author'), { bib });
      const head = joinGroups([
        authors ? plain(authors, 'creators') : null,
        f.title ? singleQuote(parseInlineRichTokens(f.title, { baseItalic: false, fieldName: 'title', insideSingleQuotes: true })) : null
      ], ', ');
      const dt = formatDateFull(f.date);
      const paperType = cleanSpace(f.paperType) || 'Conference Paper';
      const bracket = wrap(joinGroups([
        plain(paperType, 'paperType'),
        f.conference ? plain(cleanSpace(f.conference), 'conference') : null,
        dt ? plain(dt, 'date') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([head, bracket], ' '), { comma: false, afterPin: bib ? [] : urlTokens(f.url, f.archivedAt) });
    }

    case 'thesis': {
      const authors = formatAuthors(creatorsByRole(source, 'author'), { bib });
      const head = joinGroups([
        authors ? plain(authors, 'creators') : null,
        f.title ? singleQuote(parseInlineRichTokens(f.title, { baseItalic: false, fieldName: 'title', insideSingleQuotes: true })) : null
      ], ', ');
      const yr = formatYear(f.year);
      const bracket = wrap(joinGroups([
        f.thesisType ? plain(cleanSpace(f.thesisType), 'thesisType') : null,
        f.university ? plain(cleanSpace(f.university), 'university') : null,
        yr ? plain(yr, 'year') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([head, bracket], ' '), { comma: false, afterPin: bib ? [] : urlTokens(f.url, f.archivedAt) });
    }

    case 'speech': {
      const authors = formatAuthors(creatorsByRole(source, 'author'), { bib });
      const head = joinGroups([
        authors ? plain(authors, 'creators') : null,
        f.title ? singleQuote(parseInlineRichTokens(f.title, { baseItalic: false, fieldName: 'title', insideSingleQuotes: true })) : null
      ], ', ');
      const dt = formatDateFull(f.date);
      const bracket = wrap(joinGroups([
        f.speechType ? plain(cleanSpace(f.speechType), 'speechType') : null,
        f.institution ? plain(cleanSpace(f.institution), 'institution') : null,
        dt ? plain(dt, 'date') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([head, bracket], ' '), { comma: false, afterPin: bib ? [] : urlTokens(f.url, f.archivedAt) });
    }

    case 'media-release': {
      const authors = formatAuthors(creatorsByRole(source, 'author'), { bib });
      const head = joinGroups([
        authors ? plain(authors, 'creators') : null,
        f.title ? singleQuote(parseInlineRichTokens(f.title, { baseItalic: false, fieldName: 'title', insideSingleQuotes: true })) : null
      ], ', ');
      const dt = formatDateFull(f.date);
      const bracket = wrap(joinGroups([
        f.releaseType ? plain(cleanSpace(f.releaseType), 'releaseType') : null,
        f.body ? plain(cleanSpace(f.body), 'body') : null,
        dt ? plain(dt, 'date') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([head, bracket], ' '), { comma: false, afterPin: bib ? [] : urlTokens(f.url, f.archivedAt) });
    }

    case 'hansard': {
      const dt = formatDateFull(f.date);
      const core = joinGroups([
        f.jurisdiction ? plain(cleanSpace(f.jurisdiction), 'jurisdiction') : null,
        italic('Parliamentary Debates'),
        f.chamber ? plain(cleanSpace(f.chamber), 'chamber') : null,
        dt ? plain(dt, 'date') : null
      ], ', ');
      const speaker = (!bib && f.speaker) ? wrap(plain(cleanSpace(f.speaker), 'speaker'), '(', ')') : [];
      return withEnd(core, { comma: true, afterPin: speaker });
    }

    case 'submission-inquiry': {
      const authors = formatAuthors(creatorsByRole(source, 'author'), { bib });
      const subLabel = cleanSpace(f.submissionNumber)
        ? flatten('Submission No ', plain(cleanSpace(f.submissionNumber), 'submissionNumber'), ' to ', plain(cleanSpace(f.body), 'body'))
        : flatten('Submission to ', plain(cleanSpace(f.body), 'body'));
      const head = joinGroups([
        authors ? plain(authors, 'creators') : null,
        subLabel,
        f.inquiryName ? italic(cleanSpace(f.inquiryName), 'inquiryName') : null
      ], ', ');
      const dt = formatDateFull(f.date);
      const bracket = dt ? wrap(plain(dt, 'date'), '(', ')') : [];
      return withEnd(joinGroups([head, bracket], ' '), { comma: false, afterPin: bib ? [] : urlTokens(f.url, f.archivedAt) });
    }

    case 'committee-evidence': {
      const dt = formatDateFull(f.date);
      const core = joinGroups([
        f.committee ? flatten('Evidence to ', plain(cleanSpace(f.committee), 'committee')) : null,
        f.legislature ? plain(cleanSpace(f.legislature), 'legislature') : null,
        f.location ? plain(cleanSpace(f.location), 'location') : null,
        dt ? plain(dt, 'date') : null
      ], ', ');
      const speaker = (!bib && f.speaker) ? wrap(plain(cleanSpace(f.speaker), 'speaker'), '(', ')') : [];
      return withEnd(core, { comma: true, afterPin: speaker });
    }

    case 'convention-debates': {
      const dt = formatDateFull(f.date);
      const core = joinGroups([
        f.title ? italic(cleanSpace(f.title), 'title') : null,
        f.location ? plain(cleanSpace(f.location), 'location') : null,
        dt ? plain(dt, 'date') : null
      ], ', ');
      const speaker = (!bib && f.speaker) ? wrap(plain(cleanSpace(f.speaker), 'speaker'), '(', ')') : [];
      return withEnd(core, { comma: true, afterPin: speaker });
    }

    /* -------------------- REFERENCE WORKS, NEWS & WEB -------------------- */
    case 'dictionary': {
      const title = f.dictionaryTitle ? italic(cleanSpace(f.dictionaryTitle), 'dictionaryTitle') : null;
      const isOnline = Boolean(f.online);
      const accessDt = formatDateFull(f.accessDate);
      const bracket = isOnline
        ? wrap(accessDt ? flatten('online at ', plain(accessDt, 'accessDate')) : plain('online'), '(', ')')
        : wrap(joinGroups([
          f.edition ? formatEditionTokens(f.edition) : null,
          f.year ? plain(formatYear(f.year), 'year') : null
        ], ', '), '(', ')');
      // Headword & definition are pinpoints in AGLC4 r 7.6, so omitted in bibliography!
      const headword = (!bib && f.entry) ? singleQuote(plain(cleanSpace(f.entry), 'entry')) : [];
      const core = joinGroups([title, bracket, headword], ' ');
      const defPin = (!bib && pin) ? wrap(formatDictionaryPinpointTokens(pin, 'pinpoint'), '(', ')') : [];
      return withEnd(joinGroups([core, defPin], ' '), { pinHandled: true });
    }

    case 'encyclopedia': {
      const isOnline = Boolean(f.online);
      const rawVol = !isOnline ? cleanSpace(f.volume) : '';
      const volPart = rawVol
        ? (/^vol\b/i.test(rawVol) ? plain(rawVol, 'volume') : flatten('vol ', plain(rawVol, 'volume')))
        : null;
      const head = joinGroups([
        f.publisher ? plain(cleanPublisher(f.publisher), 'publisher') : null,
        f.encyclopediaTitle ? italic(cleanSpace(f.encyclopediaTitle), 'encyclopediaTitle') : null,
        volPart
      ], ', ');
      const dt = formatDateFull(f.date);
      const bracket = dt
        ? wrap(flatten(isOnline ? 'online at ' : 'at ', plain(dt, 'date')), '(', ')')
        : [];
      if (bib) {
        return withEnd(joinGroups([head, bracket], ' '), { pinHandled: true });
      }
      const topic = joinGroups([
        f.titleNumber ? plain(cleanSpace(f.titleNumber), 'titleNumber') : null,
        f.titleName ? plain(cleanSpace(f.titleName), 'titleName') : null
      ], ' ');
      const topicAndChap = joinGroups([
        topic,
        f.chapter ? singleQuote(plain(cleanSpace(f.chapter), 'chapter')) : null
      ], ', ');
      const full = joinGroups([head, bracket, topicAndChap], ' ');
      return withEnd(full, { comma: false });
    }

    case 'looseleaf': {
      const isOnline = Boolean(f.online);
      const authors = formatAuthors(creatorsByRole(source, 'author'), { bib });
      const head = joinGroups([
        authors ? plain(authors, 'creators') : null,
        f.publisher ? plain(cleanPublisher(f.publisher), 'publisher') : null,
        f.title ? italic(cleanSpace(f.title), 'title') : null,
        f.volume ? flatten('vol ', plain(cleanSpace(f.volume), 'volume')) : null
      ], ', ');
      if (bib) {
        // AGLC4 r 7.8: bibliography omits service number / retrieval date and pinpoint
        return withEnd(head, { pinHandled: true });
      }
      const svc = cleanSpace(f.service);
      const bracket = svc
        ? wrap(flatten(isOnline ? 'online at ' : 'at ', plain(isOnline ? formatDateFull(svc) : svc, 'service')), '(', ')')
        : [];
      return withEnd(joinGroups([head, bracket], ' '), { comma: false });
    }

    case 'ip-material': {
      // AGLC4 r 7.9 (Ex 77 p 122): JurisdictionCode IPType AdditionalInfo No IDNumber is ITALICISED!
      const verb = cleanSpace(f.filedVerb) || 'filed on';
      const dt = formatDateFull(f.filedDate);
      const head = joinGroups([
        f.jurisdictionCode ? italic(cleanSpace(f.jurisdictionCode), 'jurisdictionCode') : null,
        f.ipType ? italic(cleanSpace(f.ipType), 'ipType') : null,
        f.additionalInfo ? italic(cleanSpace(f.additionalInfo), 'additionalInfo') : null,
        f.idNumber ? flatten(italic('No '), italic(cleanSpace(f.idNumber), 'idNumber')) : null
      ], italic(' '));
      const filed = dt ? flatten(verb, ' ', plain(dt, 'filedDate')) : [];
      const core = joinGroups([head, filed], ', ');
      const status = f.statusChange ? wrap(plain(cleanSpace(f.statusChange), 'statusChange'), '(', ')') : [];
      return withEnd(joinGroups([core, status], ' '), { comma: false });
    }

    case 'constitutive-doc': {
      // AGLC4 r 7.10 (Ex 78–81 p 122): *Document Type*, Company Name (at Full Date) Pinpoint.
      const head = joinGroups([
        f.docType ? italic(cleanSpace(f.docType), 'docType') : null,
        f.companyName ? plain(cleanCorporateBody(f.companyName), 'companyName') : null
      ], ', ');
      const dt = formatDateFull(f.asAtDate);
      const bracket = dt ? wrap(flatten('at ', plain(dt, 'asAtDate')), '(', ')') : [];
      return withEnd(joinGroups([head, bracket], ' '), { comma: false, afterPin: bib ? [] : urlTokens(f.url, f.archivedAt) });
    }

    case 'newspaper': {
      const authors = formatAuthors(creatorsByRole(source, 'author'), { bib });
      const titleTok = f.title
        ? (f.untitled
          ? plain(cleanSpace(f.title), 'title')
          : singleQuote(parseInlineRichTokens(f.title, { baseItalic: false, fieldName: 'title', insideSingleQuotes: true })))
        : null;
      const head = joinGroups([
        authors ? plain(authors, 'creators') : null,
        titleTok,
        f.section ? italic(cleanSpace(f.section), 'section') : null,
        f.newspaper ? italic(cleanSpace(f.newspaper), 'newspaper') : null
      ], ', ');
      const isOnline = Boolean(f.online);
      const dt = formatDateFull(f.date);
      const bracket = wrap(joinGroups([
        !isOnline && f.edition ? plain(cleanSpace(f.edition), 'edition') : null,
        !isOnline && f.place ? plain(cleanSpace(f.place), 'place') : null,
        isOnline ? plain('online') : null,
        dt ? plain(dt, 'date') : null
      ], ', '), '(', ')');
      const pg = (!isOnline && f.firstPage) ? plain(cleanSpace(f.firstPage), 'firstPage') : null;
      const core = joinGroups([head, bracket, pg], ' ');
      // AGLC4 r 7.11: URL & archive printed in footnotes for online news, omitted in bibliography!
      const u = (!bib && isOnline) ? urlTokens(f.url, f.archivedAt) : [];
      return withEnd(core, { comma: Boolean(pg), afterPin: u });
    }

    case 'magazine': {
      const authors = formatAuthors(creatorsByRole(source, 'author'), { bib });
      const head = joinGroups([
        authors ? plain(authors, 'creators') : null,
        f.title ? singleQuote(parseInlineRichTokens(f.title, { baseItalic: false, fieldName: 'title', insideSingleQuotes: true })) : null
      ], ', ');
      const dt = formatDateFull(f.dateOrSeason);
      const tail = joinGroups([
        dt ? wrap(plain(dt, 'dateOrSeason'), '(', ')') : null,
        f.publication ? italic(cleanSpace(f.publication), 'publication') : null
      ], ' ');
      return withEnd(joinGroups([head, tail], ' '), { comma: false });
    }

    case 'webpage': {
      const authorList = creatorsByRole(source, 'author');
      const rawAuthors = formatAuthors(authorList, { bib });
      const rawAuthorsNormal = formatAuthors(authorList, { bib: false });
      const siteClean = cleanSpace(f.website);
      // AGLC4 r 7.15 (p 130): where author and website title are identical, omit the author!
      const authors = (rawAuthorsNormal && siteClean && cleanCorporateBody(rawAuthorsNormal).toLowerCase() === cleanCorporateBody(siteClean).toLowerCase())
        ? ''
        : rawAuthors;
      const titleCore = f.title
        ? singleQuote(parseInlineRichTokens(f.title, { baseItalic: false, fieldName: 'title', insideSingleQuotes: true }))
        : [];
      const titleWithEng = joinGroups([
        titleCore,
        cleanSpace(f.titleEnglish) ? wrap(plain(cleanSpace(f.titleEnglish), 'titleEnglish'), '[', ']') : null
      ], ' ');
      const head = joinGroups([
        authors ? plain(authors, 'creators') : null,
        titleWithEng,
        siteClean ? italic(siteClean, 'website') : null
      ], ', ');
      const dt = formatDateFull(f.date);
      const bracket = wrap(joinGroups([
        f.docType ? plain(cleanSpace(f.docType), 'docType') : null,
        dt ? plain(dt, 'date') : null
      ], ', '), '(', ')');
      const core = joinGroups([head, bracket], ' ');
      return withEnd(core, { comma: false, afterPin: urlTokens(f.url, f.archivedAt) });
    }

    case 'correspondence': {
      const kind = cleanSpace(f.kind) || 'Letter';
      const senders = formatAuthors(creatorsByRole(source, 'author'), { bib: false });
      const recipients = formatAuthors(creatorsByRole(source, 'recipient'), { bib: false });
      const dt = formatDateFull(f.date);
      const line = joinGroups([
        plain(kind, 'kind'),
        senders ? flatten('from ', plain(senders, 'creators')) : null,
        recipients ? flatten('to ', plain(recipients, 'recipients')) : null
      ], ' ');
      const dateAndArchive = joinGroups([
        dt ? plain(dt, 'date') : null,
        f.archive ? wrap(plain(cleanSpace(f.archive), 'archive'), '(', ')') : null
      ], ' ');
      const core = joinGroups([line, dateAndArchive], ', ');
      const repro = (!bib && cleanSpace(f.reproducedIn))
        ? flatten(', reproduced in ', parseInlineRichTokens(f.reproducedIn, { baseItalic: false, fieldName: 'reproducedIn' }))
        : [];
      const u = !bib ? urlTokens(f.url, f.archivedAt) : [];
      const after = flatten(repro, repro.length && u.length ? ' ' : null, u);
      return withEnd(core, { comma: !f.archive, afterPin: after });
    }

    case 'interview': {
      const form = cleanSpace(f.form) || 'Interview';
      const interviewees = formatAuthors(creatorsByRole(source, 'interviewee'), { bib: false });
      const interviewers = formatAuthors(creatorsByRole(source, 'interviewer'), { bib: false });
      const dt = formatDateFull(f.date);
      const intervieweeFull = joinGroups([
        interviewees ? flatten('with ', plain(interviewees, 'creators')) : null,
        f.intervieweePosition ? plain(cleanSpace(f.intervieweePosition), 'intervieweePosition') : null
      ], ', ');
      const head = joinGroups([
        plain(form, 'form'),
        intervieweeFull
      ], ' ');
      const bracket = wrap(joinGroups([
        interviewers ? plain(interviewers, 'interviewers') : null,
        f.forum ? plain(cleanSpace(f.forum), 'forum') : null,
        dt ? plain(dt, 'date') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([head, bracket], ' '), { comma: false, afterPin: bib ? [] : urlTokens(f.url, f.archivedAt) });
    }

    case 'film': {
      const yr = formatYear(f.year);
      const bracket = wrap(joinGroups([
        f.version ? plain(cleanSpace(f.version), 'version') : null,
        f.studio ? plain(cleanSpace(f.studio), 'studio') : null,
        yr ? plain(yr, 'year') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([f.title ? italic(cleanSpace(f.title), 'title') : null, bracket], ' '), { comma: false, afterPin: bib ? [] : urlTokens(f.url) });
    }

    case 'tv-series': {
      const yr = formatYear(f.year);
      const head = joinGroups([
        f.episodeTitle ? singleQuote(plain(cleanSpace(f.episodeTitle), 'episodeTitle')) : null,
        f.seriesTitle ? italic(cleanSpace(f.seriesTitle), 'seriesTitle') : null
      ], ', ');
      const bracket = wrap(joinGroups([
        f.version ? plain(cleanSpace(f.version), 'version') : null,
        f.studio ? plain(cleanSpace(f.studio), 'studio') : null,
        yr ? plain(yr, 'year') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([head, bracket], ' '), { comma: false, afterPin: bib ? [] : urlTokens(f.url) });
    }

    case 'podcast': {
      const dt = formatDateFull(f.date);
      const head = joinGroups([
        f.episodeTitle ? singleQuote(plain(cleanSpace(f.episodeTitle), 'episodeTitle')) : null,
        f.seriesTitle ? italic(cleanSpace(f.seriesTitle), 'seriesTitle') : null
      ], ', ');
      const bracket = wrap(joinGroups([
        f.producer ? plain(cleanSpace(f.producer), 'producer') : null,
        dt ? plain(dt, 'date') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([head, bracket], ' '), { comma: false, afterPin: bib ? [] : urlTokens(f.url) });
    }

    case 'social-media': {
      const user = joinGroups([
        f.username ? plain(cleanSpace(f.username), 'username') : null,
        f.authorName ? wrap(plain(cleanSpace(f.authorName), 'authorName'), '(', ')') : null
      ], ' ');
      const head = joinGroups([
        user,
        f.title ? singleQuote(plain(cleanSpace(f.title), 'title')) : null
      ], ', ');
      const dt = formatDateFull(f.date);
      const bracket = wrap(joinGroups([
        f.platform ? plain(cleanSpace(f.platform), 'platform') : null,
        dt ? plain(dt, 'date') : null,
        f.time ? plain(cleanSpace(f.time), 'time') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([head, bracket], ' '), { comma: false, afterPin: bib ? [] : urlTokens(f.url, f.archivedAt) });
    }

    /* -------------------- INTERNATIONAL (CH 8–14) & FOREIGN (CH 15–26) -------------------- */
    default: {
      const intl = formatIntlCore(source, { bib, pin, cite, quoteClause, withEnd });
      if (intl) return intl;
      const foreign = formatForeignCore(source, { bib, pin, cite, quoteClause, withEnd });
      if (foreign) return foreign;
      throw new Error(`Unsupported AGLC4 source type: ${source.type}`);
    }
  }
}

/**
 * Format a subsequent reference (AGLC4 rr 1.4.1, 1.4.4, 2.1.14, 3.5):
 *   Cases:       *Short Title* (n X) pinpoint
 *   Legislation: *Short Title* (n X) pinpoint  (or *Act Year* (Jur) pinpoint if no short title)
 *   Books/Arts:  Surname (n X) pinpoint  (or Surname, *Title* (n X) pinpoint when disambiguating)
 */
export function formatSubsequentCore(source, firstNoteNumber, cite = {}, disambig = {}) {
  const f = source.fields || {};
  const pin = formatPinpoint(cite);
  const quoteClause = formatQuoteClauseTokens(cite.quoteClause);
  const nRef = wrap(flatten('n ', plain(String(firstNoteNumber))), '(', ')');
  const st = cleanSpace(f.shortTitle);

  // Special AGLC4 Ch 9 / Ch 13 / Ch 15 / Ch 16 subsequent reference rules!
  if (source.type === 'un-document') {
    // AGLC4 r 9.5: *Short Title*, UN Doc Number (n X) pinpoint
    const titlePart = st
      ? formatOrdinalsTokens(st, 'shortTitle', { italic: true })
      : (cleanSpace(f.title) ? formatOrdinalsTokens(f.title, 'title', { italic: true }) : plain(cleanSpace(f.resolutionNumber || 'UN Document'), 'resolutionNumber'));
    const rawDocNum = cleanSpace(f.docNumber);
    const explicitSeries = cleanSpace(f.docSeries);
    const effectiveSeries = explicitSeries
      ? plain(explicitSeries, 'docSeries')
      : (rawDocNum && !/^(?:UN\s+Doc|Doc\s+No|Sales\s+No)\b/i.test(rawDocNum) ? plain('UN Doc') : null);
    const docPart = joinGroups([
      effectiveSeries,
      rawDocNum ? plain(rawDocNum, 'docNumber') : null
    ], ' ');
    const head = joinGroups([titlePart, docPart], ', ');
    return joinGroups([head, nRef, pin ? plain(pin, 'pinpoint') : null, quoteClause.length ? quoteClause : null], ' ');
  }

  if (source.type === 'un-committee-decision') {
    // AGLC4 r 9.3.1: *Madafferi v Australia*, UN Doc CCPR/C/81/D/1011/2001 (n 38) 22 [10]
    const label = italic(st || cleanSpace(f.title), 'shortTitle');
    const docPart = f.docNumber ? flatten('UN Doc ', plain(cleanSpace(f.docNumber), 'docNumber')) : null;
    const head = joinGroups([label, docPart], ', ');
    return joinGroups([head, nRef, pin ? plain(pin, 'pinpoint') : null, quoteClause.length ? quoteClause : null], ' ');
  }

  if (source.type === 'wto-doc') {
    // AGLC4 r 13.4: *Short Title*, WTO/GATT Doc Number (n X) pinpoint
    const label = italic(st || cleanSpace(f.title), 'shortTitle');
    const docPart = joinGroups([
      f.docSeries ? plain(cleanSpace(f.docSeries), 'docSeries') : plain('WTO Doc'),
      f.docNumber ? plain(cleanSpace(f.docNumber), 'docNumber') : null
    ], ' ');
    const head = joinGroups([label, docPart], ', ');
    return joinGroups([head, nRef, pin ? plain(pin, 'pinpoint') : null, quoteClause.length ? quoteClause : null], ' ');
  }

  if (source.type === 'wto-panel') {
    // AGLC4 r 13.4: Reporting Body, *Short Title*, WTO/GATT Doc Number (n X) [pinpoint]
    const body = f.reportingBody ? plain(cleanSpace(f.reportingBody), 'reportingBody') : null;
    const label = italic(st || cleanSpace(f.caseName), 'shortTitle');
    const docPart = joinGroups([
      f.docSeries ? plain(cleanSpace(f.docSeries), 'docSeries') : plain('WTO Doc'),
      f.docNumber ? plain(cleanSpace(f.docNumber), 'docNumber') : null
    ], ' ');
    const head = joinGroups([body, label, docPart], ', ');
    return joinGroups([head, nRef, pin ? plain(pin, 'pinpoint') : null, quoteClause.length ? quoteClause : null], ' ');
  }

  if (source.type === 'cn-secondary' || source.type === 'cn-book') {
    // AGLC4 r 16.4.2: Chinese author keeps full Chinese + pinyin name in subsequent refs!
    const author = joinGroups([
      f.authorOriginal ? plain(cleanSpace(f.authorOriginal), 'authorOriginal') : null,
      f.authorPinyin ? wrap(plain(cleanSpace(f.authorPinyin), 'authorPinyin'), '[', ']') : null
    ], ' ');
    return joinGroups([author, nRef, pin ? plain(pin, 'pinpoint') : null, quoteClause.length ? quoteClause : null], ' ');
  }

  if (source.type === 'ca-constitution') {
    const inst = cleanSpace(f.instrument || 'charter').toLowerCase();
    const defaultSt = inst === '1867' ? 'Constitution Act 1867' : (inst === '1982' ? 'Constitution Act 1982' : 'Canadian Charter of Rights and Freedoms');
    return joinGroups([[italic(st || defaultSt, 'shortTitle')], nRef, pin ? plain(pin, 'pinpoint') : null, quoteClause.length ? quoteClause : null], ' ');
  }

  if (source.type === 'un-charter' || source.type === 'icj-statute' || source.type === 'us-constitution' || source.type === 'hk-constitution') {
    if (!st) {
      const base = formatCore(source, { bib: false, cite: {}, includeShortTitleDef: false });
      return joinGroups([base, pin ? plain(pin, 'pinpoint') : null, quoteClause.length ? quoteClause : null], ' ');
    }
  }

  const primaryShortTitleTypes = new Set([
    'case-reported-round', 'case-reported-square', 'case-mnc', 'case-unreported', 'case-proceeding',
    'case-admin', 'case-arbitral', 'court-order', 'transcript', 'transcript-hca', 'case-submission',
    'act', 'delegated-legislation', 'bill', 'constitution', 'explanatory-memorandum',
    'gazette', 'order-ruling', 'non-gov-rules', 'practice-direction',
    'hansard', 'committee-evidence', 'convention-debates', 'dictionary', 'encyclopedia', 'looseleaf',
    'ip-material', 'constitutive-doc', 'film', 'tv-series', 'podcast', 'social-media',
    'treaty', 'mou', 'un-charter', 'un-yearbook', 'icj-statute', 'icj-case', 'icj-pleadings', 'icj-unreported', 'icj-unreported-pleadings',
    'intl-arbitral-reported', 'intl-arbitral-unreported', 'icc-rules', 'icc-case', 'icc-case-reported',
    'eu-oj', 'eu-court', 'echr-case', 'echr-pleading', 'echr-commission', 'supranational-case', 'supranational-doc',
    'ca-statute', 'ca-reg', 'cn-case-reported', 'cn-case-unreported', 'cn-law', 'cn-constitution',
    'fr-case', 'fr-law', 'fr-code', 'fr-constitution', 'de-case', 'de-law', 'de-code', 'de-constitution',
    'hk-legislation', 'hk-constitution', 'my-legislation', 'my-constitution',
    'nz-maori-court', 'nz-waitangi', 'nz-statute', 'nz-reg',
    'sg-legislation', 'sg-constitution', 'za-legislation', 'za-trc',
    'uk-nominate', 'uk-scottish', 'uk-act', 'uk-si', 'uk-hansard', 'uk-command', 'uk-paper',
    'us-case', 'us-case-unreported', 'us-statute', 'us-session-law', 'us-constitution', 'us-reg',
    'us-congress-debate', 'us-congress-bill', 'us-restatement',
    'foreign-case', 'foreign-legislation'
  ]);

  let labelTokens;
  if (primaryShortTitleTypes.has(source.type)) {
    // Use shortTitle if provided; else type-accurate AGLC4 subsequent form
    if (st) {
      labelTokens = isShortTitleItalic(source) ? [italic(st, 'shortTitle')] : [plain(st, 'shortTitle')];
    } else if (source.type === 'act' || source.type === 'delegated-legislation' || source.type === 'constitution' || source.type === 'nz-statute' || source.type === 'my-legislation' || source.type === 'za-legislation') {
      // AGLC4 r 3.5 / 3.6: without short title, cite full Act/Constitution + pinpoint
      const base = formatCore(source, { bib: false, cite: {}, includeShortTitleDef: false });
      return pin ? flatten(base, ' ', plain(pin, 'pinpoint')) : base;
    } else if (source.type === 'uk-act') {
      const titleYr = joinGroups([
        f.title ? italic(cleanSpace(f.title), 'title') : null,
        f.year ? italic(formatYear(f.year), 'year') : null
      ], italic(' '));
      labelTokens = titleYr;
    } else if (source.type === 'explanatory-memorandum') {
      labelTokens = joinGroups([
        plain(cleanSpace(f.docType) || 'Explanatory Memorandum', 'docType'),
        f.billTitle ? plain(cleanSpace(f.billTitle), 'billTitle') : null
      ], ', ');
    } else if (source.type === 'hansard') {
      labelTokens = joinGroups([
        f.jurisdiction ? plain(cleanSpace(f.jurisdiction), 'jurisdiction') : null,
        italic('Parliamentary Debates', 'title')
      ], ', ');
    } else if (source.type === 'committee-evidence') {
      labelTokens = [flatten('Evidence to ', plain(cleanSpace(f.committee), 'committee'))];
    } else if (source.type === 'encyclopedia') {
      labelTokens = joinGroups([
        f.publisher ? plain(cleanSpace(f.publisher), 'publisher') : null,
        f.encyclopediaTitle ? italic(cleanSpace(f.encyclopediaTitle), 'encyclopediaTitle') : null
      ], ', ');
    } else if (source.type === 'looseleaf') {
      const authors = creatorsByRole(source, 'author');
      labelTokens = authors.length
        ? [plain(formatAuthors(authors, { short: true, includeGiven: Boolean(disambig.addGiven) }), 'creators')]
        : [italic(cleanSpace(f.title), 'title')];
    } else if (source.type === 'case-submission' && cleanSpace(f.party)) {
      labelTokens = [plain(cleanSpace(f.party), 'party')];
    } else if (source.type === 'order-ruling' && cleanSpace(f.authority)) {
      labelTokens = [plain(cleanSpace(f.authority), 'authority')];
    } else if (source.type === 'non-gov-rules' && cleanSpace(f.body)) {
      labelTokens = [plain(cleanSpace(f.body), 'body')];
    } else if (source.type === 'practice-direction' && cleanSpace(f.court)) {
      labelTokens = [plain(cleanSpace(f.court), 'court')];
    } else if (source.type === 'un-yearbook' && cleanSpace(f.title)) {
      labelTokens = [singleQuote(plain(cleanSpace(f.title), 'title'))];
    } else if (source.type === 'social-media' && cleanSpace(f.username)) {
      labelTokens = [plain(cleanSpace(f.username), 'username')];
    } else {
      const fallback = normalizeCaseName(f.caseName) || cleanSpace(
        f.title || f.titleEnglish || f.caseNameEnglish || f.seriesTitle || f.dictionaryTitle ||
        f.companyName || f.author || f.jurisdiction || f.courtOriginal || 'Source'
      );
      labelTokens = isShortTitleItalic(source) ? [italic(fallback, 'title')] : [plain(fallback, 'title')];
    }
  } else if (source.type === 'correspondence') {
    const kind = cleanSpace(f.kind) || 'Letter';
    const senders = formatAuthors(creatorsByRole(source, 'author'), { short: true });
    const recipients = formatAuthors(creatorsByRole(source, 'recipient'), { short: true });
    labelTokens = st
      ? [singleQuote(plain(st, 'shortTitle'))]
      : joinGroups([plain(kind), senders ? flatten('from ', plain(senders)) : null, recipients ? flatten('to ', plain(recipients)) : null], ' ');
  } else if (source.type === 'interview') {
    const form = cleanSpace(f.form) || 'Interview';
    const interviewees = formatAuthors(creatorsByRole(source, 'interviewee'), { short: false });
    labelTokens = st
      ? [singleQuote(plain(st, 'shortTitle'))]
      : joinGroups([plain(form), interviewees ? flatten('with ', plain(interviewees)) : null], ' ');
  } else if (source.type === 'journal-symposium') {
    labelTokens = [singleQuote(plain(st || cleanSpace(f.title), 'title'))];
  } else {
    // Secondary sources with authors/editors (books, chapters, journal articles, reports, theses, papers, speeches, news, web, magazines, audiobooks)
    const authors = creatorsByRole(source, 'author');
    const editors = creatorsByRole(source, 'editor');
    const mainCreators = authors.length ? authors : editors;
    const isEditedBook = source.type === 'book-edited' && !authors.length && editors.length > 0;

    if (source.type === 'report' && st) {
      // AGLC4 r 1.4.4: institutional report with Short Title uses Short Title in italics
      labelTokens = [italic(st, 'shortTitle')];
    } else if (mainCreators.length) {
      const authorShort = formatAuthors(mainCreators, {
        short: true,
        includeGiven: Boolean(disambig.addGiven)
      });
      // AGLC4 r 4.1.3: Edited books KEEP (ed) / (eds) in subsequent references! ("Birks (ed) (n 6).")
      const creatorLabel = isEditedBook ? `${authorShort}${editorSuffix(editors)}` : authorShort;
      if (disambig.addTitle) {
        const titleTok = st
          ? (isShortTitleItalic(source) ? italic(st, 'shortTitle') : singleQuote(plain(st, 'shortTitle')))
          : (isShortTitleItalic(source) ? italic(cleanSpace(f.title), 'title') : singleQuote(plain(cleanSpace(f.title), 'title')));
        labelTokens = joinGroups([plain(creatorLabel, 'creators'), titleTok], ', ');
      } else {
        labelTokens = [plain(creatorLabel, 'creators')];
      }
    } else if (st) {
      labelTokens = isShortTitleItalic(source) ? [italic(st, 'shortTitle')] : [singleQuote(plain(st, 'shortTitle'))];
    } else {
      const t = cleanSpace(f.title || f.website || 'Untitled');
      labelTokens = isShortTitleItalic(source) ? [italic(t, 'title')] : [singleQuote(plain(t, 'title'))];
    }
  }

  const pinTokens = pin
    ? (source.type === 'dictionary' ? wrap(formatDictionaryPinpointTokens(pin, 'pinpoint'), '(', ')') : plain(pin, 'pinpoint'))
    : null;
  return joinGroups([labelTokens, nRef, pinTokens, quoteClause.length ? quoteClause : null], ' ');
}

/**
 * Format `Ibid` (AGLC4 r 1.4.3): never italicised, no full stop after Ibid, no comma before pinpoint.
 */
export function formatIbidCore(cite = {}, { capitalize = true } = {}) {
  const pin = formatPinpoint(cite);
  const quoteClause = formatQuoteClauseTokens(cite.quoteClause);
  const word = plain(capitalize ? 'Ibid' : 'ibid');
  return joinGroups([[word], pin ? [plain(pin, 'pinpoint')] : null, quoteClause.length ? quoteClause : null], ' ');
}

/**
 * Compute human-readable title, creator summary, year, and AGLC4 r 1.13 sort key for library display.
 */
export function summarizeSource(source) {
  const f = source.fields || {};
  const title =
    normalizeCaseName(f.caseName) ||
    cleanSpace(f.title) ||
    cleanSpace(f.titleEnglish || f.titleOriginal) ||
    cleanSpace(f.caseNameEnglish || f.caseNameOriginal) ||
    cleanSpace(f.episodeTitle || f.seriesTitle) ||
    cleanSpace(f.billTitle || f.docTitle) ||
    cleanSpace(f.dictionaryTitle || f.encyclopediaTitle) ||
    cleanSpace(f.committee) ||
    (source.type === 'ca-constitution' ? (f.instrument === '1867' ? 'Constitution Act 1867' : f.instrument === '1982' ? 'Constitution Act 1982' : 'Canadian Charter of Rights and Freedoms') : '') ||
    (source.type === 'za-trc' ? `Truth and Reconciliation Commission Report (vol ${cleanSpace(f.volume) || '?'})` : '') ||
    (source.type === 'ip-material' ? `${cleanSpace(f.jurisdictionCode)} ${cleanSpace(f.ipType)} No ${cleanSpace(f.idNumber)}` : '') ||
    (source.type === 'constitutive-doc' ? `${cleanSpace(f.docType)}, ${cleanSpace(f.companyName)}` : '') ||
    (source.type === 'social-media' ? `${cleanSpace(f.username)} (${cleanSpace(f.platform)})` : '') ||
    (source.type === 'hansard' ? `${cleanSpace(f.jurisdiction)} Parliamentary Debates (${cleanSpace(f.chamber)})` : '') ||
    (source.type === 'uk-hansard' ? `UK Parliamentary Debates (${cleanSpace(f.chamber)})` : '') ||
    (source.type === 'us-congress-debate' ? `${cleanSpace(f.volume)} Congressional Record ${cleanSpace(f.page)}` : '') ||
    (source.type === 'us-reg' ? `${cleanSpace(f.codeTitle)} ${cleanSpace(f.codeName)} ${cleanSpace(f.sections)}` : '') ||
    (source.type === 'us-congress-bill' ? `${cleanSpace(f.billNumber)} (${cleanSpace(f.congress)})` : '') ||
    (source.type === 'submission-inquiry' ? `Submission to ${cleanSpace(f.body)}` : '') ||
    (source.type === 'fr-case' || source.type === 'de-case' || source.type === 'foreign-case' ? `${cleanSpace(f.courtOriginal)} ${cleanSpace(f.caseNumber)}`.trim() : '') ||
    (source.type === 'correspondence' ? `${cleanSpace(f.kind) || 'Letter'} (${formatDateFull(f.date)})` : '') ||
    (source.type === 'interview' ? `${cleanSpace(f.form) || 'Interview'} (${formatDateFull(f.date)})` : '') ||
    '(Untitled)';

  const primaryCreators = creatorsByRole(source, 'author').length
    ? creatorsByRole(source, 'author')
    : (creatorsByRole(source, 'editor').length ? creatorsByRole(source, 'editor') : creatorsByRole(source, 'interviewee'));
  const creator = formatAuthors(primaryCreators, { short: false }) || cleanSpace(
    f.authorPinyin || f.author || f.party || f.authority || f.body || f.court || f.courtEnglish ||
    f.tribunal || f.organisation || f.committee || f.publisher || f.username || ''
  );
  const year = formatYear(
    f.year || f.date || f.dateCommenced || f.dateOpened || f.dateSigned || f.signedAndInForce ||
    f.adoptedDate || f.filedDate || f.joDate || f.dateOrSeason || f.accessDate || f.asAtDate || f.yearSpan || ''
  );
  return { title, creator, year };
}

/**
 * Render all single-source previews (First footnote, Subsequent, Ibid, Bibliography)
 * with Plain Text, HTML, Annotated Field-Color HTML, and Word HTML.
 */
export function renderSourcePreview(source, cite = {}, fieldColorMap = {}) {
  const firstTokens = ensureTerminalPeriod(formatCore(source, { bib: false, cite, includeShortTitleDef: true }));
  const subsequentTokens = ensureTerminalPeriod(formatSubsequentCore(source, 1, cite));
  const ibidTokens = ensureTerminalPeriod(formatIbidCore(cite, { capitalize: true }));
  const bibTokens = stripTerminalPeriod(formatCore(source, { bib: true }));

  const pack = (tokens) => ({
    tokens,
    text: toPlainText(tokens),
    html: toHtml(tokens),
    annotatedHtml: toAnnotatedHtml(tokens, fieldColorMap),
    wordHtml: toWordHtml(tokens)
  });

  const schema = TYPE_BY_ID[source.type];
  return {
    first: pack(firstTokens),
    subsequent: pack(subsequentTokens),
    ibid: pack(ibidTokens),
    bibliography: pack(bibTokens),
    bibSection: schema ? schema.bibSection : 4,
    sortKey: sortKey(toPlainText(bibTokens))
  };
}

/** Extract primary author surname (lowercase) and full first-author key for disambiguation. */
export function authorSignature(source) {
  const list = creatorsByRole(source, 'author').length
    ? creatorsByRole(source, 'author')
    : creatorsByRole(source, 'editor');
  const norm = list.map(normalizeCreator).filter(Boolean);
  if (!norm.length) return null;
  return {
    surname: norm[0].last.toLowerCase(),
    fullKey: norm.map((c) => `${c.last.toLowerCase()}|${c.first.toLowerCase()}`).join(';'),
    listKey: norm.map((c) => c.last.toLowerCase()).join(';')
  };
}
