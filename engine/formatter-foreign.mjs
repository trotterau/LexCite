/**
 * LexCite AGLC4 Part V (Chapters 15–26) Foreign Domestic Jurisdictions Formatter
 *
 * Pure deterministic formatting for Canada, China, France, Germany, Hong Kong,
 * Malaysia, New Zealand, Singapore, South Africa, United Kingdom (incl. pre-1963 & Imperial),
 * United States, and Other Foreign Domestic Materials (incl. translations r 26.1).
 */

import { plain, italic, flatten, joinGroups, wrap, singleQuote } from './tokens.mjs';
import {
  cleanSpace, formatDateFull, formatYear, normalizeCaseName, normalizeJurisdiction,
  formatOrdinalsTokens, parseInlineRichTokens, formatEditionTokens
} from './rules.mjs';

function translationTag(tr) {
  const s = cleanSpace(tr);
  if (!s) return [];
  const inner = s.startsWith('[') && s.endsWith(']') ? s.slice(1, -1) : s;
  return wrap(parseInlineRichTokens(inner, { baseItalic: false, fieldName: 'translation' }), '[', ']');
}

function guillemetTitle(orig, eng, fieldOrig, fieldEng) {
  const o = cleanSpace(orig);
  const e = cleanSpace(eng);
  return joinGroups([
    o ? flatten('\u00ab', plain(o, fieldOrig), '\u00bb') : null,
    e ? wrap(plain(e, fieldEng), '[', ']') : null
  ], ' ');
}

function bilingualPair(orig, eng, fieldOrig, fieldEng, italicOrig = false) {
  const o = cleanSpace(orig);
  const e = cleanSpace(eng);
  return joinGroups([
    o ? (italicOrig ? italic(o, fieldOrig) : plain(o, fieldOrig)) : null,
    e ? wrap(plain(e, fieldEng), '[', ']') : null
  ], ' ');
}

/**
 * Format a Foreign Domestic source (Ch 15–26). Returns Token[] or null if not handled here.
 */
