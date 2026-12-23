/**
 * LexCite AGLC4 Part V (Chapters 15–26) Foreign Domestic Jurisdictions Schema
 *
 * Complete coverage of ALL 11 named AGLC4 foreign jurisdictions + Chapter 26 (Other Foreign):
 *  - Ch 15: Canada (statutes, federal/provincial constitutions, regulations)
 *  - Ch 16: China (reported/unreported cases, laws, constitutions, Chinese secondary sources)
 *  - Ch 17: France (cases, laws/decrees, codes, constitution)
 *  - Ch 18: Germany (cases, laws, codes, Basic Law)
 *  - Ch 19: Hong Kong (ordinances/regulations, Basic Law)
 *  - Ch 20: Malaysia (statutes/regulations, Federal Constitution)
 *  - Ch 21: New Zealand (Māori Land Court, Waitangi Tribunal, statutes, regulations)
 *  - Ch 22: Singapore (revised & annual legislation, Constitution)
 *  - Ch 23: South Africa (legislation/constitutions, Truth & Reconciliation Commission)
 *  - Ch 24: United Kingdom (Nominate Reports, Scottish Reports, UK/Imperial Acts, SIs, Hansard, Command & Parliamentary Papers)
 *  - Ch 25: United States (reported/unreported cases, Codes, Session Laws, Constitutions, Regulations, Congressional Debates/Bills, Restatements)
 *  - Ch 26: Other Foreign Domestic Materials (cases & legislation with translations)
 */

