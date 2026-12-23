/**
 * LexCite Pure-Node PDF Metadata, Text & Legal Citation Extractor
 *
 * Zero external dependencies: uses Node's built-in `node:zlib` to decompress FlateDecode
 * PDF text streams, reads PDF /Info dictionary fields, and runs our deterministic AGLC4
 * parser on both the filename and extracted first-page text.
 */

import zlib from 'node:zlib';
import {
  extractDOI, extractISBN, extractUnSymbol, parseCaseCitation, parseLegislationCitation
} from '../engine/parser.mjs';
import { cleanSpace } from '../engine/rules.mjs';

/** Unescape PDF literal string escapes: \( \) \\ \n \r \t \ddd */
function unescapePdfString(s) {
  return s
    .replace(/\\([0-7]{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)))
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\([()\\])/g, '$1');
}

/** Decode a PDF Info string (either literal (...) or UTF-16BE hex <FEFF...>). */
function decodePdfField(raw) {
  if (!raw) return '';
  if (raw.startsWith('<') && raw.endsWith('>')) {
    const hex = raw.slice(1, -1).replace(/\s+/g, '');
    if (hex.toUpperCase().startsWith('FEFF')) {
      let out = '';
      for (let i = 4; i + 3 < hex.length; i += 4) {
        out += String.fromCharCode(parseInt(hex.slice(i, i + 4), 16));
      }
      return cleanSpace(out);
    }
    let out = '';
    for (let i = 0; i + 1 < hex.length; i += 2) {
      out += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16));
    }
    return cleanSpace(out);
  }
  if (raw.startsWith('(') && raw.endsWith(')')) {
    return cleanSpace(unescapePdfString(raw.slice(1, -1)));
  }
  return cleanSpace(raw);
}

/** Read a balanced PDF literal string starting at index `i` (where streamText[i] === '('). */
function readBalancedLiteral(s, start) {
  let depth = 0;
  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\\') { i++; continue; }
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0) return { text: unescapePdfString(s.slice(start + 1, i)), end: i + 1 };
    }
  }
  return null;
}

/** Extract readable text runs from a PDF content stream (Tj, TJ, ', ") with balanced parenthesis support. */
function extractTextFromContentStream(streamText) {
  const chunks = [];
  let i = 0;
  const n = streamText.length;
  while (i < n) {
    const ch = streamText[i];
    if (ch === '(') {
      const lit = readBalancedLiteral(streamText, i);
      if (lit) {
        const after = streamText.slice(lit.end, lit.end + 10);
        if (/^\s*(?:Tj|'|")/.test(after)) {
          if (lit.text) chunks.push(lit.text);
        }
        i = lit.end;
        continue;
      }
    } else if (ch === '[') {
      // Scan TJ array containing balanced strings & kerning numbers
      let j = i + 1;
      const parts = [];
      let numBuf = '';
      while (j < n && streamText[j] !== ']') {
        if (streamText[j] === '(') {
          if (numBuf && Number(numBuf) < -140) parts.push(' ');
          numBuf = '';
          const lit = readBalancedLiteral(streamText, j);
          if (!lit) break;
          parts.push(lit.text);
          j = lit.end;
        } else {
          if (/[-0-9.]/.test(streamText[j])) numBuf += streamText[j];
          else {
            if (numBuf && Number(numBuf) < -140) parts.push(' ');
            numBuf = '';
          }
          j++;
        }
      }
      if (j < n && streamText[j] === ']') {
        const after = streamText.slice(j + 1, j + 10);
        if (/^\s*TJ/.test(after) && parts.length) chunks.push(parts.join(''));
        i = j + 1;
        continue;
      }
    }
    i++;
  }
  return chunks.join(' ').replace(/[^\x20-\x7E\n\u2013\u2014\u2018\u2019\u201c\u201d§]/g, ' ').replace(/[ \t]+/g, ' ').trim();
}

/**
 * Read a PDF /Info dictionary string value (supports nested balanced parentheses per PDF 1.7 spec,
 * e.g. `/Title (Re Culleton (No 2) [2017] HCA 4)`, as well as hex strings `<FEFF...>`).
 */
function readPdfInfoField(latin, key) {
  const re = new RegExp(`\\/${key}\\s*([(<])`);
  const m = re.exec(latin);
  if (!m) return '';
  const start = m.index + m[0].length - 1;
  if (m[1] === '<') {
    const end = latin.indexOf('>', start + 1);
    return end > start ? decodePdfField(latin.slice(start, end + 1)) : '';
  }
  let depth = 0;
  for (let i = start; i < latin.length && i < start + 2000; i++) {
    const ch = latin[i];
    if (ch === '\\') { i++; continue; }
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0) return decodePdfField(latin.slice(start, i + 1));
    }
  }
  return '';
}

/**
 * Extract /Info metadata and readable text from a PDF Buffer.
 * Caps output to 80 KB so indexing stays instant even on huge textbooks.
 */