export function formatForeignCore(source, { bib = false, pin = '', cite = {}, quoteClause = [], withEnd }) {
  const f = source.fields || {};

  switch (source.type) {
    /* -------------------- CH 15: CANADA -------------------- */
    case 'ca-statute': {
      const yr = formatYear(f.year);
      const sess = cleanSpace(f.sessionOrSupp)
        ? wrap(formatOrdinalsTokens(f.sessionOrSupp, 'sessionOrSupp'), '(', ')')
        : null;
      const volYr = joinGroups([
        f.volumeJur ? plain(cleanSpace(f.volumeJur), 'volumeJur') : null,
        yr ? plain(yr, 'year') : null,
        sess
      ], ' ');
      const ch = cleanSpace(f.chapter);
      const chTok = ch ? (ch.toLowerCase().startsWith('c ') ? plain(ch, 'chapter') : flatten('c ', plain(ch, 'chapter'))) : null;
      const core = joinGroups([
        f.title ? italic(cleanSpace(f.title), 'title') : null,
        volYr,
        chTok
      ], ', ');
      return withEnd(core, { comma: true });
    }

    case 'ca-constitution': {
      const inst = cleanSpace(f.instrument || 'charter').toLowerCase();
      const customSt = cleanSpace(f.shortTitle);
      let base;
      let defaultSt;
      if (inst === '1867') {
        base = flatten(italic('Constitution Act 1867'), ' (Imp), 30 & 31 Vict, c 3');
        defaultSt = 'Constitution Act 1867';
      } else if (inst === '1982') {
        base = flatten(italic('Canada Act 1982'), ' (UK) c 11, sch B');
        defaultSt = 'Constitution Act 1982';
      } else {
        base = flatten(italic('Canada Act 1982'), ' (UK) c 11, sch B pt I');
        defaultSt = 'Canadian Charter of Rights and Freedoms';
      }
      const st = customSt || defaultSt;
      let out = base;
      if (!bib && pin) {
        out = flatten(out, ' ', plain(pin, 'pinpoint'));
      }
      if (!bib) {
        out = joinGroups([out, wrap(singleQuote(italic(st, 'shortTitle')), '(', ')')], ' ');
      }
      // Short title is mandatory per r 15.3.1, already appended above; return via pinHandled
      return out;
    }

    case 'ca-reg': {
      const core = joinGroups([
        f.title ? italic(cleanSpace(f.title), 'title') : null,
        f.citation ? plain(cleanSpace(f.citation), 'citation') : null
      ], ', ');
      const yr = formatYear(f.year);
      const yrAfter = yr ? wrap(plain(yr, 'year'), '(', ')') : [];
      return withEnd(core, { comma: true, afterPin: yrAfter });
    }

    /* -------------------- CH 16: CHINA -------------------- */
    case 'cn-case-reported': {
      const yr = formatYear(f.year);
      const namePart = guillemetTitle(f.caseNameOriginal, f.caseNameEnglish, 'caseNameOriginal', 'caseNameEnglish');
      const repPart = bilingualPair(f.reporterOriginal, f.reporterEnglish, 'reporterOriginal', 'reporterEnglish', false);
      const core = joinGroups([
        namePart,
        yr ? wrap(plain(yr, 'year'), '[', ']') : null,
        f.issue ? plain(cleanSpace(f.issue), 'issue') : null,
        repPart,
        f.firstPage ? plain(cleanSpace(f.firstPage), 'firstPage') : null
      ], ' ');
      const courtNote = f.courtNote ? wrap(plain(cleanSpace(f.courtNote), 'courtNote'), '(', ')') : [];
      return withEnd(core, { comma: true, afterPin: courtNote });
    }

    case 'cn-case-unreported': {
      const dt = formatDateFull(f.date);
      const core = joinGroups([
        guillemetTitle(f.caseNameOriginal, f.caseNameEnglish, 'caseNameOriginal', 'caseNameEnglish'),
        bilingualPair(f.courtOriginal, f.courtEnglish, 'courtOriginal', 'courtEnglish', false),
        bilingualPair(f.caseNumberOriginal, f.caseNumberEnglish, 'caseNumberOriginal', 'caseNumberEnglish', false),
        dt ? plain(dt, 'date') : null
      ], ', ');
      return withEnd(core, { comma: true });
    }

    case 'cn-law': {
      const dt = formatDateFull(f.date);
      const jur = normalizeJurisdiction(f.jurisdiction);
      const titleAndJur = joinGroups([
        guillemetTitle(f.titleOriginal, f.titleEnglish, 'titleOriginal', 'titleEnglish'),
        jur ? wrap(plain(jur, 'jurisdiction'), '(', ')') : null
      ], ' ');
      const tail = joinGroups([
        f.body ? plain(cleanSpace(f.body), 'body') : null,
        f.orderNumber ? plain(cleanSpace(f.orderNumber), 'orderNumber') : null,
        dt ? plain(dt, 'date') : null,
        f.gazette ? plain(cleanSpace(f.gazette), 'gazette') : null
      ], ', ');
      const full = joinGroups([titleAndJur, tail], ' ');
      return withEnd(full, { comma: Boolean(tail.length) });
    }

    case 'cn-constitution': {
      const core = guillemetTitle(f.titleOriginal, f.titleEnglish, 'titleOriginal', 'titleEnglish');
      return withEnd(core, { comma: false });
    }

    case 'cn-secondary': {
      // AGLC4 r 16.4: Author [Pinyin], «Title» [English] (Year) Vol(Iss) Journal English StartPage, Pinpoint.
      const author = bilingualPair(f.authorOriginal, f.authorPinyin, 'authorOriginal', 'authorPinyin', false);
      const title = guillemetTitle(f.titleOriginal, f.titleEnglish, 'titleOriginal', 'titleEnglish');
      const head = joinGroups([author, title], ', ');
      const yr = formatYear(f.year);
      const vol = cleanSpace(f.volume);
      const iss = cleanSpace(f.issue);
      const yrTok = yr ? wrap(plain(yr, 'year'), vol ? '(' : '[', vol ? ')' : ']') : [];
      const volIss = vol
        ? flatten(plain(vol, 'volume'), iss ? wrap(plain(iss, 'issue'), '(', ')') : null)
        : (iss ? wrap(plain(iss, 'issue'), '(', ')') : []);
      const journal = joinGroups([
        f.journalOriginal ? plain(cleanSpace(f.journalOriginal), 'journalOriginal') : null,
        f.journalEnglish ? italic(cleanSpace(f.journalEnglish), 'journalEnglish') : null
      ], ' ');
      const pub = joinGroups([yrTok, volIss, journal, f.firstPage ? plain(cleanSpace(f.firstPage), 'firstPage') : null], ' ');
      return withEnd(joinGroups([head, pub], ' '), { comma: true });
    }

    case 'cn-book': {
      // AGLC4 r 16.4: Author [Pinyin], «Book Title» [English Title] (Publisher [English], [Edition,] Year) Pinpoint.
      const author = bilingualPair(f.authorOriginal, f.authorPinyin, 'authorOriginal', 'authorPinyin', false);
      const title = guillemetTitle(f.titleOriginal, f.titleEnglish, 'titleOriginal', 'titleEnglish');
      const head = joinGroups([author, title], ', ');
      const pubName = f.publisherOriginal
        ? bilingualPair(f.publisherOriginal, f.publisherEnglish, 'publisherOriginal', 'publisherEnglish', false)
        : (f.publisherEnglish ? [plain(cleanSpace(f.publisherEnglish), 'publisherEnglish')] : []);
      const yr = formatYear(f.year);
      const bracket = wrap(joinGroups([
        pubName,
        f.edition ? formatEditionTokens(f.edition) : null,
        yr ? plain(yr, 'year') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([head, bracket], ' '), { comma: false });
    }

    /* -------------------- CH 17: FRANCE -------------------- */
    case 'fr-case': {
      const dt = formatDateFull(f.date);
      const court = bilingualPair(f.courtOriginal, f.courtEnglish, 'courtOriginal', 'courtEnglish', false);
      const cnRaw = cleanSpace(f.caseName);
      const cnMatch = cnRaw.match(/^(.+?)\s*\[([^\]]+)\]$/);
      const cnTokens = (!cite.omitCaseName && cnRaw)
        ? (cnMatch ? bilingualPair(cnMatch[1], cnMatch[2], 'caseName', 'caseName', true) : italic(cnRaw, 'caseName'))
        : null;
      const head = joinGroups([
        cnTokens,
        court,
        f.caseNumber ? plain(cleanSpace(f.caseNumber), 'caseNumber') : null,
        f.ecli ? plain(cleanSpace(f.ecli), 'ecli') : null,
        dt ? plain(dt, 'date') : null
      ], ', ');
      const rep = cleanSpace(f.reportedIn);
      const full = rep ? flatten(head, ' reported in ', plain(rep, 'reportedIn')) : head;
      return withEnd(full, { comma: true });
    }

    case 'fr-law': {
      const title = bilingualPair(f.titleOriginal, f.titleEnglish, 'titleOriginal', 'titleEnglish', true);
      const dt = formatDateFull(f.joDate);
      const head = joinGroups([title, wrap(plain('France'), '(', ')')], ' ');
      const jo = joinGroups([plain('JO'), dt ? plain(dt, 'joDate') : null, f.joPage ? plain(cleanSpace(f.joPage), 'joPage') : null], ', ');
      return withEnd(joinGroups([head, jo], ' '), { comma: true });
    }

    case 'fr-code': {
      const title = bilingualPair(f.titleOriginal, f.titleEnglish, 'titleOriginal', 'titleEnglish', true);
      return withEnd(joinGroups([title, wrap(plain('France'), '(', ')')], ' '), { comma: false });
    }

    case 'fr-constitution': {
      const title = bilingualPair(f.titleOriginal, f.titleEnglish, 'titleOriginal', 'titleEnglish', true);
      return withEnd(title, { comma: false });
    }

    /* -------------------- CH 18: GERMANY -------------------- */
    case 'de-case': {
      const dt = formatDateFull(f.date);
      const court = bilingualPair(f.courtOriginal, f.courtEnglish, 'courtOriginal', 'courtEnglish', false);
      const cnRaw = cleanSpace(f.caseName);
      const cnMatch = cnRaw.match(/^(.+?)\s*\[([^\]]+)\]$/);
      const cnTokens = (!cite.omitCaseName && cnRaw)
        ? (cnMatch ? bilingualPair(cnMatch[1], cnMatch[2], 'caseName', 'caseName', true) : italic(cnRaw, 'caseName'))
        : null;
      const head = joinGroups([
        cnTokens,
        court,
        f.caseNumber ? plain(cleanSpace(f.caseNumber), 'caseNumber') : null,
        f.ecli ? plain(cleanSpace(f.ecli), 'ecli') : null,
        dt ? plain(dt, 'date') : null
      ], ', ');
      const rep = cleanSpace(f.reportedIn);
      const full = rep ? flatten(head, ' reported in ', plain(rep, 'reportedIn')) : head;
      return withEnd(full, { comma: true });
    }

    case 'de-law': {
      const title = bilingualPair(f.titleOriginal, f.titleEnglish, 'titleOriginal', 'titleEnglish', true);
      const dt = formatDateFull(f.date);
      const head = joinGroups([title, wrap(plain('Germany'), '(', ')')], ' ');
      const tail = joinGroups([dt ? plain(dt, 'date') : null, f.bgbl ? plain(cleanSpace(f.bgbl), 'bgbl') : null], ', ');
      return withEnd(joinGroups([head, tail], ' '), { comma: true });
    }

    case 'de-code': {
      const title = bilingualPair(f.titleOriginal, f.titleEnglish, 'titleOriginal', 'titleEnglish', true);
      return withEnd(joinGroups([title, wrap(plain('Germany'), '(', ')')], ' '), { comma: false });
    }

    case 'de-constitution': {
      const title = bilingualPair(f.titleOriginal, f.titleEnglish, 'titleOriginal', 'titleEnglish', true);
      return withEnd(title, { comma: false });
    }

    /* -------------------- CH 19: HONG KONG -------------------- */
    case 'hk-legislation': {
      const yr = formatYear(f.year);
      const titleYr = joinGroups([
        f.title ? italic(cleanSpace(f.title), 'title') : null,
        yr ? italic(yr, 'year') : null
      ], italic(' '));
      const cap = cleanSpace(f.chapter);
      const head = joinGroups([
        titleYr,
        wrap(plain('Hong Kong'), '(', ')'),
        cap ? plain(cap, 'chapter') : null
      ], ' ');
      return withEnd(head, { comma: Boolean(cap) });
    }

    case 'hk-constitution': {
      return withEnd([italic(cleanSpace(f.title), 'title')], { comma: false });
    }

    /* -------------------- CH 20: MALAYSIA -------------------- */
    case 'my-legislation': {
      const titleYr = joinGroups([
        f.title ? italic(cleanSpace(f.title), 'title') : null,
        f.year ? italic(formatYear(f.year), 'year') : null
      ], italic(' '));
      return withEnd(joinGroups([titleYr, wrap(plain('Malaysia'), '(', ')')], ' '), { comma: false });
    }

    case 'my-constitution': {
      return withEnd(joinGroups([italic(cleanSpace(f.title) || 'Federal Constitution', 'title'), wrap(plain('Malaysia'), '(', ')')], ' '), { comma: false });
    }

    /* -------------------- CH 21: NEW ZEALAND -------------------- */
    case 'nz-maori-court': {
      const name = cite.omitCaseName ? '' : normalizeCaseName(f.caseName);
      const yr = formatYear(f.year);
      const tokens = joinGroups([
        name ? italic(name, 'caseName') : null,
        yr ? wrap(plain(yr, 'year'), '(', ')') : null,
        f.volume ? plain(cleanSpace(f.volume), 'volume') : null,
        f.minuteBook ? plain(cleanSpace(f.minuteBook), 'minuteBook') : null,
        f.firstPage ? plain(cleanSpace(f.firstPage), 'firstPage') : null
      ], ' ');
      return withEnd(tokens, { comma: true });
    }

    case 'nz-waitangi': {
      const yr = formatYear(f.year);
      const head = joinGroups([plain('Waitangi Tribunal'), f.title ? italic(cleanSpace(f.title), 'title') : null], ', ');
      const bracket = wrap(joinGroups([
        f.waiNumber ? plain(cleanSpace(f.waiNumber), 'waiNumber') : null,
        yr ? plain(yr, 'year') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([head, bracket], ' '), { comma: false });
    }

    case 'nz-statute': {
      const titleYr = joinGroups([
        f.title ? italic(cleanSpace(f.title), 'title') : null,
        f.year ? italic(formatYear(f.year), 'year') : null
      ], italic(' '));
      return withEnd(joinGroups([titleYr, wrap(plain('NZ'), '(', ')')], ' '), { comma: false });
    }

    case 'nz-reg': {
      const titleYr = joinGroups([
        f.title ? italic(cleanSpace(f.title), 'title') : null,
        f.year ? italic(formatYear(f.year), 'year') : null
      ], italic(' '));
      const full = joinGroups([titleYr, wrap(plain('NZ'), '(', ')'), f.instrumentNumber ? plain(cleanSpace(f.instrumentNumber), 'instrumentNumber') : null], ' ');
      return withEnd(full, { comma: true });
    }

    /* -------------------- CH 22: SINGAPORE -------------------- */
    case 'sg-legislation': {
      const cap = cleanSpace(f.chapter);
      const rev = cleanSpace(f.revEd);
      if (cap || rev) {
        const bracket = wrap(joinGroups([
          plain('Singapore'),
          cap ? plain(cap, 'chapter') : null,
          rev ? plain(rev, 'revEd') : null
        ], ', '), '(', ')');
        return withEnd(joinGroups([f.title ? italic(cleanSpace(f.title), 'title') : null, bracket], ' '), { comma: false });
      }
      const titleYr = joinGroups([
        f.title ? italic(cleanSpace(f.title), 'title') : null,
        f.year ? italic(formatYear(f.year), 'year') : null
      ], italic(' '));
      return withEnd(joinGroups([titleYr, wrap(plain('Singapore'), '(', ')')], ' '), { comma: false });
    }

    case 'sg-constitution': {
      const bracket = wrap(joinGroups([
        plain('Singapore'),
        f.editionNote ? plain(cleanSpace(f.editionNote), 'editionNote') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([f.title ? italic(cleanSpace(f.title), 'title') : null, bracket], ' '), { comma: false });
    }

    /* -------------------- CH 23: SOUTH AFRICA -------------------- */
    case 'za-legislation': {
      const titleYr = joinGroups([
        f.title ? italic(cleanSpace(f.title), 'title') : null,
        f.year ? italic(formatYear(f.year), 'year') : null
      ], italic(' '));
      const jur = cleanSpace(f.jurisdiction) || 'South Africa';
      return withEnd(joinGroups([titleYr, wrap(plain(jur, 'jurisdiction'), '(', ')')], ' '), { comma: false });
    }

    case 'za-trc': {
      const span = cleanSpace(f.yearSpan) || '1998\u20132003';
      const core = joinGroups([
        joinGroups([plain('Truth and Reconciliation Commission of South Africa'), italic('Report')], ', '),
        wrap(plain(span, 'yearSpan'), '(', ')'),
        f.volume ? flatten('vol ', plain(cleanSpace(f.volume), 'volume')) : null
      ], ' ');
      return withEnd(core, { comma: Boolean(cleanSpace(f.volume)) });
    }

    /* -------------------- CH 24: UNITED KINGDOM -------------------- */
    case 'uk-nominate': {
      const name = cite.omitCaseName ? '' : normalizeCaseName(f.caseName);
      const yr = formatYear(f.year);
      const nom = joinGroups([
        name ? italic(name, 'caseName') : null,
        yr ? wrap(plain(yr, 'year'), '(', ')') : null,
        f.nomVolume ? plain(cleanSpace(f.nomVolume), 'nomVolume') : null,
        f.nomReporter ? plain(cleanSpace(f.nomReporter), 'nomReporter') : null,
        f.nomPage ? plain(cleanSpace(f.nomPage), 'nomPage') : null
      ], ' ');
      const er = joinGroups([
        f.erVolume ? plain(cleanSpace(f.erVolume), 'erVolume') : null,
        plain('ER'),
        f.erPage ? plain(cleanSpace(f.erPage), 'erPage') : null
      ], ' ');
      return withEnd(joinGroups([nom, er], '; '), { comma: true });
    }

    case 'uk-scottish': {
      const name = cite.omitCaseName ? '' : normalizeCaseName(f.caseName);
      const yr = formatYear(f.year);
      const tokens = joinGroups([
        name ? italic(name, 'caseName') : null,
        yr ? plain(yr, 'year') : null,
        f.reporter ? plain(cleanSpace(f.reporter), 'reporter') : null,
        f.firstPage ? plain(cleanSpace(f.firstPage), 'firstPage') : null
      ], ' ');
      return withEnd(tokens, { comma: true });
    }

    case 'uk-act': {
      // AGLC4 r 24.2:
      //  - Modern UK/NI/Scot/Wales (1963+): *Human Rights Act 1998* (UK) s 6(1).
      //  - Pre-1963 Imperial: *Commonwealth of Australia Constitution Act 1900* (Imp) 63 & 64 Vict, c 12, s 9.
      //  - Pre-1963 non-Imperial UK (no jurisdiction): *Factories Act 1961*, 9 & 10 Eliz 2, c 34, s 3.
      const title = cleanSpace(f.title);
      const yr = formatYear(f.year);
      const regnal = cleanSpace(f.regnalCitation);
      const rawJur = f.jurisdiction !== undefined ? cleanSpace(f.jurisdiction) : (regnal ? '' : 'UK');
      const jur = rawJur ? normalizeJurisdiction(rawJur) : '';

      const titleYr = joinGroups([
        title ? italic(title, 'title') : null,
        yr ? italic(yr, 'year') : null
      ], italic(' '));

      let core;
      if (regnal && !jur) {
        // Pre-1963 non-Imperial UK statute: non-italic comma after italic year, then regnal year & chapter
        core = flatten(titleYr, ', ', plain(regnal, 'regnalCitation'));
      } else if (regnal && jur) {
        // Pre-1963 Imperial statute: Title Year (Imp) Regnal, c X
        core = joinGroups([titleYr, wrap(plain(jur, 'jurisdiction'), '(', ')'), plain(regnal, 'regnalCitation')], ' ');
      } else {
        // Modern statute (1963+)
        core = joinGroups([titleYr, jur ? wrap(plain(jur, 'jurisdiction'), '(', ')') : null], ' ');
      }
      // AGLC4 r 24.2.4: comma before pinpoint whenever regnal year & chapter is given!
      return withEnd(core, { comma: Boolean(regnal) });
    }

    case 'uk-si': {
      const titleYr = joinGroups([
        f.title ? italic(cleanSpace(f.title), 'title') : null,
        f.year ? italic(formatYear(f.year), 'year') : null
      ], italic(' '));
      const jur = normalizeJurisdiction(f.jurisdiction) || 'UK';
      const full = joinGroups([titleYr, wrap(plain(jur, 'jurisdiction'), '(', ')'), f.instrumentNumber ? plain(cleanSpace(f.instrumentNumber), 'instrumentNumber') : null], ' ');
      return withEnd(full, { comma: true });
    }

    case 'uk-hansard': {
      const dt = formatDateFull(f.date);
      const polity = cleanSpace(f.polity) || 'United Kingdom';
      const series = cleanSpace(f.seriesTitle) || 'Parliamentary Debates';
      const core = joinGroups([
        plain(polity, 'polity'),
        italic(series, 'seriesTitle'),
        f.chamber ? plain(cleanSpace(f.chamber), 'chamber') : null,
        dt ? plain(dt, 'date') : null,
        f.volume ? flatten('vol ', plain(cleanSpace(f.volume), 'volume')) : null
      ], ', ');
      const speaker = (!bib && f.speaker) ? wrap(plain(cleanSpace(f.speaker), 'speaker'), '(', ')') : [];
      return withEnd(core, { comma: true, afterPin: speaker });
    }

    case 'uk-command': {
      const yr = formatYear(f.year);
      const head = joinGroups([
        f.author ? plain(cleanSpace(f.author), 'author') : null,
        f.title ? italic(cleanSpace(f.title), 'title') : null
      ], ', ');
      const bracket = wrap(joinGroups([
        f.paperNumber ? plain(cleanSpace(f.paperNumber), 'paperNumber') : null,
        yr ? plain(yr, 'year') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([head, bracket], ' '), { comma: false });
    }

    case 'uk-paper': {
      const head = joinGroups([
        f.author ? plain(cleanSpace(f.author), 'author') : null,
        f.title ? italic(cleanSpace(f.title), 'title') : null
      ], ', ');
      const bracket = wrap(joinGroups([
        f.paperRef ? plain(cleanSpace(f.paperRef), 'paperRef') : null,
        f.session ? flatten('Session ', plain(cleanSpace(f.session), 'session')) : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([head, bracket], ' '), { comma: false });
    }

    /* -------------------- CH 25: UNITED STATES -------------------- */
    case 'us-case': {
      // AGLC4 r 25.1: Name, vol Reporter [(Early)] page, pinpoint (Judge) (Court, Year)
      const name = cite.omitCaseName ? '' : normalizeCaseName(f.caseName);
      const rep = joinGroups([
        f.volume ? plain(cleanSpace(f.volume), 'volume') : null,
        f.reporter ? plain(cleanSpace(f.reporter), 'reporter') : null,
        f.earlyReporter ? wrap(plain(cleanSpace(f.earlyReporter), 'earlyReporter'), '(', ')') : null,
        f.firstPage ? plain(cleanSpace(f.firstPage), 'firstPage') : null
      ], ' ');
      const head = joinGroups([
        name ? italic(name, 'caseName') : null,
        rep,
        pin ? plain(pin, 'pinpoint') : null
      ], ', ');
      const yr = formatYear(f.year);
      const bracket = wrap(joinGroups([
        f.court ? formatOrdinalsTokens(f.court, 'court') : null,
        yr ? plain(yr, 'year') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([head, bracket], ' '), { pinHandled: true });
    }

    case 'us-case-unreported': {
      const name = cite.omitCaseName ? '' : normalizeCaseName(f.caseName);
      const dt = formatDateFull(f.date);
      const bracket = wrap(joinGroups([
        f.court ? formatOrdinalsTokens(f.court, 'court') : null,
        f.docketNumber ? plain(cleanSpace(f.docketNumber), 'docketNumber') : null,
        dt ? plain(dt, 'date') : null
      ], ', '), '(', ')');
      const pinTok = !bib
        ? (f.slipOp
          ? (pin ? flatten('slip op ', plain(pin, 'pinpoint')) : [plain('slip op')])
          : (pin ? [plain(pin, 'pinpoint')] : null))
        : null;
      return withEnd(joinGroups([name ? italic(name, 'caseName') : null, bracket, pinTok], ' '), { pinHandled: true });
    }

    case 'us-statute': {
      const codeName = cleanSpace(f.codeName) || 'USC';
      const titleAndOrig = joinGroups([
        f.title ? italic(cleanSpace(f.title), 'title') : null,
        f.origPinpoint ? plain(cleanSpace(f.origPinpoint), 'origPinpoint') : null
      ], ' ');
      const codePart = joinGroups([
        f.codeTitle ? plain(cleanSpace(f.codeTitle), 'codeTitle') : null,
        plain(codeName, 'codeName'),
        f.sections ? plain(cleanSpace(f.sections), 'sections') : null
      ], ' ');
      const head = joinGroups([
        titleAndOrig,
        codePart
      ], ', ');
      const yr = formatYear(f.year);
      const supp = cleanSpace(f.supplement);
      const yrAndSupp = yr && supp ? flatten(plain(yr, 'year'), ' & ', plain(supp, 'supplement')) : (yr ? plain(yr, 'year') : (supp ? plain(supp, 'supplement') : null));
      const pubYr = wrap(joinGroups([
        f.publisher ? plain(cleanSpace(f.publisher), 'publisher') : null,
        yrAndSupp
      ], ' '), '(', ')');
      return withEnd(joinGroups([head, pubYr], ' '), { comma: false });
    }

    case 'us-session-law': {
      const statCite = joinGroups([
        f.volume ? plain(cleanSpace(f.volume), 'volume') : null,
        f.sessionSeries ? plain(cleanSpace(f.sessionSeries), 'sessionSeries') : null,
        f.firstPage ? plain(cleanSpace(f.firstPage), 'firstPage') : null
      ], ' ');
      // AGLC4 r 25.3.1 (p 280): unnamed session laws ("Act of 29 January 1937") are NOT italicised!
      const titleTok = f.title
        ? (f.unnamed ? plain(cleanSpace(f.title), 'title') : italic(cleanSpace(f.title), 'title'))
        : null;
      const core = joinGroups([
        titleTok,
        f.lawNumber ? plain(cleanSpace(f.lawNumber), 'lawNumber') : null,
        f.origPinpoint ? plain(cleanSpace(f.origPinpoint), 'origPinpoint') : null,
        statCite
      ], ', ');
      const yr = formatYear(f.year);
      const pubYr = wrap(joinGroups([
        f.publisher ? plain(cleanSpace(f.publisher), 'publisher') : null,
        yr ? plain(yr, 'year') : null
      ], ' '), '(', ')');
      return withEnd(core, { comma: true, afterPin: pubYr });
    }

    case 'us-constitution': {
      return withEnd([italic(cleanSpace(f.title) || 'United States Constitution', 'title')], { comma: false });
    }

    case 'us-reg': {
      const cn = cleanSpace(f.codeName) || 'CFR';
      const isFedReg = /^Fed\s+Reg$/i.test(cn);
      const codePart = joinGroups([
        f.codeTitle ? plain(cleanSpace(f.codeTitle), 'codeTitle') : null,
        plain(cn, 'codeName'),
        f.sections ? plain(cleanSpace(f.sections), 'sections') : null
      ], ' ');
      const head = joinGroups([
        f.title ? italic(cleanSpace(f.title), 'title') : null,
        codePart
      ], ', ');
      const dt = formatDateFull(f.date);
      const dtBracket = dt ? wrap(plain(dt, 'date'), '(', ')') : [];
      if (isFedReg && pin) {
        // AGLC4 r 25.5.1: 74 Fed Reg 68983, 68985 (30 December 2009)
        return withEnd(flatten(head, ', ', plain(pin, 'pinpoint')), { pinHandled: true, afterPin: dtBracket });
      }
      return withEnd(joinGroups([head, dtBracket], ' '), { comma: false });
    }

    case 'us-congress-debate': {
      const core = joinGroups([
        f.volume ? plain(cleanSpace(f.volume), 'volume') : null,
        italic('Congressional Record'),
        f.page ? plain(cleanSpace(f.page), 'page') : null,
        (!bib && f.speaker) ? wrap(plain(cleanSpace(f.speaker), 'speaker'), '(', ')') : null,
        f.editionNote ? wrap(plain(cleanSpace(f.editionNote), 'editionNote'), '(', ')') : null
      ], ' ');
      return withEnd(core, { comma: false });
    }

    case 'us-congress-bill': {
      const yrRaw = cleanSpace(f.year);
      const yrTok = yrRaw ? wrap(plain(/^\d{4}$/.test(yrRaw) ? yrRaw : formatDateFull(yrRaw), 'year'), '(', ')') : null;
      const head = joinGroups([
        f.title ? plain(cleanSpace(f.title), 'title') : null,
        f.billNumber ? plain(cleanSpace(f.billNumber), 'billNumber') : null,
        f.congress ? formatOrdinalsTokens(f.congress, 'congress') : null,
        f.statOrRecord ? parseInlineRichTokens(f.statOrRecord, { baseItalic: false, fieldName: 'statOrRecord' }) : null
      ], ', ');
      return withEnd(joinGroups([head, yrTok], ' '), { comma: false });
    }

    case 'us-restatement': {
      const dt = formatDateFull(f.year);
      const head = joinGroups([
        plain('American Law Institute'),
        f.title ? italic(cleanSpace(f.title), 'title') : null
      ], ', ');
      return withEnd(joinGroups([head, dt ? wrap(plain(dt, 'year'), '(', ')') : null], ' '), { comma: false });
    }

    /* -------------------- CH 26: OTHER FOREIGN -------------------- */
    case 'foreign-case': {
      const dt = formatDateFull(f.date);
      const court = bilingualPair(f.courtOriginal, f.courtEnglish, 'courtOriginal', 'courtEnglish', false);
      const head = joinGroups([
        (!cite.omitCaseName && f.caseName) ? italic(normalizeCaseName(f.caseName), 'caseName') : null,
        f.unreportedPrefix ? plain('Unreported', 'unreportedPrefix') : null,
        court,
        f.caseNumber ? plain(cleanSpace(f.caseNumber), 'caseNumber') : null,
        dt ? plain(dt, 'date') : null
      ], ', ');
      const rep = cleanSpace(f.reportedIn);
      const full = rep ? flatten(head, ' reported in ', plain(rep, 'reportedIn')) : head;
      return withEnd(full, { comma: true, afterPin: bib ? [] : translationTag(f.translation) });
    }

    case 'foreign-legislation': {
      const title = bilingualPair(f.titleOriginal, f.titleEnglish, 'titleOriginal', 'titleEnglish', true);
      const jur = cleanSpace(f.jurisdiction);
      const other = cleanSpace(f.otherInfo);
      const full = joinGroups([
        title,
        jur ? wrap(plain(jur, 'jurisdiction'), '(', ')') : null,
        other ? plain(other, 'otherInfo') : null
      ], ' ');
      return withEnd(full, { comma: Boolean(other), afterPin: bib ? [] : translationTag(f.translation) });
    }

    default:
      return null;
  }
}
