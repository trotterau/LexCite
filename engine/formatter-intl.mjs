/**
 * LexCite AGLC4 Part IV (Chapters 8–14) International Materials Formatter
 *
 * Pure deterministic formatting for Treaties, MOUs, UN Materials, ICJ/PCIJ,
 * International Arbitral Decisions, International Criminal Tribunals, WTO/GATT,
 * EU, ECHR, and other Supranational Courts & Institutions.
 */

import { plain, italic, flatten, joinGroups, wrap, singleQuote } from './tokens.mjs';
import {
  cleanSpace, formatAuthors, formatDateFull, formatYear, normalizeCaseName, formatOrdinalsTokens
} from './rules.mjs';

function creatorsByRole(source, role) {
  return (source.creators || []).filter((c) => (c.role || 'author') === role);
}

function urlWithArchive(url, archivedAt) {
  const u = cleanSpace(url).replace(/^<|>$/g, '');
  if (!u) return [];
  const base = flatten('<', plain(u, 'url'), '>');
  const arch = cleanSpace(archivedAt).replace(/^<|>$/g, '');
  if (!arch) return base;
  return flatten(base, ', archived at <', plain(arch, 'archivedAt'), '>');
}

/**
 * Format an International source (Ch 8–14). Returns Token[] or null if not handled here.
 */
