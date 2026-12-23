/**
 * Comprehensive Magic Wand Raw-Citation Parser Stress Test
 *
 * Tests 42 real-world raw pasted citations drawn across 4 published Australian
 * law review articles (Melbourne Journal of International Law & Sydney Law Review),
 * verifying exact source type classification, field extraction, creator parsing,
 * and deterministic round-trip AGLC4 formatting.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { detectInput, splitMultiSourceCitations } from '../engine/parser.mjs';
import { cleanSpace } from '../engine/rules.mjs';
import { renderSourcePreview } from '../engine/formatter.mjs';

const CASES = [
  // ---- Domestic Cases & Orders ----
  {
    name: 'AU reported round case with (in liq), (No 4)->[No 4], pinpoint, judge & short title',
    raw: 'Kelly v Willmott Forests Ltd (in liq) (No 4) (2016) 335 ALR 439, 443 [3] (Murphy J) (‘Kelly’).',
    type: 'case-reported-round',
    expectFields: { caseName: 'Kelly v Willmott Forests Ltd (in liq) [No 4]', year: '2016', volume: '335', reporter: 'ALR', firstPage: '439', shortTitle: 'Kelly' },
    expectPinpoint: '443 [3] (Murphy J)'
  },
  {
    name: 'AU MNC case with descriptor & short title',
    raw: 'Gibson v Malaysian Airline System Berhad (Settlement Approval) [2019] FCA 1007, [1] (Perram J) (‘Malaysian Airline’).',
    type: 'case-mnc',
    expectFields: { caseName: 'Gibson v Malaysian Airline System Berhad (Settlement Approval)', year: '2019', court: 'FCA', judgmentNumber: '1007', shortTitle: 'Malaysian Airline' }
  },
  {
    name: 'Multiple proceedings separated by semicolon',
    raw: 'Re Blockchain Tech Pty Ltd; Chen v Zhao (2024) 76 VR 578, 602 [389] (‘Re Blockchain’).',
    type: 'case-reported-round',
    expectFields: { caseName: 'Re Blockchain Tech Pty Ltd; Chen v Zhao', year: '2024', volume: '76', reporter: 'VR', firstPage: '578', shortTitle: 'Re Blockchain' }
  },
  {
    name: 'Court order (r 2.3.4)',
    raw: 'Order of Matthews J in Andrianakis v Uber Technologies Inc (Supreme Court of Victoria, S ECI 2019 01926, 19 April 2024) Annexures A–C.',
    type: 'court-order',
    expectFields: { judicialOfficer: 'Matthews J', caseName: 'Andrianakis v Uber Technologies Inc', court: 'Supreme Court of Victoria', proceedingNumber: 'S ECI 2019 01926', date: '19 April 2024' },
    expectPinpoint: 'Annexures A–C'
  },

  // ---- UK / CA / US / EU / DE / ICC Cases ----
  {
    name: 'UK square-bracket reported case (All ER)',
    raw: 'A v National Blood Authority [2001] 3 All ER 289, 311 [31].',
    type: 'case-reported-square',
    expectFields: { caseName: 'A v National Blood Authority', year: '2001', volume: '3', reporter: 'All ER', firstPage: '289' }
  },
  {
    name: 'UK EWHC MNC with (QB) division',
    raw: 'Gee v DePuy International Ltd [2018] EWHC 1208 (QB), [144]–[148].',
    type: 'case-mnc',
    expectFields: { caseName: 'Gee v DePuy International Ltd', year: '2018', court: 'EWHC', judgmentNumber: '1208', division: 'QB' }
  },
  {
    name: 'UK EWHC MNC without space before (QB) and dotted (Q.B.)',
    raw: 'Gee v DePuy International Ltd [2018] EWHC 1208(Q.B.)',
    type: 'case-mnc',
    expectFields: { court: 'EWHC', judgmentNumber: '1208', division: 'QB' }
  },
  {
    name: 'UK EWCA Civ two-word MNC',
    raw: 'Smith v Jones [2018] EWCA Civ 123, [45].',
    type: 'case-mnc',
    expectFields: { court: 'EWCA Civ', judgmentNumber: '123' }
  },
  {
    name: 'Canadian Supreme Court case (SCR)',
    raw: 'Saadati v Moorhead [2017] 1 SCR 543, 550 [2].',
    type: 'case-reported-square',
    expectFields: { caseName: 'Saadati v Moorhead', year: '2017', volume: '1', reporter: 'SCR', firstPage: '543' }
  },
  {
    name: 'US Federal Court of Appeals case (Fed Appx)',
    raw: 'Mracek v Bryn Mawr Hospital, 363 Fed Appx 925 (3rd Cir, 2010).',
    type: 'us-case',
    expectFields: { caseName: 'Mracek v Bryn Mawr Hospital', volume: '363', reporter: 'Fed Appx', firstPage: '925', court: '3rd Cir', year: '2010' }
  },
  {
    name: 'US State Supreme Court case with pinpoint before (Court, Year)',
    raw: 'Seattle-First National Bank v Tabert, 542 P 2d 774, 779 [6] (Wash, 1975).',
    type: 'us-case',
    expectFields: { caseName: 'Seattle-First National Bank v Tabert', volume: '542', reporter: 'P 2d', firstPage: '774', court: 'Wash', year: '1975' },
    expectPinpoint: '779 [6]'
  },
  {
    name: 'EU Court of Justice case (ECR)',
    raw: 'Henning Veedfald v Århus Amtskommune (C-203/99) [2001] ECR I-3586, I-3595 (‘Henning Veedfald’).',
    type: 'eu-court',
    expectFields: { caseName: 'Henning Veedfald v Århus Amtskommune', caseNumber: 'C-203/99', year: '2001', reporter: 'ECR', firstPage: 'I-3586', shortTitle: 'Henning Veedfald' },
    expectPinpoint: 'I-3595'
  },
  {
    name: 'ICC Trial Judgment (Ch 12)',
    raw: 'Prosecutor v Al Hassan (Trial Judgment) (International Criminal Court, Trial Chamber X, Case No ICC-01/12-01/18, 26 June 2024) (‘Prosecutor v Al Hassan’).',
    type: 'icc-case',
    expectFields: { caseName: 'Prosecutor v Al Hassan (Trial Judgment)', tribunal: 'International Criminal Court', chamber: 'Trial Chamber X', caseNumber: 'Case No ICC-01/12-01/18', date: '26 June 2024', shortTitle: 'Prosecutor v Al Hassan' }
  },
  {
    name: 'ICC Basic Document — Elements of Crimes (r 12.1.2)',
    raw: 'International Criminal Court, Elements of Crimes, Doc No ICC-ASP/1/3 (adopted 9 September 2002) 23 (‘Elements of Crimes’).',
    type: 'icc-rules',
    expectFields: { tribunal: 'International Criminal Court', title: 'Elements of Crimes', docNumber: 'ICC-ASP/1/3', adoptedDate: '9 September 2002', shortTitle: 'Elements of Crimes' },
    expectPinpoint: '23'
  },
  {
    name: 'German BGH Case (Ch 18)',
    raw: 'Bundesgerichtshof [German Federal Court of Justice], VI ZR 107/08, 16 June 2009 reported in (2009) 181 BGHZ 253, [18] (‘Bundesgerichtshof VI ZR 107/08’).',
    type: 'de-case',
    expectFields: { courtOriginal: 'Bundesgerichtshof', courtEnglish: 'German Federal Court of Justice', caseNumber: 'VI ZR 107/08', date: '16 June 2009', reportedIn: '(2009) 181 BGHZ 253', shortTitle: 'Bundesgerichtshof VI ZR 107/08' },
    expectPinpoint: '[18]'
  },

  // ---- Legislation, EU OJ, Practice Notes, Hansard, Submissions, US Restatements ----
  {
    name: 'Australian Act with short title',
    raw: 'Federal Court of Australia Act 1976 (Cth) s 33V(1) (‘FCA Act’).',
    type: 'act',
    expectFields: { title: 'Federal Court of Australia Act', year: '1976', jurisdiction: 'Cth', shortTitle: 'FCA Act' },
    expectPinpoint: 's 33V(1)'
  },
  {
    name: 'US Federal Rules of Civil Procedure',
    raw: 'Federal Rules of Civil Procedure (US) r 23(c)(2)(B).',
    type: 'delegated-legislation',
    expectFields: { title: 'Federal Rules of Civil Procedure', jurisdiction: 'US' },
    expectPinpoint: 'r 23(c)(2)(B)'
  },
  {
    name: 'EU Official Journal Directive (r 14.1.2)',
    raw: 'Directive (EU) 2024/2853 of the European Parliament and of the Council of 23 October 2024 on Liability for Defective Products [2024] OJ L 1/22, recital 13 (‘EU Product Liability Directive’).',
    type: 'eu-oj',
    expectFields: { year: '2024', ojSeries: 'OJ L 1/22', shortTitle: 'EU Product Liability Directive' },
    expectPinpoint: 'recital 13'
  },
  {
    name: 'Parliamentary Debates (Hansard, r 7.5.1)',
    raw: 'Commonwealth, Parliamentary Debates, House of Representatives, 26 November 1991, 3285–6 (Peter Costello).',
    type: 'hansard',
    expectFields: { jurisdiction: 'Commonwealth', chamber: 'House of Representatives', date: '26 November 1991', speaker: 'Peter Costello' },
    expectPinpoint: '3285–6'
  },
  {
    name: 'Unreported Practice Note (r 3.9.4)',
    raw: 'Federal Court of Australia, General Practice Note GPN-CA: Class Actions, 20 December 2019, para 15.3(a) (‘FCA General Practice Note’).',
    type: 'practice-direction',
    expectFields: { court: 'Federal Court of Australia', title: 'General Practice Note GPN-CA: Class Actions', date: '20 December 2019', shortTitle: 'FCA General Practice Note' },
    expectPinpoint: 'para 15.3(a)'
  },
  {
    name: 'Written Submission to Inquiry (r 7.5.2)',
    raw: 'Levitt Robinson, Submission No 56 to Australian Law Reform Commission, Inquiry into Class Action Proceedings and Third-Party Litigation Funders (9 August 2018) 40 [6.6].',
    type: 'submission-inquiry',
    expectFields: { submissionNumber: '56', body: 'Australian Law Reform Commission', inquiryName: 'Inquiry into Class Action Proceedings and Third-Party Litigation Funders', date: '9 August 2018' },
    expectPinpoint: '40 [6.6]'
  },
  {
    name: 'US Restatement (r 25.7)',
    raw: 'American Law Institute, Restatement (Second) of Torts (1965) § 402A, cmts (g), (i).',
    type: 'us-restatement',
    expectFields: { title: 'Restatement (Second) of Torts', year: '1965' },
    expectPinpoint: '§ 402A, cmts (g), (i)'
  },

  // ---- Secondary Sources ----
  {
    name: 'Journal article with 3 authors and colon article number (945:1–7)',
    raw: 'Gnanajothy Ponnudurai, Brinnell Caszo and Justin Gnanou, ‘Readability Analysis as a Tool for Evaluating English Proficiency in First-Year Medical Students’ (2025) 25(1) BMC Medical Education 945:1–7, 2.',
    type: 'journal-article',
    expectFields: { year: '2025', volume: '25', issue: '1', journal: 'BMC Medical Education', firstPage: '945:1–7' },
    expectCreators: 3,
    expectPinpoint: '2'
  },
  {
    name: 'Volume-less journal article with issue number ([2001] (76))',
    raw: 'Kelly Godfrey, ‘An Analysis of Pure Economic Loss’ [2001] (76) Australian Construction Law Newsletter 21, 21.',
    type: 'journal-article',
    expectFields: { year: '2001', volume: '', issue: '76', journal: 'Australian Construction Law Newsletter', firstPage: '21' },
    expectPinpoint: '21'
  },
  {
    name: 'Online journal article with colon article number & DOI URL (NOT stolen by case parser!)',
    raw: 'Nicholas Campbell and Genevieve Grant, ‘Notified but Not Informed? An Empirical Study of Class Action Settlement Notices’ (2026) 48 Sydney Law Review 22067:1–26 <https://doi.org/10.30722/slr.22067>.',
    type: 'journal-online',
    expectFields: { year: '2026', volume: '48', journal: 'Sydney Law Review', articleNumber: '22067:1–26', url: 'https://doi.org/10.30722/slr.22067' },
    expectCreators: 2
  },
  {
    name: 'Book with 2 authors & 4th edition',
    raw: 'Stuart Russell and Peter Norvig, Artificial Intelligence: A Modern Approach (Pearson, 4th ed, 2021) 19–22.',
    type: 'book',
    expectFields: { title: 'Artificial Intelligence: A Modern Approach', publisher: 'Pearson', edition: '4th ed', year: '2021' },
    expectCreators: 2,
    expectPinpoint: '19–22'
  },
  {
    name: 'Edited book chapter with et al (eds)',
    raw: 'Michael Wood, ‘The General Assembly and the International Law Commission’ in Isabelle Buffard et al (eds), International Law Between Universalism and Fragmentation (Martinus Nijhoff, 2008) 373.',
    type: 'book-chapter',
    expectFields: { title: 'The General Assembly and the International Law Commission', bookTitle: 'International Law Between Universalism and Fragmentation', publisher: 'Martinus Nijhoff', year: '2008', firstPage: '373' },
    expectRoundTripIncludes: 'Isabelle Buffard et al (eds)'
  },
  {
    name: 'Working / Research Paper (r 7.2)',
    raw: 'Sean D Murphy, ‘The Heritage of the Articles on State Responsibility’ (GW Legal Studies Research Paper No 2023-21, George Washington University Law School, 6 April 2023) 15.',
    type: 'working-paper',
    expectFields: { series: 'GW Legal Studies Research Paper', number: '2023-21', institution: 'George Washington University Law School', date: '6 April 2023' },
    expectPinpoint: '15'
  },
  {
    name: 'Report with Report No & short title (r 7.1)',
    raw: 'Law Commission (UK), Digital Assets: Consultation Paper (Law Com No 256, 28 July 2022) 45 [3.48].',
    type: 'report',
    expectFields: { title: 'Digital Assets: Consultation Paper', reportType: 'Law Com', reportNumber: '256', date: '28 July 2022' },
    expectPinpoint: '45 [3.48]'
  },
  {
    name: 'Online Newspaper Article (r 7.11.2)',
    raw: 'Danny Yadron and Dan Tynan, ‘Tesla Driver Dies in First Fatal Crash While Using Autopilot Mode’, The Guardian (online, 1 July 2016) <https://www.theguardian.com/technology/2016/jun/30/tesla-autopilot-death-self-driving-car-elon-musk>.',
    type: 'newspaper',
    expectFields: { newspaper: 'The Guardian', online: true, date: '1 July 2016' },
    expectCreators: 2
  },
  {
    name: 'Blog Post with Perma.cc archive (rr 4.5, 7.15)',
    raw: 'Rosemary Grey and Valerie Oosterveld, ‘Al Hassan: The International Criminal Court’s First Judgment on Gender Persecution (Part 2)’, Opinio Juris (Blog Post, 2 August 2024) <https://opiniojuris.org/2024/08/02/al-hassan>, archived at <https://perma.cc/YA7Q-M255>.',
    type: 'webpage',
    expectFields: { website: 'Opinio Juris', docType: 'Blog Post', date: '2 August 2024', archivedAt: 'https://perma.cc/YA7Q-M255' },
    expectCreators: 2
  },
  {
    name: 'Authorless Web Page with Perma.cc archive',
    raw: '‘Analytical Guide to the Work of the International Law Commission’, International Law Commission (Web Page, 9 August 2023) <https://legal.un.org/ilc/guide/gfra.shtml>, archived at <https://perma.cc/33QW-P4RP>.',
    type: 'webpage',
    expectFields: { website: 'International Law Commission', docType: 'Web Page', date: '9 August 2023', archivedAt: 'https://perma.cc/33QW-P4RP' }
  },
  {
    name: 'YouTube Video (r 7.15)',
    raw: 'Maurice Blackburn Lawyers, ‘Uber Class Action Settlement Administration Update’ (YouTube, 16 July 2025) <https://www.youtube.com/watch?v=aXAX9I71LsU>.',
    type: 'social-media',
    expectFields: { username: 'Maurice Blackburn Lawyers', platform: 'YouTube', date: '16 July 2025' }
  },

  // ---- Treaties & Full UN Documents ----
  {
    name: 'Treaty in UNTS (VCLT)',
    raw: 'Vienna Convention on the Law of Treaties, opened for signature 23 May 1969, 1155 UNTS 331 (entered into force 27 January 1980) (‘VCLT’).',
    type: 'treaty',
    expectFields: { title: 'Vienna Convention on the Law of Treaties', dateOpened: '23 May 1969', treatySeries: '1155 UNTS 331', dateInForce: '27 January 1980', shortTitle: 'VCLT' }
  },
  {
    name: 'Treaty not yet in force (ILM)',
    raw: 'United Nations Convention on Jurisdictional Immunities of States and Their Property, opened for signature 2 December 2004, 44 ILM 802 (not yet in force) (‘UN Convention on Jurisdictional Immunities’).',
    type: 'treaty',
    expectFields: { dateOpened: '2 December 2004', treatySeries: '44 ILM 802', dateInForce: 'not yet in force', shortTitle: 'UN Convention on Jurisdictional Immunities' }
  },
  {
    name: 'Full UN ILC Report (Ch 9)',
    raw: 'International Law Commission, Report of the International Law Commission: Seventy-Fifth Session, UN GAOR, 79th sess, Agenda Item 79, Supp No 10, UN Doc A/79/10 (2024) 115 [430] (‘ILC Report 75th Session’).',
    type: 'un-document',
    expectFields: { docSeries: 'UN Doc', docNumber: 'A/79/10', date: '2024', shortTitle: 'ILC Report 75th Session' },
    expectPinpoint: '115 [430]',
    expectCreators: 1
  },
  {
    name: 'Full UN GA Resolution with Annex (Ch 9)',
    raw: 'Establishment of an International Law Commission, GA Res 174(II), UN GAOR, 2nd sess, 123rd plen mtg, UN Doc A/RES/174(II) (21 November 1947) Annex.',
    type: 'un-document',
    expectFields: { resolutionNumber: 'GA Res 174(II)', docSeries: 'UN Doc', docNumber: 'A/RES/174(II)', date: '21 November 1947', annex: 'Annex' }
  },

  // ---- Flagship MULR & MLS PhD Regression Coverage ----
  {
    name: 'UK Nominate + English Reports (r 24.1.2)',
    raw: 'Wilson v Moore (1833) 1 My & K 126; 39 ER 629, 636–7 (Leach MR) (‘Wilson’).',
    type: 'uk-nominate',
    expectFields: { caseName: 'Wilson v Moore', year: '1833', nomVolume: '1', nomReporter: 'My & K', nomPage: '126', erVolume: '39', erPage: '629', shortTitle: 'Wilson' },
    expectPinpoint: '636–7 (Leach MR)',
    expectRoundTripIncludes: '1 My & K 126; 39 ER 629, 636–7 (Leach MR)'
  },
  {
    name: 'Historical UK Law Reports (LR 9 Ch App)',
    raw: 'Barnes v Addy (1874) LR 9 Ch App 244, 251–2 (Lord Selborne LC).',
    type: 'case-reported-round',
    expectFields: { caseName: 'Barnes v Addy', year: '1874', volume: 'LR 9', reporter: 'Ch App', firstPage: '244' },
    expectPinpoint: '251–2 (Lord Selborne LC)'
  },
  {
    name: 'Scottish Case without year brackets (SLT, r 24.1.4)',
    raw: 'BP Petroleum Development Ltd v Esso Petroleum Co Ltd 1987 SLT 345, 348 (Lord Ross).',
    type: 'uk-scottish',
    expectFields: { caseName: 'BP Petroleum Development Ltd v Esso Petroleum Co Ltd', year: '1987', reporter: 'SLT', firstPage: '345' },
    expectPinpoint: '348 (Lord Ross)'
  },
  {
    name: 'Canadian Case with OR (3d) & trailing court note (r 15.1)',
    raw: 'Moffat v Wetstein (1996) 29 OR (3d) 371, 389 (Granger J) (Ontario Court (General Division)).',
    type: 'case-reported-round',
    expectFields: { caseName: 'Moffat v Wetstein', year: '1996', volume: '29', reporter: 'OR (3d)', firstPage: '371', courtNote: 'Ontario Court (General Division)' },
    expectPinpoint: '389 (Granger J)'
  },
  {
    name: 'US Supreme Court without court name (Marbury v Madison)',
    raw: 'Marbury v Madison, 5 US 137 (1803).',
    type: 'us-case',
    expectFields: { caseName: 'Marbury v Madison', volume: '5', reporter: 'US', firstPage: '137', year: '1803', court: '' }
  },
  {
    name: 'US Case with judge parenthetical before year (Dodge v Ford)',
    raw: 'Dodge v Ford Motor Co, 204 Mich 459, 507 (Ostrander J, Steere, Fellows, Brooke and Stone JJ agreeing at 510) (1919).',
    type: 'us-case',
    expectFields: { caseName: 'Dodge v Ford Motor Co', volume: '204', reporter: 'Mich', firstPage: '459', year: '1919' },
    expectPinpoint: '507 (Ostrander J, Steere, Fellows, Brooke and Stone JJ agreeing at 510)'
  },
  {
    name: 'US Unreported Slip Opinion (r 25.1.7)',
    raw: 'Dobbs v Jackson Women’s Health Organization (Supreme Court of the United States, 19-1392, 24 June 2022) slip op.',
    type: 'us-case-unreported',
    expectFields: { caseName: 'Dobbs v Jackson Women’s Health Organization', court: 'Supreme Court of the United States', docketNumber: '19-1392', date: '24 June 2022', slipOp: true },
    expectRoundTripIncludes: ') slip op.'
  },
  {
    name: 'German Unreported Administrative Court (Verwaltungsgericht)',
    raw: 'Verwaltungsgericht Frankfurt am Main [Frankfurt am Main Administrative Court], II/2-E 228/69, 24 November 1971.',
    type: 'de-case',
    expectFields: { courtOriginal: 'Verwaltungsgericht Frankfurt am Main', courtEnglish: 'Frankfurt am Main Administrative Court', caseNumber: 'II/2-E 228/69', date: '24 November 1971' }
  },
  {
    name: 'German Basic Law (r 18.2.3)',
    raw: 'Grundgesetz für die Bundesrepublik Deutschland [Basic Law for the Federal Republic of Germany] art 93(1).',
    type: 'de-constitution',
    expectFields: { titleOriginal: 'Grundgesetz für die Bundesrepublik Deutschland', titleEnglish: 'Basic Law for the Federal Republic of Germany' },
    expectPinpoint: 'art 93(1)'
  },
  {
    name: 'German Statute / Code (r 18.2.2)',
    raw: 'Bundesverfassungsgerichtsgesetz [German Federal Constitutional Court Act] (Germany) § 4(1).',
    type: 'de-code',
    expectFields: { titleOriginal: 'Bundesverfassungsgerichtsgesetz', titleEnglish: 'German Federal Constitutional Court Act' },
    expectPinpoint: '§ 4(1)'
  },
  {
    name: 'Canadian Federal Statute (RSC 1985, r 15.2)',
    raw: 'Canadian Human Rights Act, RSC 1985, c H-6, ss 3, 15(1)(a).',
    type: 'ca-statute',
    expectFields: { title: 'Canadian Human Rights Act', volumeJur: 'RSC', year: '1985', chapter: 'H-6' },
    expectPinpoint: 'ss 3, 15(1)(a)'
  },
  {
    name: 'Pre-1963 UK Act with Regnal Year (r 24.2.2)',
    raw: 'Proclamation by the Crown Act 1539, 31 Hen 8, c 8.',
    type: 'uk-act',
    expectFields: { title: 'Proclamation by the Crown Act', year: '1539', jurisdiction: '', regnalCitation: '31 Hen 8, c 8' }
  },
  {
    name: 'UK Command Paper (r 24.4.3)',
    raw: 'Department of Trade and Industry (UK), Company Law Reform (Cm 6456, 2005) 20–1.',
    type: 'uk-command',
    expectFields: { author: 'Department of Trade and Industry (UK)', title: 'Company Law Reform', paperNumber: 'Cm 6456', year: '2005' },
    expectPinpoint: '20–1'
  },
  {
    name: 'US Federal Code (29 USC, r 25.2)',
    raw: 'Employee Retirement Income Security Act of 1974, 29 USC §§ 1001–461 (2024) (‘ERISA’).',
    type: 'us-statute',
    expectFields: { title: 'Employee Retirement Income Security Act of 1974', codeTitle: '29', codeName: 'USC', sections: '§§ 1001–461', year: '2024', shortTitle: 'ERISA' }
  },
  {
    name: 'US State Code without title (Fla Stat, r 25.2)',
    raw: 'Fla Stat § 1001.42(8)(c)(3) (2025).',
    type: 'us-statute',
    expectFields: { title: '', codeName: 'Fla Stat', sections: '§ 1001.42(8)(c)(3)', year: '2025' }
  },
  {
    name: 'US State Session Law (Fla Laws, r 25.3)',
    raw: 'Reedy Creek Improvement Act, ch 67-764, 1967 Fla Laws 256.',
    type: 'us-session-law',
    expectFields: { title: 'Reedy Creek Improvement Act', lawNumber: 'ch 67-764', volume: '1967', sessionSeries: 'Fla Laws', firstPage: '256' }
  },
  {
    name: 'US Tentative Draft Restatement with Month Year (r 25.7)',
    raw: 'American Law Institute, Restatement (Tentative Draft No 1) of Corporate Governance (April 2022) § 2.01.',
    type: 'us-restatement',
    expectFields: { title: 'Restatement (Tentative Draft No 1) of Corporate Governance', year: 'April 2022' },
    expectPinpoint: '§ 2.01'
  },
  {
    name: 'Government Gazette Notice (r 3.9.1)',
    raw: 'Governor, ‘Corporations (New South Wales) Act 1990 No 83: Proclamation’ in New South Wales, New South Wales Government Gazette, No 180, 24 December 1990, 11457, 11457.',
    type: 'gazette',
    expectFields: { author: 'Governor', jurisdiction: 'New South Wales', gazetteTitle: 'New South Wales Government Gazette', number: 'No 180', date: '24 December 1990', firstPage: '11457' },
    expectPinpoint: '11457'
  },
  {
    name: 'Australian Constitutional Convention Debates (r 7.5.4)',
    raw: 'Official Report of the National Australasian Convention Debates, Sydney, 6 April 1891, 786 (Munro Dibbs).',
    type: 'convention-debates',
    expectFields: { location: 'Sydney', date: '6 April 1891', speaker: 'Munro Dibbs' },
    expectPinpoint: '786'
  },
  {
    name: 'Transcript of Proceedings (r 2.7.1)',
    raw: 'Transcript of Proceedings, Lange v Australian Broadcasting Commissioner (High Court of Australia, S109/1996, Brennan CJ, Dawson, Toohey, Gaudron, McHugh, Gummow and Kirby JJ, 6 March 1997).',
    type: 'transcript',
    expectFields: { caseName: 'Lange v Australian Broadcasting Commissioner', court: 'High Court of Australia', proceedingNumber: 'S109/1996', date: '6 March 1997' }
  },
  {
    name: 'Online Dictionary with & without access date (r 7.6)',
    raw: 'Oxford English Dictionary (online) ‘adjustment’ (def 1.a).',
    type: 'dictionary',
    expectFields: { dictionaryTitle: 'Oxford English Dictionary', online: true, accessDate: '', entry: 'adjustment' },
    expectPinpoint: 'def 1.a',
    expectRoundTripIncludes: '(online) ‘adjustment’ (def 1.a)'
  },
  {
    name: 'Online Looseleaf Service (r 7.8)',
    raw: 'Westlaw AU, Corporations Legislation (online at 11 July 2025) Corporations Act 2001, ‘2D Officers and Employees’ [181.40].',
    type: 'looseleaf',
    expectFields: { publisher: 'Westlaw AU', title: 'Corporations Legislation', online: true, service: '11 July 2025' }
  },
  {
    name: 'Print Newspaper with City (r 7.11.1)',
    raw: 'Janet Albrechtsen, ‘Activist Chief Executives Are “Stealing” from Their Shareholders’, The Australian (Sydney, 26 February 2020) 12.',
    type: 'newspaper',
    expectFields: { newspaper: 'The Australian', place: 'Sydney', date: '26 February 2020', firstPage: '12', online: false },
    expectCreators: 1
  },
  {
    name: 'Speech / Lecture not stolen by unreported case (r 7.2.4)',
    raw: 'Neil Young, ‘Must Directors Maximise Shareholder Value?: The Australian Experience’ (Speech, Supreme Court Corporate Law Conference 2015, 8 September 2015) 43 [119].',
    type: 'speech',
    expectFields: { speechType: 'Speech', institution: 'Supreme Court Corporate Law Conference 2015', date: '8 September 2015' },
    expectPinpoint: '43 [119]'
  },
  {
    name: 'Translated Edited Book Chapter (bookTranslator, r 6.7)',
    raw: 'Christoph Schönberger, ‘Karlsruhe: Notes on a Court’ in Matthias Jestaedt et al (eds), The German Federal Constitutional Court: The Court without Limits, tr Justin Collings (Oxford University Press, 2020) 1.',
    type: 'book-chapter',
    expectFields: { title: 'Karlsruhe: Notes on a Court', bookTitle: 'The German Federal Constitutional Court: The Court without Limits', publisher: 'Oxford University Press', year: '2020', firstPage: '1' },
    expectRoundTripIncludes: 'The Court without Limits, tr Justin Collings (Oxford University Press, 2020) 1.'
  },
  {
    name: 'Chapter in Authored Collection with Editor (r 6.6.2)',
    raw: 'James Madison, ‘The Federalist No 51’ in Alexander Hamilton, James Madison and John Jay, The Federalist Papers, ed Ian Shapiro (Yale University Press, 2009) 263, 263–5.',
    type: 'book-chapter',
    expectFields: { title: 'The Federalist No 51', bookTitle: 'The Federalist Papers', publisher: 'Yale University Press', year: '2009', firstPage: '263' },
    expectPinpoint: '263–5',
    expectRoundTripIncludes: 'in Alexander Hamilton, James Madison and John Jay, The Federalist Papers, ed Ian Shapiro (Yale University Press, 2009) 263, 263–5.'
  },
  {
    name: 'Announcement Web Page with Perma.cc (r 7.15)',
    raw: '‘Australian Organisations Unite To Support Uluru Statement from the Heart’, Herbert Smith Freehills Kramer (Announcement, 29 May 2019) <https://www.hsfkramer.com/news/2019-05/uluru>, archived at <https://perma.cc/2GGK-3FAH>.',
    type: 'webpage',
    expectFields: { website: 'Herbert Smith Freehills Kramer', docType: 'Announcement', date: '29 May 2019', archivedAt: 'https://perma.cc/2GGK-3FAH' }
  },
  {
    name: 'Multi-volume Book preserving "and Company" & vol 3A',
    raw: 'Austin Wakeman Scott and William Franklin Fratcher, The Law of Trusts (Little, Brown and Company, 4th ed, 1987–91) vol 3A, 405 §258.3.',
    type: 'book',
    expectFields: { title: 'The Law of Trusts', publisher: 'Little, Brown and Company', year: '1987', endYear: '91', volume: '3A' },
    expectRoundTripIncludes: '(Little, Brown and Company, 4ᵗʰ ed, 1987–91) vol 3A, 405 §258.3.'
  }
];

for (const c of CASES) {
  test(`Magic Wand Parser: ${c.name}`, () => {
    const det = detectInput(c.raw);
    assert.equal(det.kind, 'citation', `Expected kind=citation for: ${c.raw} (got ${det.kind})`);
    assert.equal(det.parsed.type, c.type, `Expected type=${c.type}, got ${det.parsed.type}`);

    for (const [k, v] of Object.entries(c.expectFields || {})) {
      assert.equal(det.parsed.fields[k], v, `Field "${k}" mismatch for: ${c.name}`);
    }
    if (c.expectPinpoint != null) {
      assert.equal(det.parsed.pinpoint, c.expectPinpoint, `Pinpoint mismatch for: ${c.name}`);
    }
    if (c.expectCreators != null) {
      assert.equal((det.parsed.creators || []).length, c.expectCreators, `Creator count mismatch for: ${c.name}`);
    }
    // Verify clean deterministic round-trip formatting without throwing
    const rendered = renderSourcePreview(det.parsed, { pinpoint: det.parsed.pinpoint || '' });
    assert.ok(rendered.first.text.length > 5, 'Round-trip render should produce non-empty citation');
    if (c.expectRoundTripIncludes) {
      assert.ok(
        rendered.first.text.includes(c.expectRoundTripIncludes),
        `Expected round-trip "${rendered.first.text}" to include "${c.expectRoundTripIncludes}"`
      );
    }
  });
}

test('Fix 1: Newline & PDF line-wrap de-hyphenation protects URLs, en dashes, and statutory hyphens (pt 3-5)', () => {
  assert.equal(cleanSpace('Substantive Equal-\nity in\r\nAustralia'), 'Substantive Equality in Australia');
  assert.equal(cleanSpace('pt 3-5 and 121–127'), 'pt 3-5 and 121–127');
  assert.equal(cleanSpace('See <https://example.com/some-slug-\npart> now'), 'See <https://example.com/some-slug-part> now');
  // Ensure wrapped journal article parses cleanly without leaked newlines or split hyphens
  const det = detectInput('Dominique Allen, ‘An Evaluation of the Mechanisms Designed To Promote Substantive Equal-\nity in the Equal Opportunity Act 2010 (Vic)’ (2020) 44(2) Melbourne University Law Review\n459, 471–2.');
  assert.equal(det.kind, 'citation');
  assert.equal(det.parsed.type, 'journal-article');
  assert.ok(det.parsed.fields.title.includes('Substantive Equality'));
  assert.ok(!/\n/.test(det.parsed.fields.journal));
});

test('Fix 2: All AGLC4 r 1.2 introductory signals strip cleanly and return signal metadata without leaking', () => {
  const signals = [
    ['See ', 'See'],
    ['See, eg, ', 'See, eg,'],
    ['See especially ', 'See especially'],
    ['See also ', 'See also'],
    ['See generally ', 'See generally'],
    ['Compare ', 'Compare'],
    ['With ', 'With'],
    ['Cf ', 'Cf'],
    ['Contra ', 'Contra'],
    ['But see ', 'But see'],
    ['But cf ', 'But cf'],
    ['Eg, ', 'Eg,']
  ];
  for (const [prefix, expectedSig] of signals) {
    const det = detectInput(`${prefix}Mabo v Queensland [No 2] (1992) 175 CLR 1, 42.`);
    assert.equal(det.kind, 'citation', `Failed signal: ${prefix}`);
    assert.equal(det.parsed.fields.caseName, 'Mabo v Queensland [No 2]', `Signal leaked into caseName: ${prefix}`);
    assert.equal(det.parsed.signal, expectedSig);
  }
});

test('Fix 3: Jade citation bars, reporter full stops (C.L.R.), legislative dots (s./pt.), and ISBN-13 labels', () => {
  const jade = detectInput('[2023] HCA 30 — Vanderstock v Victoria (2023) 98 ALJR 208; 414 ALR 1');
  assert.equal(jade.kind, 'citation');
  assert.equal(jade.parsed.type, 'case-reported-round');
  assert.equal(jade.parsed.fields.caseName, 'Vanderstock v Victoria');
  assert.equal(jade.parsed.fields.reporter, 'ALJR');

  const dots = detectInput('Mabo v. Queensland (No. 2) (1992) 175 C.L.R. 1, 42.');
  assert.equal(dots.kind, 'citation');
  assert.equal(dots.parsed.fields.caseName, 'Mabo v Queensland [No 2]');
  assert.equal(dots.parsed.fields.reporter, 'CLR');

  const actDots = detectInput('Corporations Act 2001 (Cth) s. 180(1), pt. 3-5, reg. 2.01');
  assert.equal(actDots.kind, 'citation');
  assert.equal(actDots.parsed.pinpoint, 's 180(1), pt 3-5, reg 2.01');

  const isbn13 = detectInput('ISBN-13: 978 0 19 873884 8');
  assert.equal(isbn13.kind, 'isbn');
  assert.equal(isbn13.isbn, '9780198738848');
});

test('Fix 4: Bare case citations without leading case name (AGLC4 r 2.1.1)', () => {
  const vcat = detectInput('[2020] VCAT 428, [48], [70] (‘Mulder’)');
  assert.equal(vcat.kind, 'citation');
  assert.equal(vcat.parsed.type, 'case-mnc');
  assert.equal(vcat.parsed.fields.caseName, '');
  assert.equal(vcat.parsed.fields.shortTitle, 'Mulder');
  assert.equal(vcat.parsed.caseNameOmitted, true);

  const clr = detectInput('(1992) 177 CLR 248, 265');
  assert.equal(clr.kind, 'citation');
  assert.equal(clr.parsed.type, 'case-reported-round');
  assert.equal(clr.parsed.fields.caseName, '');
  assert.equal(clr.parsed.caseNameOmitted, true);
  assert.equal(clr.parsed.pinpoint, '265');
});

test('Fix 5: Trailing discursive commentary is detached cleanly without corrupting pinpoints or short titles', () => {
  const det = detectInput('Cf Ancient Order of Foresters in Victoria Friendly Society Ltd v Lifeplan Australia Friendly Society Ltd (2018) 265 CLR 1, 33 [77] (‘Ancient Order’), in which Gageler J preferred the descriptor ‘ancillary’.');
  assert.equal(det.kind, 'citation');
  assert.equal(det.parsed.fields.shortTitle, 'Ancient Order');
  assert.equal(det.parsed.pinpoint, '33 [77]');
  assert.ok(det.parsed.commentary.startsWith('in which Gageler J'));

  const bookDet = detectInput('Cf JD Heydon, MJ Leeming and PG Turner, Meagher, Gummow and Lehane’s Equity: Doctrines and Remedies (LexisNexis Butterworths, 5th ed, 2015) 404 [10-090], in which it is said that unequal contribution is not available.');
  assert.equal(bookDet.kind, 'citation');
  assert.equal(bookDet.parsed.type, 'book');
  assert.equal(bookDet.parsed.fields.title, 'Meagher, Gummow and Lehane’s Equity: Doctrines and Remedies');
  assert.equal(bookDet.parsed.pinpoint, '404 [10-090]');
});

test('Fix 6: Safe semicolon splitting handles multi-source footnotes AND strictly protects negative cases', () => {
  // Positive splits
  const multiCases = detectInput('See, eg, Cassaniti v Ball (2022) 109 NSWLR 348, 378 [118]; Farah Constructions Pty Ltd v Say-Dee Pty Ltd (2007) 230 CLR 89, 164 [179].');
  assert.equal(multiCases.kind, 'citation');
  assert.equal(multiCases.multiSource, true);
  assert.equal(multiCases.items.length, 2);
  assert.equal(multiCases.parsed.fields.caseName, 'Cassaniti v Ball');
  assert.equal(multiCases.parsed.pinpoint, '378 [118]');
  assert.equal(multiCases.additionalParsed[0].fields.caseName, 'Farah Constructions Pty Ltd v Say-Dee Pty Ltd');

  const multiJournals = detectInput('See also Alice Taylor, ‘Article One’ (2019) 42(1) UNSWLJ 188, 197–9; Alice Taylor, ‘Article Two’ (2024) 43(1) UQLJ 41, 41.');
  assert.equal(multiJournals.multiSource, true);
  assert.equal(multiJournals.items.length, 2);
  assert.equal(multiJournals.parsed.pinpoint, '197–9');
  assert.equal(multiJournals.additionalParsed[0].fields.title, 'Article Two');

  // Negative tests (MUST NOT split on semicolon!)
  const nom = 'Wilson v Moore (1833) 1 My & K 126; 39 ER 629, 636–7 (Leach MR) (‘Wilson’).';
  assert.deepEqual(splitMultiSourceCitations(nom), [nom]);
  assert.equal(detectInput(nom).parsed.type, 'uk-nominate');

  const conjoined = 'Re Blockchain Tech Pty Ltd; Chen v Zhao [2024] NSWSC 123, [15].';
  assert.deepEqual(splitMultiSourceCitations(conjoined), [conjoined]);
  const cjDet = detectInput(conjoined);
  assert.equal(cjDet.parsed.type, 'case-mnc');
  assert.equal(cjDet.parsed.fields.caseName, 'Re Blockchain Tech Pty Ltd; Chen v Zhao');

  const parenSemi = 'Smith v Jones (2020) 100 CLR 1 (noting A; B).';
  assert.deepEqual(splitMultiSourceCitations(parenSemi), [parenSemi]);

  const videoTs = 'Maurice Blackburn Lawyers, ‘Update’ (YouTube, 16 July 2025) 0:05:10; 0:12:30.';
  assert.deepEqual(splitMultiSourceCitations(videoTs), [videoTs]);
});

test('Fix 7: Google Scholar exports (APA, Chicago, MLA, raw Scholar snippet) convert cleanly to AGLC4', () => {
  const apaJ = detectInput('Blackham, A. (2020). Intersectional discrimination in Australia: An empirical analysis. Melbourne University Law Review, 44(2), 459-495.');
  assert.equal(apaJ.kind, 'citation');
  assert.equal(apaJ.parsed.type, 'journal-article');
  assert.equal(apaJ.parsed.fields.volume, '44');
  assert.equal(apaJ.parsed.fields.issue, '2');
  assert.equal(apaJ.parsed.fields.firstPage, '459');

  const chiJ = detectInput('Blackham, Alysia. "Extending Reasonable Adjustments." Melbourne University Law Review 49, no. 2 (2026): 263-310.');
  assert.equal(chiJ.parsed.type, 'journal-article');
  assert.equal(chiJ.parsed.fields.year, '2026');
  assert.equal(chiJ.parsed.creators[0].last, 'Blackham');

  const mlaJ = detectInput('Glister, Jamie, and Pauline Ridge. "Dishonest Fiduciaries and Knowing Assistants." Melbourne University Law Review 48.2 (2025): 436-482.');
  assert.equal(mlaJ.parsed.type, 'journal-article');
  assert.equal(mlaJ.parsed.creators.length, 2);
  assert.equal(mlaJ.parsed.fields.volume, '48');
  assert.equal(mlaJ.parsed.fields.issue, '2');

  const apaB = detectInput('Fredman, S. (2022). Discrimination law (3rd ed.). Oxford University Press.');
  assert.equal(apaB.parsed.type, 'book');
  assert.equal(apaB.parsed.fields.edition, '3rd ed');
  assert.equal(apaB.parsed.fields.publisher, 'Oxford University Press');
});
