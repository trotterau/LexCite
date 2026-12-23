/**
 * LexCite AGLC4 Part IV (Chapters 8–14) International Materials Schema
 *
 * Covers Treaties & MOUs (Ch 8), United Nations Materials (Ch 9), ICJ & PCIJ (Ch 10),
 * International Arbitral & Tribunal Decisions (Ch 11), International Criminal Tribunals & Courts (Ch 12),
 * World Trade Organization & GATT (Ch 13), and Supranational Materials — EU, ECHR, Inter-American, African (Ch 14).
 */

export const INTL_SCHEMA_TYPES = [
  /* ===================== CH 8: TREATIES ===================== */
  {
    id: 'treaty',
    name: 'Treaty or international convention',
    group: 'International Materials (Ch 8–14)',
    aglcRule: '8',
    bibSection: 3,
    commaBeforePinpoint: false,
    lead: 'Multilateral, bilateral, same-day, or not-yet-in-force international treaty (rr 8.1–8.5).',
    fields: [
      { key: 'title', label: 'Treaty title', required: true, placeholder: 'Rome Statute of the International Criminal Court' },
      { key: 'parties', label: 'Parties (bilateral/trilateral only, e.g. Australia–Japan)', placeholder: '' },
      { key: 'dateOpened', label: 'Date opened for signature (multilateral)', placeholder: '17 July 1998' },
      { key: 'dateSigned', label: 'Date signed (bilateral / closed multilateral)', placeholder: '' },
      { key: 'treatySeries', label: 'Treaty series citation', required: true, placeholder: '2187 UNTS 90' },
      { key: 'dateInForce', label: 'Date entered into force (or "not yet in force")', placeholder: '1 July 2002' },
      { key: 'signedAndInForce', label: 'Signed & entered into force same day (r 8.3.2)', placeholder: '', misc: true },
      { key: 'annex', label: 'Annex designation (optional, rr 12.1.1 / 13.1.1, e.g. annex 1A)', placeholder: 'annex 1A', misc: true },
      { key: 'annexTitle', label: 'Annexed instrument title (optional, e.g. Understanding on Rules and Procedures Governing the Settlement of Disputes)', placeholder: '', misc: true },
      { key: 'shortTitle', label: 'Short title (optional)', placeholder: 'Rome Statute' }
    ],
    creatorRoles: [],
    pinpointExample: 'art 5',
    pinpointHelp: 'Article pinpoint (art, arts, para, paras — no comma after closing bracket).',
    example: {
      fields: { title: 'Rome Statute of the International Criminal Court', dateOpened: '17 July 1998', treatySeries: '2187 UNTS 90', dateInForce: '1 July 2002', shortTitle: 'Rome Statute' },
      creators: [],
      cite: { pinpoint: 'art 5' }
    }
  },
  {
    id: 'mou',
    name: 'Memorandum of Understanding (MOU)',
    group: 'International Materials (Ch 8–14)',
    aglcRule: '8.6',
    bibSection: 3,
    commaBeforePinpoint: false,
    lead: 'International Memorandum of Understanding (AGLC4 r 8.6).',
    fields: [
      { key: 'title', label: 'MOU title', required: true, placeholder: 'Memorandum of Understanding between the Government of the United States of America and the Government of the Republic of Cuba' },
      { key: 'parties', label: 'Parties (omit if already in title)', placeholder: '' },
      { key: 'dateSigned', label: 'Date signed', required: true, placeholder: '16 February 2016' },
      { key: 'treatySeries', label: 'Treaty series (optional)', placeholder: '' },
      { key: 'url', label: 'URL (optional)', placeholder: '' },
      { key: 'archivedAt', label: 'Archived permalink (optional, r 4.5)', placeholder: '' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 's 2',
    pinpointHelp: 'Comma before pinpoint when "(Memorandum of Understanding)" is omitted (because it is in title).',
    example: {
      fields: { title: 'Memorandum of Understanding between the Government of the United States of America and the Government of the Republic of Cuba', dateSigned: '16 February 2016' },
      creators: [],
      cite: { pinpoint: 's 2' }
    }
  },

  /* ===================== CH 9: UNITED NATIONS MATERIALS ===================== */
  {
    id: 'un-charter',
    name: 'Charter of the United Nations',
    group: 'International Materials (Ch 8–14)',
    aglcRule: '9.1',
    bibSection: 3,
    commaBeforePinpoint: false,
    lead: 'Constitutive document of the United Nations (italicised, no short title needed).',
    fields: [
      { key: 'title', label: 'Title', required: true, placeholder: 'Charter of the United Nations' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 'art 51',
    pinpointHelp: 'Article pinpoint (art, arts, ch).',
    example: {
      fields: { title: 'Charter of the United Nations' },
      creators: [],
      cite: { pinpoint: 'art 51' }
    }
  },
  {
    id: 'un-document',
    name: 'United Nations document or resolution',
    group: 'International Materials (Ch 8–14)',
    aglcRule: '9.2',
    bibSection: 4,
    commaBeforePinpoint: false,
    lead: 'UN General Assembly / Security Council resolution or official UN document (subsequent ref includes UN Doc symbol per r 9.5).',
    fields: [
      { key: 'title', label: 'Document or resolution title (optional for numbered SC/GA Res)', placeholder: 'United Nations Declaration on the Rights of Indigenous Peoples' },
      { key: 'resolutionNumber', label: 'Resolution / decision number (optional)', placeholder: 'GA Res 61/295' },
      { key: 'officialRecords', label: 'Official Records / session / meeting (optional, rr 9.2.4–9.2.9)', placeholder: 'UN SCOR, 4213th mtg' },
      { key: 'docSeries', label: 'Document series', required: true, placeholder: 'UN Doc' },
      { key: 'docNumber', label: 'UN document symbol', required: true, placeholder: 'A/RES/61/295' },
      { key: 'date', label: 'Full date', required: true, placeholder: '2 October 2007' },
      { key: 'adoptedDate', label: 'Date adopted (if different, optional)', placeholder: '13 September 2007', misc: true },
      { key: 'annex', label: 'Annex designation (optional, r 9.2.12, e.g. annex)', placeholder: 'annex', misc: true },
      { key: 'annexTitle', label: 'Annexed instrument title (optional, r 9.2.12)', placeholder: '', misc: true },
      { key: 'shortTitle', label: 'Short title (optional)', placeholder: 'UNDRIP' }
    ],
    creatorRoles: [{ role: 'author', label: 'Author / UN body (optional)' }],
    pinpointExample: 'art 3',
    pinpointHelp: 'Article or paragraph pinpoint after closing bracket.',
    example: {
      fields: { title: 'United Nations Declaration on the Rights of Indigenous Peoples', resolutionNumber: 'GA Res 61/295', docSeries: 'UN Doc', docNumber: 'A/RES/61/295', date: '2 October 2007', adoptedDate: '13 September 2007' },
      creators: [],
      cite: { pinpoint: 'art 3' }
    }
  },
  {
    id: 'un-committee-decision',
    name: 'UN Treaty Committee decision (individual communication)',
    group: 'International Materials (Ch 8–14)',
    aglcRule: '9.3.1',
    bibSection: 1,
    commaBeforePinpoint: false,
    lead: 'Views / decisions of UN treaty bodies (Human Rights Committee, CAT, CEDAW, CERD).',
    fields: [
      { key: 'committee', label: 'UN Committee', required: true, placeholder: 'Human Rights Committee' },
      { key: 'title', label: 'Views / Communication title', required: true, placeholder: 'Views: Communication No 1011/2001' },
      { key: 'session', label: 'Session (optional)', placeholder: '81st sess' },
      { key: 'docNumber', label: 'UN Doc symbol', required: true, placeholder: 'CCPR/C/81/D/1011/2001' },
      { key: 'date', label: 'Full date', required: true, placeholder: '26 August 2004' },
      { key: 'shortTitle', label: 'Case short title (required by r 9.3.1)', required: true, placeholder: 'Madafferi v Australia' }
    ],
    creatorRoles: [],
    pinpointExample: '21 [9.8]',
    pinpointHelp: 'Page and paragraph pinpoint.',
    example: {
      fields: { committee: 'Human Rights Committee', title: 'Views: Communication No 1011/2001', session: '81st sess', docNumber: 'CCPR/C/81/D/1011/2001', date: '26 August 2004', shortTitle: 'Madafferi v Australia' },
      creators: [],
      cite: { pinpoint: '21 [9.8]' }
    }
  },
  {
    id: 'un-communication',
    name: 'Party communication / submission to UN Committee',
    group: 'International Materials (Ch 8–14)',
    aglcRule: '9.3.2',
    bibSection: 4,
    commaBeforePinpoint: true,
    lead: 'Written submission or communication filed with a UN treaty committee.',
    fields: [
      { key: 'title', label: 'Document title', required: true, placeholder: 'Individual Communication under the Optional Protocol to the International Covenant on Civil and Political Rights — Original Communication' },
      { key: 'docType', label: 'Document type', required: true, placeholder: 'Communication' },
      { key: 'committee', label: 'UN Committee', required: true, placeholder: 'Human Rights Committee' },
      { key: 'caseName', label: 'Complainant v Respondent State', required: true, placeholder: 'Nystrom v Australia' },
      { key: 'date', label: 'Full date', required: true, placeholder: '4 April 2007' },
      { key: 'url', label: 'URL (optional)' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [{ role: 'author', label: 'Author', required: true }],
    pinpointExample: '[77]–[103]',
    pinpointHelp: 'Paragraph or page pinpoint, preceded by a comma.',
    example: {
      fields: { title: 'Individual Communication under the Optional Protocol to the International Covenant on Civil and Political Rights — Original Communication', docType: 'Communication', committee: 'Human Rights Committee', caseName: 'Nystrom v Australia', date: '4 April 2007' },
      creators: [{ role: 'author', last: 'Human Rights Law Resource Centre', single: true }],
      cite: { pinpoint: '[77]–[103]' }
    }
  },
  {
    id: 'un-yearbook',
    name: 'United Nations Yearbook',
    group: 'International Materials (Ch 8–14)',
    aglcRule: '9.4',
    bibSection: 0,
    commaBeforePinpoint: true,
    lead: 'Yearbook of the United Nations or Yearbook of the International Law Commission.',
    fields: [
      { key: 'title', label: 'Entry title', required: true, placeholder: 'Legal Aspects of International Political Relations' },
      { key: 'year', label: 'Year', required: true, placeholder: '1988' },
      { key: 'volume', label: 'Volume (if organised by volume -> round brackets; Roman if by year)', placeholder: '42' },
      { key: 'byYear', label: 'Organised by year ([Year])?', kind: 'boolean' },
      { key: 'yearbookTitle', label: 'Yearbook title', required: true, placeholder: 'Yearbook of the United Nations' },
      { key: 'firstPage', label: 'Starting page', required: true, placeholder: '796' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [{ role: 'author', label: 'Author (optional)' }],
    pinpointExample: '801',
    pinpointHelp: 'Page pinpoint, preceded by a comma.',
    example: {
      fields: { title: 'Legal Aspects of International Political Relations', year: '1988', volume: '42', byYear: false, yearbookTitle: 'Yearbook of the United Nations', firstPage: '796' },
      creators: [],
      cite: { pinpoint: '801' }
    }
  },

  /* ===================== CH 10: ICJ & PCIJ ===================== */
  {
    id: 'icj-statute',
    name: 'ICJ / PCIJ Statute or Rules of Court',
    group: 'International Materials (Ch 8–14)',
    aglcRule: '10.1',
    bibSection: 3,
    commaBeforePinpoint: false,
    lead: 'Statute of the ICJ / PCIJ or Rules of Court (AGLC4 r 10.1).',
    fields: [
      { key: 'court', label: 'Court (for Rules of Court only; omit for Statute)', placeholder: '' },
      { key: 'title', label: 'Document title', required: true, placeholder: 'Statute of the International Court of Justice' },
      { key: 'adoptedDate', label: 'Date adopted (Rules of Court only)', placeholder: '' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 'art 38(1)',
    pinpointHelp: 'Article or rule pinpoint (art, r, pt).',
    example: {
      fields: { title: 'Statute of the International Court of Justice' },
      creators: [],
      cite: { pinpoint: 'art 38(1)' }
    }
  },
  {
    id: 'icj-case',
    name: 'ICJ / PCIJ reported decision',
    group: 'International Materials (Ch 8–14)',
    aglcRule: '10.2',
    bibSection: 1,
    commaBeforePinpoint: true,
    lead: 'Reported ICJ (ICJ Rep) or PCIJ decision.',
    fields: [
      { key: 'caseName', label: 'Case name (incl. parties & phase)', required: true, placeholder: 'Military and Paramilitary Activities in and against Nicaragua (Nicaragua v United States of America) (Merits)' },
      { key: 'year', label: 'Year', required: true, placeholder: '1986' },
      { key: 'reporter', label: 'Report series (defaults to ICJ Rep)', placeholder: 'ICJ Rep' },
      { key: 'firstPage', label: 'Starting page', required: true, placeholder: '14' },
      { key: 'shortTitle', label: 'Short title (optional)', placeholder: 'Nicaragua' }
    ],
    creatorRoles: [],
    pinpointExample: '103 [195]',
    pinpointHelp: 'Page and paragraph in square brackets, preceded by a comma.',
    example: {
      fields: { caseName: 'Military and Paramilitary Activities in and against Nicaragua (Nicaragua v United States of America) (Merits)', year: '1986', firstPage: '14', shortTitle: 'Nicaragua' },
      creators: [],
      cite: { pinpoint: '103 [195]' }
    }
  },
  {
    id: 'icj-pleadings',
    name: 'ICJ / PCIJ reported pleadings',
    group: 'International Materials (Ch 8–14)',
    aglcRule: '10.3',
    bibSection: 4,
    commaBeforePinpoint: true,
    lead: 'Reported ICJ Pleadings or PCIJ (ser C) pleadings and oral arguments.',
    fields: [
      { key: 'docTitle', label: 'Document title', required: true, placeholder: 'Written Statement of the Government of the Kingdom of Denmark' },
      { key: 'caseName', label: 'Case name (with parties / Advisory Opinion)', required: true, placeholder: 'Certain Expenses of the United Nations (Advisory Opinion)' },
      { key: 'year', label: 'Year', required: true, placeholder: '1962' },
      { key: 'volume', label: 'Roman volume (optional, e.g. V)', placeholder: '' },
      { key: 'series', label: 'Series (defaults to ICJ Pleadings; or PCIJ (ser C) No 14 pt II)', placeholder: 'ICJ Pleadings' },
      { key: 'firstPage', label: 'Starting page', required: true, placeholder: '137' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '140',
    pinpointHelp: 'Page pinpoint (speaker in judge/brackets if applicable).',
    example: {
      fields: { docTitle: 'Written Statement of the Government of the Kingdom of Denmark', caseName: 'Certain Expenses of the United Nations (Advisory Opinion)', year: '1962', series: 'ICJ Pleadings', firstPage: '137' },
      creators: [],
      cite: {}
    }
  },
  {
    id: 'icj-unreported',
    name: 'ICJ unreported decision',
    group: 'International Materials (Ch 8–14)',
    aglcRule: '10.4.1',
    bibSection: 1,
    commaBeforePinpoint: false,
    lead: 'Unreported judgment or order of the International Court of Justice.',
    fields: [
      { key: 'caseName', label: 'Case name (with parties & phase)', required: true, placeholder: 'Certain Questions of Mutual Assistance in Criminal Matters (Djibouti v France) (Judgment)' },
      { key: 'generalListNo', label: 'General List No', required: true, placeholder: '136' },
      { key: 'date', label: 'Full date', required: true, placeholder: '4 June 2008' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '[120]',
    pinpointHelp: 'Paragraph pinpoint in square brackets after closing parenthesis.',
    example: {
      fields: { caseName: 'Certain Questions of Mutual Assistance in Criminal Matters (Djibouti v France) (Judgment)', generalListNo: '136', date: '4 June 2008' },
      creators: [],
      cite: { pinpoint: '[120]' }
    }
  },
  {
    id: 'icj-unreported-pleadings',
    name: 'ICJ unreported pleadings or written document',
    group: 'International Materials (Ch 8–14)',
    aglcRule: '10.4.2',
    bibSection: 4,
    commaBeforePinpoint: false,
    lead: 'Unreported ICJ Application, Memorial, Counter-Memorial, or Written Statement (AGLC4 r 10.4.2).',
    fields: [
      { key: 'docTitle', label: 'Document title', required: true, placeholder: 'Application Instituting Proceedings' },
      { key: 'caseName', label: 'Case name (with parties / Advisory Opinion)', required: true, placeholder: 'Aerial Herbicide Spraying (Ecuador v Colombia)' },
      { key: 'generalListNo', label: 'General List No', required: true, placeholder: '138' },
      { key: 'date', label: 'Full date', required: true, placeholder: '31 March 2008' },
      { key: 'shortTitle', label: 'Short title (optional)', misc: true }
    ],
    creatorRoles: [],
    pinpointExample: '28 [41]',
    pinpointHelp: 'Page and/or paragraph pinpoint after closing parenthesis.',
    example: {
      fields: { docTitle: 'Application Instituting Proceedings', caseName: 'Aerial Herbicide Spraying (Ecuador v Colombia)', generalListNo: '138', date: '31 March 2008' },
      creators: [],
      cite: { pinpoint: '28 [41]' }
    }
  },

  /* ===================== CH 11: INTERNATIONAL ARBITRAL & TRIBUNAL DECISIONS ===================== */
  {
    id: 'intl-arbitral-reported',
    name: 'International arbitral / tribunal decision (reported)',
    group: 'International Materials (Ch 8–14)',
    aglcRule: '11.1.1',
    bibSection: 1,
    commaBeforePinpoint: true,
    lead: 'State–state or investor–state arbitral decision reported in RIAA, ILM, ICSID Rep, ILR, Iran–US CTR.',
    fields: [
      { key: 'caseName', label: 'Case name (incl. parties & phase)', required: true, placeholder: 'Southern Bluefin Tuna (Australia v Japan) (Jurisdiction and Admissibility)' },
      { key: 'year', label: 'Year', required: true, placeholder: '2000' },
      { key: 'volume', label: 'Volume', placeholder: '23' },
      { key: 'reporter', label: 'Report series', required: true, placeholder: 'RIAA' },
      { key: 'firstPage', label: 'Starting page', required: true, placeholder: '1' },
      { key: 'squareYear', label: 'Square brackets around year?', kind: 'boolean' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '12–13',
    pinpointHelp: 'Page or paragraph pinpoint, preceded by a comma.',
    example: {
      fields: { caseName: 'Southern Bluefin Tuna (Australia v Japan) (Jurisdiction and Admissibility)', year: '2000', volume: '23', reporter: 'RIAA', firstPage: '1' },
      creators: [],
      cite: {}
    }
  },
  {
    id: 'intl-arbitral-unreported',
    name: 'International arbitral / tribunal decision (unreported)',
    group: 'International Materials (Ch 8–14)',
    aglcRule: '11.1.2',
    bibSection: 1,
    commaBeforePinpoint: false,
    lead: 'Unreported ITLOS, ICSID, PCA, NAFTA, or investor–state arbitral decision (rr 11.1.2, 11.2.2).',
    fields: [
      { key: 'caseName', label: 'Case name (incl. parties & phase)', required: true, placeholder: 'Hoshinmaru (Japan v Russia) (Judgment)' },
      { key: 'tribunal', label: 'Arbitral body or tribunal', required: true, placeholder: 'International Tribunal for the Law of the Sea' },
      { key: 'caseNumber', label: 'Case / Award number (optional)', placeholder: 'Case No 14' },
      { key: 'date', label: 'Full date', required: true, placeholder: '6 August 2007' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '[1]',
    pinpointHelp: 'Paragraph or page pinpoint after closing parenthesis.',
    example: {
      fields: { caseName: 'Hoshinmaru (Japan v Russia) (Judgment)', tribunal: 'International Tribunal for the Law of the Sea', caseNumber: 'Case No 14', date: '6 August 2007' },
      creators: [],
      cite: { pinpoint: '[1]' }
    }
  },

  /* ===================== CH 12: INTERNATIONAL CRIMINAL TRIBUNALS & COURTS ===================== */
  {
    id: 'icc-rules',
    name: 'International criminal tribunal rules / basic document',
    group: 'International Materials (Ch 8–14)',
    aglcRule: '12.1.2',
    bibSection: 4,
    commaBeforePinpoint: false,
    lead: 'Rules of Procedure and Evidence or Regulations of the ICC, ICTY, ICTR, ECCC, SCSL.',
    fields: [
      { key: 'tribunal', label: 'Tribunal or court (optional)', placeholder: 'Extraordinary Chambers in the Courts of Cambodia' },
      { key: 'title', label: 'Document title', required: true, placeholder: 'Internal Rules' },
      { key: 'docNumber', label: 'Document / revision number (optional)', placeholder: '' },
      { key: 'adoptedDate', label: 'Date adopted', required: true, placeholder: '16 January 2015' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 'r 6',
    pinpointHelp: 'Rule or article pinpoint.',
    example: {
      fields: { tribunal: 'Extraordinary Chambers in the Courts of Cambodia', title: 'Internal Rules', adoptedDate: '16 January 2015' },
      creators: [],
      cite: { pinpoint: 'r 6' }
    }
  },
  {
    id: 'icc-case',
    name: 'International criminal tribunal case (unreported)',
    group: 'International Materials (Ch 8–14)',
    aglcRule: '12.2',
    bibSection: 1,
    commaBeforePinpoint: false,
    lead: 'Unreported decision of the ICC, ICTY, ICTR, SCSL, STL, or ECCC.',
    fields: [
      { key: 'caseName', label: 'Parties’ names and phase', required: true, placeholder: 'Prosecutor v Erdemović (Judgement)' },
      { key: 'tribunal', label: 'Court or tribunal', required: true, placeholder: 'International Criminal Tribunal for the Former Yugoslavia' },
      { key: 'chamber', label: 'Chamber', required: true, placeholder: 'Appeals Chamber' },
      { key: 'caseNumber', label: 'Case number', required: true, placeholder: 'Case No IT-96-22-A' },
      { key: 'date', label: 'Full date', required: true, placeholder: '7 October 1997' },
      { key: 'shortTitle', label: 'Short title (optional)', placeholder: 'Erdemović' }
    ],
    creatorRoles: [],
    pinpointExample: '[6]',
    pinpointHelp: 'Paragraph pinpoint after closing parenthesis; judge in parentheses.',
    example: {
      fields: { caseName: 'Prosecutor v Erdemović (Judgement)', tribunal: 'International Criminal Tribunal for the Former Yugoslavia', chamber: 'Appeals Chamber', caseNumber: 'Case No IT-96-22-A', date: '7 October 1997' },
      creators: [],
      cite: { pinpoint: '[6]', judge: 'Judge Stephen' }
    }
  },
  {
    id: 'icc-case-reported',
    name: 'International criminal tribunal case (reported)',
    group: 'International Materials (Ch 8–14)',
    aglcRule: '12.3',
    bibSection: 1,
    commaBeforePinpoint: true,
    lead: 'Reported international criminal tribunal decision (e.g. ILR, ILM) with tribunal & chamber note.',
    fields: [
      { key: 'caseName', label: 'Parties’ names and phase', required: true, placeholder: 'Prosecutor v Blaškič (Objection to the Issue of Subpoenae Duces Tecum)' },
      { key: 'year', label: 'Year', required: true, placeholder: '1997' },
      { key: 'volume', label: 'Volume', required: true, placeholder: '110' },
      { key: 'reporter', label: 'Report series', required: true, placeholder: 'ILR' },
      { key: 'firstPage', label: 'Starting page', required: true, placeholder: '608' },
      { key: 'tribunal', label: 'Tribunal and chamber (optional)', placeholder: 'International Criminal Tribunal for the Former Yugoslavia, Appeals Chamber' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '693 [15]',
    pinpointHelp: 'Page and paragraph pinpoint (tribunal note prints at the end).',
    example: {
      fields: { caseName: 'Prosecutor v Blaškič (Objection to the Issue of Subpoenae Duces Tecum)', year: '1997', volume: '110', reporter: 'ILR', firstPage: '608', tribunal: 'International Criminal Tribunal for the Former Yugoslavia, Appeals Chamber' },
      creators: [],
      cite: { pinpoint: '693 [15]' }
    }
  },

  /* ===================== CH 13: WTO & GATT ===================== */
  {
    id: 'wto-doc',
    name: 'WTO or GATT official document',
    group: 'International Materials (Ch 8–14)',
    aglcRule: '13.1.2',
    bibSection: 4,
    commaBeforePinpoint: false,
    lead: 'WTO or GATT official document, Ministerial Declaration, Waiver, or Decision (rr 13.1.2, 13.2.1).',
    fields: [
      { key: 'title', label: 'Document title', required: true, placeholder: 'Doha Work Programme' },
      { key: 'docSeries', label: 'Series (WTO Doc / WTO Docs / GATT Doc)', required: true, placeholder: 'WTO Doc' },
      { key: 'docNumber', label: 'Document number', required: true, placeholder: 'WT/MIN(05)/DEC' },
      { key: 'date', label: 'Full date', required: true, placeholder: '22 December 2005' },
      { key: 'adoptedDate', label: 'Date adopted (if different, optional)', placeholder: '18 December 2005' },
      { key: 'description', label: 'Document description (optional, e.g. Ministerial Declaration)', placeholder: 'Ministerial Declaration' },
      { key: 'bisd', label: 'GATT BISD citation (optional, e.g. GATT BISD 37S/296)', placeholder: '' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 'para 50(1)',
    pinpointHelp: 'Paragraph or article pinpoint (comma before pinpoint if GATT BISD is given).',
    example: {
      fields: { title: 'Doha Work Programme', docSeries: 'WTO Doc', docNumber: 'WT/MIN(05)/DEC', date: '22 December 2005', adoptedDate: '18 December 2005', description: 'Ministerial Declaration' },
      creators: [],
      cite: { pinpoint: 'para 50(1)' }
    }
  },
  {
    id: 'wto-panel',
    name: 'WTO Panel / Appellate Body / GATT Panel report',
    group: 'International Materials (Ch 8–14)',
    aglcRule: '13.1.3',
    bibSection: 1,
    commaBeforePinpoint: false,
    lead: 'WTO Panel Report, Appellate Body Report, Decision by the Arbitrator, or GATT Panel Report (rr 13.1.3, 13.2.2).',
    fields: [
      { key: 'reportingBody', label: 'Reporting body', required: true, placeholder: 'Appellate Body Report' },
      { key: 'caseName', label: 'Case name', required: true, placeholder: 'United States — Continued Existence and Application of Zeroing Methodology' },
      { key: 'docSeries', label: 'Series (WTO Doc / GATT Doc)', required: true, placeholder: 'WTO Doc' },
      { key: 'docNumber', label: 'Document number', required: true, placeholder: 'WT/DS350/AB/R' },
      { key: 'date', label: 'Full date', required: true, placeholder: '4 February 2009' },
      { key: 'adoptionStatus', label: 'Adoption status (optional, e.g. adopted 17 June 1987 / unadopted)', placeholder: '' },
      { key: 'reportCite', label: 'DSR or GATT BISD citation (optional)', placeholder: '' },
      { key: 'shortTitle', label: 'Short title (optional)', placeholder: 'US — Continued Zeroing' }
    ],
    creatorRoles: [],
    pinpointExample: '[171]',
    pinpointHelp: 'Paragraph pinpoint in square brackets (comma before pinpoint if DSR/BISD is given).',
    example: {
      fields: { reportingBody: 'Appellate Body Report', caseName: 'United States — Continued Existence and Application of Zeroing Methodology', docSeries: 'WTO Doc', docNumber: 'WT/DS350/AB/R', date: '4 February 2009', shortTitle: 'US — Continued Zeroing' },
      creators: [],
      cite: { pinpoint: '[171]' }
    }
  },

  /* ===================== CH 14: SUPRANATIONAL MATERIALS ===================== */
  {
    id: 'eu-oj',
    name: 'European Union Official Journal (Directives / Regulations)',
    group: 'International Materials (Ch 8–14)',
    aglcRule: '14.2.1',
    bibSection: 2,
    commaBeforePinpoint: true,
    lead: 'EU Directive, Regulation, Decision, or Notice published in the Official Journal (OJ).',
    fields: [
      { key: 'title', label: 'Document title', required: true, placeholder: 'Parliament and Council Directive EU/2015/1535 of 9 September 2015 Laying Down a Procedure for the Provision of Information in the Field of Technical Regulations and of Rules on Information Society Services (Codification)' },
      { key: 'year', label: 'Year of OJ', required: true, placeholder: '2015' },
      { key: 'ojSeries', label: 'OJ series and issue/page', required: true, placeholder: 'OJ L 241/1' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 'art 3(2)',
    pinpointHelp: 'Article, paragraph, or page pinpoint, preceded by a comma.',
    example: {
      fields: { title: 'Parliament and Council Directive EU/2015/1535 of 9 September 2015 Laying Down a Procedure for the Provision of Information in the Field of Technical Regulations and of Rules on Information Society Services (Codification)', year: '2015', ojSeries: 'OJ L 241/1' },
      creators: [],
      cite: { pinpoint: 'art 3(2)' }
    }
  },
  {
    id: 'eu-court',
    name: 'European Union court decision (CJEU / ECJ / General Court)',
    group: 'International Materials (Ch 8–14)',
    aglcRule: '14.2.3',
    bibSection: 1,
    commaBeforePinpoint: true,
    lead: 'Reported ECR decision or unreported ECLI decision of the CJEU / ECJ / General Court.',
    fields: [
      { key: 'caseName', label: 'Parties’ names', required: true, placeholder: 'Huawei Technologies Co Ltd v ZTE Corporation' },
      { key: 'caseNumber', label: 'Case number', required: true, placeholder: 'C-170/13' },
      { key: 'reported', label: 'Reported in ECR? (leave unchecked for unreported ECLI)', kind: 'boolean' },
      { key: 'year', label: 'Year (reported ECR)', placeholder: '' },
      { key: 'volume', label: 'Volume (reported ECR, optional)', placeholder: '' },
      { key: 'reporter', label: 'Report series (reported, e.g. ECR / ECR-SC)', placeholder: 'ECR' },
      { key: 'firstPage', label: 'Starting page (reported ECR)', placeholder: '' },
      { key: 'court', label: 'Court (unreported)', placeholder: 'Court of Justice of the European Union' },
      { key: 'ecli', label: 'ECLI identifier (unreported)', placeholder: 'ECLI:EU:C:2015:477' },
      { key: 'date', label: 'Full date (unreported)', placeholder: '16 July 2015' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '[9]',
    pinpointHelp: 'Reported: page/para preceded by comma. Unreported: paragraph after closing parenthesis.',
    example: {
      fields: { caseName: 'Huawei Technologies Co Ltd v ZTE Corporation', caseNumber: 'C-170/13', reported: false, court: 'Court of Justice of the European Union', ecli: 'ECLI:EU:C:2015:477', date: '16 July 2015' },
      creators: [],
      cite: { pinpoint: '[9]' }
    }
  },
  {
    id: 'echr-case',
    name: 'European Court of Human Rights decision',
    group: 'International Materials (Ch 8–14)',
    aglcRule: '14.3.2',
    bibSection: 1,
    commaBeforePinpoint: true,
    lead: 'ECtHR decision: pre-1996 Series A, post-1996 Eur Court HR, EHRR, or unreported Grand Chamber / Chamber.',
    fields: [
      { key: 'caseName', label: 'Parties’ names (and phase if any)', required: true, placeholder: 'Boujlifa v France' },
      { key: 'mode', label: 'Format (post1996 / serA / unreported)', required: true, placeholder: 'post1996' },
      { key: 'year', label: 'Year (reported)', placeholder: '1997' },
      { key: 'volume', label: 'Volume (Roman for post-1996, Arabic for ser A)', placeholder: 'VI' },
      { key: 'reporter', label: 'Report series (defaults to Eur Court HR / Eur Court HR (ser A))', placeholder: 'Eur Court HR' },
      { key: 'firstPage', label: 'Starting page (reported)', placeholder: '2250' },
      { key: 'chamber', label: 'Chamber (unreported, e.g. Grand Chamber)', placeholder: '' },
      { key: 'applicationNo', label: 'Application No(s) (unreported)', placeholder: '' },
      { key: 'date', label: 'Full date (unreported)', placeholder: '' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '2264',
    pinpointHelp: 'Page pinpoint (reported) or paragraph in square brackets (unreported).',
    example: {
      fields: { caseName: 'Boujlifa v France', mode: 'post1996', year: '1997', volume: 'VI', reporter: 'Eur Court HR', firstPage: '2250' },
      creators: [],
      cite: { pinpoint: '2264' }
    }
  },
  {
    id: 'echr-pleading',
    name: 'European Court of Human Rights pleadings (Series B)',
    group: 'International Materials (Ch 8–14)',
    aglcRule: '14.3.2',
    bibSection: 4,
    commaBeforePinpoint: true,
    lead: 'Pleadings reported in Eur Court HR (ser B) (AGLC4 r 14.3.2 p 203).',
    fields: [
      { key: 'docTitle', label: 'Document title', required: true, placeholder: 'The Case of Gerard Richard Lawless — Memorial Submitted by the European Commission of Human Rights' },
      { key: 'caseName', label: 'Complainant v Respondent State', required: true, placeholder: 'Lawless v Ireland' },
      { key: 'year', label: 'Year / Year span', required: true, placeholder: '1960–61' },
      { key: 'firstPage', label: 'Starting page', required: true, placeholder: '193' },
      { key: 'shortTitle', label: 'Short title (optional)', misc: true }
    ],
    creatorRoles: [],
    pinpointExample: '201',
    pinpointHelp: 'Page pinpoint, preceded by a comma.',
    example: {
      fields: { docTitle: 'The Case of Gerard Richard Lawless — Memorial Submitted by the European Commission of Human Rights', caseName: 'Lawless v Ireland', year: '1960–61', firstPage: '193' },
      creators: [],
      cite: { pinpoint: '201' }
    }
  },
  {
    id: 'echr-commission',
    name: 'European Commission of Human Rights decision',
    group: 'International Materials (Ch 8–14)',
    aglcRule: '14.3.3',
    bibSection: 1,
    commaBeforePinpoint: true,
    lead: 'Decision of the former European Commission of Human Rights (Eur Comm HR).',
    fields: [
      { key: 'caseName', label: 'Parties’ names', required: true, placeholder: 'Klass v Federal Republic of Germany' },
      { key: 'year', label: 'Year', required: true, placeholder: '1978' },
      { key: 'volume', label: 'Volume', required: true, placeholder: '1' },
      { key: 'firstPage', label: 'Starting page', required: true, placeholder: '20' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '29',
    pinpointHelp: 'Page pinpoint, preceded by a comma.',
    example: {
      fields: { caseName: 'Klass v Federal Republic of Germany', year: '1978', volume: '1', firstPage: '20' },
      creators: [],
      cite: { pinpoint: '29' }
    }
  },
  {
    id: 'supranational-case',
    name: 'Supranational court decision / advisory opinion (IACtHR / ACtHPR)',
    group: 'International Materials (Ch 8–14)',
    aglcRule: '14.4.1',
    bibSection: 1,
    commaBeforePinpoint: false,
    lead: 'Inter-American Court of Human Rights, African Court on Human and Peoples’ Rights, and other supranational courts (rr 14.4.1–14.4.2).',
    fields: [
      { key: 'caseName', label: 'Parties’ names / Advisory Opinion title (incl. phase)', required: true, placeholder: 'Gonzales Lluy v Ecuador (Judgment)' },
      { key: 'court', label: 'Court or tribunal (omit if in Advisory Opinion title)', placeholder: 'Inter-American Court of Human Rights' },
      { key: 'caseNumber', label: 'Series / App / Case No', required: true, placeholder: 'Series C No 298' },
      { key: 'date', label: 'Full date', required: true, placeholder: '1 September 2015' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '[32]',
    pinpointHelp: 'Paragraph or page pinpoint after closing parenthesis.',
    example: {
      fields: { caseName: 'Gonzales Lluy v Ecuador (Judgment)', court: 'Inter-American Court of Human Rights', caseNumber: 'Series C No 298', date: '1 September 2015' },
      creators: [],
      cite: { pinpoint: '[32]' }
    }
  },
  {
    id: 'supranational-doc',
    name: 'Supranational rules, pleadings, or institutional document',
    group: 'International Materials (Ch 8–14)',
    aglcRule: '14.5',
    bibSection: 4,
    commaBeforePinpoint: true,
    lead: 'Supranational Rules of Procedure (r 14.4.3), Pleadings (r 14.4.4), or Parliamentary/Council documents (r 14.5).',
    fields: [
      { key: 'kind', label: 'Kind (document / rules / pleading)', required: true, placeholder: 'document' },
      { key: 'organisation', label: 'Supranational organisation (or Court for rules/pleading)', required: true, placeholder: 'African Union' },
      { key: 'body', label: 'Author or relevant body (optional)', placeholder: 'Pan-African Parliament' },
      { key: 'title', label: 'Document / Rules / Pleading title', required: true, placeholder: 'Resolution on the Campaign on ‘Press Freedom for Development and Governance: Need for Reform’' },
      { key: 'caseName', label: 'Case name (pleadings only)', placeholder: '' },
      { key: 'docNumber', label: 'Document / Case number (optional)', placeholder: 'Doc No PAP/P(3)/RES/08(1)' },
      { key: 'session', label: 'Parliament / Council / Session (optional)', placeholder: '3rd parl, 1st ord sess' },
      { key: 'date', label: 'Full date (or adopted date for rules)', required: true, placeholder: '8–19 October 2012' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '1',
    pinpointHelp: 'Page, rule, or paragraph pinpoint.',
    example: {
      fields: { kind: 'document', organisation: 'African Union', body: 'Pan-African Parliament', title: 'Resolution on the Campaign on ‘Press Freedom for Development and Governance: Need for Reform’', docNumber: 'Doc No PAP/P(3)/RES/08(1)', session: '3rd parl, 1st ord sess', date: '8–19 October 2012' },
      creators: [],
      cite: { pinpoint: '1' }
    }
  }
];
