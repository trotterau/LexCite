/**
 * LexCite Standard Bibliographic Exporters (Zero External Dependencies)
 *
 * Exports LexCite AGLC4 libraries into standard academic exchange formats:
 *  - BibTeX (.bib)
 *  - RIS (.ris — Zotero, EndNote, Mendeley, Paperpile)
 *  - CSL-JSON (.json — Zotero / Pandoc / Citeproc)
 */

import { cleanSpace, formatYear } from './rules.mjs';
import { summarizeSource } from './formatter.mjs';

function escBib(val) {
  return String(val ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .trim();
}

function makeCiteKey(src, used) {
  const sum = summarizeSource(src);
  const firstAuthor = (src.creators || []).find((c) => (c.role || 'author') === 'author') || (src.creators || [])[0];
  const baseWord = (firstAuthor?.last || sum.title || 'source')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '')
    .slice(0, 18) || 'source';
  const yr = sum.year || 'nd';
  let key = `${baseWord.toLowerCase()}${yr}`;
  let n = 2;
  while (used.has(key)) key = `${baseWord.toLowerCase()}${yr}_${n++}`;
  used.add(key);
  return key;
}

function formatBibAuthors(creators, role = 'author') {
  return (creators || [])
    .filter((c) => (c.role || 'author') === role)
    .map((c) => {
      if (c.single || !c.first) return `{${escBib(c.last || c.first || '')}}`;
      return `${escBib(c.last)}, ${escBib(c.first)}`;
    })
    .filter(Boolean)
    .join(' and ');
}

function bibEntryType(type) {
  if (type === 'journal-article' || type === 'journal-online' || type === 'journal-symposium' || type === 'cn-secondary') return 'article';
  if (type === 'book' || type === 'book-edited' || type === 'cn-book' || type === 'audiobook' || type === 'us-restatement') return 'book';
  if (type === 'book-chapter') return 'incollection';
  if (type === 'conference-paper') return 'inproceedings';
  if (type === 'thesis') return 'phdthesis';
  if (type === 'report' || type === 'working-paper' || type === 'uk-command' || type === 'uk-paper') return 'techreport';
  return 'misc';
}

export function exportToBibTeX(sources) {
  const used = new Set();
  const entries = [];
  for (const src of sources || []) {
    const f = src.fields || {};
    const sum = summarizeSource(src);
    const kind = bibEntryType(src.type);
    const key = makeCiteKey(src, used);
    const lines = [`@${kind}{${key},`];
    const add = (k, v) => {
      const s = cleanSpace(v);
      if (s) lines.push(`  ${k} = {${escBib(s)}},`);
    };

    const authors = formatBibAuthors(src.creators, 'author');
    const editors = formatBibAuthors(src.creators, 'editor');
    if (authors) lines.push(`  author = {${authors}},`);
    if (editors) lines.push(`  editor = {${editors}},`);
    add('title', f.caseName || f.title || sum.title);
    add('booktitle', f.bookTitle);
    add('journal', f.journal || f.reporter || f.court || f.newspaper);
    add('year', sum.year || formatYear(f.year || f.date));
    add('volume', f.volume || f.erVolume);
    add('number', f.issue || f.judgmentNumber || f.reportNumber || f.docNumber || f.caseNumber);
    add('pages', f.firstPage || f.articleNumber || f.erPage);
    add('publisher', f.publisher);
    add('edition', f.edition);
    add('institution', f.institution || f.university || f.body);
    add('url', f.url || src.sourceUrl);
    add('note', `AGLC4 type: ${src.type}${f.jurisdiction ? ` (${f.jurisdiction})` : ''}`);

    // Remove trailing comma on last field
    if (lines.length > 1) lines[lines.length - 1] = lines[lines.length - 1].replace(/,$/, '');
    lines.push('}');
    entries.push(lines.join('\n'));
  }
  return entries.join('\n\n') + (entries.length ? '\n' : '');
}

function risType(type) {
  if (/case|court|icj|icc|echr|eu-court|uk-nominate|uk-scottish|nz-maori/.test(type)) return 'CASE';
  if (/act|bill|delegated|constitution|statute|law|code|reg|eu-oj|uk-si/.test(type)) return 'STAT';
  if (/journal|cn-secondary/.test(type)) return 'JOUR';
  if (type === 'book-chapter') return 'CHAP';
  if (/book|restatement/.test(type)) return 'BOOK';
  if (/report|working-paper|uk-command|uk-paper|un-document|wto/.test(type)) return 'RPRT';
  if (type === 'thesis') return 'THES';
  if (type === 'conference-paper') return 'CPAPER';
  if (type === 'newspaper') return 'NEWS';
  if (type === 'magazine') return 'MGZN';
  if (type === 'dictionary') return 'DICT';
  if (type === 'encyclopedia') return 'ENCYC';
  if (/webpage|social-media|blog/.test(type)) return 'ELEC';
  return 'GEN';
}

