/**
 * LexCite Typed AGLC4 Source Schema (Complete 4th Edition Coverage: Parts I–V, Chapters 1–26)
 *
 * Covers every domestic, secondary, international (Ch 8–14), and foreign jurisdiction (Ch 15–26)
 * source type in the AGLC4 4th Edition with native, strongly-named fields.
 */

import { INTL_SCHEMA_TYPES } from './schema-intl.mjs';
import { FOREIGN_SCHEMA_TYPES } from './schema-foreign.mjs';

export const BIBLIOGRAPHY_SECTIONS = [
  { code: 'A', title: 'Articles/Books/Reports' },
  { code: 'B', title: 'Cases' },
  { code: 'C', title: 'Legislation' },
  { code: 'D', title: 'Treaties' },
  { code: 'E', title: 'Other' }
];

export const SOURCE_GROUPS = [
  'Cases',
  'Legislation',
  'Journal Articles & Books',
  'Reports, Papers & Parliamentary',
  'Reference Works, News, Media & Web',
  'International Materials (Ch 8–14)',
  'Foreign Jurisdictions (Ch 15–26)'
];

const DOMESTIC_AND_SECONDARY_TYPES = [
  /* ===================== CASES (PART II, CH 2) ===================== */
  {
    id: 'case-reported-round',
    name: 'Reported case (round brackets)',
    group: 'Cases',
    aglcRule: '2.2',
    bibSection: 1,
    commaBeforePinpoint: true,
    lead: 'Report series organised by volume number (CLR, ALR, FCR, NSWLR, SASR, WAR, ALJR).',
    fields: [
      { key: 'caseName', label: 'Case name', required: true, placeholder: 'Murphy v Overton Investments Pty Ltd' },
      { key: 'year', label: 'Year', required: true, placeholder: '2004' },
      { key: 'volume', label: 'Volume', required: true, placeholder: '216' },
      { key: 'reporter', label: 'Report series', required: true, placeholder: 'CLR' },
      { key: 'firstPage', label: 'Starting page', required: true, placeholder: '388' },
      { key: 'courtNote', label: 'Court name (printed in brackets per r 2.2.6, optional)', placeholder: '' },
      { key: 'shortTitle', label: 'Short title (optional)', placeholder: 'Murphy' }
    ],
    creatorRoles: [],
    pinpointExample: '402 [29]',
    pinpointHelp: 'Page first, then paragraph in square brackets. Add judge in brackets if naming one (r 2.4).',
    example: {
      fields: { caseName: 'Murphy v Overton Investments Pty Ltd', year: '2004', volume: '216', reporter: 'CLR', firstPage: '388' },
      creators: [],
      cite: { pinpoint: '402 [29]' }
    }
  },
  {
    id: 'case-reported-square',
    name: 'Reported case (square brackets)',
    group: 'Cases',
    aglcRule: '2.2.1',
    bibSection: 1,
    commaBeforePinpoint: true,
    lead: 'Report series organised by year (AC, QB, Ch, WLR, All ER, Qd R, VR, NZLR).',
    fields: [
      { key: 'caseName', label: 'Case name', required: true, placeholder: 'Total Ice Pty Ltd v Maroochy Shire Council' },
      { key: 'year', label: 'Year', required: true, placeholder: '2009' },
      { key: 'volume', label: 'Volume within year (optional)', placeholder: '1' },
      { key: 'reporter', label: 'Report series', required: true, placeholder: 'Qd R' },
      { key: 'firstPage', label: 'Starting page', required: true, placeholder: '82' },
      { key: 'courtNote', label: 'Court name (printed in brackets per r 2.2.6, optional)', placeholder: '' },
      { key: 'shortTitle', label: 'Short title (optional)', placeholder: 'Total Ice' }
    ],
    creatorRoles: [],
    pinpointExample: '89–92 [18]–[19]',
    pinpointHelp: 'Page range and paragraph numbers. Judge goes in parentheses at the end.',
    example: {
      fields: { caseName: 'Total Ice Pty Ltd v Maroochy Shire Council', year: '2009', volume: '1', reporter: 'Qd R', firstPage: '82' },
      creators: [],
      cite: { pinpoint: '89–92 [18]–[19], 93 [24]', judge: 'Fraser JA' }
    }
  },
  {
    id: 'case-mnc',
    name: 'Unreported case (medium neutral citation)',
    group: 'Cases',
    aglcRule: '2.3.1',
    bibSection: 1,
    commaBeforePinpoint: true,
    lead: 'Unreported judgment with a court-allocated medium neutral citation ([2017] HCA 4).',
    fields: [
      { key: 'caseName', label: 'Case name', required: true, placeholder: 'Re Culleton [No 2]' },
      { key: 'year', label: 'Year', required: true, placeholder: '2017' },
      { key: 'court', label: 'Court identifier', required: true, placeholder: 'HCA' },
      { key: 'judgmentNumber', label: 'Judgment number', required: true, placeholder: '4' },
      { key: 'division', label: 'Division (UK EWHC only, e.g. Admin / Admlty / Ch)', placeholder: '' },
      { key: 'shortTitle', label: 'Short title (optional)', placeholder: 'Re Culleton [No 2]' }
    ],
    creatorRoles: [],
    pinpointExample: '[57]',
    pinpointHelp: 'Paragraph numbers in square brackets; judge in brackets after pinpoint.',
    example: {
      fields: { caseName: 'Re Culleton [No 2]', year: '2017', court: 'HCA', judgmentNumber: '4' },
      creators: [],
      cite: { pinpoint: '[57]', judge: 'Nettle J' }
    }
  },
  {
    id: 'case-unreported',
    name: 'Unreported case (no medium neutral)',
    group: 'Cases',
    aglcRule: '2.3.2',
    bibSection: 1,
    commaBeforePinpoint: false,
    lead: 'Older unreported decision without a court-allocated medium neutral citation.',
    fields: [
      { key: 'caseName', label: 'Case name', required: true, placeholder: 'Ross v Chambers' },
      { key: 'court', label: 'Full court name', required: true, placeholder: 'Supreme Court of the Northern Territory' },
      { key: 'judges', label: 'Judicial officer(s)', placeholder: 'Kriewaldt J' },
      { key: 'date', label: 'Full date', required: true, placeholder: '5 April 1956' },
      { key: 'unreportedPrefix', label: 'Prefix "(Unreported, …)" (Malaysia r 20.1.2 / foreign r 26.2)', kind: 'boolean', misc: true },
      { key: 'shortTitle', label: 'Short title (optional)', misc: true }
    ],
    creatorRoles: [],
    pinpointExample: '77–8',
    pinpointHelp: 'No comma before pinpoint (follows closing bracket).',
    example: {
      fields: { caseName: 'Ross v Chambers', court: 'Supreme Court of the Northern Territory', judges: 'Kriewaldt J', date: '5 April 1956' },
      creators: [],
      cite: { pinpoint: '77–8' }
    }
  },
  {
    id: 'case-proceeding',
    name: 'Proceeding not yet decided',
    group: 'Cases',
    aglcRule: '2.3.3',
    bibSection: 1,
    commaBeforePinpoint: false,
    lead: 'Matter commenced in court with no judgment or order yet.',
    fields: [
      { key: 'caseName', label: 'Case name', required: true, placeholder: 'Australian Competition and Consumer Commission v Olex Australia Pty Ltd' },
      { key: 'court', label: 'Full court name', required: true, placeholder: 'Federal Court of Australia' },
      { key: 'proceedingNumber', label: 'Proceeding number', required: true, placeholder: 'VID725/2014' },
      { key: 'dateCommenced', label: 'Date commenced', required: true, placeholder: '3 December 2014' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '',
    pinpointHelp: 'Optional pinpoint after closing parenthesis.',
    example: {
      fields: { caseName: 'Australian Competition and Consumer Commission v Olex Australia Pty Ltd', court: 'Federal Court of Australia', proceedingNumber: 'VID725/2014', dateCommenced: '3 December 2014' },
      creators: [],
      cite: {}
    }
  },
  {
    id: 'court-order',
    name: 'Court order',
    group: 'Cases',
    aglcRule: '2.3.4',
    bibSection: 4,
    commaBeforePinpoint: false,
    lead: 'Order made by a judicial officer in a proceeding.',
    fields: [
      { key: 'judicialOfficer', label: 'Judicial officer', required: true, placeholder: 'Burley J' },
      { key: 'caseName', label: 'Case name', required: true, placeholder: 'Australian Competition and Consumer Commission v Valve Corporation' },
      { key: 'court', label: 'Court', required: true, placeholder: 'Federal Court of Australia' },
      { key: 'proceedingNumber', label: 'Proceeding number', required: true, placeholder: 'NSD886/2014' },
      { key: 'date', label: 'Date of order', required: true, placeholder: '24 March 2016' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 'order 1',
    pinpointHelp: 'Pinpoint follows closing bracket without comma.',
    example: {
      fields: { judicialOfficer: 'Burley J', caseName: 'Australian Competition and Consumer Commission v Valve Corporation', court: 'Federal Court of Australia', proceedingNumber: 'NSD886/2014', date: '24 March 2016' },
      creators: [],
      cite: {}
    }
  },
  {
    id: 'case-admin',
    name: 'Administrative / Tribunal decision',
    group: 'Cases',
    aglcRule: '2.6.1',
    bibSection: 1,
    commaBeforePinpoint: true,
    lead: 'AAT, ART, VCAT, NCAT, Competition Tribunal, or other quasi-judicial administrative decision.',
    fields: [
      { key: 'caseName', label: 'Decision title (keep "and" where used in decision)', required: true, placeholder: 'Re Pochi and Minister for Immigration and Ethnic Affairs' },
      { key: 'year', label: 'Year', required: true, placeholder: '1979' },
      { key: 'squareYear', label: 'Square brackets around year (MNC or year-organised series)?', kind: 'boolean' },
      { key: 'volume', label: 'Volume (omit for MNC)', placeholder: '26' },
      { key: 'reporterOrCourt', label: 'Report series or court identifier', required: true, placeholder: 'ALR' },
      { key: 'pageOrNumber', label: 'Starting page or decision number', required: true, placeholder: '247' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '[6.1]–[6.5]',
    pinpointHelp: 'Page/paragraph pinpoint; tribunal members may use Member/Senior Member/Dr/Prof.',
    example: {
      fields: { caseName: 'Application by AAPT Ltd [No 2]', year: '2009', squareYear: true, reporterOrCourt: 'ACompT', pageOrNumber: '6' },
      creators: [],
      cite: { pinpoint: '[6.1]–[6.5]', judge: 'Finkelstein J, Member Davey and Prof Round' }
    }
  },
  {
    id: 'case-arbitral',
    name: 'Arbitral decision (domestic / commercial)',
    group: 'Cases',
    aglcRule: '2.6.2',
    bibSection: 1,
    commaBeforePinpoint: false,
    lead: 'Domestic or commercial arbitral award (optional "reported in" reproduction).',
    fields: [
      { key: 'caseName', label: 'Case name (leave blank if parties omitted)', placeholder: 'Sandline International Inc v Papua New Guinea' },
      { key: 'awardDescription', label: 'Award description', required: true, placeholder: 'Award' },
      { key: 'forum', label: 'Forum or arbitrator(s)', required: true, placeholder: 'Sir Edward Somers, Sir Michael Kerr and Sir Daryl Dawson' },
      { key: 'caseNumber', label: 'Case / Award number (optional)', placeholder: '' },
      { key: 'date', label: 'Full date', required: true, placeholder: '9 October 1998' },
      { key: 'reportedIn', label: 'Reported in (optional, e.g. (1988) 27 ILM 1260)', placeholder: '' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '[10.2]',
    pinpointHelp: 'No comma after closing bracket; comma if parties omitted or if "reported in" is given.',
    example: {
      fields: { caseName: 'Sandline International Inc v Papua New Guinea', awardDescription: 'Award', forum: 'Sir Edward Somers, Sir Michael Kerr and Sir Daryl Dawson', date: '9 October 1998' },
      creators: [],
      cite: { pinpoint: '[10.2]' }
    }
  },
  {
    id: 'transcript',
    name: 'Transcript of proceedings',
    group: 'Cases',
    aglcRule: '2.7.1',
    bibSection: 4,
    commaBeforePinpoint: false,
    lead: 'Court or tribunal transcript (non-High Court).',
    fields: [
      { key: 'caseName', label: 'Case name', required: true, placeholder: 'R v Macdonald' },
      { key: 'court', label: 'Court', required: true, placeholder: 'Supreme Court of New South Wales' },
      { key: 'proceedingNumber', label: 'Proceeding number', placeholder: '2015/00349711' },
      { key: 'judicialOfficer', label: 'Judicial officer', placeholder: 'Adamson J' },
      { key: 'date', label: 'Date of proceedings', required: true, placeholder: '18 May 2017' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '12',
    pinpointHelp: 'Page or line pinpoint after closing bracket.',
    example: {
      fields: { caseName: 'R v Macdonald', court: 'Supreme Court of New South Wales', proceedingNumber: '2015/00349711', judicialOfficer: 'Adamson J', date: '18 May 2017' },
      creators: [],
      cite: { pinpoint: '12' }
    }
  },
  {
    id: 'transcript-hca',
    name: 'High Court transcript (HCATrans)',
    group: 'Cases',
    aglcRule: '2.7.2',
    bibSection: 4,
    commaBeforePinpoint: true,
    lead: 'High Court of Australia transcript with HCATrans citation.',
    fields: [
      { key: 'caseName', label: 'Case name', required: true, placeholder: 'McCloy v New South Wales' },
      { key: 'year', label: 'Year', required: true, placeholder: '2015' },
      { key: 'transNumber', label: 'HCATrans number', required: true, placeholder: '111' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '150–65',
    pinpointHelp: 'Line numbers, preceded by a comma.',
    example: {
      fields: { caseName: 'McCloy v New South Wales', year: '2015', transNumber: '111' },
      creators: [],
      cite: { pinpoint: '150–65' }
    }
  },
  {
    id: 'case-submission',
    name: 'Party submission in a case',
    group: 'Cases',
    aglcRule: '2.8',
    bibSection: 4,
    commaBeforePinpoint: true,
    lead: 'Written submission filed by a party in court proceedings.',
    fields: [
      { key: 'party', label: 'Party name', required: true, placeholder: 'Attorney-General (Cth)' },
      { key: 'submissionTitle', label: 'Title of submission', required: true, placeholder: 'Submissions of the Attorney-General of the Commonwealth (Intervening)' },
      { key: 'caseName', label: 'Case name', required: true, placeholder: 'Williams v Commonwealth' },
      { key: 'proceedingNumber', label: 'Proceeding number', required: true, placeholder: 'S307/2011' },
      { key: 'date', label: 'Date of submission', required: true, placeholder: '18 July 2011' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '[24]',
    pinpointHelp: 'Paragraph pinpoint in square brackets, preceded by a comma.',
    example: {
      fields: { party: 'Attorney-General (Cth)', submissionTitle: 'Submissions of the Attorney-General of the Commonwealth (Intervening)', caseName: 'Williams v Commonwealth', proceedingNumber: 'S307/2011', date: '18 July 2011' },
      creators: [],
      cite: { pinpoint: '[24]' }
    }
  },

  /* ===================== LEGISLATION (PART II, CH 3) ===================== */
  {
    id: 'act',
    name: 'Act of Parliament',
    group: 'Legislation',
    aglcRule: '3.1',
    bibSection: 2,
    commaBeforePinpoint: false,
    lead: 'Commonwealth, state, or territory statute (and state constitutions per r 3.6).',
    fields: [
      { key: 'title', label: 'Short title of Act (without year)', required: true, placeholder: 'Income Tax Assessment Act' },
      { key: 'year', label: 'Year enacted', required: true, placeholder: '1997' },
      { key: 'jurisdiction', label: 'Jurisdiction', required: true, placeholder: 'Cth' },
      { key: 'partPinpoint', label: 'Individual part / schedule with own short title (r 3.1.7, e.g. sch 2)', placeholder: 'sch 2', misc: true },
      { key: 'shortTitle', label: 'Short title (optional)', placeholder: 'ITAA 1997' }
    ],
    creatorRoles: [],
    pinpointExample: 's 20-110(1)(a)',
    pinpointHelp: 'Include designation: s, ss, pt, ch, div, sch, cl (no full stops). Definitions (r 3.1.6): s 4 (definition of ‘document’).',
    example: {
      fields: { title: 'Income Tax Assessment Act', year: '1997', jurisdiction: 'Cth' },
      creators: [],
      cite: { pinpoint: 's 20-110(1)(a)' }
    }
  },
  {
    id: 'delegated-legislation',
    name: 'Delegated legislation (Regulations / Rules)',
    group: 'Legislation',
    aglcRule: '3.4',
    bibSection: 2,
    commaBeforePinpoint: false,
    lead: 'Regulations, court rules, determinations, and legislative instruments.',
    fields: [
      { key: 'title', label: 'Title (without year)', required: true, placeholder: 'Migration Regulations' },
      { key: 'year', label: 'Year made', required: true, placeholder: '1994' },
      { key: 'jurisdiction', label: 'Jurisdiction', required: true, placeholder: 'Cth' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 'regs 2.01–2.02',
    pinpointHelp: 'Designations: reg, regs, r, rr, ord, ords, sub-reg, sub-r.',
    example: {
      fields: { title: 'Migration Regulations', year: '1994', jurisdiction: 'Cth' },
      creators: [],
      cite: { pinpoint: 'regs 2.01–2.02' }
    }
  },
  {
    id: 'bill',
    name: 'Bill',
    group: 'Legislation',
    aglcRule: '3.2',
    bibSection: 2,
    commaBeforePinpoint: false,
    lead: 'Cited like an Act, except title and year are NOT italicised.',
    fields: [
      { key: 'title', label: 'Title of Bill (without year)', required: true, placeholder: 'Carbon Pollution Reduction Scheme Bill' },
      { key: 'year', label: 'Year', required: true, placeholder: '2009' },
      { key: 'jurisdiction', label: 'Jurisdiction', required: true, placeholder: 'Cth' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 'cl 83',
    pinpointHelp: 'Usually cl, cls, sub-cl, sch, item.',
    example: {
      fields: { title: 'Carbon Pollution Reduction Scheme Bill', year: '2009', jurisdiction: 'Cth' },
      creators: [],
      cite: { pinpoint: 'cl 83' }
    }
  },
  {
    id: 'constitution',
    name: 'Australian Constitution',
    group: 'Legislation',
    aglcRule: '3.6',
    bibSection: 2,
    commaBeforePinpoint: false,
    lead: 'Commonwealth of Australia Constitution Act 1900 (Imp) s 9 — cited simply as Australian Constitution.',
    fields: [
      { key: 'title', label: 'Title', required: true, placeholder: 'Australian Constitution' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 's 51(xx)',
    pinpointHelp: 'Section pinpoint, e.g. s 51(xx) or s 92.',
    example: {
      fields: { title: 'Australian Constitution' },
      creators: [],
      cite: { pinpoint: 's 51(xx)' }
    }
  },
  {
    id: 'explanatory-memorandum',
    name: 'Explanatory Memorandum / Statement',
    group: 'Legislation',
    aglcRule: '3.7',
    bibSection: 4,
    commaBeforePinpoint: false,
    lead: 'Explanatory Memorandum, Explanatory Statement, or Explanatory Notes to a Bill.',
    fields: [
      { key: 'docType', label: 'Document type', required: true, placeholder: 'Explanatory Memorandum' },
      { key: 'billTitle', label: 'Bill title (without year)', required: true, placeholder: 'Charter of Human Rights and Responsibilities Bill' },
      { key: 'year', label: 'Year of Bill', required: true, placeholder: '2006' },
      { key: 'jurisdiction', label: 'Jurisdiction', required: true, placeholder: 'Vic' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '15',
    pinpointHelp: 'Page or paragraph pinpoint (no comma after jurisdiction bracket).',
    example: {
      fields: { docType: 'Explanatory Memorandum', billTitle: 'Charter of Human Rights and Responsibilities Bill', year: '2006', jurisdiction: 'Vic' },
      creators: [],
      cite: { pinpoint: '15' }
    }
  },
  {
    id: 'gazette',
    name: 'Government Gazette',
    group: 'Legislation',
    aglcRule: '3.9.1',
    bibSection: 4,
    commaBeforePinpoint: true,
    lead: 'Commonwealth, state, or territory Government Gazette.',
    fields: [
      { key: 'author', label: 'Author of notice (optional, for Gazette Notices)', placeholder: '' },
      { key: 'noticeTitle', label: 'Notice title (optional, in single quotes)', placeholder: '' },
      { key: 'jurisdiction', label: 'Jurisdiction', required: true, placeholder: 'Commonwealth' },
      { key: 'gazetteTitle', label: 'Gazette title', required: true, placeholder: 'Gazette' },
      { key: 'number', label: 'Gazette number', required: true, placeholder: 'No S 123' },
      { key: 'date', label: 'Full date', required: true, placeholder: '14 April 2005' },
      { key: 'firstPage', label: 'Starting page (for Gazette Notices, r 3.9.1)', placeholder: '1142', misc: true },
      { key: 'shortTitle', label: 'Short title (optional)', misc: true }
    ],
    creatorRoles: [],
    pinpointExample: '3',
    pinpointHelp: 'Page number, preceded by a comma.',
    example: {
      fields: { jurisdiction: 'Commonwealth', gazetteTitle: 'Gazette', number: 'No S 123', date: '14 April 2005' },
      creators: [],
      cite: { pinpoint: '3' }
    }
  },
  {
    id: 'order-ruling',
    name: 'Order or Ruling (ASIC / ATO)',
    group: 'Legislation',
    aglcRule: '3.9.2',
    bibSection: 4,
    commaBeforePinpoint: false,
    lead: 'ASIC Class Orders, ATO Taxation Rulings, and similar administrative instruments.',
    fields: [
      { key: 'authority', label: 'Instrumentality or officer', required: true, placeholder: 'Australian Taxation Office' },
      { key: 'title', label: 'Instrument title', required: true, placeholder: 'Income Tax: Deductibility of Self-Education Expenses' },
      { key: 'docNumber', label: 'Document number', required: true, placeholder: 'TR 98/9' },
      { key: 'date', label: 'Full date', required: true, placeholder: '17 June 1998' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '[12]',
    pinpointHelp: 'Paragraph or page pinpoint after closing bracket.',
    example: {
      fields: { authority: 'Australian Taxation Office', title: 'Income Tax: Deductibility of Self-Education Expenses', docNumber: 'TR 98/9', date: '17 June 1998' },
      creators: [],
      cite: { pinpoint: '[12]' }
    }
  },
  {
    id: 'non-gov-rules',
    name: 'Non-government rules (ASX / Conduct Rules)',
    group: 'Legislation',
    aglcRule: '3.9.3',
    bibSection: 2,
    commaBeforePinpoint: false,
    lead: 'ASX Listing Rules, Legal Profession Conduct Rules, and similar codes.',
    fields: [
      { key: 'body', label: 'Issuing body', required: true, placeholder: 'ASX' },
      { key: 'title', label: 'Title of rules', required: true, placeholder: 'Listing Rules' },
      { key: 'asAtDate', label: 'Version date (as at)', placeholder: '19 December 2016' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 'r 3.1',
    pinpointHelp: 'Rule pinpoint (version date is omitted in the bibliography).',
    example: {
      fields: { body: 'ASX', title: 'Listing Rules', asAtDate: '19 December 2016' },
      creators: [],
      cite: { pinpoint: 'r 3.1' }
    }
  },
  {
    id: 'practice-direction',
    name: 'Practice Direction / Practice Note',
    group: 'Legislation',
    aglcRule: '3.9.4',
    bibSection: 4,
    commaBeforePinpoint: true,
    lead: 'Court practice direction or practice note.',
    fields: [
      { key: 'court', label: 'Court', required: true, placeholder: 'Supreme Court of Victoria' },
      { key: 'number', label: 'Direction / note number', required: true, placeholder: 'Practice Note No 8 of 2010' },
      { key: 'title', label: 'Title of direction or note', required: true, placeholder: 'Sentencing Hearings: Expert Reports on Mental Functioning of Offenders' },
      { key: 'date', label: 'Full date (unreported)', placeholder: '14 December 2010' },
      { key: 'reportCitation', label: 'Report citation (if reported, e.g. [1995] 1 WLR 262)', placeholder: '' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '[4]',
    pinpointHelp: 'Paragraph pinpoint, preceded by a comma.',
    example: {
      fields: { court: 'Supreme Court of Victoria', number: 'Practice Note No 8 of 2010', title: 'Sentencing Hearings: Expert Reports on Mental Functioning of Offenders', date: '14 December 2010' },
      creators: [],
      cite: { pinpoint: '[4]' }
    }
  },

  /* ===================== JOURNAL ARTICLES & BOOKS (PART III, CH 5–6) ===================== */
  {
    id: 'journal-article',
    name: 'Journal article',
    group: 'Journal Articles & Books',
    aglcRule: '5',
    bibSection: 0,
    commaBeforePinpoint: true,
    lead: 'Standard print or paginated journal article. Volume -> round brackets (2018); no volume -> square brackets [2018].',
    fields: [
      { key: 'title', label: 'Article title (use *...* for embedded italics)', required: true, placeholder: 'Constitutional Recognition of Indigenous Peoples' },
      { key: 'titleEnglish', label: 'English title translation (non-English only, r 26.4)', placeholder: '', misc: true },
      { key: 'part', label: 'Part (optional, r 5.8)', placeholder: 'Pt 1', misc: true },
      { key: 'year', label: 'Year', required: true, placeholder: '2018' },
      { key: 'volume', label: 'Volume (leave empty for [Year])', placeholder: '41' },
      { key: 'issue', label: 'Issue (if paginated by issue)', placeholder: '2' },
      { key: 'journal', label: 'Journal title (full, never abbreviated)', required: true, placeholder: 'Melbourne University Law Review' },
      { key: 'firstPage', label: 'Starting page (omit if forthcoming)', required: true, placeholder: '123' },
      { key: 'status', label: 'Forthcoming status (r 5.11, optional)', placeholder: 'forthcoming', misc: true },
      { key: 'shortTitle', label: 'Short title (optional)', misc: true }
    ],
    creatorRoles: [{ role: 'author', label: 'Author', required: true }],
    pinpointExample: '130–2',
    pinpointHelp: 'Page pinpoint, preceded by a comma.',
    example: {
      fields: { title: 'The High Court and the Constitution', year: '2018', volume: '41', issue: '2', journal: 'Melbourne University Law Review', firstPage: '123' },
      creators: [{ role: 'author', first: 'Cheryl', last: 'Saunders' }],
      cite: { pinpoint: '130' }
    }
  },
  {
    id: 'journal-symposium',
    name: 'Journal symposium (as a whole)',
    group: 'Journal Articles & Books',
    aglcRule: '5.9',
    bibSection: 0,
    commaBeforePinpoint: true,
    lead: 'Entire journal symposium cited as a whole ("Symposium" replaces author name).',
    fields: [
      { key: 'title', label: 'Symposium title', required: true, placeholder: 'Contemporary Human Rights in Australia' },
      { key: 'year', label: 'Year', required: true, placeholder: '2002' },
      { key: 'volume', label: 'Volume (omit for [Year])', placeholder: '26' },
      { key: 'issue', label: 'Issue', placeholder: '2' },
      { key: 'journal', label: 'Journal title', required: true, placeholder: 'Melbourne University Law Review' },
      { key: 'firstPage', label: 'Starting page', required: true, placeholder: '251' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '255',
    pinpointHelp: 'Page pinpoint, preceded by a comma.',
    example: {
      fields: { title: 'Contemporary Human Rights in Australia', year: '2002', volume: '26', issue: '2', journal: 'Melbourne University Law Review', firstPage: '251' },
      creators: [],
      cite: {}
    }
  },
  {
    id: 'journal-online',
    name: 'Online-only journal article',
    group: 'Journal Articles & Books',
    aglcRule: '5.10',
    bibSection: 0,
    commaBeforePinpoint: true,
    lead: 'Online-only journal without continuous print pagination (article number and/or URL).',
    fields: [
      { key: 'title', label: 'Article title', required: true, placeholder: 'AI and Administrative Law' },
      { key: 'year', label: 'Year', required: true, placeholder: '2024' },
      { key: 'volume', label: 'Volume (optional)', placeholder: '15' },
      { key: 'issue', label: 'Issue (optional)', placeholder: '1' },
      { key: 'journal', label: 'Journal title', required: true, placeholder: 'Journal of Law, Information and Science' },
      { key: 'articleNumber', label: 'Article number / starting page', placeholder: '1:1–18' },
      { key: 'url', label: 'URL (optional)', placeholder: 'https://example.edu.au/article' },
      { key: 'archivedAt', label: 'Archived permalink (optional, r 4.5)', placeholder: '' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [{ role: 'author', label: 'Author', required: true }],
    pinpointExample: '[14]',
    pinpointHelp: 'Paragraph or page pinpoint.',
    example: {
      fields: { title: 'The Digital Turn in Public Law', year: '2020', volume: '25', issue: '1', journal: 'Deakin Law Review', articleNumber: '1', url: 'https://ojs.deakin.edu.au/dlr/1' },
      creators: [{ role: 'author', first: 'Jane', last: 'Smith' }],
      cite: { pinpoint: '[14]' }
    }
  },
  {
    id: 'book',
    name: 'Book',
    group: 'Journal Articles & Books',
    aglcRule: '6',
    bibSection: 0,
    commaBeforePinpoint: false,
    lead: 'Authored book, including multi-edition and multi-volume works (r 6.3–6.5).',
    fields: [
      { key: 'title', label: 'Book title', required: true, placeholder: 'Australian Constitutional Law and Theory' },
      { key: 'titleEnglish', label: 'English title translation (non-English only, r 26.4)', placeholder: '', misc: true },
      { key: 'edition', label: 'Edition (omit 1st)', placeholder: '7' },
      { key: 'publisher', label: 'Publisher (omit if identical to author)', placeholder: 'Federation Press' },
      { key: 'year', label: 'Year (or start year)', required: true, placeholder: '2018' },
      { key: 'endYear', label: 'End year (multi-volume or "ongoing", r 6.3.4)', placeholder: '', misc: true },
      { key: 'volume', label: 'Volume (multi-volume, r 6.5)', placeholder: '', misc: true },
      { key: 'originalTitle', label: 'Original title (translated books, r 6.7)', placeholder: '', misc: true },
      { key: 'originalYear', label: 'Original year (translated books, r 6.7)', placeholder: '', misc: true },
      { key: 'shortTitle', label: 'Short title (optional)', misc: true }
    ],
    creatorRoles: [
      { role: 'author', label: 'Author', required: true },
      { role: 'editor', label: 'Editor (if also authored)' },
      { role: 'translator', label: 'Translator' }
    ],
    pinpointExample: '45',
    pinpointHelp: 'Page or paragraph pinpoint (no comma after closing bracket).',
    example: {
      fields: { title: 'Australian Constitutional Law and Theory', edition: '7', publisher: 'Federation Press', year: '2018' },
      creators: [
        { role: 'author', first: 'George', last: 'Williams' },
        { role: 'author', first: 'Sean', last: 'Brennan' },
        { role: 'author', first: 'Andrew', last: 'Lynch' }
      ],
      cite: { pinpoint: '45' }
    }
  },
  {
    id: 'book-edited',
    name: 'Edited book',
    group: 'Journal Articles & Books',
    aglcRule: '6.6',
    bibSection: 0,
    commaBeforePinpoint: false,
    lead: 'Whole edited collection cited by editor(s).',
    fields: [
      { key: 'title', label: 'Book title', required: true, placeholder: 'The Oxford Handbook of the Australian Constitution' },
      { key: 'edition', label: 'Edition (omit 1st)', placeholder: '' },
      { key: 'publisher', label: 'Publisher', required: true, placeholder: 'Oxford University Press' },
      { key: 'year', label: 'Year', required: true, placeholder: '2018' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [{ role: 'editor', label: 'Editor', required: true }],
    pinpointExample: '112',
    pinpointHelp: 'Page pinpoint (no comma after bracket).',
    example: {
      fields: { title: 'The Oxford Handbook of the Australian Constitution', publisher: 'Oxford University Press', year: '2018' },
      creators: [
        { role: 'editor', first: 'Cheryl', last: 'Saunders' },
        { role: 'editor', first: 'Adrienne', last: 'Stone' }
      ],
      cite: { pinpoint: '112' }
    }
  },
  {
    id: 'book-chapter',
    name: 'Chapter in an edited book',
    group: 'Journal Articles & Books',
    aglcRule: '6.6.1',
    bibSection: 0,
    commaBeforePinpoint: true,
    lead: 'Contribution/chapter inside an edited book.',
    fields: [
      { key: 'title', label: 'Chapter title', required: true, placeholder: 'Judicial Power' },
      { key: 'bookTitle', label: 'Book title', required: true, placeholder: 'The Oxford Handbook of the Australian Constitution' },
      { key: 'edition', label: 'Edition (omit 1st)', placeholder: '' },
      { key: 'publisher', label: 'Publisher', required: true, placeholder: 'Oxford University Press' },
      { key: 'year', label: 'Year', required: true, placeholder: '2018' },
      { key: 'volume', label: 'Volume (multi-volume book, optional)', placeholder: '', misc: true },
      { key: 'firstPage', label: 'Starting page of chapter', required: true, placeholder: '589' },
      { key: 'shortTitle', label: 'Short title (optional)', misc: true }
    ],
    creatorRoles: [
      { role: 'author', label: 'Chapter author', required: true },
      { role: 'editor', label: 'Book editor', required: true },
      { role: 'bookAuthor', label: 'Book author (authored collection w/ editor, r 6.6.2)' },
      { role: 'translator', label: 'Chapter translator (optional, r 6.7)' },
      { role: 'bookTranslator', label: 'Book translator (optional, r 6.7)' }
    ],
    pinpointExample: '595',
    pinpointHelp: 'Page pinpoint, preceded by a comma after starting page.',
    example: {
      fields: { title: 'Judicial Power', bookTitle: 'The Oxford Handbook of the Australian Constitution', publisher: 'Oxford University Press', year: '2018', firstPage: '589' },
      creators: [
        { role: 'author', first: 'James', last: 'Stellios' },
        { role: 'editor', first: 'Cheryl', last: 'Saunders' },
        { role: 'editor', first: 'Adrienne', last: 'Stone' }
      ],
      cite: { pinpoint: '595' }
    }
  },
  {
    id: 'audiobook',
    name: 'Audiobook',
    group: 'Journal Articles & Books',
    aglcRule: '6.9',
    bibSection: 0,
    commaBeforePinpoint: false,
    lead: 'Published audiobook with time-stamp pinpoint (AGLC4 r 6.9).',
    fields: [
      { key: 'title', label: 'Title', required: true, placeholder: '1984' },
      { key: 'publisher', label: 'Audiobook publisher (omit word "Audiobooks")', required: true, placeholder: 'Blackstone Audio' },
      { key: 'year', label: 'Publication year', required: true, placeholder: '2007' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [{ role: 'author', label: 'Author', required: true }],
    pinpointExample: '11:15:05',
    pinpointHelp: 'Timestamp or time span (e.g. 0:05:00–1:01:00).',
    example: {
      fields: { title: '1984', publisher: 'Blackstone Audio', year: '2007' },
      creators: [{ role: 'author', first: 'George', last: 'Orwell' }],
      cite: { pinpoint: '11:15:05' }
    }
  },

  /* ===================== REPORTS, PAPERS & PARLIAMENTARY (PART III, CH 7) ===================== */
  {
    id: 'report',
    name: 'Report (Law Reform / Committee / Government)',
    group: 'Reports, Papers & Parliamentary',
    aglcRule: '7.1',
    bibSection: 0,
    commaBeforePinpoint: false,
    lead: 'Law reform commission reports, parliamentary committee reports, ABS publications.',
    fields: [
      { key: 'title', label: 'Report title', required: true, placeholder: 'Traditional Rights and Freedoms — Encroachments by Commonwealth Laws' },
      { key: 'reportType', label: 'Document type / series', placeholder: 'Report' },
      { key: 'reportNumber', label: 'Report / catalogue number', placeholder: '129' },
      { key: 'date', label: 'Date or year', required: true, placeholder: 'December 2015' },
      { key: 'volume', label: 'Volume (multi-volume report, r 7.1.3)', placeholder: '2', misc: true },
      { key: 'url', label: 'URL (optional, r 7.1.1)', placeholder: '', misc: true },
      { key: 'archivedAt', label: 'Archived permalink (optional, r 4.5)', placeholder: '', misc: true },
      { key: 'shortTitle', label: 'Short title (optional)', placeholder: 'Traditional Rights Report', misc: true }
    ],
    creatorRoles: [{ role: 'author', label: 'Author or body (omit for authorless Royal Commissions)' }],
    pinpointExample: '42 [2.14]',
    pinpointHelp: 'Page and/or paragraph pinpoint after closing bracket.',
    example: {
      fields: { title: 'Traditional Rights and Freedoms — Encroachments by Commonwealth Laws', reportType: 'Report', reportNumber: '129', date: 'December 2015' },
      creators: [{ role: 'author', last: 'Australian Law Reform Commission', single: true }],
      cite: { pinpoint: '42 [2.14]' }
    }
  },
  {
    id: 'working-paper',
    name: 'Working paper / Research paper / SSRN',
    group: 'Reports, Papers & Parliamentary',
    aglcRule: '7.2.2',
    bibSection: 0,
    commaBeforePinpoint: false,
    lead: 'University working papers, SSRN scholarly papers, parliamentary research briefs.',
    fields: [
      { key: 'title', label: 'Paper title', required: true, placeholder: 'Statutory Interpretation in Australia' },
      { key: 'series', label: 'Document type / series', required: true, placeholder: 'Legal Studies Research Paper' },
      { key: 'number', label: 'Paper number', placeholder: '14/22' },
      { key: 'institution', label: 'Institution / repository', required: true, placeholder: 'Sydney Law School' },
      { key: 'date', label: 'Date or year', required: true, placeholder: 'March 2014' },
      { key: 'url', label: 'URL (optional)', placeholder: '', misc: true },
      { key: 'archivedAt', label: 'Archived permalink (optional, r 4.5)', placeholder: '', misc: true },
      { key: 'shortTitle', label: 'Short title (optional)', misc: true }
    ],
    creatorRoles: [{ role: 'author', label: 'Author', required: true }],
    pinpointExample: '11',
    pinpointHelp: 'Page pinpoint after closing bracket.',
    example: {
      fields: { title: 'Statutory Interpretation in Australia', series: 'Legal Studies Research Paper', number: '14/22', institution: 'Sydney Law School', date: 'March 2014' },
      creators: [{ role: 'author', first: 'Jane', last: 'Doe' }],
      cite: { pinpoint: '11' }
    }
  },
  {
    id: 'conference-paper',
    name: 'Conference or seminar paper',
    group: 'Reports, Papers & Parliamentary',
    aglcRule: '7.2.4',
    bibSection: 0,
    commaBeforePinpoint: false,
    lead: 'Paper presented at a conference, symposium, or seminar.',
    fields: [
      { key: 'title', label: 'Paper title', required: true, placeholder: 'Climate Litigation in Australia' },
      { key: 'paperType', label: 'Paper type (defaults to Conference Paper; e.g. Seminar Paper)', placeholder: 'Conference Paper', misc: true },
      { key: 'conference', label: 'Conference or forum', required: true, placeholder: 'Australian Public Law Conference' },
      { key: 'date', label: 'Full date', required: true, placeholder: '14 August 2023' },
      { key: 'url', label: 'URL (optional)', placeholder: '', misc: true },
      { key: 'archivedAt', label: 'Archived permalink (optional, r 4.5)', placeholder: '', misc: true },
      { key: 'shortTitle', label: 'Short title (optional)', misc: true }
    ],
    creatorRoles: [{ role: 'author', label: 'Author', required: true }],
    pinpointExample: '8',
    pinpointHelp: 'Page pinpoint after closing bracket.',
    example: {
      fields: { title: 'Climate Litigation in Australia', conference: 'Australian Public Law Conference', date: '14 August 2023' },
      creators: [{ role: 'author', first: 'Alex', last: 'Nguyen' }],
      cite: { pinpoint: '8' }
    }
  },
  {
    id: 'thesis',
    name: 'Thesis or dissertation',
    group: 'Reports, Papers & Parliamentary',
    aglcRule: '7.2.5',
    bibSection: 0,
    commaBeforePinpoint: false,
    lead: 'PhD, LLM, or Honours thesis.',
    fields: [
      { key: 'title', label: 'Thesis title', required: true, placeholder: 'Proportionality in Australian Constitutional Law' },
      { key: 'thesisType', label: 'Thesis type', required: true, placeholder: 'PhD Thesis' },
      { key: 'university', label: 'University', required: true, placeholder: 'University of Melbourne' },
      { key: 'year', label: 'Year', required: true, placeholder: '2016' },
      { key: 'url', label: 'URL (optional)', placeholder: '', misc: true },
      { key: 'archivedAt', label: 'Archived permalink (optional, r 4.5)', placeholder: '', misc: true },
      { key: 'shortTitle', label: 'Short title (optional)', misc: true }
    ],
    creatorRoles: [{ role: 'author', label: 'Author', required: true }],
    pinpointExample: '84',
    pinpointHelp: 'Page pinpoint after closing bracket.',
    example: {
      fields: { title: 'Proportionality in Australian Constitutional Law', thesisType: 'PhD Thesis', university: 'University of Melbourne', year: '2016' },
      creators: [{ role: 'author', first: 'Evelyn', last: 'Tan' }],
      cite: { pinpoint: '84' }
    }
  },
  {
    id: 'speech',
    name: 'Speech or lecture',
    group: 'Reports, Papers & Parliamentary',
    aglcRule: '7.3',
    bibSection: 4,
    commaBeforePinpoint: false,
    lead: 'Public lecture, keynote address, or judicial speech.',
    fields: [
      { key: 'title', label: 'Speech title', required: true, placeholder: 'The Rule of Law Today' },
      { key: 'speechType', label: 'Speech / lecture name', required: true, placeholder: 'Speech' },
      { key: 'institution', label: 'Institution or forum', required: true, placeholder: 'Law Council of Australia' },
      { key: 'date', label: 'Full date', required: true, placeholder: '10 October 2017' },
      { key: 'url', label: 'URL (optional)', placeholder: '' },
      { key: 'archivedAt', label: 'Archived permalink (optional, r 4.5)', placeholder: '' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [{ role: 'author', label: 'Speaker', required: true }],
    pinpointExample: '5',
    pinpointHelp: 'Page or paragraph pinpoint after closing bracket.',
    example: {
      fields: { title: 'The Rule of Law Today', speechType: 'Speech', institution: 'Law Council of Australia', date: '10 October 2017' },
      creators: [{ role: 'author', first: 'Susan', last: 'Kiefel' }],
      cite: { pinpoint: '5' }
    }
  },
  {
    id: 'media-release',
    name: 'Press or media release',
    group: 'Reports, Papers & Parliamentary',
    aglcRule: '7.4',
    bibSection: 4,
    commaBeforePinpoint: false,
    lead: 'Ministerial, government, or corporate media release.',
    fields: [
      { key: 'title', label: 'Release title', required: true, placeholder: 'New Privacy Protections for Australians' },
      { key: 'releaseType', label: 'Release type and number', required: true, placeholder: 'Media Release' },
      { key: 'body', label: 'Releasing body (if different from author, r 7.4)', placeholder: '', misc: true },
      { key: 'date', label: 'Full date', required: true, placeholder: '12 September 2024' },
      { key: 'url', label: 'URL (optional)', placeholder: '', misc: true },
      { key: 'archivedAt', label: 'Archived permalink (optional, r 4.5)', placeholder: '', misc: true },
      { key: 'shortTitle', label: 'Short title (optional)', misc: true }
    ],
    creatorRoles: [{ role: 'author', label: 'Author or body', required: true }],
    pinpointExample: '2',
    pinpointHelp: 'Page pinpoint if multi-page.',
    example: {
      fields: { title: 'New Privacy Protections for Australians', releaseType: 'Media Release', date: '12 September 2024' },
      creators: [{ role: 'author', last: 'Attorney-General (Cth)', single: true }],
      cite: {}
    }
  },
  {
    id: 'hansard',
    name: 'Parliamentary debates (Hansard)',
    group: 'Reports, Papers & Parliamentary',
    aglcRule: '7.5.1',
    bibSection: 4,
    commaBeforePinpoint: true,
    lead: 'Commonwealth, state, or territory Hansard debates.',
    fields: [
      { key: 'jurisdiction', label: 'Jurisdiction', required: true, placeholder: 'Commonwealth' },
      { key: 'chamber', label: 'Chamber', required: true, placeholder: 'House of Representatives' },
      { key: 'date', label: 'Date of debate', required: true, placeholder: '28 November 2007' },
      { key: 'speaker', label: 'Name and position of speaker (optional)', placeholder: 'Robert McClelland, Attorney-General' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '42',
    pinpointHelp: 'Page number (speaker automatically prints in brackets after the page).',
    example: {
      fields: { jurisdiction: 'Commonwealth', chamber: 'House of Representatives', date: '28 November 2007', speaker: 'Robert McClelland, Attorney-General' },
      creators: [],
      cite: { pinpoint: '42' }
    }
  },
  {
    id: 'submission-inquiry',
    name: 'Written submission to parliamentary / government inquiry',
    group: 'Reports, Papers & Parliamentary',
    aglcRule: '7.5.2',
    bibSection: 4,
    commaBeforePinpoint: false,
    lead: 'Written submission to a parliamentary committee, law reform commission, ACCC, or royal commission.',
    fields: [
      { key: 'submissionNumber', label: 'Submission number (optional)', placeholder: '119' },
      { key: 'body', label: 'Committee / body (incl. Legislature for parliamentary committees)', required: true, placeholder: 'Senate Standing Committees on Economics, Parliament of Australia' },
      { key: 'inquiryName', label: 'Name of inquiry (omit for Royal Commissions)', placeholder: 'The Performance of the Australian Securities and Investments Commission' },
      { key: 'date', label: 'Full date (optional)', placeholder: '21 October 2013' },
      { key: 'url', label: 'URL (optional)', placeholder: '', misc: true },
      { key: 'archivedAt', label: 'Archived permalink (optional, r 4.5)', placeholder: '', misc: true },
      { key: 'shortTitle', label: 'Short title (optional)', misc: true }
    ],
    creatorRoles: [{ role: 'author', label: 'Author (omit if anonymous)' }],
    pinpointExample: '2',
    pinpointHelp: 'Page and/or paragraph pinpoint after closing parenthesis.',
    example: {
      fields: { submissionNumber: '119', body: 'Senate Standing Committees on Economics, Parliament of Australia', inquiryName: 'The Performance of the Australian Securities and Investments Commission', date: '21 October 2013' },
      creators: [{ role: 'author', last: 'Australian Institute of Company Directors', single: true }],
      cite: { pinpoint: '2' }
    }
  },
  {
    id: 'committee-evidence',
    name: 'Evidence to a parliamentary committee',
    group: 'Reports, Papers & Parliamentary',
    aglcRule: '7.5.3',
    bibSection: 4,
    commaBeforePinpoint: true,
    lead: 'Oral evidence given at a parliamentary committee hearing.',
    fields: [
      { key: 'committee', label: 'Committee name', required: true, placeholder: 'Senate Legal and Constitutional Affairs Legislation Committee' },
      { key: 'legislature', label: 'Legislature', required: true, placeholder: 'Parliament of Australia' },
      { key: 'location', label: 'Location', required: true, placeholder: 'Canberra' },
      { key: 'date', label: 'Date of hearing', required: true, placeholder: '18 October 2016' },
      { key: 'speaker', label: 'Witness (optional)', placeholder: 'George Williams' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '14',
    pinpointHelp: 'Page number (witness prints in brackets after page).',
    example: {
      fields: { committee: 'Senate Legal and Constitutional Affairs Legislation Committee', legislature: 'Parliament of Australia', location: 'Canberra', date: '18 October 2016', speaker: 'George Williams' },
      creators: [],
      cite: { pinpoint: '14' }
    }
  },
  {
    id: 'convention-debates',
    name: 'Australian Constitutional Convention Debates',
    group: 'Reports, Papers & Parliamentary',
    aglcRule: '7.5.4',
    bibSection: 4,
    commaBeforePinpoint: true,
    lead: 'Official Record of the Debates of the Australasian Federal Convention (1891–98).',
    fields: [
      { key: 'title', label: 'Convention debates title', required: true, placeholder: 'Official Record of the Debates of the Australasian Federal Convention' },
      { key: 'location', label: 'Location', required: true, placeholder: 'Melbourne' },
      { key: 'date', label: 'Full date', required: true, placeholder: '8 February 1898' },
      { key: 'speaker', label: 'Speaker (optional)', placeholder: 'Isaac Isaacs' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '667',
    pinpointHelp: 'Page number (speaker prints in brackets after page).',
    example: {
      fields: { title: 'Official Record of the Debates of the Australasian Federal Convention', location: 'Melbourne', date: '8 February 1898', speaker: 'Isaac Isaacs' },
      creators: [],
      cite: { pinpoint: '667' }
    }
  },

  /* ===================== REFERENCE WORKS, NEWS, MEDIA & WEB (PART III, CH 7.6–7.16) ===================== */
  {
    id: 'dictionary',
    name: 'Dictionary entry (print or online)',
    group: 'Reference Works, News, Media & Web',
    aglcRule: '7.6',
    bibSection: 4,
    commaBeforePinpoint: false,
    lead: 'Macquarie Dictionary, Oxford English Dictionary, Encyclopaedic Australian Legal Dictionary.',
    fields: [
      { key: 'dictionaryTitle', label: 'Dictionary title', required: true, placeholder: 'Macquarie Dictionary' },
      { key: 'online', label: 'Online? (leave empty for print)', kind: 'boolean', placeholder: '' },
      { key: 'edition', label: 'Edition (print only)', placeholder: '7' },
      { key: 'year', label: 'Year (print only)', placeholder: '2017' },
      { key: 'accessDate', label: 'Date retrieved (online only)', placeholder: '14 March 2024' },
      { key: 'entry', label: 'Headword / entry', required: true, placeholder: 'estoppel' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 'def 2',
    pinpointHelp: 'Definition number (headword is formatted in single quotes automatically; omitted in bibliography).',
    example: {
      fields: { dictionaryTitle: 'Macquarie Dictionary', edition: '7', year: '2017', entry: 'estoppel' },
      creators: [],
      cite: { pinpoint: 'def 2' }
    }
  },
  {
    id: 'encyclopedia',
    name: 'Legal encyclopedia (Halsbury’s / Laws of Australia)',
    group: 'Reference Works, News, Media & Web',
    aglcRule: '7.7',
    bibSection: 4,
    commaBeforePinpoint: false,
    lead: 'Print or online legal encyclopedia.',
    fields: [
      { key: 'publisher', label: 'Publisher', required: true, placeholder: 'LexisNexis' },
      { key: 'encyclopediaTitle', label: 'Encyclopedia title', required: true, placeholder: 'Halsbury’s Laws of Australia' },
      { key: 'online', label: 'Online? (leave empty for print)', kind: 'boolean' },
      { key: 'volume', label: 'Volume (print only, r 7.7)', placeholder: '15' },
      { key: 'date', label: 'Date retrieved (online) or last update (print)', required: true, placeholder: '12 March 2024' },
      { key: 'titleNumber', label: 'Title number', required: true, placeholder: '110' },
      { key: 'titleName', label: 'Title name', required: true, placeholder: 'Contract' },
      { key: 'chapter', label: 'Chapter / section (optional)', placeholder: '2 Formation' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '[110-120]',
    pinpointHelp: 'Paragraph pinpoint (topic/chapter/pinpoint omitted in bibliography).',
    example: {
      fields: { publisher: 'LexisNexis', encyclopediaTitle: 'Halsbury’s Laws of Australia', online: true, date: '12 March 2024', titleNumber: '110', titleName: 'Contract', chapter: '2 Formation' },
      creators: [],
      cite: { pinpoint: '[110-120]' }
    }
  },
  {
    id: 'looseleaf',
    name: 'Looseleaf service (print or online)',
    group: 'Reference Works, News, Media & Web',
    aglcRule: '7.8',
    bibSection: 0,
    commaBeforePinpoint: false,
    lead: 'Looseleaf commentary service (Section A Articles/Books/Reports per r 1.13; service/retrieval date omitted in bibliography).',
    fields: [
      { key: 'publisher', label: 'Publisher', required: true, placeholder: 'Thomson Reuters' },
      { key: 'title', label: 'Service title', required: true, placeholder: 'Federal Court Practice' },
      { key: 'volume', label: 'Volume (optional)', placeholder: '1' },
      { key: 'online', label: 'Online? (leave empty for print)', kind: 'boolean' },
      { key: 'service', label: 'Service number (print) or date retrieved (online)', required: true, placeholder: 'Service 142' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [{ role: 'author', label: 'Author (optional)' }],
    pinpointExample: '[12.140]',
    pinpointHelp: 'Paragraph pinpoint in square brackets.',
    example: {
      fields: { publisher: 'Thomson Reuters', title: 'Federal Court Practice', online: false, service: 'Service 142' },
      creators: [],
      cite: { pinpoint: '[12.140]' }
    }
  },
  {
    id: 'ip-material',
    name: 'Intellectual property material (Patent / Trade Mark / Design)',
    group: 'Reference Works, News, Media & Web',
    aglcRule: '7.9',
    bibSection: 4,
    commaBeforePinpoint: false,
    lead: 'Patent, Trade Mark, Design, or Plant Breeder’s Right registration/application (WIPO ST.3 code).',
    fields: [
      { key: 'jurisdictionCode', label: 'WIPO ST.3 jurisdiction code (e.g. AU / US / EP)', required: true, placeholder: 'AU' },
      { key: 'ipType', label: 'IP type (Patent / Trade Mark / Design)', required: true, placeholder: 'Patent' },
      { key: 'additionalInfo', label: 'Additional info (Registration / Application / Filing)', placeholder: 'Application' },
      { key: 'idNumber', label: 'Identification number', required: true, placeholder: '2001245761' },
      { key: 'filedVerb', label: 'Verb (filed on / lodged on)', placeholder: 'filed on' },
      { key: 'filedDate', label: 'Date filed / lodged', required: true, placeholder: '16 March 2001' },
      { key: 'statusChange', label: 'Latest status change (optional, e.g. Granted on 8 March 2007)', placeholder: 'Granted on 8 March 2007' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 'claim 1',
    pinpointHelp: 'Optional claim/specification pinpoint.',
    example: {
      fields: { jurisdictionCode: 'AU', ipType: 'Patent', additionalInfo: 'Application', idNumber: '2001245761', filedVerb: 'filed on', filedDate: '16 March 2001', statusChange: 'Granted on 8 March 2007' },
      creators: [],
      cite: {}
    }
  },
  {
    id: 'constitutive-doc',
    name: 'Constitutive document of a corporation (Constitution / Charter)',
    group: 'Reference Works, News, Media & Web',
    aglcRule: '7.10',
    bibSection: 4,
    commaBeforePinpoint: false,
    lead: 'Corporate Constitution, Board Charter, or Articles of Incorporation (AGLC4 r 7.10).',
    fields: [
      { key: 'docType', label: 'Document type', required: true, placeholder: 'Constitution' },
      { key: 'companyName', label: 'Company name (omit Pty/Ltd/Co/Inc and leading "The")', required: true, placeholder: 'ASX' },
      { key: 'asAtDate', label: 'Date of last update or retrieval', required: true, placeholder: '5 October 2012' },
      { key: 'url', label: 'URL (optional)', misc: true },
      { key: 'archivedAt', label: 'Archived permalink (optional, r 4.5)', placeholder: '', misc: true },
      { key: 'shortTitle', label: 'Short title (optional)', misc: true }
    ],
    creatorRoles: [],
    pinpointExample: 'cl 1.1',
    pinpointHelp: 'Clause or article pinpoint (cl, art, r — no page numbers).',
    example: {
      fields: { docType: 'Constitution', companyName: 'ASX', asAtDate: '5 October 2012' },
      creators: [],
      cite: { pinpoint: 'cl 1.1' }
    }
  },
  {
    id: 'newspaper',
    name: 'Newspaper article (print or online)',
    group: 'Reference Works, News, Media & Web',
    aglcRule: '7.11',
    bibSection: 4,
    commaBeforePinpoint: true,
    lead: 'Print or online newspaper article (URL & archive permalink printed in footnotes for online news, omitted in bibliography).',
    fields: [
      { key: 'title', label: 'Article title (or description like Letter to the Editor)', required: true, placeholder: 'High Court Rules on Implied Freedom' },
      { key: 'untitled', label: 'Untitled description (omit single quotes, r 7.11.4, e.g. Letter to the Editor)?', kind: 'boolean', misc: true },
      { key: 'section', label: 'Section / insert title (optional, r 7.11.1, e.g. Times2)', placeholder: '', misc: true },
      { key: 'newspaper', label: 'Newspaper title', required: true, placeholder: 'The Sydney Morning Herald' },
      { key: 'online', label: 'Online article?', kind: 'boolean' },
      { key: 'edition', label: 'Edition (optional, e.g. Late Edition)', placeholder: '', misc: true },
      { key: 'place', label: 'Place of publication (print only)', placeholder: 'Sydney' },
      { key: 'date', label: 'Full date', required: true, placeholder: '8 October 2015' },
      { key: 'firstPage', label: 'Starting page (print only)', placeholder: '4' },
      { key: 'url', label: 'URL (online only)', placeholder: 'https://www.smh.com.au/article' },
      { key: 'archivedAt', label: 'Archived permalink (optional, r 4.5)', placeholder: '', misc: true },
      { key: 'shortTitle', label: 'Short title (optional)', misc: true }
    ],
    creatorRoles: [{ role: 'author', label: 'Author' }],
    pinpointExample: '5',
    pinpointHelp: 'Page pinpoint for print articles.',
    example: {
      fields: { title: 'High Court Rules on Implied Freedom', newspaper: 'The Sydney Morning Herald', online: true, date: '8 October 2015', url: 'https://www.smh.com.au/article' },
      creators: [{ role: 'author', first: 'Michaela', last: 'Whitbourn' }],
      cite: {}
    }
  },
  {
    id: 'magazine',
    name: 'Periodical, newsletter, or magazine',
    group: 'Reference Works, News, Media & Web',
    aglcRule: '7.11.3',
    bibSection: 0,
    commaBeforePinpoint: false,
    lead: 'Newsletter or magazine defined by date/month/season rather than volume & issue.',
    fields: [
      { key: 'title', label: 'Article title', required: true, placeholder: 'The History Test' },
      { key: 'dateOrSeason', label: 'Date / Month / Season', required: true, placeholder: '27 March 2017' },
      { key: 'publication', label: 'Periodical / Magazine name', required: true, placeholder: 'The New Yorker' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [{ role: 'author', label: 'Author' }],
    pinpointExample: '66',
    pinpointHelp: 'Page pinpoint (no comma after publication title).',
    example: {
      fields: { title: 'The History Test', dateOrSeason: '27 March 2017', publication: 'The New Yorker' },
      creators: [{ role: 'author', first: 'Jill', last: 'Lepore' }],
      cite: { pinpoint: '66' }
    }
  },
  {
    id: 'webpage',
    name: 'Web page or blog post',
    group: 'Reference Works, News, Media & Web',
    aglcRule: '7.15',
    bibSection: 4,
    commaBeforePinpoint: false,
    lead: 'Internet material not covered by a more specific rule (supports r 4.5 archived permalink).',
    fields: [
      { key: 'title', label: 'Page or post title', required: true, placeholder: 'About the High Court' },
      { key: 'titleEnglish', label: 'English title translation (non-English only, r 26.4)', placeholder: '', misc: true },
      { key: 'website', label: 'Website or blog title', required: true, placeholder: 'High Court of Australia' },
      { key: 'docType', label: 'Document type (optional, e.g. Blog Post / Web Page)', placeholder: '' },
      { key: 'date', label: 'Full date (if available)', placeholder: '14 May 2024' },
      { key: 'url', label: 'URL', required: true, placeholder: 'https://www.hcourt.gov.au/about' },
      { key: 'archivedAt', label: 'Archived permalink (optional, r 4.5)', placeholder: '' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [{ role: 'author', label: 'Author (if named)' }],
    pinpointExample: '',
    pinpointHelp: 'Optional pinpoint before URL.',
    example: {
      fields: { title: 'About the High Court', website: 'High Court of Australia', date: '14 May 2024', url: 'https://www.hcourt.gov.au/about' },
      creators: [],
      cite: {}
    }
  },
  {
    id: 'correspondence',
    name: 'Letter or email',
    group: 'Reference Works, News, Media & Web',
    aglcRule: '7.12',
    bibSection: 4,
    commaBeforePinpoint: true,
    lead: 'Written correspondence (Letter, Email, Facsimile).',
    fields: [
      { key: 'kind', label: 'Type of correspondence', required: true, placeholder: 'Email' },
      { key: 'date', label: 'Full date', required: true, placeholder: '3 June 2024' },
      { key: 'archive', label: 'Archive details (optional, in brackets after date, r 7.12)', placeholder: '', misc: true },
      { key: 'reproducedIn', label: 'Reproduced in (optional, r 7.12)', placeholder: '', misc: true },
      { key: 'url', label: 'URL (optional)', placeholder: '', misc: true },
      { key: 'archivedAt', label: 'Archived permalink (optional, r 4.5)', placeholder: '', misc: true },
      { key: 'shortTitle', label: 'Short title (optional)', misc: true }
    ],
    creatorRoles: [
      { role: 'author', label: 'Sender', required: true },
      { role: 'recipient', label: 'Recipient', required: true }
    ],
    pinpointExample: '2',
    pinpointHelp: 'Page pinpoint if applicable.',
    example: {
      fields: { kind: 'Email', date: '3 June 2024' },
      creators: [
        { role: 'author', first: 'Alice', last: 'Chen' },
        { role: 'recipient', first: 'Bob', last: 'Patel' }
      ],
      cite: {}
    }
  },
  {
    id: 'interview',
    name: 'Interview',
    group: 'Reference Works, News, Media & Web',
    aglcRule: '7.13',
    bibSection: 4,
    commaBeforePinpoint: false,
    lead: 'Personal or broadcast interview.',
    fields: [
      { key: 'form', label: 'Form of interview', required: true, placeholder: 'Interview' },
      { key: 'intervieweePosition', label: 'Position of interviewee (optional, r 7.13)', placeholder: 'Chief Justice of the Supreme Court of the United States', misc: true },
      { key: 'forum', label: 'Forum / location', required: true, placeholder: 'Melbourne' },
      { key: 'date', label: 'Full date', required: true, placeholder: '19 April 2023' },
      { key: 'url', label: 'URL (optional)', placeholder: '', misc: true },
      { key: 'archivedAt', label: 'Archived permalink (optional, r 4.5)', placeholder: '', misc: true },
      { key: 'shortTitle', label: 'Short title (optional)', misc: true }
    ],
    creatorRoles: [
      { role: 'interviewee', label: 'Interviewee', required: true },
      { role: 'interviewer', label: 'Interviewer' }
    ],
    pinpointExample: '',
    pinpointHelp: 'Pinpoint after closing bracket if applicable.',
    example: {
      fields: { form: 'Telephone Interview', forum: 'Melbourne', date: '19 April 2023' },
      creators: [
        { role: 'interviewee', first: 'David', last: 'Ng' },
        { role: 'interviewer', first: 'Sam', last: 'Lee' }
      ],
      cite: {}
    }
  },
  {
    id: 'film',
    name: 'Film or audiovisual recording',
    group: 'Reference Works, News, Media & Web',
    aglcRule: '7.14.2',
    bibSection: 4,
    commaBeforePinpoint: false,
    lead: 'Film or audiovisual recording (AGLC4 r 7.14.2).',
    fields: [
      { key: 'title', label: 'Film title', required: true, placeholder: 'The Dark Knight' },
      { key: 'version', label: 'Version details (omit standard theatrical version)', placeholder: '' },
      { key: 'studio', label: 'Studio / Production company', required: true, placeholder: 'Warner Brothers Pictures' },
      { key: 'year', label: 'Year', required: true, placeholder: '2008' },
      { key: 'url', label: 'URL (optional)' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '0:54:58–0:55:11',
    pinpointHelp: 'Timestamp or time span.',
    example: {
      fields: { title: 'The Dark Knight', studio: 'Warner Brothers Pictures', year: '2008' },
      creators: [],
      cite: { pinpoint: '0:54:58–0:55:11' }
    }
  },
  {
    id: 'tv-series',
    name: 'Television series or episode',
    group: 'Reference Works, News, Media & Web',
    aglcRule: '7.14.3',
    bibSection: 4,
    commaBeforePinpoint: false,
    lead: 'Television episode or entire TV series (AGLC4 r 7.14.3).',
    fields: [
      { key: 'episodeTitle', label: 'Episode title (omit if citing whole series)', placeholder: 'The Paradise Papers' },
      { key: 'seriesTitle', label: 'Series title', required: true, placeholder: 'Four Corners' },
      { key: 'version', label: 'Version details (optional, e.g. Extended Version)', placeholder: '' },
      { key: 'studio', label: 'Network / Studio / Producer', required: true, placeholder: 'Australian Broadcasting Corporation' },
      { key: 'year', label: 'Year', required: true, placeholder: '2017' },
      { key: 'url', label: 'URL (optional)', placeholder: 'http://www.abc.net.au/4corners/the-paradise-papers/9124930' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '0:40:00–0:45:00',
    pinpointHelp: 'Timestamp or time span before URL.',
    example: {
      fields: { episodeTitle: 'The Paradise Papers', seriesTitle: 'Four Corners', studio: 'Australian Broadcasting Corporation', year: '2017', url: 'http://www.abc.net.au/4corners/the-paradise-papers/9124930' },
      creators: [],
      cite: { pinpoint: '0:40:00–0:45:00' }
    }
  },
  {
    id: 'podcast',
    name: 'Radio segment or podcast',
    group: 'Reference Works, News, Media & Web',
    aglcRule: '7.14.4',
    bibSection: 4,
    commaBeforePinpoint: false,
    lead: 'Podcast episode or radio broadcast segment (AGLC4 r 7.14.4).',
    fields: [
      { key: 'episodeTitle', label: 'Episode title (omit if citing whole series)', placeholder: 'What Could Tomorrow Look Like?' },
      { key: 'seriesTitle', label: 'Podcast / Radio program title', required: true, placeholder: 'The Lawyers Weekly Show' },
      { key: 'producer', label: 'Producer / Radio station (omit if same as series title)', placeholder: 'Lawyers Weekly' },
      { key: 'date', label: 'Full date (originating time zone)', required: true, placeholder: '2 February 2018' },
      { key: 'url', label: 'URL (optional)' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '00:06:20',
    pinpointHelp: 'Timestamp or time span.',
    example: {
      fields: { episodeTitle: 'What Could Tomorrow Look Like?', seriesTitle: 'The Lawyers Weekly Show', producer: 'Lawyers Weekly', date: '2 February 2018' },
      creators: [],
      cite: { pinpoint: '00:06:20' }
    }
  },
  {
    id: 'social-media',
    name: 'Social media post / YouTube video',
    group: 'Reference Works, News, Media & Web',
    aglcRule: '7.16',
    bibSection: 4,
    commaBeforePinpoint: false,
    lead: 'Twitter/X, Instagram, Facebook, forum post, or YouTube video (AGLC4 r 7.16).',
    fields: [
      { key: 'username', label: 'Username (keep exact casing; include @ for Twitter)', required: true, placeholder: '@s_m_stephenson' },
      { key: 'authorName', label: 'Real name (optional, printed in brackets after username)', placeholder: 'Scott Stephenson' },
      { key: 'title', label: 'Post / video title (optional)', placeholder: '' },
      { key: 'platform', label: 'Social media platform', required: true, placeholder: 'Twitter' },
      { key: 'date', label: 'Full date (with time zone if platform adjusts local time)', required: true, placeholder: '17 July 2017' },
      { key: 'time', label: 'Time & time zone (optional, e.g. 9:37pm AEST)', placeholder: '9:37pm AEST' },
      { key: 'url', label: 'URL', required: true, placeholder: 'https://twitter.com/s_m_stephenson/status/887169425551441921' },
      { key: 'archivedAt', label: 'Archived permalink (optional, r 4.5)', placeholder: 'https://perma.cc/7A63-G2RT' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '00:00:00–00:01:00',
    pinpointHelp: 'Timestamp for videos (before URL).',
    example: {
      fields: { username: '@s_m_stephenson', authorName: 'Scott Stephenson', platform: 'Twitter', date: '17 July 2017', time: '9:37pm AEST', url: 'https://twitter.com/s_m_stephenson/status/887169425551441921', archivedAt: 'https://perma.cc/7A63-G2RT' },
      creators: [],
      cite: {}
    }
  }
];

export const SOURCE_TYPES = [
  ...DOMESTIC_AND_SECONDARY_TYPES,
  ...INTL_SCHEMA_TYPES,
  ...FOREIGN_SCHEMA_TYPES
];

export const TYPE_BY_ID = Object.fromEntries(SOURCE_TYPES.map((t) => [t.id, t]));

/** Validate a source against its typed schema. Returns array of missing required field labels. */
export function validateSource(source) {
  const schema = TYPE_BY_ID[source?.type];
  if (!schema) return [`Unknown source type: ${source?.type}`];
  const f = source.fields || {};
  const missing = [];
  for (const field of schema.fields) {
    if (!field.required) continue;
    // AGLC4 r 5.11: forthcoming / advance journal articles have no starting page yet
    if (source.type === 'journal-article' && field.key === 'firstPage' && String(f.status || '').trim() !== '') {
      continue;
    }
    // AGLC4 r 19.2.1: un-chaptered / historical Hong Kong Ordinances may cite year instead of cap X
    if (source.type === 'hk-legislation' && field.key === 'chapter' && String(f.year || '').trim() !== '') {
      continue;
    }
    const v = f[field.key];
    if (v == null || String(v).trim() === '') missing.push(field.label);
  }
  const creators = source.creators || [];
  for (const cr of schema.creatorRoles || []) {
    if (!cr.required) continue;
    const has = creators.some((c) => (c.role || 'author') === cr.role && (c.last || c.lastName || c.first || c.firstName));
    if (!has) missing.push(cr.label);
  }
  return missing;
}
