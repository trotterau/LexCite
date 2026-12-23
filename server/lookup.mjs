/**
 * LexCite Live Metadata Lookup Service
 *
 * Resolves DOIs (Crossref), ISBNs (Open Library), UN symbols, AustLII/legislation URLs,
 * bare case citations (r 2.1.1 online enrichment via AustLII / LawCite / Wikipedia API),
 * and standard webpages cleanly with SSRF host protection and clear offline/error states.
 */

import {
  detectInput, fromCrossref, fromOpenLibrary, parseCaseCitation, parseLegislationCitation
} from '../engine/parser.mjs';
import { cleanSpace, formatDateFull, normalizeCaseName } from '../engine/rules.mjs';

const UA = 'LexCite/1.0 (personal academic AGLC4 reference manager)';

/** Map Australian court identifiers to AustLII URL jurisdiction folders. */
const AUSTLII_JUR_BY_COURT = {
  HCA: 'cth', HCASL: 'cth', HMAT: 'cth', FCA: 'cth', FCAFC: 'cth', FCCA: 'cth',
  FamCA: 'cth', FamCAFC: 'cth', FMCA: 'cth', FedCFamC1A: 'cth', FedCFamC1F: 'cth',
  FedCFamC2F: 'cth', FedCFamC2G: 'cth', ACompT: 'cth', AATA: 'cth', ART: 'cth',
  FWC: 'cth', FWCFB: 'cth', FWA: 'cth', FWAFB: 'cth', AICmr: 'cth',
  NSWSC: 'nsw', NSWCA: 'nsw', NSWCCA: 'nsw', NSWDC: 'nsw', NSWLEC: 'nsw', NSWLC: 'nsw',
  NSWIRComm: 'nsw', NSWCATAD: 'nsw', NSWCATAP: 'nsw', NSWCATCD: 'nsw', NSWCATGD: 'nsw', NSWCATOD: 'nsw',
  VSC: 'vic', VSCA: 'vic', VCC: 'vic', VCAT: 'vic',
  QSC: 'qld', QCA: 'qld', QDC: 'qld', QCAT: 'qld', QPEC: 'qld', QIC: 'qld',
  SASC: 'sa', SASCFC: 'sa', SASCA: 'sa', SADC: 'sa', SACAT: 'sa',
  WASC: 'wa', WASCA: 'wa', WADC: 'wa', WASAT: 'wa',
  TASSC: 'tas', TASFC: 'tas', TASCCA: 'tas', TASCC: 'tas', TASCAT: 'tas',
  ACTSC: 'act', ACTCA: 'act', ACAT: 'act',
  NTSC: 'nt', NTCA: 'nt', NTCCA: 'nt', NTCAT: 'nt'
};

function isBlockedHost(hostname) {
  const h = String(hostname || '').toLowerCase();
  if (h === 'localhost' || /\.(localhost|local|internal|lan|home\.arpa)$/.test(h)) return true;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h) || h.includes(':') || h.startsWith('[')) return true;
  return !h.includes('.');
}

function decodeHtmlEntities(s) {
  return String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ');
}

function isNetworkFailure(errMsg) {
  return /^(?:Network error|Timed out|offline|Could not reach)/i.test(String(errMsg || ''));
}