export function exportToRIS(sources) {
  const blocks = [];
  for (const src of sources || []) {
    const f = src.fields || {};
    const sum = summarizeSource(src);
    const lines = [`TY  - ${risType(src.type)}`];
    const add = (tag, v) => {
      const s = cleanSpace(v);
      if (s) lines.push(`${tag}  - ${s}`);
    };

    add('TI', f.caseName || f.title || sum.title);
    for (const c of src.creators || []) {
      const role = c.role || 'author';
      const tag = role === 'editor' ? 'ED' : 'AU';
      const name = (c.single || !c.first) ? cleanSpace(c.last || c.first) : `${cleanSpace(c.last)}, ${cleanSpace(c.first)}`;
      if (name) lines.push(`${tag}  - ${name}`);
    }
    add('T2', f.bookTitle || f.journal || f.reporter || f.newspaper || f.website);
    add('PY', sum.year || formatYear(f.year || f.date));
    add('DA', f.date || f.dateOpened || f.dateSigned);
    add('VL', f.volume || f.erVolume);
    add('IS', f.issue || f.judgmentNumber || f.reportNumber || f.docNumber);
    add('SP', f.firstPage || f.articleNumber || f.erPage);
    add('PB', f.publisher || f.court || f.institution || f.university);
    add('ET', f.edition);
    add('CY', f.place || f.jurisdiction);
    add('UR', f.url || src.sourceUrl);
    for (const t of src.tags || []) add('KW', t);
    if (src.notes) add('N1', src.notes);
    lines.push('ER  - ');
    blocks.push(lines.join('\n'));
  }
  return blocks.join('\n\n') + (blocks.length ? '\n' : '');
}

function cslType(type) {
  if (/case|court|icj|icc|echr|eu-court|uk-nominate|uk-scottish|nz-maori/.test(type)) return 'legal_case';
  if (/act|bill|delegated|constitution|statute|law|code|reg|eu-oj|uk-si/.test(type)) return 'legislation';
  if (type === 'treaty' || type === 'mou') return 'treaty';
  if (/journal|cn-secondary/.test(type)) return 'article-journal';
  if (type === 'book-chapter') return 'chapter';
  if (/book|restatement/.test(type)) return 'book';
  if (/report|working-paper|uk-command|uk-paper|un-document|wto/.test(type)) return 'report';
  if (type === 'thesis') return 'thesis';
  if (type === 'conference-paper') return 'paper-conference';
  if (type === 'newspaper') return 'article-newspaper';
  if (type === 'magazine') return 'article-magazine';
  if (type === 'dictionary') return 'entry-dictionary';
  if (type === 'encyclopedia') return 'entry-encyclopedia';
  if (type === 'speech') return 'speech';
  if (type === 'interview') return 'interview';
  return 'webpage';
}

export function exportToCslJson(sources) {
  return (sources || []).map((src) => {
    const f = src.fields || {};
    const sum = summarizeSource(src);
    const out = {
      id: src.id,
      type: cslType(src.type),
      title: f.caseName || f.title || sum.title
    };
    const mapPeople = (role) => (src.creators || [])
      .filter((c) => (c.role || 'author') === role)
      .map((c) => (c.single || !c.first ? { literal: cleanSpace(c.last || c.first) } : { family: cleanSpace(c.last), given: cleanSpace(c.first) }));

    const authors = mapPeople('author');
    const editors = mapPeople('editor');
    const translators = [...mapPeople('translator'), ...mapPeople('bookTranslator')];
    if (authors.length) out.author = authors;
    if (editors.length) out.editor = editors;
    if (translators.length) out.translator = translators;

    if (f.bookTitle || f.journal || f.reporter || f.newspaper || f.website) {
      out['container-title'] = f.bookTitle || f.journal || f.reporter || f.newspaper || f.website;
    }
    if (f.volume) out.volume = f.volume;
    if (f.issue) out.issue = f.issue;
    if (f.firstPage || f.articleNumber) out.page = f.firstPage || f.articleNumber;
    if (f.judgmentNumber || f.docNumber || f.reportNumber || f.caseNumber) {
      out.number = f.judgmentNumber || f.docNumber || f.reportNumber || f.caseNumber;
    }
    if (f.court) out.authority = f.court;
    if (f.jurisdiction) out.jurisdiction = f.jurisdiction;
    if (f.publisher) out.publisher = f.publisher;
    if (f.edition) out.edition = f.edition;
    if (f.url || src.sourceUrl) out.URL = f.url || src.sourceUrl;
    if (f.shortTitle) out['title-short'] = f.shortTitle;
    const yr = Number(sum.year || formatYear(f.year || f.date));
    if (yr) out.issued = { 'date-parts': [[yr]] };
    if (src.notes) out.note = src.notes;
    return out;
  });
}