export const FOREIGN_SCHEMA_TYPES = [
  /* ===================== CH 15: CANADA ===================== */
  {
    id: 'ca-statute',
    name: 'Canada — Statute (Federal / Provincial)',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '15.2',
    bibSection: 2,
    commaBeforePinpoint: true,
    lead: 'Canadian federal or provincial statute (RSC, SC, RSO, RSBC, etc — AGLC4 r 15.2).',
    fields: [
      { key: 'title', label: 'Short title', required: true, placeholder: 'Criminal Code' },
      { key: 'volumeJur', label: 'Statute volume & jurisdiction (no space, e.g. RSC / SC / RSO / RSBC)', required: true, placeholder: 'RSC' },
      { key: 'year', label: 'Year', required: true, placeholder: '1985' },
      { key: 'sessionOrSupp', label: 'Session or Supplement (optional, r 15.2.3, e.g. 1st Supp / 2nd Sess)', placeholder: '1st Supp', misc: true },
      { key: 'chapter', label: 'Chapter (e.g. C-46 / 19)', required: true, placeholder: 'C-46' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 's 515',
    pinpointHelp: 'Section pinpoint, preceded by a comma (r 15.2.5).',
    example: {
      fields: { title: 'Criminal Code', volumeJur: 'RSC', year: '1985', chapter: 'C-46' },
      creators: [],
      cite: { pinpoint: 's 515' }
    }
  },
  {
    id: 'ca-constitution',
    name: 'Canada — Federal Constitution / Charter',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '15.3.1',
    bibSection: 2,
    commaBeforePinpoint: false,
    lead: 'Constitution Act 1982, Canadian Charter of Rights and Freedoms, or Constitution Act 1867.',
    fields: [
      { key: 'instrument', label: 'Instrument (1982 / charter / 1867)', required: true, placeholder: 'charter' },
      { key: 'shortTitle', label: 'Short title override (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 's 7',
    pinpointHelp: 'Section pinpoint (short title is automatically included per r 15.3.1).',
    example: {
      fields: { instrument: 'charter' },
      creators: [],
      cite: { pinpoint: 's 7' }
    }
  },
  {
    id: 'ca-reg',
    name: 'Canada — Delegated legislation (Regulations)',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '15.4',
    bibSection: 2,
    commaBeforePinpoint: true,
    lead: 'Canadian Revised Federal (CRC), Unrevised Federal (SOR), or Provincial/Territorial Regulations.',
    fields: [
      { key: 'title', label: 'Regulation title', required: true, placeholder: 'Sex Offender Information Registration Regulations (Canadian Forces)' },
      { key: 'citation', label: 'Regulation citation (e.g. CRC, c 289 / SOR/2008-247 / Alta Reg 192/2015)', required: true, placeholder: 'SOR/2008-247' },
      { key: 'year', label: 'Year (only if needed after pinpoint for CRC)', placeholder: '' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 's 2',
    pinpointHelp: 'Section pinpoint, preceded by a comma.',
    example: {
      fields: { title: 'Sex Offender Information Registration Regulations (Canadian Forces)', citation: 'SOR/2008-247' },
      creators: [],
      cite: { pinpoint: 's 2' }
    }
  },

  /* ===================== CH 16: CHINA ===================== */
  {
    id: 'cn-case-reported',
    name: 'China — Reported case',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '16.2.1',
    bibSection: 1,
    commaBeforePinpoint: true,
    lead: 'Chinese decision reported in Supreme People’s Court Gazette or case report series (Ch 16.2).',
    fields: [
      { key: 'caseNameOriginal', label: 'Case name (Chinese characters)', required: true, placeholder: '兴业银行广州分行与深圳市机场股份有限公司借款合同纠纷案' },
      { key: 'caseNameEnglish', label: 'Case name (English translation)', required: true, placeholder: 'Guangzhou Branch of Industrial Bank Co Ltd v Shenzhen Airport Co Ltd — Loan Contract Dispute Case' },
      { key: 'year', label: 'Year', required: true, placeholder: '2009' },
      { key: 'issue', label: 'Issue / volume number', required: true, placeholder: '11' },
      { key: 'reporterOriginal', label: 'Report series (Chinese characters)', required: true, placeholder: '中华人民共和国最高人民法院公报' },
      { key: 'reporterEnglish', label: 'Report series (English translation)', required: true, placeholder: 'Gazette of the Supreme People’s Court of the People’s Republic of China' },
      { key: 'firstPage', label: 'Starting page', required: true, placeholder: '30' },
      { key: 'courtNote', label: 'Court (optional, non-SPC cases)', placeholder: '' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '36',
    pinpointHelp: 'Page pinpoint, preceded by a comma.',
    example: {
      fields: {
        caseNameOriginal: '兴业银行广州分行与深圳市机场股份有限公司借款合同纠纷案',
        caseNameEnglish: 'Guangzhou Branch of Industrial Bank Co Ltd v Shenzhen Airport Co Ltd — Loan Contract Dispute Case',
        year: '2009', issue: '11',
        reporterOriginal: '中华人民共和国最高人民法院公报',
        reporterEnglish: 'Gazette of the Supreme People’s Court of the People’s Republic of China',
        firstPage: '30'
      },
      creators: [],
      cite: { pinpoint: '36' }
    }
  },
  {
    id: 'cn-case-unreported',
    name: 'China — Unreported judgment',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '16.2.3',
    bibSection: 1,
    commaBeforePinpoint: true,
    lead: 'Unreported Chinese judgment with Chinese original and English translation.',
    fields: [
      { key: 'caseNameOriginal', label: 'Case name (Chinese)', required: true, placeholder: '焦其铸与重庆市信心农牧科技有限公司租赁合同纠纷案' },
      { key: 'caseNameEnglish', label: 'Case name (English)', required: true, placeholder: 'Jiao Qizhu v Confidence Farming Technology Co Ltd of Chongqing Municipality — Lease Contract Dispute Case' },
      { key: 'courtOriginal', label: 'Court (Chinese)', required: true, placeholder: '重庆市第五中级人民法院' },
      { key: 'courtEnglish', label: 'Court (English)', required: true, placeholder: 'Fifth Intermediate People’s Court of Chongqing Municipality, People’s Republic of China' },
      { key: 'caseNumberOriginal', label: 'Case number (Chinese)', required: true, placeholder: '渝五中民终字第93号' },
      { key: 'caseNumberEnglish', label: 'Case number (English)', required: true, placeholder: 'Economic Appeal No 93' },
      { key: 'date', label: 'Full date', required: true, placeholder: '24 April 2008' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '3',
    pinpointHelp: 'Pinpoint preceded by a comma.',
    example: {
      fields: {
        caseNameOriginal: '焦其铸与重庆市信心农牧科技有限公司租赁合同纠纷案',
        caseNameEnglish: 'Jiao Qizhu v Confidence Farming Technology Co Ltd of Chongqing Municipality — Lease Contract Dispute Case',
        courtOriginal: '重庆市第五中级人民法院',
        courtEnglish: 'Fifth Intermediate People’s Court of Chongqing Municipality, People’s Republic of China',
        caseNumberOriginal: '渝五中民终字第93号',
        caseNumberEnglish: 'Economic Appeal No 93',
        date: '24 April 2008'
      },
      creators: [],
      cite: {}
    }
  },
  {
    id: 'cn-law',
    name: 'China — Legislative act',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '16.3.1',
    bibSection: 2,
    commaBeforePinpoint: true,
    lead: 'PRC, ROC, or Macau legislative act (AGLC4 r 16.3.1).',
    fields: [
      { key: 'titleOriginal', label: 'Title of law (Chinese)', required: true, placeholder: '中华人民共和国循环经济促进法' },
      { key: 'titleEnglish', label: 'Title of law (English)', required: true, placeholder: 'Circular Economy Promotion Law of the People’s Republic of China' },
      { key: 'jurisdiction', label: 'Jurisdiction', required: true, placeholder: 'People’s Republic of China' },
      { key: 'body', label: 'Promulgating body (optional)', placeholder: 'National People’s Congress Standing Committee' },
      { key: 'orderNumber', label: 'Order / Decree / Opinion number (optional)', placeholder: 'Order No 4' },
      { key: 'date', label: 'Date of promulgation', required: true, placeholder: '29 August 2008' },
      { key: 'gazette', label: 'Gazette citation (optional, Macau / PRC Gazette, r 16.3.1)', placeholder: '', misc: true },
      { key: 'shortTitle', label: 'Short title (optional)', placeholder: 'Circular Economy Law' }
    ],
    creatorRoles: [],
    pinpointExample: 'art 2',
    pinpointHelp: 'Article pinpoint, preceded by a comma.',
    example: {
      fields: {
        titleOriginal: '中华人民共和国循环经济促进法',
        titleEnglish: 'Circular Economy Promotion Law of the People’s Republic of China',
        jurisdiction: 'People’s Republic of China',
        body: 'National People’s Congress Standing Committee',
        orderNumber: 'Order No 4',
        date: '29 August 2008'
      },
      creators: [],
      cite: { pinpoint: 'art 2' }
    }
  },
  {
    id: 'cn-constitution',
    name: 'China — Constitution / Basic Law',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '16.3.2',
    bibSection: 2,
    commaBeforePinpoint: false,
    lead: 'Constitution of the PRC, Constitution of the ROC, or Basic Law of Macau.',
    fields: [
      { key: 'titleOriginal', label: 'Title (Chinese)', required: true, placeholder: '中华人民共和国宪法' },
      { key: 'titleEnglish', label: 'Title (English)', required: true, placeholder: 'Constitution of the People’s Republic of China' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 'art 3',
    pinpointHelp: 'Article or chapter pinpoint.',
    example: {
      fields: { titleOriginal: '中华人民共和国宪法', titleEnglish: 'Constitution of the People’s Republic of China' },
      creators: [],
      cite: { pinpoint: 'art 3' }
    }
  },
  {
    id: 'cn-secondary',
    name: 'China — Chinese-language journal article',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '16.4',
    bibSection: 0,
    commaBeforePinpoint: true,
    lead: 'Chinese-language scholarly article (preserves full Chinese + pinyin name in subsequent refs per r 16.4.2!).',
    fields: [
      { key: 'authorOriginal', label: 'Author (Chinese characters)', required: true, placeholder: '方建伟' },
      { key: 'authorPinyin', label: 'Author (Pinyin)', required: true, placeholder: 'Fang Jianwei' },
      { key: 'titleOriginal', label: 'Article title (Chinese)', required: true, placeholder: '试论入世后中国法律服务业的开放' },
      { key: 'titleEnglish', label: 'Article title (English)', required: true, placeholder: 'Examining the Opening Up of China’s Legal Services Sector after WTO Accession' },
      { key: 'year', label: 'Year', required: true, placeholder: '2004' },
      { key: 'volume', label: 'Volume (omit for [Year])', placeholder: '' },
      { key: 'issue', label: 'Issue (optional)', placeholder: '' },
      { key: 'journalOriginal', label: 'Journal title (Chinese)', required: true, placeholder: '行政与法' },
      { key: 'journalEnglish', label: 'Journal title (English)', required: true, placeholder: 'Public Administration and Law' },
      { key: 'firstPage', label: 'Starting page', required: true, placeholder: '21' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '122',
    pinpointHelp: 'Page pinpoint, preceded by a comma.',
      example: {
      fields: {
        authorOriginal: '方建伟', authorPinyin: 'Fang Jianwei',
        titleOriginal: '试论入世后中国法律服务业的开放',
        titleEnglish: 'Examining the Opening Up of China’s Legal Services Sector after WTO Accession',
        year: '2004',
        journalOriginal: '行政与法', journalEnglish: 'Public Administration and Law',
        firstPage: '21'
      },
      creators: [],
      cite: { pinpoint: '122' }
    }
  },
  {
    id: 'cn-book',
    name: 'China — Chinese-language book',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '16.4',
    bibSection: 0,
    commaBeforePinpoint: false,
    lead: 'Chinese-language book (preserves full Chinese + pinyin author name in subsequent refs per r 16.4.2).',
    fields: [
      { key: 'authorOriginal', label: 'Author (Chinese characters)', required: true, placeholder: '王利明' },
      { key: 'authorPinyin', label: 'Author (Pinyin)', required: true, placeholder: 'Wang Liming' },
      { key: 'titleOriginal', label: 'Book title (Chinese)', required: true, placeholder: '合同法研究' },
      { key: 'titleEnglish', label: 'Book title (English)', required: true, placeholder: 'Research on Contract Law' },
      { key: 'publisherOriginal', label: 'Publisher (Chinese, optional)', placeholder: '中国人民大学出版社' },
      { key: 'publisherEnglish', label: 'Publisher (English)', required: true, placeholder: 'China Renmin University Press' },
      { key: 'edition', label: 'Edition (omit 1st)', placeholder: '', misc: true },
      { key: 'year', label: 'Year', required: true, placeholder: '2015' },
      { key: 'shortTitle', label: 'Short title (optional)', misc: true }
    ],
    creatorRoles: [],
    pinpointExample: '45',
    pinpointHelp: 'Page pinpoint after closing parenthesis.',
    example: {
      fields: {
        authorOriginal: '王利明', authorPinyin: 'Wang Liming',
        titleOriginal: '合同法研究', titleEnglish: 'Research on Contract Law',
        publisherOriginal: '中国人民大学出版社', publisherEnglish: 'China Renmin University Press',
        year: '2015'
      },
      creators: [],
      cite: { pinpoint: '45' }
    }
  },

  /* ===================== CH 17: FRANCE ===================== */
  {
    id: 'fr-case',
    name: 'France — Case',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '17.1',
    bibSection: 1,
    commaBeforePinpoint: true,
    lead: 'Cour de cassation, Conseil constitutionnel, Conseil d’État, or Cour d’appel decision.',
    fields: [
      { key: 'caseName', label: 'Popular case name (optional, e.g. Demoiselle X)', placeholder: '' },
      { key: 'courtOriginal', label: 'Court (French)', required: true, placeholder: 'Cour de cassation' },
      { key: 'courtEnglish', label: 'Court (English translation)', required: true, placeholder: 'French Court of Cassation' },
      { key: 'caseNumber', label: 'Case / Decision number (optional)', placeholder: '06-81968' },
      { key: 'ecli', label: 'ECLI identifier (optional, r 17.1)', placeholder: '', misc: true },
      { key: 'date', label: 'Full date', required: true, placeholder: '5 December 2006' },
      { key: 'reportedIn', label: 'Reported in (optional, e.g. (2006) Bull crim no 304, 1095)', placeholder: '(2006) Bull crim no 304, 1095' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '1097',
    pinpointHelp: 'Page or paragraph pinpoint, preceded by a comma.',
    example: {
      fields: { courtOriginal: 'Cour de cassation', courtEnglish: 'French Court of Cassation', caseNumber: '06-81968', date: '5 December 2006', reportedIn: '(2006) Bull crim no 304, 1095' },
      creators: [],
      cite: {}
    }
  },
  {
    id: 'fr-law',
    name: 'France — Law or Decree (Loi / Décret)',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '17.2.1',
    bibSection: 2,
    commaBeforePinpoint: true,
    lead: 'French Loi or Décret published in the Journal officiel (JO).',
    fields: [
      { key: 'titleOriginal', label: 'Title (French)', required: true, placeholder: 'Loi no 91-662 du 13 juillet 1991' },
      { key: 'titleEnglish', label: 'Title (English translation)', required: true, placeholder: 'Law No 91-662 of 13 July 1991' },
      { key: 'joDate', label: 'JO date', required: true, placeholder: '19 July 1991' },
      { key: 'joPage', label: 'JO page', required: true, placeholder: '9521' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 'art 2',
    pinpointHelp: 'Article pinpoint, preceded by a comma.',
    example: {
      fields: { titleOriginal: 'Loi no 91-662 du 13 juillet 1991', titleEnglish: 'Law No 91-662 of 13 July 1991', joDate: '19 July 1991', joPage: '9521' },
      creators: [],
      cite: {}
    }
  },
  {
    id: 'fr-code',
    name: 'France — Code (Code civil / pénal)',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '17.2.2',
    bibSection: 2,
    commaBeforePinpoint: false,
    lead: 'French Code (Code civil, Code pénal, Code de procédure pénale).',
    fields: [
      { key: 'titleOriginal', label: 'Code name (French)', required: true, placeholder: 'Code civil' },
      { key: 'titleEnglish', label: 'Code name (English)', required: true, placeholder: 'Civil Code' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 'art 147',
    pinpointHelp: 'Article pinpoint.',
    example: {
      fields: { titleOriginal: 'Code civil', titleEnglish: 'Civil Code' },
      creators: [],
      cite: { pinpoint: 'art 147' }
    }
  },
  {
    id: 'fr-constitution',
    name: 'France — Constitution',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '17.2.3',
    bibSection: 2,
    commaBeforePinpoint: false,
    lead: 'La Constitution du 4 octobre 1958 [French Constitution of 4 October 1958].',
    fields: [
      { key: 'titleOriginal', label: 'Title (French)', required: true, placeholder: 'La Constitution du 4 octobre 1958' },
      { key: 'titleEnglish', label: 'Title (English)', required: true, placeholder: 'French Constitution of 4 October 1958' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 'art 2',
    pinpointHelp: 'Article pinpoint.',
    example: {
      fields: { titleOriginal: 'La Constitution du 4 octobre 1958', titleEnglish: 'French Constitution of 4 October 1958' },
      creators: [],
      cite: { pinpoint: 'art 2' }
    }
  },

  /* ===================== CH 18: GERMANY ===================== */
  {
    id: 'de-case',
    name: 'Germany — Case',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '18.1',
    bibSection: 1,
    commaBeforePinpoint: true,
    lead: 'Bundesverfassungsgericht, Bundesgerichtshof, or German appellate court decision.',
    fields: [
      { key: 'caseName', label: 'Popular case name (optional, e.g. Solange II)', placeholder: '' },
      { key: 'courtOriginal', label: 'Court (German)', required: true, placeholder: 'Bundesverfassungsgericht' },
      { key: 'courtEnglish', label: 'Court (English translation)', required: true, placeholder: 'German Constitutional Court' },
      { key: 'caseNumber', label: 'Case number', required: true, placeholder: '1 BvR 131/96' },
      { key: 'ecli', label: 'ECLI identifier (optional, r 18.1)', placeholder: '', misc: true },
      { key: 'date', label: 'Full date', required: true, placeholder: '24 March 1998' },
      { key: 'reportedIn', label: 'Reported in (optional, e.g. (1998) 97 BVerfGE 391)', placeholder: '(1998) 97 BVerfGE 391' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '395',
    pinpointHelp: 'Page pinpoint, preceded by a comma.',
    example: {
      fields: { courtOriginal: 'Bundesverfassungsgericht', courtEnglish: 'German Constitutional Court', caseNumber: '1 BvR 131/96', date: '24 March 1998', reportedIn: '(1998) 97 BVerfGE 391' },
      creators: [],
      cite: {}
    }
  },
  {
    id: 'de-law',
    name: 'Germany — Individual law / regulation',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '18.2.1',
    bibSection: 2,
    commaBeforePinpoint: true,
    lead: 'German individual statute or regulation published in BGBl.',
    fields: [
      { key: 'titleOriginal', label: 'Title (German)', required: true, placeholder: 'Sozialversicherungs-Rechnungsverordnung' },
      { key: 'titleEnglish', label: 'Title (English)', required: true, placeholder: 'Social Security Calculation Regulation' },
      { key: 'date', label: 'Date enacted', required: true, placeholder: '27 April 2009' },
      { key: 'bgbl', label: 'BGBl citation (e.g. BGBl I, 2009, 951)', required: true, placeholder: 'BGBl I, 2009, 951' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '§ 2',
    pinpointHelp: 'Section pinpoint, preceded by a comma.',
    example: {
      fields: { titleOriginal: 'Sozialversicherungs-Rechnungsverordnung', titleEnglish: 'Social Security Calculation Regulation', date: '27 April 2009', bgbl: 'BGBl I, 2009, 951' },
      creators: [],
      cite: {}
    }
  },
  {
    id: 'de-code',
    name: 'Germany — Code (BGB / StGB / HGB)',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '18.2.2',
    bibSection: 2,
    commaBeforePinpoint: false,
    lead: 'German statutory code (Bürgerliches Gesetzbuch, Strafgesetzbuch, etc).',
    fields: [
      { key: 'titleOriginal', label: 'Code name (German)', required: true, placeholder: 'Bürgerliches Gesetzbuch' },
      { key: 'titleEnglish', label: 'Code name (English)', required: true, placeholder: 'Civil Code' },
      { key: 'shortTitle', label: 'Short title (optional, e.g. BGB)', placeholder: 'BGB' }
    ],
    creatorRoles: [],
    pinpointExample: '§ 823(1)',
    pinpointHelp: 'Section pinpoint using §.',
    example: {
      fields: { titleOriginal: 'Bürgerliches Gesetzbuch', titleEnglish: 'Civil Code', shortTitle: 'BGB' },
      creators: [],
      cite: { pinpoint: '§ 823(1)' }
    }
  },
  {
    id: 'de-constitution',
    name: 'Germany — Constitution (Grundgesetz)',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '18.2.3',
    bibSection: 2,
    commaBeforePinpoint: false,
    lead: 'Grundgesetz für die Bundesrepublik Deutschland [Basic Law for the Federal Republic of Germany].',
    fields: [
      { key: 'titleOriginal', label: 'Title (German)', required: true, placeholder: 'Grundgesetz für die Bundesrepublik Deutschland' },
      { key: 'titleEnglish', label: 'Title (English)', required: true, placeholder: 'Basic Law for the Federal Republic of Germany' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 'art 8(1)',
    pinpointHelp: 'Article pinpoint.',
    example: {
      fields: { titleOriginal: 'Grundgesetz für die Bundesrepublik Deutschland', titleEnglish: 'Basic Law for the Federal Republic of Germany' },
      creators: [],
      cite: { pinpoint: 'art 8(1)' }
    }
  },

  /* ===================== CH 19: HONG KONG ===================== */
  {
    id: 'hk-legislation',
    name: 'Hong Kong — Ordinance or Regulations',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '19.2.1',
    bibSection: 2,
    commaBeforePinpoint: true,
    lead: 'Hong Kong Ordinance, Regulations, or Rules with Chapter number (cap X).',
    fields: [
      { key: 'title', label: 'Title', required: true, placeholder: 'Evidence Ordinance' },
      { key: 'year', label: 'Year (un-chaptered / historical Ordinances only, r 19.2.1)', placeholder: '', misc: true },
      { key: 'chapter', label: 'Chapter number (e.g. cap 8 / cap 167A)', required: true, placeholder: 'cap 8' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 's 4',
    pinpointHelp: 'Section or reg pinpoint, preceded by a comma.',
    example: {
      fields: { title: 'Evidence Ordinance', chapter: 'cap 8' },
      creators: [],
      cite: { pinpoint: 's 4' }
    }
  },
  {
    id: 'hk-constitution',
    name: 'Hong Kong — Basic Law',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '19.2.2',
    bibSection: 2,
    commaBeforePinpoint: false,
    lead: 'Basic Law of the Hong Kong Special Administrative Region of the People’s Republic of China.',
    fields: [
      { key: 'title', label: 'Title', required: true, placeholder: 'Basic Law of the Hong Kong Special Administrative Region of the People’s Republic of China' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 'art 4',
    pinpointHelp: 'Article pinpoint.',
    example: {
      fields: { title: 'Basic Law of the Hong Kong Special Administrative Region of the People’s Republic of China' },
      creators: [],
      cite: { pinpoint: 'art 4' }
    }
  },

  /* ===================== CH 20: MALAYSIA ===================== */
  {
    id: 'my-legislation',
    name: 'Malaysia — Statute or Delegated Legislation',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '20.2.1',
    bibSection: 2,
    commaBeforePinpoint: false,
    lead: 'Malaysian Act or Regulations (AGLC4 r 20.2.1).',
    fields: [
      { key: 'title', label: 'Title (without year)', required: true, placeholder: 'Copyright Act' },
      { key: 'year', label: 'Year', required: true, placeholder: '1987' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 's 7',
    pinpointHelp: 'Section or reg pinpoint.',
    example: {
      fields: { title: 'Copyright Act', year: '1987' },
      creators: [],
      cite: { pinpoint: 's 7' }
    }
  },
  {
    id: 'my-constitution',
    name: 'Malaysia — Federal Constitution',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '20.2.2',
    bibSection: 2,
    commaBeforePinpoint: false,
    lead: 'Federal Constitution (Malaysia) (AGLC4 r 20.2.2).',
    fields: [
      { key: 'title', label: 'Title', required: true, placeholder: 'Federal Constitution' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 'art 5',
    pinpointHelp: 'Article pinpoint.',
    example: {
      fields: { title: 'Federal Constitution' },
      creators: [],
      cite: { pinpoint: 'art 5' }
    }
  },

  /* ===================== CH 21: NEW ZEALAND ===================== */
  {
    id: 'nz-maori-court',
    name: 'New Zealand — Māori Land Court / Appellate Court',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '21.1.4',
    bibSection: 1,
    commaBeforePinpoint: true,
    lead: 'Māori Land Court or Māori Appellate Court decision (Minute Book citation).',
    fields: [
      { key: 'caseName', label: 'Case name (incl. land block if any)', required: true, placeholder: 'O’Rorke v Hohaia — Pukekohatu 7B Block' },
      { key: 'year', label: 'Year', required: true, placeholder: '2006' },
      { key: 'volume', label: 'Minute Book volume', required: true, placeholder: '173' },
      { key: 'minuteBook', label: 'Minute Book name', required: true, placeholder: 'Aotea MB' },
      { key: 'firstPage', label: 'Starting folio / page', required: true, placeholder: '114' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '117 [12]–[13]',
    pinpointHelp: 'Page/paragraph pinpoint (judge in parentheses).',
    example: {
      fields: { caseName: 'O’Rorke v Hohaia — Pukekohatu 7B Block', year: '2006', volume: '173', minuteBook: 'Aotea MB', firstPage: '114' },
      creators: [],
      cite: { pinpoint: '117 [12]–[13]', judge: 'Judge Harvey' }
    }
  },
  {
    id: 'nz-waitangi',
    name: 'New Zealand — Waitangi Tribunal report',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '21.1.5',
    bibSection: 0,
    commaBeforePinpoint: false,
    lead: 'Report of the Waitangi Tribunal (Wai number and year).',
    fields: [
      { key: 'title', label: 'Report title', required: true, placeholder: 'Maori Electoral Option Report' },
      { key: 'waiNumber', label: 'Wai number', required: true, placeholder: 'Wai 413' },
      { key: 'year', label: 'Year', required: true, placeholder: '1994' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '37 [5.1]',
    pinpointHelp: 'Page and paragraph pinpoint after closing parenthesis.',
    example: {
      fields: { title: 'Maori Electoral Option Report', waiNumber: 'Wai 413', year: '1994' },
      creators: [],
      cite: { pinpoint: '37 [5.1]' }
    }
  },
  {
    id: 'nz-statute',
    name: 'New Zealand — Statute',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '21.2.1',
    bibSection: 2,
    commaBeforePinpoint: false,
    lead: 'New Zealand Act of Parliament (AGLC4 r 21.2.1).',
    fields: [
      { key: 'title', label: 'Title (without year)', required: true, placeholder: 'Habeas Corpus Act' },
      { key: 'year', label: 'Year', required: true, placeholder: '2001' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 's 6',
    pinpointHelp: 'Section pinpoint.',
    example: {
      fields: { title: 'Habeas Corpus Act', year: '2001' },
      creators: [],
      cite: { pinpoint: 's 6' }
    }
  },
  {
    id: 'nz-reg',
    name: 'New Zealand — Delegated legislation (SR / LI)',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '21.2.2',
    bibSection: 2,
    commaBeforePinpoint: true,
    lead: 'New Zealand Regulations with Statutory Regulations (SR) or Legislative Instrument (LI) number.',
    fields: [
      { key: 'title', label: 'Title (without year)', required: true, placeholder: 'Electronic Transactions Regulations' },
      { key: 'year', label: 'Year', required: true, placeholder: '2003' },
      { key: 'instrumentNumber', label: 'Instrument number (e.g. SR 2003/288)', required: true, placeholder: 'SR 2003/288' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 'reg 4',
    pinpointHelp: 'Regulation pinpoint, preceded by a comma.',
    example: {
      fields: { title: 'Electronic Transactions Regulations', year: '2003', instrumentNumber: 'SR 2003/288' },
      creators: [],
      cite: { pinpoint: 'reg 4' }
    }
  },

  /* ===================== CH 22: SINGAPORE ===================== */
  {
    id: 'sg-legislation',
    name: 'Singapore — Statute or Subsidiary Legislation',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '22.2.1',
    bibSection: 2,
    commaBeforePinpoint: false,
    lead: 'Singapore Revised Edition (cap X, YYYY rev ed) or annual Act / Ordinance / Rules.',
    fields: [
      { key: 'title', label: 'Title (without year)', required: true, placeholder: 'Adoption of Children Act' },
      { key: 'year', label: 'Year (for non-revised annual Acts only)', placeholder: '' },
      { key: 'chapter', label: 'Chapter (revised editions, e.g. cap 4)', placeholder: 'cap 4' },
      { key: 'revEd', label: 'Revised edition (e.g. 1985 rev ed)', placeholder: '1985 rev ed' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 's 5',
    pinpointHelp: 'Section, part, or order pinpoint after closing parenthesis.',
    example: {
      fields: { title: 'Adoption of Children Act', chapter: 'cap 4', revEd: '1985 rev ed' },
      creators: [],
      cite: { pinpoint: 's 5' }
    }
  },
  {
    id: 'sg-constitution',
    name: 'Singapore — Constitutional document',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '22.2.2',
    bibSection: 2,
    commaBeforePinpoint: false,
    lead: 'Constitution of the Republic of Singapore or Republic of Singapore Independence Act.',
    fields: [
      { key: 'title', label: 'Title', required: true, placeholder: 'Constitution of the Republic of Singapore' },
      { key: 'editionNote', label: 'Reprint / revised edition (e.g. 1999 reprint / 1985 rev ed)', required: true, placeholder: '1999 reprint' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 'ss 9–16',
    pinpointHelp: 'Article or section pinpoint.',
    example: {
      fields: { title: 'Constitution of the Republic of Singapore', editionNote: '1999 reprint' },
      creators: [],
      cite: { pinpoint: 'ss 9–16' }
    }
  },

  /* ===================== CH 23: SOUTH AFRICA ===================== */
  {
    id: 'za-legislation',
    name: 'South Africa — Statute, Delegated Legislation, or Constitution',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '23.2',
    bibSection: 2,
    commaBeforePinpoint: false,
    lead: 'South African national or provincial Act, Regulations, or Constitution Act 1996.',
    fields: [
      { key: 'title', label: 'Title (without year)', required: true, placeholder: 'Constitution of the Republic of South Africa Act' },
      { key: 'year', label: 'Year', required: true, placeholder: '1996' },
      { key: 'jurisdiction', label: 'Jurisdiction (South Africa / KZN / EC / WC / GP / etc)', required: true, placeholder: 'South Africa' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 'ch 8',
    pinpointHelp: 'Chapter, section, or regulation pinpoint.',
    example: {
      fields: { title: 'Constitution of the Republic of South Africa Act', year: '1996', jurisdiction: 'South Africa' },
      creators: [],
      cite: { pinpoint: 'ch 8' }
    }
  },
  {
    id: 'za-trc',
    name: 'South Africa — Truth and Reconciliation Commission Report',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '23.3',
    bibSection: 0,
    commaBeforePinpoint: true,
    lead: 'Truth and Reconciliation Commission of South Africa, Report (1998–2003).',
    fields: [
      { key: 'volume', label: 'Volume number', required: true, placeholder: '3' },
      { key: 'yearSpan', label: 'Year span (defaults to 1998–2003)', placeholder: '1998–2003' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '155',
    pinpointHelp: 'Page pinpoint, preceded by a comma.',
    example: {
      fields: { volume: '3', yearSpan: '1998–2003' },
      creators: [],
      cite: { pinpoint: '155' }
    }
  },

  /* ===================== CH 24: UNITED KINGDOM ===================== */
  {
    id: 'uk-nominate',
    name: 'United Kingdom — Nominate Report (with English Reports)',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '24.1.3',
    bibSection: 1,
    commaBeforePinpoint: true,
    lead: 'Pre-1865 English Nominate Report with parallel English Reports (ER) citation (r 24.1.3).',
    fields: [
      { key: 'caseName', label: 'Case name', required: true, placeholder: 'Janvrin v De La Mare' },
      { key: 'year', label: 'Year', required: true, placeholder: '1861' },
      { key: 'nomVolume', label: 'Nominate volume', required: true, placeholder: '14' },
      { key: 'nomReporter', label: 'Nominate reporter', required: true, placeholder: 'Moo PC' },
      { key: 'nomPage', label: 'Nominate starting page', required: true, placeholder: '334' },
      { key: 'erVolume', label: 'English Reports (ER) volume', required: true, placeholder: '15' },
      { key: 'erPage', label: 'English Reports starting page', required: true, placeholder: '332' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '336',
    pinpointHelp: 'Pinpoint to English Reports page, preceded by a comma (judge in brackets).',
    example: {
      fields: { caseName: 'Janvrin v De La Mare', year: '1861', nomVolume: '14', nomReporter: 'Moo PC', nomPage: '334', erVolume: '15', erPage: '332' },
      creators: [],
      cite: { pinpoint: '336', judge: 'Lord Kingsdown' }
    }
  },
  {
    id: 'uk-scottish',
    name: 'United Kingdom — Scottish reported case',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '24.1.4',
    bibSection: 1,
    commaBeforePinpoint: true,
    lead: 'Scottish report series with unbracketed year (SLT, SCLR, JC, SC, SC (HL) — r 24.1.4).',
    fields: [
      { key: 'caseName', label: 'Case name', required: true, placeholder: 'West v Secretary of State for Scotland' },
      { key: 'year', label: 'Year (no brackets)', required: true, placeholder: '1992' },
      { key: 'reporter', label: 'Scottish report series', required: true, placeholder: 'SC' },
      { key: 'firstPage', label: 'Starting page', required: true, placeholder: '385' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '412',
    pinpointHelp: 'Page pinpoint, preceded by a comma.',
    example: {
      fields: { caseName: 'West v Secretary of State for Scotland', year: '1992', reporter: 'SC', firstPage: '385' },
      creators: [],
      cite: {}
    }
  },
  {
    id: 'uk-act',
    name: 'United Kingdom / Imperial Act of Parliament',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '24.2',
    bibSection: 2,
    commaBeforePinpoint: false,
    lead: 'Post-1963 UK/NI/Scot/Wales Act, pre-1963 UK Act (no jurisdiction + regnal year), or Imperial Act ((Imp) + regnal year).',
    fields: [
      { key: 'title', label: 'Short title (without year)', required: true, placeholder: 'Human Rights Act' },
      { key: 'year', label: 'Year', required: true, placeholder: '1998' },
      { key: 'jurisdiction', label: 'Jurisdiction (UK / Imp / NI / Scot / Wales; leave blank for pre-1963 non-Imperial UK)', placeholder: 'UK' },
      { key: 'regnalCitation', label: 'Regnal year & chapter (pre-1963 / Imp only, e.g. 63 & 64 Vict, c 12)', placeholder: '' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 's 6(1)',
    pinpointHelp: 'Comma is added automatically before pinpoint when regnal year & chapter is given (r 24.2.4)!',
    example: {
      fields: { title: 'Human Rights Act', year: '1998', jurisdiction: 'UK' },
      creators: [],
      cite: { pinpoint: 's 6(1)' }
    }
  },
  {
    id: 'uk-si',
    name: 'United Kingdom — Delegated legislation (SI / SR)',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '24.3',
    bibSection: 2,
    commaBeforePinpoint: true,
    lead: 'UK Statutory Instrument (SI), SR & O, Northern Ireland SR, or Scottish SI.',
    fields: [
      { key: 'title', label: 'Title (without year)', required: true, placeholder: 'Undersized Bass Order' },
      { key: 'year', label: 'Year', required: true, placeholder: '2007' },
      { key: 'jurisdiction', label: 'Jurisdiction (UK / NI / Scot / Wales)', required: true, placeholder: 'UK' },
      { key: 'instrumentNumber', label: 'Instrument number (e.g. SI 2007/809)', required: true, placeholder: 'SI 2007/809' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 'ord 6',
    pinpointHelp: 'Order, rule, or reg pinpoint, preceded by a comma.',
    example: {
      fields: { title: 'Undersized Bass Order', year: '2007', jurisdiction: 'UK', instrumentNumber: 'SI 2007/809' },
      creators: [],
      cite: { pinpoint: 'ord 6' }
    }
  },
  {
    id: 'uk-hansard',
    name: 'United Kingdom — Parliamentary Debates (Hansard)',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '24.4.1',
    bibSection: 4,
    commaBeforePinpoint: true,
    lead: 'UK House of Commons / House of Lords debates with volume and column numbers.',
    fields: [
      { key: 'polity', label: 'Polity override (optional, e.g. England for pre-1803 debates, r 24.4.1)', placeholder: 'United Kingdom', misc: true },
      { key: 'seriesTitle', label: 'Series title override (defaults to Parliamentary Debates)', placeholder: 'Parliamentary Debates', misc: true },
      { key: 'chamber', label: 'Chamber (House of Commons / House of Lords; omit for Cobbett’s)', placeholder: 'House of Commons' },
      { key: 'date', label: 'Full date or year', required: true, placeholder: '16 February 1998' },
      { key: 'volume', label: 'Volume number', required: true, placeholder: '306' },
      { key: 'speaker', label: 'Speaker (optional)', placeholder: 'Jack Straw' },
      { key: 'shortTitle', label: 'Short title (optional)', misc: true }
    ],
    creatorRoles: [],
    pinpointExample: 'col 778',
    pinpointHelp: 'Column pinpoint (col / cols), preceded by a comma.',
    example: {
      fields: { chamber: 'House of Commons', date: '16 February 1998', volume: '306', speaker: 'Jack Straw' },
      creators: [],
      cite: { pinpoint: 'col 778' }
    }
  },
  {
    id: 'uk-command',
    name: 'United Kingdom — Command Paper (Cm / Cmnd / Cmd)',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '24.4.2',
    bibSection: 0,
    commaBeforePinpoint: false,
    lead: 'UK Government Command Paper (No, C, Cd, Cmd, Cmnd, Cm).',
    fields: [
      { key: 'author', label: 'Author or department', required: true, placeholder: 'Department for Transport (UK)' },
      { key: 'title', label: 'Paper title', required: true, placeholder: 'Low Carbon Transport: A Greener Future — A Carbon Reduction Strategy for Transport' },
      { key: 'paperNumber', label: 'Command Paper series & number', required: true, placeholder: 'Cm 7682' },
      { key: 'year', label: 'Year', required: true, placeholder: '2009' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '18',
    pinpointHelp: 'Page pinpoint after closing parenthesis.',
    example: {
      fields: { author: 'Department for Transport (UK)', title: 'Low Carbon Transport: A Greener Future — A Carbon Reduction Strategy for Transport', paperNumber: 'Cm 7682', year: '2009' },
      creators: [],
      cite: { pinpoint: '18' }
    }
  },
  {
    id: 'uk-paper',
    name: 'United Kingdom — Parliamentary Paper (HC / HL)',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '24.4.3',
    bibSection: 0,
    commaBeforePinpoint: false,
    lead: 'UK House of Commons or House of Lords Paper (with Session year).',
    fields: [
      { key: 'author', label: 'Author or committee', required: true, placeholder: 'National Audit Office' },
      { key: 'title', label: 'Paper title', required: true, placeholder: 'Regenerating the English Coalfields' },
      { key: 'paperRef', label: 'House Paper No(s)', required: true, placeholder: 'House of Commons Paper No 84' },
      { key: 'session', label: 'Session year(s)', required: true, placeholder: '2009–10' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '11',
    pinpointHelp: 'Page pinpoint after closing parenthesis.',
    example: {
      fields: { author: 'National Audit Office', title: 'Regenerating the English Coalfields', paperRef: 'House of Commons Paper No 84', session: '2009–10' },
      creators: [],
      cite: { pinpoint: '11' }
    }
  },

  /* ===================== CH 25: UNITED STATES ===================== */
  {
    id: 'us-case',
    name: 'United States — Reported case',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '25.1',
    bibSection: 1,
    commaBeforePinpoint: false,
    lead: 'US federal or state reported decision (pinpoint + judge appear BEFORE (Court, Year) per r 25.1!).',
    fields: [
      { key: 'caseName', label: 'Case name', required: true, placeholder: 'Zapatha v Dairy Mart Inc' },
      { key: 'volume', label: 'Volume', required: true, placeholder: '381' },
      { key: 'reporter', label: 'Report series', required: true, placeholder: 'Mass' },
      { key: 'earlyReporter', label: 'Early US Supreme Court nominative (optional, e.g. 2 Cranch)', placeholder: '' },
      { key: 'firstPage', label: 'Starting page', required: true, placeholder: '284' },
      { key: 'court', label: 'Court abbreviation (omit for US Supreme Court)', placeholder: 'Mass' },
      { key: 'year', label: 'Year', required: true, placeholder: '1980' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '289',
    pinpointHelp: 'Page pinpoint (placed automatically before the (Court, Year) brackets per r 25.1).',
    example: {
      fields: { caseName: 'Zapatha v Dairy Mart Inc', volume: '381', reporter: 'Mass', firstPage: '284', court: 'Mass', year: '1980' },
      creators: [],
      cite: { pinpoint: '289' }
    }
  },
  {
    id: 'us-case-unreported',
    name: 'United States — Unreported decision (slip opinion)',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '25.1.7',
    bibSection: 1,
    commaBeforePinpoint: false,
    lead: 'Unreported US federal or state decision / slip opinion.',
    fields: [
      { key: 'caseName', label: 'Case name', required: true, placeholder: 'Torres v Oklahoma' },
      { key: 'court', label: 'Court abbreviation', required: true, placeholder: 'Okla Ct Crim App' },
      { key: 'docketNumber', label: 'Docket number', required: true, placeholder: 'No PCD-04-442' },
      { key: 'date', label: 'Full date', required: true, placeholder: '13 May 2004' },
      { key: 'slipOp', label: 'Include "slip op" before pinpoint?', kind: 'boolean' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '7',
    pinpointHelp: 'Page pinpoint after closing parenthesis (prefixed with slip op if checked).',
    example: {
      fields: { caseName: 'Torres v Oklahoma', court: 'Okla Ct Crim App', docketNumber: 'No PCD-04-442', date: '13 May 2004', slipOp: true },
      creators: [],
      cite: { pinpoint: '7' }
    }
  },
  {
    id: 'us-statute',
    name: 'United States — Code (Federal USC or State Code)',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '25.2',
    bibSection: 2,
    commaBeforePinpoint: false,
    lead: 'Codified US federal statute (USC) or state code (e.g. Ohio Rev Code Ann).',
    fields: [
      { key: 'title', label: 'Statute title (optional)', placeholder: 'Federal Deposit Insurance Act' },
      { key: 'origPinpoint', label: 'Original pinpoint after title (optional, r 25.2.1, e.g. § 102)', placeholder: '§ 102', misc: true },
      { key: 'codeTitle', label: 'Code title / volume number (optional for state codes)', placeholder: '12' },
      { key: 'codeName', label: 'Abbreviated code name (defaults to USC)', placeholder: 'USC' },
      { key: 'sections', label: 'Sections (with § or §§)', required: true, placeholder: '§§ 1811–35a' },
      { key: 'publisher', label: 'Publisher (unofficial codes only, e.g. LexisNexis)', placeholder: '', misc: true },
      { key: 'year', label: 'Year of Code', required: true, placeholder: '2006' },
      { key: 'supplement', label: 'Supplement note (optional, r 25.2.6, e.g. Supp 2009)', placeholder: '', misc: true },
      { key: 'shortTitle', label: 'Short title (optional)', misc: true }
    ],
    creatorRoles: [],
    pinpointExample: '',
    pinpointHelp: 'Sections are entered in the Sections field.',
    example: {
      fields: { title: 'Federal Deposit Insurance Act', codeTitle: '12', codeName: 'USC', sections: '§§ 1811–35a', year: '2006' },
      creators: [],
      cite: {}
    }
  },
  {
    id: 'us-session-law',
    name: 'United States — Session Law (Pub L / Stat)',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '25.3',
    bibSection: 2,
    commaBeforePinpoint: true,
    lead: 'US Public Law, Private Law, or state session law.',
    fields: [
      { key: 'title', label: 'Statute title', required: true, placeholder: 'Voting Rights Act of 1965' },
      { key: 'unnamed', label: 'Unnamed session law (Roman title, r 25.3.1, e.g. Act of 29 January 1937)?', kind: 'boolean', misc: true },
      { key: 'lawNumber', label: 'Public Law / Private Law / Chapter No', required: true, placeholder: 'Pub L No 89-110' },
      { key: 'origPinpoint', label: 'Original section pinpoint (optional, e.g. § 2)', placeholder: '§ 2' },
      { key: 'volume', label: 'Volume / Year', required: true, placeholder: '79' },
      { key: 'sessionSeries', label: 'Session laws name (e.g. Stat / NJ Laws)', required: true, placeholder: 'Stat' },
      { key: 'firstPage', label: 'Starting page', required: true, placeholder: '437' },
      { key: 'publisher', label: 'Unofficial publisher (optional, r 25.3.5, e.g. West)', placeholder: '', misc: true },
      { key: 'year', label: 'Year (omit if already in title or volume)', placeholder: '' },
      { key: 'shortTitle', label: 'Short title (optional)', misc: true }
    ],
    creatorRoles: [],
    pinpointExample: '437',
    pinpointHelp: 'Statutes at Large pinpoint page, preceded by a comma.',
    example: {
      fields: { title: 'Voting Rights Act of 1965', lawNumber: 'Pub L No 89-110', origPinpoint: '§ 2', volume: '79', sessionSeries: 'Stat', firstPage: '437' },
      creators: [],
      cite: { pinpoint: '437' }
    }
  },
  {
    id: 'us-constitution',
    name: 'United States — Federal or State Constitution',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '25.4',
    bibSection: 2,
    commaBeforePinpoint: false,
    lead: 'United States Constitution or US state constitution (italicised).',
    fields: [
      { key: 'title', label: 'Constitution title', required: true, placeholder: 'United States Constitution' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 'amend XXI',
    pinpointHelp: 'Article / section / amendment pinpoint (art IV § 3, amend XIV).',
    example: {
      fields: { title: 'United States Constitution' },
      creators: [],
      cite: { pinpoint: 'art IV § 3' }
    }
  },
  {
    id: 'us-reg',
    name: 'United States — Delegated legislation (CFR / State Reg)',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '25.5',
    bibSection: 2,
    commaBeforePinpoint: false,
    lead: 'Code of Federal Regulations (CFR) or US state administrative code.',
    fields: [
      { key: 'title', label: 'Regulation title (optional)', placeholder: '' },
      { key: 'codeTitle', label: 'Title number', required: true, placeholder: '8' },
      { key: 'codeName', label: 'Code name (defaults to CFR)', required: true, placeholder: 'CFR' },
      { key: 'sections', label: 'Sections / page', required: true, placeholder: '§ 101.1' },
      { key: 'date', label: 'Year or full date', required: true, placeholder: '1986' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '',
    pinpointHelp: 'Sections go in the Sections field.',
    example: {
      fields: { codeTitle: '8', codeName: 'CFR', sections: '§ 101.1', date: '1986' },
      creators: [],
      cite: {}
    }
  },
  {
    id: 'us-congress-debate',
    name: 'United States — Congressional Debates (Congressional Record)',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '25.6.1',
    bibSection: 4,
    commaBeforePinpoint: false,
    lead: 'US Congressional Record (bound or daily edition).',
    fields: [
      { key: 'volume', label: 'Volume', required: true, placeholder: '156' },
      { key: 'page', label: 'Page (e.g. H148 / 10)', required: true, placeholder: 'H148' },
      { key: 'speaker', label: 'Speaker (optional)', placeholder: 'Ann Kirkpatrick' },
      { key: 'editionNote', label: 'Edition / Year / Chamber details', required: true, placeholder: 'daily ed, 19 January 2010' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '',
    pinpointHelp: 'Page is entered directly in the Page field.',
    example: {
      fields: { volume: '156', page: 'H148', speaker: 'Ann Kirkpatrick', editionNote: 'daily ed, 19 January 2010' },
      creators: [],
      cite: {}
    }
  },
  {
    id: 'us-congress-bill',
    name: 'United States — Congressional Bill or Resolution',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '25.6.2',
    bibSection: 2,
    commaBeforePinpoint: false,
    lead: 'US House or Senate Bill / Joint / Concurrent Resolution.',
    fields: [
      { key: 'title', label: 'Bill or resolution title (optional)', placeholder: 'Guam Commonwealth Act' },
      { key: 'billNumber', label: 'Bill / Resolution number (e.g. HR 100 / S 123)', required: true, placeholder: 'HR 100' },
      { key: 'congress', label: 'Congress (e.g. 105th Congress)', required: true, placeholder: '105th Congress' },
      { key: 'statOrRecord', label: 'Statutes at Large / Congressional Record cite (optional, r 25.6.2)', placeholder: '31 Stat 711', misc: true },
      { key: 'year', label: 'Year or daily ed date', required: true, placeholder: '1997' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '§ 101',
    pinpointHelp: 'Optional section pinpoint after closing parenthesis.',
    example: {
      fields: { title: 'Guam Commonwealth Act', billNumber: 'HR 100', congress: '105th Congress', year: '1997' },
      creators: [],
      cite: {}
    }
  },
  {
    id: 'us-restatement',
    name: 'United States — Restatement of the Law (ALI)',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '25.7',
    bibSection: 0,
    commaBeforePinpoint: false,
    lead: 'American Law Institute Restatement of the Law.',
    fields: [
      { key: 'title', label: 'Restatement title', required: true, placeholder: 'Restatement (Second) of Contracts' },
      { key: 'year', label: 'Year', required: true, placeholder: '1981' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: '§ 176',
    pinpointHelp: 'Section and comment pinpoint (e.g. § 465 cmt (a)).',
    example: {
      fields: { title: 'Restatement (Second) of Contracts', year: '1981' },
      creators: [],
      cite: { pinpoint: '§ 176' }
    }
  },

  /* ===================== CH 26: OTHER FOREIGN DOMESTIC MATERIALS ===================== */
  {
    id: 'foreign-case',
    name: 'Other foreign jurisdiction — Judicial / administrative decision',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '26.2',
    bibSection: 1,
    commaBeforePinpoint: true,
    lead: 'Decision from any other foreign domestic jurisdiction, with optional English translation (rr 26.1–26.2).',
    fields: [
      { key: 'caseName', label: 'Case name (optional for civil-law courts)', placeholder: '' },
      { key: 'courtOriginal', label: 'Court name (original language or English)', required: true, placeholder: 'Corte costituzionale' },
      { key: 'courtEnglish', label: 'Court name (English translation, if original is non-English)', placeholder: 'Italian Constitutional Court' },
      { key: 'caseNumber', label: 'Case / Decision number (optional)', placeholder: 'No 239' },
      { key: 'date', label: 'Full date', required: true, placeholder: '29 December 1982' },
      { key: 'reportedIn', label: 'Reported in (optional)', placeholder: '[1983] I Il Foro Italiano: Raccolta Generale di Giurisprudenza 2' },
      { key: 'unreportedPrefix', label: 'Prefix "(Unreported, …)" (r 26.2 Ex 10)', kind: 'boolean', misc: true },
      { key: 'translation', label: 'Translation note (optional, r 26.1, supports *italics*)', placeholder: '', misc: true },
      { key: 'shortTitle', label: 'Short title (optional)', misc: true }
    ],
    creatorRoles: [],
    pinpointExample: '4–5',
    pinpointHelp: 'Page or paragraph pinpoint, preceded by a comma.',
    example: {
      fields: { courtOriginal: 'Corte costituzionale', courtEnglish: 'Italian Constitutional Court', caseNumber: 'No 239', date: '29 December 1982', reportedIn: '[1983] I Il Foro Italiano: Raccolta Generale di Giurisprudenza 2' },
      creators: [],
      cite: { pinpoint: '4–5' }
    }
  },
  {
    id: 'foreign-legislation',
    name: 'Other foreign jurisdiction — Legislation',
    group: 'Foreign Jurisdictions (Ch 15–26)',
    aglcRule: '26.3',
    bibSection: 2,
    commaBeforePinpoint: false,
    lead: 'Legislation from any other foreign domestic jurisdiction, with optional English translation (rr 26.1, 26.3).',
    fields: [
      { key: 'titleOriginal', label: 'Title (original language or English)', required: true, placeholder: 'Urheberrechtsgesetz' },
      { key: 'titleEnglish', label: 'English translation of title (if non-English)', placeholder: 'Copyright Law' },
      { key: 'jurisdiction', label: 'Jurisdiction', required: true, placeholder: 'Switzerland' },
      { key: 'otherInfo', label: 'Other info (body, number, date, gazette — optional)', placeholder: '9 October 1992, SR 231.1' },
      { key: 'translation', label: 'Translation note (optional, r 26.1, e.g. tr author)', placeholder: '' },
      { key: 'shortTitle', label: 'Short title (optional)' }
    ],
    creatorRoles: [],
    pinpointExample: 'art 29(2)(a)',
    pinpointHelp: 'Comma before pinpoint when otherInfo is present.',
    example: {
      fields: { titleOriginal: 'Urheberrechtsgesetz', titleEnglish: 'Copyright Law', jurisdiction: 'Switzerland', otherInfo: '9 October 1992, SR 231.1' },
      creators: [],
      cite: { pinpoint: 'art 29(2)(a)' }
    }
  }
];