async function fetchJson(url, ms = 10000, fetchImpl = globalThis.fetch) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetchImpl(url, { signal: ctl.signal, headers: { 'User-Agent': UA, Accept: 'application/json' } });
    if (!res.ok) return { error: `HTTP ${res.status}`, status: res.status };
    return await res.json();
  } catch (e) {
    return { error: e?.name === 'AbortError' ? 'Timed out' : 'Network error', network: true };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchPageMeta(url, ms = 8000, fetchImpl = globalThis.fetch) {
  let u;
  try { u = new URL(url); } catch { return { error: 'Invalid URL' }; }
  if (!/^https?:$/.test(u.protocol) || isBlockedHost(u.hostname)) {
    return { error: 'Address not permitted' };
  }
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetchImpl(u.toString(), {
      signal: ctl.signal,
      redirect: 'follow',
      headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1' }
    });
    if (!res.ok) return { error: `Site returned HTTP ${res.status}`, status: res.status };
    const html = (await res.text()).slice(0, 400000);
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const meta = (name) => {
      const re = new RegExp(`<meta[^>]+(?:name|property)=["']${name}["'][^>]+content=["']([^"']+)["']`, 'i');
      const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property)=["']${name}["']`, 'i');
      return decodeHtmlEntities(cleanSpace((html.match(re) || html.match(re2) || [])[1] || ''));
    };
    return {
      url: res.url || u.toString(),
      title: meta('citation_title') || meta('og:title') || decodeHtmlEntities(cleanSpace((titleMatch?.[1] || '').replace(/<[^>]+>/g, ''))),
      siteName: meta('og:site_name') || u.hostname.replace(/^www\./, ''),
      date: meta('citation_publication_date') || meta('article:published_time') || meta('date') || '',
      author: meta('citation_author') || meta('author') || '',
      doi: meta('citation_doi') || meta('DC.Identifier') || '',
      html
    };
  } catch (e) {
    return { error: e?.name === 'AbortError' ? 'Timed out' : 'Network error', network: true };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Extract a plausible case name preceding a target citation token inside HTML text or a search snippet.
 */
function extractCaseNameNearCitation(text, citeToken, { isTitle = false } = {}) {
  const clean = decodeHtmlEntities(String(text || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
  if (!clean) return '';

  // Direct parse only when the whole string is a clean page title (e.g. AustLII <title>), not a multi-sentence snippet
  if (isTitle) {
    const direct = parseCaseCitation(clean);
    if (direct?.fields?.caseName && direct.fields.caseName.length >= 3) {
      return normalizeCaseName(direct.fields.caseName);
    }
  }

  // Otherwise locate the citation token inside the text and look backwards for a "Party v Party" / "Re Party" phrase
  const esc = citeToken.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  const re = new RegExp(`([A-Z][A-Za-z0-9'’&.,\\- ]{1,90}\\s+v\\s+[A-Z][A-Za-z0-9'’&.,\\-\\[\\]() ]{1,90})\\s*(?:\\[\\d{4}\\]\\s+[A-Za-z0-9]+\\s+\\d+[,;\\s]*)?${esc}`, 'i');
  const m = clean.match(re);
  if (m) {
    // Trim any leading sentence fragment before the actual party name (use greedy .* so we cut at the LAST boundary!)
    let cand = cleanSpace(m[1]);
    const cut = cand.match(/^(?:.*[.;:]\s+|.*\b(?:in|of|see|overruled by|applied in|citing|following|decision in)\s+)([A-Z][A-Za-z0-9'’&.,\- ]+\s+v\s+.+)$/i);
    if (cut) cand = cleanSpace(cut[1]);
    return normalizeCaseName(cand);
  }
  return '';
}

/**
 * Resolve a missing case name for a bare case citation (AGLC4 r 2.1.1, e.g. "[2023] HCA 30" or "(1992) 177 CLR 248")
 * using sanctioned public case endpoints (AustLII viewdoc / LawCite, then Wikipedia MediaWiki API).
 */
export async function resolveBareCaseCitation(parsed, { offline = false, fetchImpl = globalThis.fetch } = {}) {
  const f = parsed?.fields || {};
  const fallbackNote = 'Case name not found online — add manually if not stated in body text (AGLC4 r 2.1.1).';

  if (offline) {
    return {
      ...parsed,
      caseNameOmitted: true,
      status: 'offline',
      warning: 'Offline mode — skipped online case-name search.',
      sourceUrl: parsed.sourceUrl || '',
      notes: [fallbackNote]
    };
  }

  let citeToken = '';
  let austliiUrl = '';
  if (parsed.type === 'case-mnc' && f.year && f.court && f.judgmentNumber) {
    citeToken = `[${f.year}] ${f.court} ${f.judgmentNumber}`;
    const jur = AUSTLII_JUR_BY_COURT[f.court];
    if (jur) {
      austliiUrl = `https://www.austlii.edu.au/cgi-bin/viewdoc/au/cases/${jur}/${encodeURIComponent(f.court)}/${encodeURIComponent(f.year)}/${encodeURIComponent(f.judgmentNumber)}.html`;
    }
  } else if ((parsed.type === 'case-reported-round' || parsed.type === 'case-reported-square') && f.year && f.reporter && f.firstPage) {
    const yrPart = parsed.type === 'case-reported-square' ? `[${f.year}]` : `(${f.year})`;
    citeToken = `${yrPart}${f.volume ? ` ${f.volume}` : ''} ${f.reporter} ${f.firstPage}`;
    austliiUrl = `https://www.austlii.edu.au/cgi-bin/LawCite?cit=${encodeURIComponent(citeToken)}`;
  }

  if (!citeToken) {
    return { ...parsed, caseNameOmitted: true, status: 'partial', notes: [fallbackNote] };
  }

  let sawNetworkError = false;

  // 1. Primary public legal database: AustLII viewdoc / LawCite
  if (austliiUrl) {
    const page = await fetchPageMeta(austliiUrl, 7000, fetchImpl);
    if (page?.network) sawNetworkError = true;
    if (page && !page.error && page.title && !/cloudflare|attention required|blocked|404|not found/i.test(page.title)) {
      const resolvedName = extractCaseNameNearCitation(page.title, citeToken, { isTitle: true }) || extractCaseNameNearCitation(page.html?.slice(0, 6000) || '', citeToken);
      if (resolvedName) {
        const enriched = {
          ...parsed,
          fields: { ...f, caseName: resolvedName },
          sourceUrl: page.url || austliiUrl,
          status: 'ok',
          notes: [`Resolved case name online from AustLII (${resolvedName}).`]
        };
        delete enriched.caseNameOmitted;
        return enriched;
      }
    }
  }

  // 2. Fallback open public endpoint: Wikipedia MediaWiki API (reliable, unblocked JSON API for notable cases)
  const bareQuery = citeToken.replace(/[\[\]()]/g, '');
  const wikiUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(`"${bareQuery}"`)}&srprop=snippet&srlimit=5&format=json`;
  const wiki = await fetchJson(wikiUrl, 7000, fetchImpl);
  if (wiki?.network) sawNetworkError = true;
  if (wiki && !wiki.error && Array.isArray(wiki.query?.search)) {
    // 1. Prefer exact case name immediately preceding the target citation in any snippet (avoids picking "Mabo [No 1]" article mentioning "Mabo [No 2] (1992) 175 CLR 1")
    for (const hit of wiki.query.search) {
      const resolvedName = extractCaseNameNearCitation(hit.snippet || '', citeToken);
      if (resolvedName) {
        const enriched = {
          ...parsed,
          fields: { ...f, caseName: resolvedName },
          sourceUrl: parsed.sourceUrl || austliiUrl || '',
          status: 'ok',
          notes: [`Resolved case name online (${resolvedName}). Verify spelling against the official judgment.`]
        };
        delete enriched.caseNameOmitted;
        return enriched;
      }
    }
    // 2. Fallback: article whose title itself is a case name ("Party v Party" / "Re Party") AND whose snippet mentions the citation
    for (const hit of wiki.query.search) {
      const title = cleanSpace(hit.title || '');
      const snippet = decodeHtmlEntities(String(hit.snippet || '').replace(/<[^>]+>/g, ' '));
      const normSnippet = snippet.replace(/[\[\]()]/g, '').replace(/\s+/g, ' ').toLowerCase();
      if (/\bv\b|^Re\s+/i.test(title) && normSnippet.includes(bareQuery.toLowerCase())) {
        const resolvedName = normalizeCaseName(title);
        const enriched = {
          ...parsed,
          fields: { ...f, caseName: resolvedName },
          sourceUrl: parsed.sourceUrl || austliiUrl || '',
          status: 'ok',
          notes: [`Resolved case name online (${resolvedName}). Verify spelling against the official judgment.`]
        };
        delete enriched.caseNameOmitted;
        return enriched;
      }
    }
  }

  // 3. No match found or offline -> keep caseName: '' and AGLC4 r 2.1.1 fallback notice
  return {
    ...parsed,
    fields: { ...f, caseName: '' },
    caseNameOmitted: true,
    status: sawNetworkError ? 'offline' : 'partial',
    warning: sawNetworkError ? 'Could not reach online case databases (offline or network error).' : '',
    sourceUrl: parsed.sourceUrl || '',
    notes: [fallbackNote]
  };
}

/**
 * Resolve any user-pasted identifier, URL, or citation text into a structured LexCite source draft.
 */
export async function lookupInput(rawInput, { offline = false, fetchImpl = globalThis.fetch } = {}) {
  const det = detectInput(rawInput);
  const notes = [];

  if (det.kind === 'empty') {
    throw new Error('Paste a citation, DOI, ISBN, UN symbol, or URL first.');
  }

  if (det.kind === 'citation') {
    // Bare case citation (AGLC4 r 2.1.1): search online for the missing case name first!
    if (det.parsed?.caseNameOmitted) {
      return resolveBareCaseCitation(det.parsed, { offline, fetchImpl });
    }
    return {
      ...det.parsed,
      ...(det.multiSource ? { multiSource: true, additionalParsed: det.additionalParsed } : {}),
      status: 'ok',
      sourceUrl: det.parsed.sourceUrl || '',
      notes: det.parsed.notes?.length ? det.parsed.notes : ['Parsed deterministically from citation text.']
    };
  }

  if (det.kind === 'doi') {
    if (offline) {
      return {
        type: 'journal-article',
        fields: { title: '' },
        creators: [],
        sourceUrl: `https://doi.org/${det.doi}`,
        status: 'offline',
        warning: `Offline mode — could not fetch DOI ${det.doi} from Crossref.`,
        notes: ['You are offline. Reconnect and try again, or enter the article details manually.']
      };
    }
    const json = await fetchJson(`https://api.crossref.org/works/${encodeURIComponent(det.doi)}`, 12000, fetchImpl);
    if (json.error || !json.message) {
      const offlineErr = Boolean(json.network) || isNetworkFailure(json.error);
      const msg = offlineErr
        ? `Could not reach Crossref (${json.error}). Check your internet connection or enter fields manually.`
        : `DOI "${det.doi}" was not found on Crossref (${json.error || 'no record'}).`;
      return {
        type: 'journal-article',
        fields: {},
        creators: [],
        sourceUrl: `https://doi.org/${det.doi}`,
        status: offlineErr ? 'offline' : 'not_found',
        warning: msg,
        notes: [msg]
      };
    }
    return { ...fromCrossref(json), status: 'ok', notes: ['Populated from Crossref DOI metadata (AGLC4 formatted).'] };
  }

  if (det.kind === 'isbn') {
    if (offline) {
      return {
        type: 'book',
        fields: {},
        creators: [],
        sourceUrl: `https://openlibrary.org/isbn/${det.isbn}`,
        status: 'offline',
        warning: `Offline mode — could not fetch ISBN ${det.isbn} from Open Library.`,
        notes: ['You are offline. Reconnect and try again, or enter the book details manually.']
      };
    }
    const json = await fetchJson(`https://openlibrary.org/api/books?bibkeys=ISBN:${det.isbn}&format=json&jscmd=data`, 12000, fetchImpl);
    const book = !json.error && fromOpenLibrary(json, det.isbn);
    if (!book) {
      const offlineErr = Boolean(json.network) || isNetworkFailure(json.error);
      const msg = offlineErr
        ? `Could not reach Open Library (${json.error}). Check your internet connection or enter book fields manually.`
        : `ISBN "${det.isbn}" was not found on Open Library. Enter the book details manually.`;
      return {
        type: 'book',
        fields: {},
        creators: [],
        sourceUrl: `https://openlibrary.org/isbn/${det.isbn}`,
        status: offlineErr ? 'offline' : 'not_found',
        warning: msg,
        notes: [msg]
      };
    }
    return { ...book, status: 'ok', notes: ['Populated from Open Library. Check author names and add edition if not 1st.'] };
  }

  if (det.kind === 'un') {
    return {
      type: 'un-document',
      fields: { title: '', docSeries: 'UN Doc', docNumber: det.symbol, date: '' },
      creators: [],
      sourceUrl: `https://digitallibrary.un.org/search?p=${encodeURIComponent(det.symbol)}`,
      status: 'partial',
      notes: ['UN document symbol recognised. Fill in document title and date.']
    };
  }

  if (det.kind === 'url') {
    const page = offline ? { error: 'offline', network: true } : await fetchPageMeta(det.url, 10000, fetchImpl);

    if (det.site === 'austlii') {
      if (page && !page.error && page.title && !/cloudflare|attention required|blocked/i.test(page.title)) {
        const parsed = parseCaseCitation(page.title) || parseLegislationCitation(page.title);
        if (parsed) return { ...parsed, status: 'ok', sourceUrl: det.url, notes: ['Extracted from AustLII page title.'] };
      }
      if (det.parsed) {
        // Also try bare-case enrichment when AustLII HTML itself was blocked!
        const enriched = await resolveBareCaseCitation({ ...det.parsed, caseNameOmitted: true, sourceUrl: det.url }, { offline, fetchImpl });
        return { ...enriched, sourceUrl: det.url };
      }
    }

    if (det.site === 'legislation') {
      if (page && !page.error && page.title) {
        const parsed = parseLegislationCitation(page.title, det.jurisdiction);
        if (parsed) return { ...parsed, status: 'ok', sourceUrl: det.url, notes: ['Extracted from legislation register page.'] };
      }
      const offlineErr = Boolean(page?.network) || isNetworkFailure(page?.error);
      return {
        type: 'act',
        fields: { title: page?.title || '', year: '', jurisdiction: det.jurisdiction || '' },
        creators: [],
        sourceUrl: det.url,
        status: offlineErr ? 'offline' : 'partial',
        warning: offlineErr ? `Could not fetch legislation page (${page?.error}). Jurisdiction pre-filled from URL.` : '',
        notes: ['Jurisdiction detected from URL. Complete Act title and year.']
      };
    }

    // Generic webpage (with automatic DOI upgrade if present)
    if (page && !page.error) {
      if (page.doi && /^10\.\d{4,9}\//.test(page.doi)) {
        const cr = await fetchJson(`https://api.crossref.org/works/${encodeURIComponent(page.doi)}`, 10000, fetchImpl);
        if (!cr.error && cr.message) {
          return { ...fromCrossref(cr), status: 'ok', notes: ['Found DOI on webpage and populated from Crossref.'] };
        }
      }
      return {
        type: 'webpage',
        fields: {
          title: page.title || '',
          website: page.siteName || '',
          date: formatDateFull(page.date),
          url: det.url
        },
        creators: page.author ? [{ role: 'author', first: '', last: page.author, single: true }] : [],
        sourceUrl: det.url,
        status: 'ok',
        notes: ['Extracted metadata from web page.']
      };
    }

    const offlineErr = Boolean(page?.network) || isNetworkFailure(page?.error);
    const msg = offlineErr
      ? `Could not fetch ${det.url} (${page?.error || 'no internet connection'}). Check your connection or fill in details manually.`
      : `Could not read page metadata (${page?.error || 'access denied by site'}). URL saved — fill in title and date manually.`;
    return {
      type: 'webpage',
      fields: { title: '', website: '', date: '', url: det.url },
      creators: [],
      sourceUrl: det.url,
      status: offlineErr ? 'offline' : 'not_found',
      warning: msg,
      notes: [msg]
    };
  }

  return {
    type: 'webpage',
    fields: { title: det.raw },
    creators: [],
    sourceUrl: '',
    status: 'unparseable',
    unparseable: true,
    warning: 'Could not recognise that text as a case citation, Act, journal article, book, DOI, ISBN, UN symbol, or URL.',
    notes: ['Try pasting a full citation (e.g. Mabo v Queensland [No 2] (1992) 175 CLR 1), DOI, ISBN, or AustLII link — or click "Create blank source" to enter it manually.']
  };
}