export function formatIntlCore(source, { bib = false, pin = '', cite = {}, withEnd }) {
  const f = source.fields || {};

  switch (source.type) {
    /* -------------------- CH 8: TREATIES & MOUs -------------------- */
    case 'treaty': {
      const opened = formatDateFull(f.dateOpened);
      const signed = formatDateFull(f.dateSigned);
      const sameDay = formatDateFull(f.signedAndInForce);
      const inForceRaw = cleanSpace(f.dateInForce);

      let statusBracket = [];
      if (sameDay) {
        statusBracket = wrap(flatten('signed and entered into force ', plain(sameDay, 'signedAndInForce')), '(', ')');
      } else if (inForceRaw) {
        statusBracket = wrap(
          /^not yet in force$/i.test(inForceRaw)
            ? plain('not yet in force', 'dateInForce')
            : flatten('entered into force ', plain(formatDateFull(inForceRaw), 'dateInForce')),
          '(', ')'
        );
      }

      const core = joinGroups([
        f.title ? italic(cleanSpace(f.title), 'title') : null,
        f.parties ? plain(cleanSpace(f.parties), 'parties') : null,
        (!sameDay && opened) ? flatten('opened for signature ', plain(opened, 'dateOpened')) : null,
        (!sameDay && signed) ? flatten('signed ', plain(signed, 'dateSigned')) : null,
        f.treatySeries ? plain(cleanSpace(f.treatySeries), 'treatySeries') : null
      ], ', ');
      // AGLC4 rr 12.1.1 & 13.1.1: optional annex & annexed instrument title (e.g. WTO Marrakesh annex 1A ('*GATT 1994*'))
      const annexPart = joinGroups([
        cleanSpace(f.annex) ? plain(cleanSpace(f.annex), 'annex') : null,
        cleanSpace(f.annexTitle) ? wrap(singleQuote(italic(cleanSpace(f.annexTitle), 'annexTitle')), '(', ')') : null
      ], ' ');
      return withEnd(joinGroups([core, statusBracket, annexPart], ' '), { comma: false });
    }

    case 'mou': {
      const title = cleanSpace(f.title);
      const hasMouInTitle = /memorandum of understanding/i.test(title);
      const signed = formatDateFull(f.dateSigned);
      const core = joinGroups([
        title ? italic(title, 'title') : null,
        f.parties ? plain(cleanSpace(f.parties), 'parties') : null,
        signed ? flatten('signed ', plain(signed, 'dateSigned')) : null,
        f.treatySeries ? plain(cleanSpace(f.treatySeries), 'treatySeries') : null
      ], ', ');
      const tag = hasMouInTitle ? [] : wrap(plain('Memorandum of Understanding'), '(', ')');
      const full = joinGroups([core, tag], ' ');
      return withEnd(full, {
        comma: hasMouInTitle,
        afterPin: bib ? [] : urlWithArchive(f.url, f.archivedAt)
      });
    }

    /* -------------------- CH 9: UNITED NATIONS -------------------- */
    case 'un-charter': {
      const title = cleanSpace(f.title) || 'Charter of the United Nations';
      return withEnd([italic(title, 'title')], { comma: false });
    }

    case 'un-document': {
      const authors = formatAuthors(creatorsByRole(source, 'author'), { bib });
      const rawDocNum = cleanSpace(f.docNumber);
      const explicitSeries = cleanSpace(f.docSeries);
      const effectiveSeries = explicitSeries
        ? plain(explicitSeries, 'docSeries')
        : (rawDocNum && !/^(?:UN\s+Doc|Doc\s+No|Sales\s+No)\b/i.test(rawDocNum) ? plain('UN Doc', 'docSeries') : null);
      const docPart = joinGroups([
        effectiveSeries,
        rawDocNum ? plain(rawDocNum, 'docNumber') : null
      ], ' ');
      const head = joinGroups([
        authors ? plain(authors, 'creators') : null,
        f.title ? formatOrdinalsTokens(f.title, 'title', { italic: true }) : null,
        f.resolutionNumber ? plain(cleanSpace(f.resolutionNumber), 'resolutionNumber') : null,
        f.officialRecords ? formatOrdinalsTokens(f.officialRecords, 'officialRecords') : null,
        docPart
      ], ', ');
      const dt = formatDateFull(f.date);
      const adopted = formatDateFull(f.adoptedDate);
      const bracket = wrap(joinGroups([
        dt ? plain(dt, 'date') : null,
        adopted ? flatten('adopted ', plain(adopted, 'adoptedDate')) : null
      ], ', '), '(', ')');
      // AGLC4 r 9.2.12: optional annex & annexed title
      const annexPart = joinGroups([
        cleanSpace(f.annex) ? plain(cleanSpace(f.annex), 'annex') : null,
        cleanSpace(f.annexTitle) ? wrap(singleQuote(italic(cleanSpace(f.annexTitle), 'annexTitle')), '(', ')') : null
      ], ' ');
      return withEnd(joinGroups([head, bracket, annexPart], ' '), { comma: false });
    }

    case 'un-committee-decision': {
      const dt = formatDateFull(f.date);
      const head = joinGroups([
        f.committee ? plain(cleanSpace(f.committee), 'committee') : null,
        f.title ? italic(cleanSpace(f.title), 'title') : null,
        f.session ? formatOrdinalsTokens(f.session, 'session') : null,
        f.docNumber ? flatten('UN Doc ', plain(cleanSpace(f.docNumber), 'docNumber')) : null
      ], ', ');
      const bracket = dt ? wrap(plain(dt, 'date'), '(', ')') : [];
      return withEnd(joinGroups([head, bracket], ' '), { comma: false });
    }

    case 'un-communication': {
      const authors = formatAuthors(creatorsByRole(source, 'author'), { bib });
      const dt = formatDateFull(f.date);
      const toClause = joinGroups([
        f.docType ? plain(cleanSpace(f.docType), 'docType') : plain('Communication'),
        f.committee ? flatten('to the ', plain(cleanSpace(f.committee), 'committee')) : null,
        f.caseName ? flatten('in ', italic(normalizeCaseName(f.caseName), 'caseName')) : null
      ], ' ');
      const head = joinGroups([
        authors ? plain(authors, 'creators') : null,
        f.title ? singleQuote(plain(cleanSpace(f.title), 'title')) : null,
        toClause,
        dt ? plain(dt, 'date') : null
      ], ', ');
      return withEnd(head, { comma: true, afterPin: bib ? [] : urlWithArchive(f.url, f.archivedAt) });
    }

    case 'un-yearbook': {
      const authors = formatAuthors(creatorsByRole(source, 'author'), { bib });
      const head = joinGroups([
        authors ? plain(authors, 'creators') : null,
        f.title ? singleQuote(plain(cleanSpace(f.title), 'title')) : null
      ], ', ');
      const yr = formatYear(f.year);
      const byYear = Boolean(f.byYear) || !cleanSpace(f.volume);
      const yrTok = yr ? wrap(plain(yr, 'year'), byYear ? '[' : '(', byYear ? ']' : ')') : [];
      const pub = joinGroups([
        yrTok,
        f.volume ? plain(cleanSpace(f.volume), 'volume') : null,
        f.yearbookTitle ? italic(cleanSpace(f.yearbookTitle), 'yearbookTitle') : null,
        f.firstPage ? plain(cleanSpace(f.firstPage), 'firstPage') : null
      ], ' ');
      return withEnd(joinGroups([head, pub], ' '), { comma: true });
    }

    /* -------------------- CH 10: ICJ & PCIJ -------------------- */
    case 'icj-statute': {
      if (cleanSpace(f.court) || cleanSpace(f.adoptedDate)) {
        const head = joinGroups([
          f.court ? plain(cleanSpace(f.court), 'court') : null,
          f.title ? italic(cleanSpace(f.title), 'title') : null
        ], ', ');
        const dt = formatDateFull(f.adoptedDate);
        const bracket = dt ? wrap(flatten('adopted ', plain(dt, 'adoptedDate')), '(', ')') : [];
        return withEnd(joinGroups([head, bracket], ' '), { comma: false });
      }
      return withEnd([italic(cleanSpace(f.title) || 'Statute of the International Court of Justice', 'title')], { comma: false });
    }

    case 'icj-case': {
      const name = cite.omitCaseName ? '' : normalizeCaseName(f.caseName);
      const yr = formatYear(f.year);
      const rep = cleanSpace(f.reporter) || 'ICJ Rep';
      const tokens = joinGroups([
        name ? italic(name, 'caseName') : null,
        yr ? wrap(plain(yr, 'year'), '[', ']') : null,
        plain(rep, 'reporter'),
        f.firstPage ? plain(cleanSpace(f.firstPage), 'firstPage') : null
      ], ' ');
      return withEnd(tokens, { comma: true });
    }

    case 'icj-pleadings': {
      const head = joinGroups([
        f.docTitle ? singleQuote(plain(cleanSpace(f.docTitle), 'docTitle')) : null,
        f.caseName ? italic(normalizeCaseName(f.caseName), 'caseName') : null
      ], ', ');
      const yr = formatYear(f.year);
      const series = cleanSpace(f.series) || 'ICJ Pleadings';
      const isPcij = /^PCIJ/i.test(series);
      const citePart = isPcij
        ? joinGroups([
          joinGroups([yr ? wrap(plain(yr, 'year'), '[', ']') : null, plain(series, 'series')], ' '),
          f.firstPage ? plain(cleanSpace(f.firstPage), 'firstPage') : null
        ], ', ')
        : joinGroups([
          yr ? wrap(plain(yr, 'year'), '[', ']') : null,
          f.volume ? plain(cleanSpace(f.volume), 'volume') : null,
          plain(series, 'series'),
          f.firstPage ? plain(cleanSpace(f.firstPage), 'firstPage') : null
        ], ' ');
      return withEnd(joinGroups([head, citePart], ' '), { comma: true });
    }

    case 'icj-unreported': {
      const name = cite.omitCaseName ? '' : normalizeCaseName(f.caseName);
      const dt = formatDateFull(f.date);
      const bracket = wrap(joinGroups([
        plain('International Court of Justice'),
        f.generalListNo ? flatten('General List No ', plain(cleanSpace(f.generalListNo), 'generalListNo')) : null,
        dt ? plain(dt, 'date') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([name ? italic(name, 'caseName') : null, bracket], ' '), { comma: false });
    }

    case 'icj-unreported-pleadings': {
      // AGLC4 r 10.4.2: ‘Document Title’, *Case Name* (International Court of Justice, General List No X, Full Date) Pinpoint.
      const head = joinGroups([
        f.docTitle ? singleQuote(plain(cleanSpace(f.docTitle), 'docTitle')) : null,
        f.caseName ? italic(normalizeCaseName(f.caseName), 'caseName') : null
      ], ', ');
      const dt = formatDateFull(f.date);
      const bracket = wrap(joinGroups([
        plain('International Court of Justice'),
        f.generalListNo ? flatten('General List No ', plain(cleanSpace(f.generalListNo), 'generalListNo')) : null,
        dt ? plain(dt, 'date') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([head, bracket], ' '), { comma: false });
    }

    /* -------------------- CH 11: INTERNATIONAL ARBITRAL -------------------- */
    case 'intl-arbitral-reported': {
      const name = cite.omitCaseName ? '' : normalizeCaseName(f.caseName);
      const yr = formatYear(f.year);
      const sq = Boolean(f.squareYear) || !cleanSpace(f.volume);
      const tokens = joinGroups([
        name ? italic(name, 'caseName') : null,
        yr ? wrap(plain(yr, 'year'), sq ? '[' : '(', sq ? ']' : ')') : null,
        f.volume ? plain(cleanSpace(f.volume), 'volume') : null,
        f.reporter ? plain(cleanSpace(f.reporter), 'reporter') : null,
        f.firstPage ? plain(cleanSpace(f.firstPage), 'firstPage') : null
      ], ' ');
      return withEnd(tokens, { comma: true });
    }

    case 'intl-arbitral-unreported': {
      const name = cite.omitCaseName ? '' : normalizeCaseName(f.caseName);
      const dt = formatDateFull(f.date);
      const bracket = wrap(joinGroups([
        f.tribunal ? plain(cleanSpace(f.tribunal), 'tribunal') : null,
        f.caseNumber ? plain(cleanSpace(f.caseNumber), 'caseNumber') : null,
        dt ? plain(dt, 'date') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([name ? italic(name, 'caseName') : null, bracket], ' '), { comma: false });
    }

    /* -------------------- CH 12: INTERNATIONAL CRIMINAL TRIBUNALS -------------------- */
    case 'icc-rules': {
      const dt = formatDateFull(f.adoptedDate);
      const rawDoc = cleanSpace(f.docNumber);
      const docTok = rawDoc
        ? (/^Doc\s+No\b/i.test(rawDoc) ? plain(rawDoc, 'docNumber') : flatten('Doc No ', plain(rawDoc, 'docNumber')))
        : null;
      const head = joinGroups([
        f.tribunal ? plain(cleanSpace(f.tribunal), 'tribunal') : null,
        f.title ? italic(cleanSpace(f.title), 'title') : null,
        docTok
      ], ', ');
      const bracket = dt ? wrap(flatten('adopted ', plain(dt, 'adoptedDate')), '(', ')') : [];
      return withEnd(joinGroups([head, bracket], ' '), { comma: false });
    }

    case 'icc-case': {
      const name = cite.omitCaseName ? '' : normalizeCaseName(f.caseName);
      const dt = formatDateFull(f.date);
      const bracket = wrap(joinGroups([
        f.tribunal ? plain(cleanSpace(f.tribunal), 'tribunal') : null,
        f.chamber ? plain(cleanSpace(f.chamber), 'chamber') : null,
        f.caseNumber ? plain(cleanSpace(f.caseNumber), 'caseNumber') : null,
        dt ? plain(dt, 'date') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([name ? italic(name, 'caseName') : null, bracket], ' '), { comma: false });
    }

    case 'icc-case-reported': {
      const name = cite.omitCaseName ? '' : normalizeCaseName(f.caseName);
      const yr = formatYear(f.year);
      const core = joinGroups([
        name ? italic(name, 'caseName') : null,
        yr ? wrap(plain(yr, 'year'), '(', ')') : null,
        f.volume ? plain(cleanSpace(f.volume), 'volume') : null,
        f.reporter ? plain(cleanSpace(f.reporter), 'reporter') : null,
        f.firstPage ? plain(cleanSpace(f.firstPage), 'firstPage') : null
      ], ' ');
      const trib = f.tribunal ? wrap(plain(cleanSpace(f.tribunal), 'tribunal'), '(', ')') : [];
      return withEnd(core, { comma: true, afterPin: trib });
    }

    /* -------------------- CH 13: WTO & GATT -------------------- */
    case 'wto-doc': {
      const docPart = joinGroups([
        f.docSeries ? plain(cleanSpace(f.docSeries), 'docSeries') : null,
        f.docNumber ? plain(cleanSpace(f.docNumber), 'docNumber') : null
      ], ' ');
      const head = joinGroups([
        f.title ? italic(cleanSpace(f.title), 'title') : null,
        docPart
      ], ', ');
      const dt = formatDateFull(f.date);
      const adopted = formatDateFull(f.adoptedDate);
      const dateBracket = wrap(joinGroups([
        dt ? plain(dt, 'date') : null,
        adopted ? flatten('adopted ', plain(adopted, 'adoptedDate')) : null
      ], ', '), '(', ')');
      const descBracket = f.description ? wrap(plain(cleanSpace(f.description), 'description'), '(', ')') : [];
      const bisd = f.bisd ? [plain(cleanSpace(f.bisd), 'bisd')] : [];
      const full = joinGroups([head, dateBracket, descBracket, bisd], ' ');
      return withEnd(full, { comma: Boolean(cleanSpace(f.bisd)) });
    }

    case 'wto-panel': {
      const docPart = joinGroups([
        f.docSeries ? plain(cleanSpace(f.docSeries), 'docSeries') : null,
        f.docNumber ? plain(cleanSpace(f.docNumber), 'docNumber') : null
      ], ' ');
      const head = joinGroups([
        f.reportingBody ? plain(cleanSpace(f.reportingBody), 'reportingBody') : null,
        f.caseName ? italic(cleanSpace(f.caseName), 'caseName') : null,
        docPart
      ], ', ');
      const dt = formatDateFull(f.date);
      const status = cleanSpace(f.adoptionStatus);
      const dateBracket = wrap(joinGroups([
        dt ? plain(dt, 'date') : null,
        status ? plain(status, 'adoptionStatus') : null
      ], ', '), '(', ')');
      const repCite = f.reportCite ? [plain(cleanSpace(f.reportCite), 'reportCite')] : [];
      const full = joinGroups([head, dateBracket, repCite], ' ');
      return withEnd(full, { comma: Boolean(cleanSpace(f.reportCite)) });
    }

    /* -------------------- CH 14: SUPRANATIONAL (EU / ECHR / IACtHR / ACtHPR) -------------------- */
    case 'eu-oj': {
      const yr = formatYear(f.year);
      const tokens = joinGroups([
        f.title ? italic(cleanSpace(f.title), 'title') : null,
        yr ? wrap(plain(yr, 'year'), '[', ']') : null,
        f.ojSeries ? plain(cleanSpace(f.ojSeries), 'ojSeries') : null
      ], ' ');
      return withEnd(tokens, { comma: true });
    }

    case 'eu-court': {
      const name = cite.omitCaseName ? '' : normalizeCaseName(f.caseName);
      if (f.reported) {
        const yr = formatYear(f.year);
        const tokens = joinGroups([
          name ? italic(name, 'caseName') : null,
          f.caseNumber ? wrap(plain(cleanSpace(f.caseNumber), 'caseNumber'), '(', ')') : null,
          yr ? wrap(plain(yr, 'year'), '[', ']') : null,
          f.volume ? plain(cleanSpace(f.volume), 'volume') : null,
          plain(cleanSpace(f.reporter) || 'ECR', 'reporter'),
          f.firstPage ? plain(cleanSpace(f.firstPage), 'firstPage') : null
        ], ' ');
        return withEnd(tokens, { comma: true });
      }
      const dt = formatDateFull(f.date);
      const bracket = wrap(joinGroups([
        f.court ? plain(cleanSpace(f.court), 'court') : null,
        f.caseNumber ? plain(cleanSpace(f.caseNumber), 'caseNumber') : null,
        f.ecli ? plain(cleanSpace(f.ecli), 'ecli') : null,
        dt ? plain(dt, 'date') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([name ? italic(name, 'caseName') : null, bracket], ' '), { comma: false });
    }

    case 'echr-case': {
      const name = cite.omitCaseName ? '' : normalizeCaseName(f.caseName);
      const mode = cleanSpace(f.mode || 'post1996').toLowerCase();
      if (mode === 'unreported') {
        const dt = formatDateFull(f.date);
        const bracket = wrap(joinGroups([
          plain('European Court of Human Rights'),
          f.chamber ? plain(cleanSpace(f.chamber), 'chamber') : null,
          f.applicationNo ? plain(cleanSpace(f.applicationNo), 'applicationNo') : null,
          dt ? plain(dt, 'date') : null
        ], ', '), '(', ')');
        return withEnd(joinGroups([name ? italic(name, 'caseName') : null, bracket], ' '), { comma: false });
      }
      const yr = formatYear(f.year);
      if (mode === 'sera') {
        const rep = cleanSpace(f.reporter) || 'Eur Court HR (ser A)';
        const tokens = joinGroups([
          name ? italic(name, 'caseName') : null,
          yr ? wrap(plain(yr, 'year'), '(', ')') : null,
          f.volume ? plain(cleanSpace(f.volume), 'volume') : null,
          plain(rep, 'reporter'),
          f.firstPage ? plain(cleanSpace(f.firstPage), 'firstPage') : null
        ], ' ');
        return withEnd(tokens, { comma: Boolean(cleanSpace(f.firstPage)) });
      }
      // post1996 default: [Year] Vol Eur Court HR Page
      const rep = cleanSpace(f.reporter) || 'Eur Court HR';
      const tokens = joinGroups([
        name ? italic(name, 'caseName') : null,
        yr ? wrap(plain(yr, 'year'), '[', ']') : null,
        f.volume ? plain(cleanSpace(f.volume), 'volume') : null,
        plain(rep, 'reporter'),
        f.firstPage ? plain(cleanSpace(f.firstPage), 'firstPage') : null
      ], ' ');
      return withEnd(tokens, { comma: true });
    }

    case 'echr-pleading': {
      // AGLC4 r 14.3.2 p 203: ‘Document Title’, *Parties* [Year] Eur Court HR (ser B) Starting Page, Pinpoint.
      const head = joinGroups([
        f.docTitle ? singleQuote(plain(cleanSpace(f.docTitle), 'docTitle')) : null,
        f.caseName ? italic(normalizeCaseName(f.caseName), 'caseName') : null
      ], ', ');
      const yrRaw = cleanSpace(f.year).replace(/-/g, '\u2013');
      const citePart = joinGroups([
        yrRaw ? wrap(plain(yrRaw, 'year'), '[', ']') : null,
        plain('Eur Court HR (ser B)'),
        f.firstPage ? plain(cleanSpace(f.firstPage), 'firstPage') : null
      ], ' ');
      return withEnd(joinGroups([head, citePart], ' '), { comma: true });
    }

    case 'echr-commission': {
      const name = cite.omitCaseName ? '' : normalizeCaseName(f.caseName);
      const yr = formatYear(f.year);
      const tokens = joinGroups([
        name ? italic(name, 'caseName') : null,
        yr ? wrap(plain(yr, 'year'), '(', ')') : null,
        f.volume ? plain(cleanSpace(f.volume), 'volume') : null,
        plain('Eur Comm HR'),
        f.firstPage ? plain(cleanSpace(f.firstPage), 'firstPage') : null
      ], ' ');
      return withEnd(tokens, { comma: true });
    }

    case 'supranational-case': {
      const name = cite.omitCaseName ? '' : normalizeCaseName(f.caseName);
      const dt = formatDateFull(f.date);
      const bracket = wrap(joinGroups([
        f.court ? plain(cleanSpace(f.court), 'court') : null,
        f.caseNumber ? plain(cleanSpace(f.caseNumber), 'caseNumber') : null,
        dt ? plain(dt, 'date') : null
      ], ', '), '(', ')');
      return withEnd(joinGroups([name ? italic(name, 'caseName') : null, bracket], ' '), { comma: false });
    }

    case 'supranational-doc': {
      const kind = cleanSpace(f.kind || 'document').toLowerCase();
      const dt = formatDateFull(f.date);
      if (kind === 'rules') {
        const head = joinGroups([
          f.organisation ? plain(cleanSpace(f.organisation), 'organisation') : null,
          f.title ? italic(cleanSpace(f.title), 'title') : null
        ], ', ');
        const bracket = dt ? wrap(flatten('adopted ', plain(dt, 'date')), '(', ')') : [];
        return withEnd(joinGroups([head, bracket], ' '), { comma: false });
      }
      if (kind === 'pleading') {
        const head = joinGroups([
          f.title ? singleQuote(plain(cleanSpace(f.title), 'title')) : null,
          f.caseName ? italic(normalizeCaseName(f.caseName), 'caseName') : null
        ], ', ');
        const bracket = wrap(joinGroups([
          f.organisation ? plain(cleanSpace(f.organisation), 'organisation') : null,
          f.docNumber ? plain(cleanSpace(f.docNumber), 'docNumber') : null,
          dt ? plain(dt, 'date') : null
        ], ', '), '(', ')');
        return withEnd(joinGroups([head, bracket], ' '), { comma: false });
      }
      // Institutional document (r 14.5)
      const tokens = joinGroups([
        f.organisation ? plain(cleanSpace(f.organisation), 'organisation') : null,
        f.body ? plain(cleanSpace(f.body), 'body') : null,
        f.title ? italic(cleanSpace(f.title), 'title') : null,
        f.docNumber ? plain(cleanSpace(f.docNumber), 'docNumber') : null,
        f.session ? formatOrdinalsTokens(f.session, 'session') : null,
        dt ? plain(dt, 'date') : null
      ], ', ');
      return withEnd(tokens, { comma: true });
    }

    default:
      return null;
  }
}