export function extractPdfData(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
    return { title: '', author: '', text: '' };
  }

  const latin = buffer.toString('latin1');
  const title = readPdfInfoField(latin, 'Title');
  const author = readPdfInfoField(latin, 'Author');

  // Scan up to 40 content streams for readable text
  const textParts = [];
  let totalChars = 0;
  let pos = 0;
  let streamsChecked = 0;

  while (pos < buffer.length && streamsChecked < 60 && totalChars < 80000) {
    const sIdx = buffer.indexOf('stream', pos, 'latin1');
    if (sIdx < 0) break;
    const eIdx = buffer.indexOf('endstream', sIdx + 6, 'latin1');
    if (eIdx < 0) break;

    const dictWindow = buffer.subarray(Math.max(0, sIdx - 400), sIdx).toString('latin1');
    let dataStart = sIdx + 6;
    if (buffer[dataStart] === 0x0d && buffer[dataStart + 1] === 0x0a) dataStart += 2;
    else if (buffer[dataStart] === 0x0a) dataStart += 1;

    const rawStream = buffer.subarray(dataStart, eIdx);
    pos = eIdx + 9;
    streamsChecked++;

    // Skip images / embedded fonts
    if (/\/Subtype\s*\/Image|\/DCTDecode|\/JPXDecode|\/JBIG2Decode/i.test(dictWindow)) continue;
    if (rawStream.length > 1024 * 1024) continue;

    let decoded = null;
    if (/\/FlateDecode/i.test(dictWindow)) {
      try {
        decoded = zlib.inflateSync(rawStream).toString('latin1');
      } catch {
        try { decoded = zlib.inflateRawSync(rawStream).toString('latin1'); } catch { decoded = null; }
      }
    } else if (!/\/Filter\b/i.test(dictWindow)) {
      decoded = rawStream.toString('latin1');
    }

    if (decoded && (decoded.includes('Tj') || decoded.includes('TJ'))) {
      const piece = extractTextFromContentStream(decoded);
      if (piece.length > 10) {
        textParts.push(piece);
        totalChars += piece.length;
      }
    }
  }

  return {
    title,
    author,
    text: textParts.join('\n').slice(0, 80000)
  };
}

/**
 * Deterministically identify a legal source from a PDF filename + extracted metadata & text.
 */
export function identifyFromPdf(filename, pdfData) {
  const stem = cleanSpace(String(filename || '').replace(/\.pdf$/i, '').replace(/[_]+/g, ' '));
  const headText = (pdfData.text || '').slice(0, 4000);

  // 1. Check filename first (e.g. "Mabo v Queensland (No 2) (1992) 175 CLR 1.pdf" or "Crimes Act 1900 (NSW).pdf")
  const fromNameCase = parseCaseCitation(stem);
  if (fromNameCase) return { ...fromNameCase, reason: 'Identified from PDF filename' };
  const fromNameLeg = parseLegislationCitation(stem);
  if (fromNameLeg) return { ...fromNameLeg, reason: 'Identified from PDF filename' };

  // 2. Check PDF /Info Title
  if (pdfData.title) {
    const fromTitleCase = parseCaseCitation(pdfData.title);
    if (fromTitleCase) return { ...fromTitleCase, reason: 'Identified from PDF metadata title' };
    const fromTitleLeg = parseLegislationCitation(pdfData.title);
    if (fromTitleLeg) return { ...fromTitleLeg, reason: 'Identified from PDF metadata title' };
  }

  // 3. Check first-page text for DOI, MNC, reported citation, Act, UN symbol, ISBN
  const doi = extractDOI(headText);
  if (doi) return { lookupInput: doi, reason: `Found DOI ${doi} inside PDF` };

  const mncMatch = headText.match(/([A-Z][^\n]{2,100}?\sv\s[A-Z][^\n]{2,100}?)\s+(\[\d{4}\]\s+(?:EWCA\s+(?:Civ|Crim)|[A-Z][A-Za-z0-9]+)\s+\d+(?:\s*\([A-Za-z.]+\))?)/);
  if (mncMatch) {
    const parsed = parseCaseCitation(`${mncMatch[1]} ${mncMatch[2]}`);
    if (parsed) return { ...parsed, reason: 'Found medium neutral citation on page 1' };
  }

  const repMatch = headText.match(/([A-Z][^\n]{2,100}?\sv\s[A-Z][^\n]{2,100}?)\s+(\(\d{4}\)\s+\d{1,4}\s+[A-Z][A-Za-z ]{1,12}\s+\d+)/);
  if (repMatch) {
    const parsed = parseCaseCitation(`${repMatch[1]} ${repMatch[2]}`);
    if (parsed) return { ...parsed, reason: 'Found reported case citation on page 1' };
  }

  const unSym = extractUnSymbol(headText);
  if (unSym) return { lookupInput: unSym, reason: `Found UN document symbol ${unSym} inside PDF` };

  const isbn = extractISBN(headText);
  if (isbn) return { lookupInput: isbn, reason: `Found ISBN ${isbn} inside PDF` };

  // Fallback: create a Report / Document draft with PDF title or filename
  const cleanTitle = (pdfData.title && pdfData.title.length > 3 && !/\.docx?$/i.test(pdfData.title))
    ? pdfData.title
    : stem;
  return {
    type: 'report',
    fields: { title: cleanTitle, date: '' },
    creators: pdfData.author ? [{ role: 'author', first: '', last: pdfData.author, single: true }] : [],
    reason: 'Created from PDF filename/metadata — choose the AGLC4 type and complete remaining fields'
  };
}
