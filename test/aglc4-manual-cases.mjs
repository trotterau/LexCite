/** Official AGLC4 (4th ed) Chapter 2–26 Manual Audit Golden Cases (verbatim from AGLC4 PDF). */

export const MANUAL_AUDIT_CASES = [
  /* ===================== CH 2: CASES (DOMESTIC) ===================== */
  {
    chapter: 2, rule: '2.2.6', name: 'Reported case with court name parenthetical (r 2.2.6)',
    source: {
      type: 'case-reported-square',
      fields: { caseName: 'Brown v New Zealand Basing Ltd', year: '2018', volume: '1', reporter: 'NZLR', firstPage: '245', courtNote: 'Supreme Court of New Zealand' },
      creators: []
    },
    cite: { pinpoint: '263 [40]', judge: 'Young J for Young and Glazebrook JJ' },
    firstHtml: '<i>Brown v New Zealand Basing Ltd</i> [2018] 1 NZLR 245, 263 [40] (Young J for Young and Glazebrook JJ) (Supreme Court of New Zealand).',
    bibSection: 1
  },
  {
    chapter: 2, rule: '2.6.1', name: 'Administrative decision with MNC & tribunal members (r 2.6.1)',
    source: {
      type: 'case-admin',
      fields: { caseName: 'Application by AAPT Ltd [No 2]', year: '2009', squareYear: true, reporterOrCourt: 'ACompT', pageOrNumber: '6' },
      creators: []
    },
    cite: { pinpoint: '[6.1]–[6.5]', judge: 'Finkelstein J, Member Davey and Prof Round' },
    firstHtml: '<i>Application by AAPT Ltd [No 2]</i> [2009] ACompT 6, [6.1]\u2013[6.5] (Finkelstein J, Member Davey and Prof Round).',
    bibSection: 1
  },
  {
    chapter: 2, rule: '2.6.2', name: 'Domestic/commercial arbitral award with parties (r 2.6.2)',
    source: {
      type: 'case-arbitral',
      fields: { caseName: 'Sandline International Inc v Papua New Guinea', awardDescription: 'Award', forum: 'Sir Edward Somers, Sir Michael Kerr and Sir Daryl Dawson', date: '9 October 1998' },
      creators: []
    },
    cite: { pinpoint: '[10.2]' },
    firstHtml: '<i>Sandline International Inc v Papua New Guinea</i> (Award, Sir Edward Somers, Sir Michael Kerr and Sir Daryl Dawson, 9 October 1998) [10.2].',
    bibSection: 1
  },
  {
    chapter: 2, rule: '2.6.2', name: 'Arbitral award reported in ILM (r 2.6.2)',
    source: {
      type: 'case-arbitral',
      fields: { caseName: 'Beckman Instruments Inc v Overseas Private Investment Corporation', awardDescription: 'Award and Opinion', forum: 'American Arbitration Association Commercial Arbitration Tribunal', caseNumber: 'Case No 16 199 00209 87G', date: '20 February 1988', reportedIn: '(1988) 27 ILM 1260' },
      creators: []
    },
    cite: { pinpoint: '1263' },
    firstHtml: '<i>Beckman Instruments Inc v Overseas Private Investment Corporation</i> (Award and Opinion, American Arbitration Association Commercial Arbitration Tribunal, Case No 16 199 00209 87G, 20 February 1988) reported in (1988) 27 ILM 1260, 1263.',
    bibSection: 1
  },

  /* ===================== CH 3: LEGISLATION (DOMESTIC) ===================== */
  {
    chapter: 3, rule: '3.6', name: 'State Constitution cited as normal statute (r 3.6)',
    source: {
      type: 'act',
      fields: { title: 'Constitution Act', year: '1902', jurisdiction: 'NSW' },
      creators: []
    },
    cite: { pinpoint: 's 5' },
    firstHtml: '<i>Constitution Act 1902</i> (NSW) s 5.',
    bibSection: 2
  },
  {
    chapter: 3, rule: '3.9.4', name: 'Reported Practice Direction (r 3.9.4)',
    source: {
      type: 'practice-direction',
      fields: { court: 'Court of Appeal', number: 'Practice Direction (Criminal Proceedings', title: 'Consolidation)', reportCitation: '[2002] 1 WLR 2870' },
      creators: []
    },
    cite: { pinpoint: '2874 [I.4.1]' },
    firstHtml: 'Court of Appeal, <i>Practice Direction (Criminal Proceedings: Consolidation)</i> [2002] 1 WLR 2870, 2874 [I.4.1].',
    bibSection: 4
  },

  /* ===================== CH 4: GENERAL SECONDARY RULES ===================== */
  {
    chapter: 4, rule: '4.1.1/4.1.5', name: 'Strip The Hon & AC while PRESERVING Justice & initials (rr 4.1.1, 4.1.5)',
    source: {
      type: 'journal-article',
      fields: { title: 'Directors\u2019 Duties and a Company\u2019s Creditors', year: '2014', volume: '38', issue: '2', journal: 'Melbourne University Law Review', firstPage: '795' },
      creators: [{ role: 'author', first: 'The Hon Justice K. M.', last: 'Hayne AC' }]
    },
    cite: {},
    firstHtml: 'Justice KM Hayne, \u2018Directors\u2019 Duties and a Company\u2019s Creditors\u2019 (2014) 38(2) <i>Melbourne University Law Review</i> 795.',
    bibSection: 0
  },
  {
    chapter: 4, rule: '4.1.1', name: 'Preserve Sir / Dame / Lord / Baroness peerage titles (r 4.1.1)',
    source: {
      type: 'book',
      fields: { title: 'Jesting Pilate', publisher: 'Law Book Co', year: '1965' },
      creators: [{ role: 'author', first: 'Sir Owen', last: 'Dixon' }]
    },
    cite: { pinpoint: '247' },
    firstHtml: 'Sir Owen Dixon, <i>Jesting Pilate</i> (Law Book, 1965) 247.',
    bibSection: 0
  },
  {
    chapter: 4, rule: '4.1.3', name: 'Edited book preserves (ed) in subsequent reference (r 4.1.3)',
    source: {
      type: 'book-edited',
      fields: { title: 'New Perspectives in the Roman Law of Property: Essays for Barry Nicholas', publisher: 'Clarendon Press', year: '1989' },
      creators: [{ role: 'editor', first: 'Peter', last: 'Birks' }]
    },
    cite: {},
    firstHtml: 'Peter Birks (ed), <i>New Perspectives in the Roman Law of Property: Essays for Barry Nicholas</i> (Clarendon Press, 1989).',
    subsequentHtml: 'Birks (ed) (n 1).',
    bibSection: 0
  },
  {
    chapter: 4, rule: '4.5', name: 'Archived permalink on online newspaper (rr 4.5, 7.11.2)',
    source: {
      type: 'newspaper',
      fields: {
        title: 'Trolling Legislation Needs To Be Simplified, Says Law Commission',
        newspaper: 'The Guardian', online: true, date: '13 July 2016',
        url: 'https://www.theguardian.com/technology/2016/jul/13/trolling',
        archivedAt: 'https://perma.cc/SQ5P-BDRW'
      },
      creators: [{ role: 'author', first: 'Owen', last: 'Bowcott' }]
    },
    cite: {},
    firstHtml: 'Owen Bowcott, \u2018Trolling Legislation Needs To Be Simplified, Says Law Commission\u2019, <i>The Guardian</i> (online, 13 July 2016) &lt;https://www.theguardian.com/technology/2016/jul/13/trolling&gt;, archived at &lt;https://perma.cc/SQ5P-BDRW&gt;.',
    bibHtml: 'Bowcott, Owen, \u2018Trolling Legislation Needs To Be Simplified, Says Law Commission\u2019, <i>The Guardian</i> (online, 13 July 2016)',
    bibSection: 4
  },

  /* ===================== CH 5: JOURNALS ===================== */
  {
    chapter: 5, rule: '5.4', name: 'Journal with non-numeric month/season issue has space before (Issue) (r 5.4)',
    source: {
      type: 'journal-article',
      fields: { title: 'Statutory Interpretation', year: '2017', volume: '133', issue: 'January', journal: 'Law Quarterly Review', firstPage: '73' },
      creators: [{ role: 'author', first: 'Jane', last: 'Doe' }]
    },
    cite: {},
    firstHtml: 'Jane Doe, \u2018Statutory Interpretation\u2019 (2017) 133 (January) <i>Law Quarterly Review</i> 73.',
    bibSection: 0
  },
  {
    chapter: 5, rule: '5.4', name: 'Journal with multi-issue range converts hyphen to en-dash (r 5.4)',
    source: {
      type: 'journal-article',
      fields: { title: 'Public Law Reform', year: '2010', volume: '21', issue: '2-3', journal: 'Public Law Review', firstPage: '100' },
      creators: [{ role: 'author', first: 'Alex', last: 'Tan' }]
    },
    cite: {},
    firstHtml: 'Alex Tan, \u2018Public Law Reform\u2019 (2010) 21(2\u20133) <i>Public Law Review</i> 100.',
    bibSection: 0
  },
  {
    chapter: 5, rule: '5.9', name: 'Journal symposium cited as a whole (r 5.9)',
    source: {
      type: 'journal-symposium',
      fields: { title: 'Contemporary Human Rights in Australia', year: '2002', volume: '26', issue: '2', journal: 'Melbourne University Law Review', firstPage: '251' },
      creators: []
    },
    cite: {},
    firstHtml: 'Symposium, \u2018Contemporary Human Rights in Australia\u2019 (2002) 26(2) <i>Melbourne University Law Review</i> 251.',
    bibSection: 0
  },

  /* ===================== CH 6: BOOKS ===================== */
  {
    chapter: 6, rule: '6.3.3', name: 'Book with numbered revised edition superscript (r 6.3.3)',
    source: {
      type: 'book',
      fields: { title: 'Equity and Trusts', edition: '3 rev ed', publisher: 'LexisNexis', year: '2019' },
      creators: [{ role: 'author', first: 'John', last: 'Smith' }]
    },
    cite: { pinpoint: '12' },
    firstHtml: 'John Smith, <i>Equity and Trusts</i> (LexisNexis, 3<sup>rd</sup> rev ed, 2019) 12.',
    bibSection: 0
  },
  {
    chapter: 6, rule: '6.8', name: 'Forthcoming book (r 6.8)',
    source: {
      type: 'book',
      fields: { title: 'Dear Quentin: Letters of a Governor-General', publisher: 'Miegunyah Press', year: 'forthcoming' },
      creators: [{ role: 'author', first: 'Quentin', last: 'Bryce' }]
    },
    cite: {},
    firstHtml: 'Quentin Bryce, <i>Dear Quentin: Letters of a Governor-General</i> (Miegunyah Press, forthcoming).',
    bibSection: 0
  },
  {
    chapter: 6, rule: '6.9', name: 'Audiobook with timestamp pinpoint (r 6.9)',
    source: {
      type: 'audiobook',
      fields: { title: '1984', publisher: 'Blackstone Audio', year: '2007' },
      creators: [{ role: 'author', first: 'George', last: 'Orwell' }]
    },
    cite: { pinpoint: '11:15:05' },
    firstHtml: 'George Orwell, <i>1984</i> (Audiobook, Blackstone Audio, 2007) 11:15:05.',
    bibSection: 0
  },

  /* ===================== CH 7: OTHER SECONDARY SOURCES ===================== */
  {
    chapter: 7, rule: '7.5.2', name: 'Written submission to parliamentary committee (r 7.5.2)',
    source: {
      type: 'submission-inquiry',
      fields: { submissionNumber: '119', body: 'Senate Standing Committees on Economics, Parliament of Australia', inquiryName: 'The Performance of the Australian Securities and Investments Commission', date: '21 October 2013' },
      creators: [{ role: 'author', last: 'Australian Institute of Company Directors', single: true }]
    },
    cite: { pinpoint: '2' },
    firstHtml: 'Australian Institute of Company Directors, Submission No 119 to Senate Standing Committees on Economics, Parliament of Australia, <i>The Performance of the Australian Securities and Investments Commission</i> (21 October 2013) 2.',
    bibSection: 4
  },
  {
    chapter: 7, rule: '7.5.4', name: 'Australian Constitutional Convention Debates (r 7.5.4)',
    source: {
      type: 'convention-debates',
      fields: { title: 'Official Record of the Debates of the Australasian Federal Convention', location: 'Melbourne', date: '8 February 1898', speaker: 'Isaac Isaacs' },
      creators: []
    },
    cite: { pinpoint: '667' },
    firstHtml: '<i>Official Record of the Debates of the Australasian Federal Convention</i>, Melbourne, 8 February 1898, 667 (Isaac Isaacs).',
    bibSection: 4
  },
  {
    chapter: 7, rule: '7.8/1.13', name: 'Looseleaf service belongs in Bibliography Section A (rr 7.8, 1.13)',
    source: {
      type: 'looseleaf',
      fields: { publisher: 'Thomson Reuters', title: 'Federal Court Practice', online: false, service: 'Service 142' },
      creators: []
    },
    cite: { pinpoint: '[12.140]' },
    firstHtml: 'Thomson Reuters, <i>Federal Court Practice</i> (at Service 142) [12.140].',
    bibSection: 0
  },
  {
    chapter: 7, rule: '7.9', name: 'Intellectual Property material (Patent Application, r 7.9)',
    source: {
      type: 'ip-material',
      fields: { jurisdictionCode: 'AU', ipType: 'Patent', additionalInfo: 'Application', idNumber: '2001245761', filedVerb: 'filed on', filedDate: '16 March 2001', statusChange: 'Granted on 8 March 2007' },
      creators: []
    },
    cite: {},
    firstHtml: '<i>AU Patent Application No 2001245761</i>, filed on 16 March 2001 (Granted on 8 March 2007).',
    bibSection: 4
  },
  {
    chapter: 7, rule: '7.10', name: 'Corporate Constitutive Document (r 7.10)',
    source: {
      type: 'constitutive-doc',
      fields: { docType: 'Constitution', companyName: 'ASX', asAtDate: '5 October 2012' },
      creators: []
    },
    cite: { pinpoint: 'cl 1.1' },
    firstHtml: '<i>Constitution</i>, ASX (at 5 October 2012) cl 1.1.',
    bibSection: 4
  },
  {
    chapter: 7, rule: '7.11.3', name: 'Periodical / Magazine (r 7.11.3)',
    source: {
      type: 'magazine',
      fields: { title: 'The History Test', dateOrSeason: '27 March 2017', publication: 'The New Yorker' },
      creators: [{ role: 'author', first: 'Jill', last: 'Lepore' }]
    },
    cite: { pinpoint: '66' },
    firstHtml: 'Jill Lepore, \u2018The History Test\u2019 (27 March 2017) <i>The New Yorker</i> 66.',
    bibSection: 0
  },
  {
    chapter: 7, rule: '7.14.2', name: 'Film with timestamp range (r 7.14.2)',
    source: {
      type: 'film',
      fields: { title: 'The Dark Knight', studio: 'Warner Brothers Pictures', year: '2008' },
      creators: []
    },
    cite: { pinpoint: '0:54:58–0:55:11' },
    firstHtml: '<i>The Dark Knight</i> (Warner Brothers Pictures, 2008) 0:54:58\u20130:55:11.',
    bibSection: 4
  },
  {
    chapter: 7, rule: '7.14.3', name: 'Television episode with URL (r 7.14.3)',
    source: {
      type: 'tv-series',
      fields: { episodeTitle: 'The Paradise Papers', seriesTitle: 'Four Corners', studio: 'Australian Broadcasting Corporation', year: '2017', url: 'http://www.abc.net.au/4corners/the-paradise-papers/9124930' },
      creators: []
    },
    cite: { pinpoint: '0:40:00–0:45:00' },
    firstHtml: '\u2018The Paradise Papers\u2019, <i>Four Corners</i> (Australian Broadcasting Corporation, 2017) 0:40:00\u20130:45:00 &lt;http://www.abc.net.au/4corners/the-paradise-papers/9124930&gt;.',
    bibSection: 4
  },
  {
    chapter: 7, rule: '7.14.4', name: 'Podcast episode (r 7.14.4)',
    source: {
      type: 'podcast',
      fields: { episodeTitle: 'What Could Tomorrow Look Like?', seriesTitle: 'The Lawyers Weekly Show', producer: 'Lawyers Weekly', date: '2 February 2018' },
      creators: []
    },
    cite: { pinpoint: '00:06:20' },
    firstHtml: '\u2018What Could Tomorrow Look Like?\u2019, <i>The Lawyers Weekly Show</i> (Lawyers Weekly, 2 February 2018) 00:06:20.',
    bibSection: 4
  },
  {
    chapter: 7, rule: '7.16', name: 'Social Media post with real name & archived permalink (r 7.16)',
    source: {
      type: 'social-media',
      fields: {
        username: '@s_m_stephenson', authorName: 'Scott Stephenson', platform: 'Twitter',
        date: '17 July 2017', time: '9:37pm AEST',
        url: 'https://twitter.com/s_m_stephenson/status/887169425551441921',
        archivedAt: 'https://perma.cc/7A63-G2RT'
      },
      creators: []
    },
    cite: {},
    firstHtml: '@s_m_stephenson (Scott Stephenson) (Twitter, 17 July 2017, 9:37pm AEST) &lt;https://twitter.com/s_m_stephenson/status/887169425551441921&gt;, archived at &lt;https://perma.cc/7A63-G2RT&gt;.',
    bibSection: 4
  },

  /* ===================== CH 8: TREATIES ===================== */
  {
    chapter: 8, rule: '8.3.2', name: 'Bilateral treaty signed & entered into force same day (r 8.3.2)',
    source: {
      type: 'treaty',
      fields: {
        title: 'Agreement Relating to Co-operation on Antitrust Matters',
        parties: 'Australia\u2013United States of America',
        treatySeries: '1369 UNTS 43',
        signedAndInForce: '29 June 1982'
      },
      creators: []
    },
    cite: {},
    firstHtml: '<i>Agreement Relating to Co-operation on Antitrust Matters</i>, Australia\u2013United States of America, 1369 UNTS 43 (signed and entered into force 29 June 1982).',
    bibSection: 3
  },
  {
    chapter: 8, rule: '8.3.3', name: 'Treaty not yet in force (r 8.3.3)',
    source: {
      type: 'treaty',
      fields: {
        title: 'Multilateral Convention to Implement Tax Treaty Related Measures to Prevent Base Erosion and Profit Shifting',
        dateOpened: '31 December 2016', treatySeries: '[2017] ATNIF 23', dateInForce: 'not yet in force'
      },
      creators: []
    },
    cite: {},
    firstHtml: '<i>Multilateral Convention to Implement Tax Treaty Related Measures to Prevent Base Erosion and Profit Shifting</i>, opened for signature 31 December 2016, [2017] ATNIF 23 (not yet in force).',
    bibSection: 3
  },
  {
    chapter: 8, rule: '8.6', name: 'Memorandum of Understanding (MOU in title -> omits tag & adds comma before pinpoint, r 8.6)',
    source: {
      type: 'mou',
      fields: {
        title: 'Memorandum of Understanding between the Government of the United States of America and the Government of the Republic of Cuba',
        dateSigned: '16 February 2016'
      },
      creators: []
    },
    cite: { pinpoint: 's 2' },
    firstHtml: '<i>Memorandum of Understanding between the Government of the United States of America and the Government of the Republic of Cuba</i>, signed 16 February 2016, s 2.',
    bibSection: 3
  },

  /* ===================== CH 9: UNITED NATIONS ===================== */
  {
    chapter: 9, rule: '9.1', name: 'Charter of the United Nations (r 9.1)',
    source: { type: 'un-charter', fields: { title: 'Charter of the United Nations' }, creators: [] },
    cite: { pinpoint: 'art 51' },
    firstHtml: '<i>Charter of the United Nations</i> art 51.',
    bibSection: 3
  },
  {
    chapter: 9, rule: '9.5', name: 'UN Security Council Resolution with subsequent UN Doc ref (r 9.5)',
    source: {
      type: 'un-document',
      fields: { resolutionNumber: 'SC Res 1325', officialRecords: 'UN SCOR, 4213th mtg', docSeries: 'UN Doc', docNumber: 'S/RES/1325', date: '31 October 2000', shortTitle: 'Resolution 1325' },
      creators: []
    },
    cite: {},
    firstHtml: 'SC Res 1325, UN SCOR, 4213<sup>th</sup> mtg, UN Doc S/RES/1325 (31 October 2000) (\u2018<i>Resolution 1325</i>\u2019).',
    subsequentHtml: '<i>Resolution 1325</i>, UN Doc S/RES/1325 (n 1).',
    bibSection: 4
  },
  {
    chapter: 9, rule: '9.3.1', name: 'UN Human Rights Committee decision + subsequent UN Doc ref (r 9.3.1)',
    source: {
      type: 'un-committee-decision',
      fields: { committee: 'Human Rights Committee', title: 'Views: Communication No 1011/2001', session: '81st sess', docNumber: 'CCPR/C/81/D/1011/2001', date: '26 August 2004', shortTitle: 'Madafferi v Australia' },
      creators: []
    },
    cite: { pinpoint: '21 [9.8]' },
    firstHtml: 'Human Rights Committee, <i>Views: Communication No 1011/2001</i>, 81<sup>st</sup> sess, UN Doc CCPR/C/81/D/1011/2001 (26 August 2004) 21 [9.8] (\u2018<i>Madafferi v Australia</i>\u2019).',
    subsequentHtml: '<i>Madafferi v Australia</i>, UN Doc CCPR/C/81/D/1011/2001 (n 1) 21 [9.8].',
    bibSection: 1
  },
  {
    chapter: 9, rule: '9.3.2', name: 'Communication to UN Treaty Committee (r 9.3.2)',
    source: {
      type: 'un-communication',
      fields: { title: 'Individual Communication under the Optional Protocol to the International Covenant on Civil and Political Rights \u2014 Original Communication', docType: 'Communication', committee: 'Human Rights Committee', caseName: 'Nystrom v Australia', date: '4 April 2007' },
      creators: [{ role: 'author', last: 'Human Rights Law Resource Centre', single: true }]
    },
    cite: { pinpoint: '[77]–[103]' },
    firstHtml: 'Human Rights Law Resource Centre, \u2018Individual Communication under the Optional Protocol to the International Covenant on Civil and Political Rights \u2014 Original Communication\u2019, Communication to the Human Rights Committee in <i>Nystrom v Australia</i>, 4 April 2007, [77]\u2013[103].',
    bibSection: 4
  },
  {
    chapter: 9, rule: '9.4', name: 'United Nations Yearbook (r 9.4)',
    source: {
      type: 'un-yearbook',
      fields: { title: 'Legal Aspects of International Political Relations', year: '1988', volume: '42', byYear: false, yearbookTitle: 'Yearbook of the United Nations', firstPage: '796' },
      creators: []
    },
    cite: { pinpoint: '801' },
    firstHtml: '\u2018Legal Aspects of International Political Relations\u2019 (1988) 42 <i>Yearbook of the United Nations</i> 796, 801.',
    subsequentHtml: '\u2018Legal Aspects of International Political Relations\u2019 (n 1) 801.',
    bibSection: 0
  },

  /* ===================== CH 10: ICJ & PCIJ ===================== */
  {
    chapter: 10, rule: '10.1', name: 'ICJ Rules of Court (r 10.1)',
    source: {
      type: 'icj-statute',
      fields: { court: 'International Court of Justice', title: 'Rules of Court', adoptedDate: '14 April 1978' },
      creators: []
    },
    cite: { pinpoint: 'pt 1' },
    firstHtml: 'International Court of Justice, <i>Rules of Court</i> (adopted 14 April 1978) pt 1.',
    bibSection: 3
  },
  {
    chapter: 10, rule: '10.3', name: 'Reported ICJ Pleadings (r 10.3)',
    source: {
      type: 'icj-pleadings',
      fields: { docTitle: 'Written Statement of the Government of the Kingdom of Denmark', caseName: 'Certain Expenses of the United Nations (Advisory Opinion)', year: '1962', series: 'ICJ Pleadings', firstPage: '137' },
      creators: []
    },
    cite: {},
    firstHtml: '\u2018Written Statement of the Government of the Kingdom of Denmark\u2019, <i>Certain Expenses of the United Nations (Advisory Opinion)</i> [1962] ICJ Pleadings 137.',
    bibSection: 4
  },
  {
    chapter: 10, rule: '10.4.1', name: 'Unreported ICJ decision (r 10.4.1)',
    source: {
      type: 'icj-unreported',
      fields: { caseName: 'Certain Questions of Mutual Assistance in Criminal Matters (Djibouti v France) (Judgment)', generalListNo: '136', date: '4 June 2008' },
      creators: []
    },
    cite: {},
    firstHtml: '<i>Certain Questions of Mutual Assistance in Criminal Matters (Djibouti v France) (Judgment)</i> (International Court of Justice, General List No 136, 4 June 2008).',
    bibSection: 1
  },

  /* ===================== CH 11: INTERNATIONAL ARBITRAL ===================== */
  {
    chapter: 11, rule: '11.1.1', name: 'Reported state–state arbitral decision (r 11.1.1)',
    source: {
      type: 'intl-arbitral-reported',
      fields: { caseName: 'Responsibility for the Deaths of Letelier and Moffitt (United States of America v Chile) (Decision)', year: '1992', volume: '25', reporter: 'RIAA', firstPage: '1' },
      creators: []
    },
    cite: { pinpoint: '12–13', judge: 'Prof Orrego Vicuña' },
    firstHtml: '<i>Responsibility for the Deaths of Letelier and Moffitt (United States of America v Chile) (Decision)</i> (1992) 25 RIAA 1, 12\u201313 (Prof Orrego Vicu\u00f1a).',
    bibSection: 1
  },
  {
    chapter: 11, rule: '11.1.2', name: 'Unreported ITLOS decision (r 11.1.2)',
    source: {
      type: 'intl-arbitral-unreported',
      fields: { caseName: 'Hoshinmaru (Japan v Russia) (Judgment)', tribunal: 'International Tribunal for the Law of the Sea', caseNumber: 'Case No 14', date: '6 August 2007' },
      creators: []
    },
    cite: { pinpoint: '[1]' },
    firstHtml: '<i>Hoshinmaru (Japan v Russia) (Judgment)</i> (International Tribunal for the Law of the Sea, Case No 14, 6 August 2007) [1].',
    bibSection: 1
  },

  /* ===================== CH 12: INTERNATIONAL CRIMINAL TRIBUNALS ===================== */
  {
    chapter: 12, rule: '12.1.2', name: 'International criminal tribunal Internal Rules (r 12.1.2)',
    source: {
      type: 'icc-rules',
      fields: { tribunal: 'Extraordinary Chambers in the Courts of Cambodia', title: 'Internal Rules', adoptedDate: '16 January 2015' },
      creators: []
    },
    cite: { pinpoint: 'r 6' },
    firstHtml: 'Extraordinary Chambers in the Courts of Cambodia, <i>Internal Rules</i> (adopted 16 January 2015) r 6.',
    bibSection: 4
  },
  {
    chapter: 12, rule: '12.2', name: 'ICTY unreported judgment (r 12.2)',
    source: {
      type: 'icc-case',
      fields: { caseName: 'Prosecutor v Erdemović (Judgement)', tribunal: 'International Criminal Tribunal for the Former Yugoslavia', chamber: 'Appeals Chamber', caseNumber: 'Case No IT-96-22-A', date: '7 October 1997' },
      creators: []
    },
    cite: { pinpoint: '[6]', judge: 'Judge Stephen' },
    firstHtml: '<i>Prosecutor v Erdemovi\u0107 (Judgement)</i> (International Criminal Tribunal for the Former Yugoslavia, Appeals Chamber, Case No IT-96-22-A, 7 October 1997) [6] (Judge Stephen).',
    bibSection: 1
  },
  {
    chapter: 12, rule: '12.3', name: 'Reported ICTY judgment with tribunal & chamber (r 12.3)',
    source: {
      type: 'icc-case-reported',
      fields: { caseName: 'Prosecutor v Blaškič (Objection to the Issue of Subpoenae Duces Tecum)', year: '1997', volume: '110', reporter: 'ILR', firstPage: '608', tribunal: 'International Criminal Tribunal for the Former Yugoslavia, Appeals Chamber' },
      creators: []
    },
    cite: { pinpoint: '693 [15]' },
    firstHtml: '<i>Prosecutor v Bla\u0161ki\u010d (Objection to the Issue of Subpoenae Duces Tecum)</i> (1997) 110 ILR 608, 693 [15] (International Criminal Tribunal for the Former Yugoslavia, Appeals Chamber).',
    bibSection: 1
  },

  /* ===================== CH 13: WTO & GATT ===================== */
  {
    chapter: 13, rule: '13.1.2/13.4', name: 'WTO official document + subsequent WTO Doc ref (rr 13.1.2, 13.4)',
    source: {
      type: 'wto-doc',
      fields: { title: 'Doha Work Programme', docSeries: 'WTO Doc', docNumber: 'WT/MIN(05)/DEC', date: '22 December 2005', adoptedDate: '18 December 2005', description: 'Ministerial Declaration', shortTitle: 'Doha Declaration' },
      creators: []
    },
    cite: { pinpoint: 'para 50(1)' },
    firstHtml: '<i>Doha Work Programme</i>, WTO Doc WT/MIN(05)/DEC (22 December 2005, adopted 18 December 2005) (Ministerial Declaration) para 50(1) (\u2018<i>Doha Declaration</i>\u2019).',
    subsequentHtml: '<i>Doha Declaration</i>, WTO Doc WT/MIN(05)/DEC (n 1) para 50(1).',
    bibSection: 4
  },
  {
    chapter: 13, rule: '13.1.3/13.4', name: 'WTO Appellate Body Report + subsequent reporting-body ref (rr 13.1.3, 13.4)',
    source: {
      type: 'wto-panel',
      fields: { reportingBody: 'Appellate Body Report', caseName: 'United States \u2014 Continued Existence and Application of Zeroing Methodology', docSeries: 'WTO Doc', docNumber: 'WT/DS350/AB/R', date: '4 February 2009', shortTitle: 'US \u2014 Continued Zeroing' },
      creators: []
    },
    cite: { pinpoint: '[171]' },
    firstHtml: 'Appellate Body Report, <i>United States \u2014 Continued Existence and Application of Zeroing Methodology</i>, WTO Doc WT/DS350/AB/R (4 February 2009) [171] (\u2018<i>US \u2014 Continued Zeroing</i>\u2019).',
    subsequentHtml: 'Appellate Body Report, <i>US \u2014 Continued Zeroing</i>, WTO Doc WT/DS350/AB/R (n 1) [171].',
    bibSection: 1
  },
  {
    chapter: 13, rule: '13.2.2', name: 'GATT Panel Report with GATT BISD + comma before pinpoint (r 13.2.2)',
    source: {
      type: 'wto-panel',
      fields: { reportingBody: 'GATT Panel Report', caseName: 'United States \u2014 Taxes on Petroleum and Certain Imported Substances', docSeries: 'GATT Doc', docNumber: 'L/6175', date: '5 June 1987', adoptionStatus: 'adopted 17 June 1987', reportCite: 'GATT BISD 34S/136' },
      creators: []
    },
    cite: { pinpoint: '[4.1.1]–[4.1.4]' },
    firstHtml: 'GATT Panel Report, <i>United States \u2014 Taxes on Petroleum and Certain Imported Substances</i>, GATT Doc L/6175 (5 June 1987, adopted 17 June 1987) GATT BISD 34S/136, [4.1.1]\u2013[4.1.4].',
    bibSection: 1
  },

  /* ===================== CH 14: SUPRANATIONAL ===================== */
  {
    chapter: 14, rule: '14.2.1', name: 'EU Directive in Official Journal (r 14.2.1)',
    source: {
      type: 'eu-oj',
      fields: { title: 'Parliament and Council Directive EU/2015/1535 of 9 September 2015 Laying Down a Procedure for the Provision of Information in the Field of Technical Regulations and of Rules on Information Society Services (Codification)', year: '2015', ojSeries: 'OJ L 241/1' },
      creators: []
    },
    cite: { pinpoint: 'art 3(2)' },
    firstHtml: '<i>Parliament and Council Directive EU/2015/1535 of 9 September 2015 Laying Down a Procedure for the Provision of Information in the Field of Technical Regulations and of Rules on Information Society Services (Codification)</i> [2015] OJ L 241/1, art 3(2).',
    bibSection: 2
  },
  {
    chapter: 14, rule: '14.2.3', name: 'EU Court reported in ECR (r 14.2.3)',
    source: {
      type: 'eu-court',
      fields: { caseName: 'Grad v Finanzamt Traunstein', caseNumber: 'C-9/70', reported: true, year: '1970', volume: '2', reporter: 'ECR', firstPage: '825' },
      creators: []
    },
    cite: { pinpoint: '833' },
    firstHtml: '<i>Grad v Finanzamt Traunstein</i> (C-9/70) [1970] 2 ECR 825, 833.',
    bibSection: 1
  },
  {
    chapter: 14, rule: '14.2.3', name: 'CJEU unreported with ECLI (r 14.2.3)',
    source: {
      type: 'eu-court',
      fields: { caseName: 'Huawei Technologies Co Ltd v ZTE Corporation', caseNumber: 'C-170/13', reported: false, court: 'Court of Justice of the European Union', ecli: 'ECLI:EU:C:2015:477', date: '16 July 2015' },
      creators: []
    },
    cite: { pinpoint: '[9]' },
    firstHtml: '<i>Huawei Technologies Co Ltd v ZTE Corporation</i> (Court of Justice of the European Union, C-170/13, ECLI:EU:C:2015:477, 16 July 2015) [9].',
    bibSection: 1
  },
  {
    chapter: 14, rule: '14.3.2', name: 'ECtHR post-1996 decision (r 14.3.2)',
    source: {
      type: 'echr-case',
      fields: { caseName: 'Boujlifa v France', mode: 'post1996', year: '1997', volume: 'VI', reporter: 'Eur Court HR', firstPage: '2250' },
      creators: []
    },
    cite: { pinpoint: '2264' },
    firstHtml: '<i>Boujlifa v France</i> [1997] VI Eur Court HR 2250, 2264.',
    bibSection: 1
  },
  {
    chapter: 14, rule: '14.3.2', name: 'ECtHR pre-1996 Series A decision (r 14.3.2)',
    source: {
      type: 'echr-case',
      fields: { caseName: 'Wemhoff v Federal Republic of Germany', mode: 'serA', year: '1968', volume: '7', reporter: 'Eur Court HR (ser A)', firstPage: '23' },
      creators: []
    },
    cite: {},
    firstHtml: '<i>Wemhoff v Federal Republic of Germany</i> (1968) 7 Eur Court HR (ser A) 23.',
    bibSection: 1
  },
  {
    chapter: 14, rule: '14.3.2', name: 'ECtHR unreported Grand Chamber decision (r 14.3.2)',
    source: {
      type: 'echr-case',
      fields: { caseName: 'S v United Kingdom', mode: 'unreported', chamber: 'Grand Chamber', applicationNo: 'Application Nos 30562/04 and 30566/04', date: '4 December 2008' },
      creators: []
    },
    cite: { pinpoint: '[125]' },
    firstHtml: '<i>S v United Kingdom</i> (European Court of Human Rights, Grand Chamber, Application Nos 30562/04 and 30566/04, 4 December 2008) [125].',
    bibSection: 1
  },
  {
    chapter: 14, rule: '14.3.3', name: 'European Commission of Human Rights (r 14.3.3)',
    source: {
      type: 'echr-commission',
      fields: { caseName: 'Klass v Federal Republic of Germany', year: '1978', volume: '1', firstPage: '20' },
      creators: []
    },
    cite: { pinpoint: '29' },
    firstHtml: '<i>Klass v Federal Republic of Germany</i> (1978) 1 Eur Comm HR 20, 29.',
    bibSection: 1
  },
  {
    chapter: 14, rule: '14.4.1', name: 'Inter-American Court of Human Rights (r 14.4.1)',
    source: {
      type: 'supranational-case',
      fields: { caseName: 'Gonzales Lluy v Ecuador (Judgment)', court: 'Inter-American Court of Human Rights', caseNumber: 'Series C No 298', date: '1 September 2015' },
      creators: []
    },
    cite: { pinpoint: '[32]' },
    firstHtml: '<i>Gonzales Lluy v Ecuador (Judgment)</i> (Inter-American Court of Human Rights, Series C No 298, 1 September 2015) [32].',
    bibSection: 1
  },
  {
    chapter: 14, rule: '14.4.3', name: 'Supranational Rules of Procedure (r 14.4.3)',
    source: {
      type: 'supranational-doc',
      fields: { kind: 'rules', organisation: 'African Court on Human and Peoples\u2019 Rights', title: 'Rules of Court', date: '2 June 2010' },
      creators: []
    },
    cite: { pinpoint: 'r 3(1)' },
    firstHtml: 'African Court on Human and Peoples\u2019 Rights, <i>Rules of Court</i> (adopted 2 June 2010) r 3(1).',
    bibSection: 4
  },

  /* ===================== CH 15: CANADA ===================== */
  {
    chapter: 15, rule: '15.2', name: 'Canada — Federal Revised Statute (r 15.2)',
    source: {
      type: 'ca-statute',
      fields: { title: 'Criminal Code', volumeJur: 'RSC', year: '1985', chapter: 'C-46' },
      creators: []
    },
    cite: { pinpoint: 's 515' },
    firstHtml: '<i>Criminal Code</i>, RSC 1985, c C-46, s 515.',
    bibSection: 2
  },
  {
    chapter: 15, rule: '15.3.1', name: 'Canada — Charter of Rights and Freedoms + mandatory short title (r 15.3.1)',
    source: {
      type: 'ca-constitution',
      fields: { instrument: 'charter' },
      creators: []
    },
    cite: {},
    firstHtml: '<i>Canada Act 1982</i> (UK) c 11, sch B pt I (\u2018<i>Canadian Charter of Rights and Freedoms</i>\u2019).',
    subsequentHtml: '<i>Canadian Charter of Rights and Freedoms</i> (n 1).',
    bibSection: 2
  },
  {
    chapter: 15, rule: '15.3.1', name: 'Canada — Constitution Act 1867 (Imp) (r 15.3.1)',
    source: {
      type: 'ca-constitution',
      fields: { instrument: '1867' },
      creators: []
    },
    cite: {},
    firstHtml: '<i>Constitution Act 1867</i> (Imp), 30 &amp; 31 Vict, c 3 (\u2018<i>Constitution Act 1867</i>\u2019).',
    bibSection: 2
  },
  {
    chapter: 15, rule: '15.4.2', name: 'Canada — Unrevised Federal Regulation (r 15.4.2)',
    source: {
      type: 'ca-reg',
      fields: { title: 'Sex Offender Information Registration Regulations (Canadian Forces)', citation: 'SOR/2008-247' },
      creators: []
    },
    cite: { pinpoint: 's 2' },
    firstHtml: '<i>Sex Offender Information Registration Regulations (Canadian Forces)</i>, SOR/2008-247, s 2.',
    bibSection: 2
  },

  /* ===================== CH 16: CHINA ===================== */
  {
    chapter: 16, rule: '16.2.1', name: 'China — Supreme People’s Court Gazette case (r 16.2.1)',
    source: {
      type: 'cn-case-reported',
      fields: {
        caseNameOriginal: '兴业银行广州分行与深圳市机场股份有限公司借款合同纠纷案',
        caseNameEnglish: 'Guangzhou Branch of Industrial Bank Co Ltd v Shenzhen Airport Co Ltd \u2014 Loan Contract Dispute Case',
        year: '2009', issue: '11',
        reporterOriginal: '中华人民共和国最高人民法院公报',
        reporterEnglish: 'Gazette of the Supreme People\u2019s Court of the People\u2019s Republic of China',
        firstPage: '30'
      },
      creators: []
    },
    cite: { pinpoint: '36' },
    firstHtml: '\u00ab兴业银行广州分行与深圳市机场股份有限公司借款合同纠纷案\u00bb [Guangzhou Branch of Industrial Bank Co Ltd v Shenzhen Airport Co Ltd \u2014 Loan Contract Dispute Case] [2009] 11 中华人民共和国最高人民法院公报 [Gazette of the Supreme People\u2019s Court of the People\u2019s Republic of China] 30, 36.',
    bibSection: 1
  },
  {
    chapter: 16, rule: '16.3.1', name: 'China — PRC Legislative Act (r 16.3.1)',
    source: {
      type: 'cn-law',
      fields: {
        titleOriginal: '中华人民共和国循环经济促进法',
        titleEnglish: 'Circular Economy Promotion Law of the People\u2019s Republic of China',
        jurisdiction: 'People\u2019s Republic of China',
        body: 'National People\u2019s Congress Standing Committee',
        orderNumber: 'Order No 4',
        date: '29 August 2008'
      },
      creators: []
    },
    cite: { pinpoint: 'art 2' },
    firstHtml: '\u00ab中华人民共和国循环经济促进法\u00bb [Circular Economy Promotion Law of the People\u2019s Republic of China] (People\u2019s Republic of China) National People\u2019s Congress Standing Committee, Order No 4, 29 August 2008, art 2.',
    bibSection: 2
  },
  {
    chapter: 16, rule: '16.3.2', name: 'China — Constitution of the PRC (r 16.3.2)',
    source: {
      type: 'cn-constitution',
      fields: { titleOriginal: '中华人民共和国宪法', titleEnglish: 'Constitution of the People\u2019s Republic of China' },
      creators: []
    },
    cite: { pinpoint: 'art 3' },
    firstHtml: '\u00ab中华人民共和国宪法\u00bb [Constitution of the People\u2019s Republic of China] art 3.',
    bibSection: 2
  },
  {
    chapter: 16, rule: '16.4.2', name: 'China — Chinese-language article preserves full Chinese+pinyin name on subsequent ref (r 16.4.2)',
    source: {
      type: 'cn-secondary',
      fields: {
        authorOriginal: '方建伟', authorPinyin: 'Fang Jianwei',
        titleOriginal: '试论入世后中国法律服务业的开放',
        titleEnglish: 'Examining the Opening Up of China\u2019s Legal Services Sector after WTO Accession',
        year: '2004', journalOriginal: '行政与法', journalEnglish: 'Public Administration and Law', firstPage: '21'
      },
      creators: []
    },
    cite: { pinpoint: '122' },
    firstHtml: '方建伟 [Fang Jianwei], \u00ab试论入世后中国法律服务业的开放\u00bb [Examining the Opening Up of China\u2019s Legal Services Sector after WTO Accession] [2004] 行政与法 <i>Public Administration and Law</i> 21, 122.',
    subsequentHtml: '方建伟 [Fang Jianwei] (n 1) 122.',
    bibSection: 0
  },

  /* ===================== CH 17: FRANCE ===================== */
  {
    chapter: 17, rule: '17.1', name: 'France — Cour de cassation reported decision (r 17.1)',
    source: {
      type: 'fr-case',
      fields: { courtOriginal: 'Cour de cassation', courtEnglish: 'French Court of Cassation', caseNumber: '06-81968', date: '5 December 2006', reportedIn: '(2006) Bull crim no 304, 1095' },
      creators: []
    },
    cite: {},
    firstHtml: 'Cour de cassation [French Court of Cassation], 06-81968, 5 December 2006 reported in (2006) Bull crim no 304, 1095.',
    bibSection: 1
  },
  {
    chapter: 17, rule: '17.2.2', name: 'France — Code civil (italic French title, Roman [translation], r 17.2.2)',
    source: {
      type: 'fr-code',
      fields: { titleOriginal: 'Code civil', titleEnglish: 'Civil Code' },
      creators: []
    },
    cite: { pinpoint: 'art 147' },
    firstHtml: '<i>Code civil</i> [Civil Code] (France) art 147.',
    bibSection: 2
  },
  {
    chapter: 17, rule: '17.2.3', name: 'France — Constitution (r 17.2.3)',
    source: {
      type: 'fr-constitution',
      fields: { titleOriginal: 'La Constitution du 4 octobre 1958', titleEnglish: 'French Constitution of 4 October 1958' },
      creators: []
    },
    cite: { pinpoint: 'art 2' },
    firstHtml: '<i>La Constitution du 4 octobre 1958</i> [French Constitution of 4 October 1958] art 2.',
    bibSection: 2
  },

  /* ===================== CH 18: GERMANY ===================== */
  {
    chapter: 18, rule: '18.1', name: 'Germany — Bundesverfassungsgericht with popular name Solange II (r 18.1)',
    source: {
      type: 'de-case',
      fields: { caseName: 'Solange II', courtOriginal: 'Bundesverfassungsgericht', courtEnglish: 'German Constitutional Court', caseNumber: '2 BvR 197/83', date: '22 October 1986', reportedIn: '(1986) 73 BVerfGE 339' },
      creators: []
    },
    cite: {},
    firstHtml: '<i>Solange II</i>, Bundesverfassungsgericht [German Constitutional Court], 2 BvR 197/83, 22 October 1986 reported in (1986) 73 BVerfGE 339.',
    bibSection: 1
  },
  {
    chapter: 18, rule: '18.2.2', name: 'Germany — Bürgerliches Gesetzbuch (BGB) with short title (r 18.2.2)',
    source: {
      type: 'de-code',
      fields: { titleOriginal: 'B\u00fcrgerliches Gesetzbuch', titleEnglish: 'Civil Code', shortTitle: 'BGB' },
      creators: []
    },
    cite: { pinpoint: '§ 823(1)' },
    firstHtml: '<i>B\u00fcrgerliches Gesetzbuch</i> [Civil Code] (Germany) § 823(1) (\u2018<i>BGB</i>\u2019).',
    subsequentHtml: '<i>BGB</i> (n 1) § 823(1).',
    bibSection: 2
  },
  {
    chapter: 18, rule: '18.2.3', name: 'Germany — Grundgesetz (r 18.2.3)',
    source: {
      type: 'de-constitution',
      fields: { titleOriginal: 'Grundgesetz f\u00fcr die Bundesrepublik Deutschland', titleEnglish: 'Basic Law for the Federal Republic of Germany' },
      creators: []
    },
    cite: { pinpoint: 'art 8(1)' },
    firstHtml: '<i>Grundgesetz f\u00fcr die Bundesrepublik Deutschland</i> [Basic Law for the Federal Republic of Germany] art 8(1).',
    bibSection: 2
  },

  /* ===================== CH 19: HONG KONG ===================== */
  {
    chapter: 19, rule: '19.2.1', name: 'Hong Kong — Evidence Ordinance (r 19.2.1)',
    source: { type: 'hk-legislation', fields: { title: 'Evidence Ordinance', chapter: 'cap 8' }, creators: [] },
    cite: { pinpoint: 's 4' },
    firstHtml: '<i>Evidence Ordinance</i> (Hong Kong) cap 8, s 4.',
    bibSection: 2
  },
  {
    chapter: 19, rule: '19.2.2', name: 'Hong Kong — Basic Law (r 19.2.2)',
    source: { type: 'hk-constitution', fields: { title: 'Basic Law of the Hong Kong Special Administrative Region of the People\u2019s Republic of China' }, creators: [] },
    cite: { pinpoint: 'art 4' },
    firstHtml: '<i>Basic Law of the Hong Kong Special Administrative Region of the People\u2019s Republic of China</i> art 4.',
    bibSection: 2
  },

  /* ===================== CH 20: MALAYSIA ===================== */
  {
    chapter: 20, rule: '20.2.1', name: 'Malaysia — Copyright Act 1987 (r 20.2.1)',
    source: { type: 'my-legislation', fields: { title: 'Copyright Act', year: '1987' }, creators: [] },
    cite: { pinpoint: 's 7' },
    firstHtml: '<i>Copyright Act 1987</i> (Malaysia) s 7.',
    bibSection: 2
  },
  {
    chapter: 20, rule: '20.2.2', name: 'Malaysia — Federal Constitution (r 20.2.2)',
    source: { type: 'my-constitution', fields: { title: 'Federal Constitution' }, creators: [] },
    cite: { pinpoint: 'art 5' },
    firstHtml: '<i>Federal Constitution</i> (Malaysia) art 5.',
    bibSection: 2
  },

  /* ===================== CH 21: NEW ZEALAND ===================== */
  {
    chapter: 21, rule: '21.1.4', name: 'New Zealand — Māori Land Court Minute Book (r 21.1.4)',
    source: {
      type: 'nz-maori-court',
      fields: { caseName: 'O\u2019Rorke v Hohaia \u2014 Pukekohatu 7B Block', year: '2006', volume: '173', minuteBook: 'Aotea MB', firstPage: '114' },
      creators: []
    },
    cite: { pinpoint: '117 [12]–[13]', judge: 'Judge Harvey' },
    firstHtml: '<i>O\u2019Rorke v Hohaia \u2014 Pukekohatu 7B Block</i> (2006) 173 Aotea MB 114, 117 [12]\u2013[13] (Judge Harvey).',
    bibSection: 1
  },
  {
    chapter: 21, rule: '21.1.5', name: 'New Zealand — Waitangi Tribunal report (r 21.1.5)',
    source: {
      type: 'nz-waitangi',
      fields: { title: 'Maori Electoral Option Report', waiNumber: 'Wai 413', year: '1994' },
      creators: []
    },
    cite: { pinpoint: '37 [5.1]' },
    firstHtml: 'Waitangi Tribunal, <i>Maori Electoral Option Report</i> (Wai 413, 1994) 37 [5.1].',
    bibSection: 0
  },
  {
    chapter: 21, rule: '21.2.2', name: 'New Zealand — Delegated legislation (SR, r 21.2.2)',
    source: {
      type: 'nz-reg',
      fields: { title: 'Electronic Transactions Regulations', year: '2003', instrumentNumber: 'SR 2003/288' },
      creators: []
    },
    cite: { pinpoint: 'reg 4' },
    firstHtml: '<i>Electronic Transactions Regulations 2003</i> (NZ) SR 2003/288, reg 4.',
    bibSection: 2
  },

  /* ===================== CH 22: SINGAPORE ===================== */
  {
    chapter: 22, rule: '22.2.1', name: 'Singapore — Revised Edition statute (r 22.2.1)',
    source: {
      type: 'sg-legislation',
      fields: { title: 'Adoption of Children Act', chapter: 'cap 4', revEd: '1985 rev ed' },
      creators: []
    },
    cite: { pinpoint: 's 5' },
    firstHtml: '<i>Adoption of Children Act</i> (Singapore, cap 4, 1985 rev ed) s 5.',
    bibSection: 2
  },
  {
    chapter: 22, rule: '22.2.1', name: 'Singapore — Non-revised annual statute (r 22.2.1)',
    source: {
      type: 'sg-legislation',
      fields: { title: 'Land Titles Ordinance', year: '1956' },
      creators: []
    },
    cite: { pinpoint: 'ss 28(2)(b)–(e)' },
    firstHtml: '<i>Land Titles Ordinance 1956</i> (Singapore) ss 28(2)(b)\u2013(e).',
    bibSection: 2
  },
  {
    chapter: 22, rule: '22.2.2', name: 'Singapore — Constitution reprint (r 22.2.2)',
    source: {
      type: 'sg-constitution',
      fields: { title: 'Constitution of the Republic of Singapore', editionNote: '1999 reprint' },
      creators: []
    },
    cite: { pinpoint: 'ss 9–16' },
    firstHtml: '<i>Constitution of the Republic of Singapore</i> (Singapore, 1999 reprint) ss 9\u201316.',
    bibSection: 2
  },

  /* ===================== CH 23: SOUTH AFRICA ===================== */
  {
    chapter: 23, rule: '23.2.2', name: 'South Africa — Constitution Act 1996 (r 23.2.2)',
    source: {
      type: 'za-legislation',
      fields: { title: 'Constitution of the Republic of South Africa Act', year: '1996', jurisdiction: 'South Africa' },
      creators: []
    },
    cite: { pinpoint: 'ch 8' },
    firstHtml: '<i>Constitution of the Republic of South Africa Act 1996</i> (South Africa) ch 8.',
    bibSection: 2
  },
  {
    chapter: 23, rule: '23.3', name: 'South Africa — Truth and Reconciliation Commission Report (r 23.3)',
    source: {
      type: 'za-trc',
      fields: { volume: '3', yearSpan: '1998–2003' },
      creators: []
    },
    cite: { pinpoint: '155' },
    firstHtml: 'Truth and Reconciliation Commission of South Africa, <i>Report</i> (1998\u20132003) vol 3, 155.',
    bibSection: 0
  },

  /* ===================== CH 24: UNITED KINGDOM (ALL BRANCHES!) ===================== */
  {
    chapter: 24, rule: '24.1.3', name: 'UK — Nominate Report with English Reports parallel cite (r 24.1.3)',
    source: {
      type: 'uk-nominate',
      fields: { caseName: 'Janvrin v De La Mare', year: '1861', nomVolume: '14', nomReporter: 'Moo PC', nomPage: '334', erVolume: '15', erPage: '332' },
      creators: []
    },
    cite: { pinpoint: '336', judge: 'Lord Kingsdown' },
    firstHtml: '<i>Janvrin v De La Mare</i> (1861) 14 Moo PC 334; 15 ER 332, 336 (Lord Kingsdown).',
    bibSection: 1
  },
  {
    chapter: 24, rule: '24.1.4', name: 'UK — Scottish Report with unbracketed year (r 24.1.4)',
    source: {
      type: 'uk-scottish',
      fields: { caseName: 'Brown v Hamilton District Council', year: '1983', reporter: 'SC (HL)', firstPage: '1' },
      creators: []
    },
    cite: {},
    firstHtml: '<i>Brown v Hamilton District Council</i> 1983 SC (HL) 1.',
    bibSection: 1
  },
  {
    chapter: 24, rule: '24.1.5', name: 'UK — EWHC medium neutral citation with (Admin) division (r 24.1.5)',
    source: {
      type: 'case-mnc',
      fields: { caseName: 'R (Stewart) v Birmingham City Council', year: '2018', court: 'EWHC', judgmentNumber: '61', division: 'Admin' },
      creators: []
    },
    cite: { pinpoint: '[1]', judge: 'Baker J' },
    firstHtml: '<i>R (Stewart) v Birmingham City Council</i> [2018] EWHC 61 (Admin), [1] (Baker J).',
    bibSection: 1
  },
  {
    chapter: 24, rule: '24.2.1/24.2.2', name: 'UK — Modern Act (1963+): (UK) / (NI) / (Scot) / (Wales)',
    source: {
      type: 'uk-act',
      fields: { title: 'Dog Fouling (Scotland) Act', year: '2003', jurisdiction: 'Scot' },
      creators: []
    },
    cite: {},
    firstHtml: '<i>Dog Fouling (Scotland) Act 2003</i> (Scot).',
    bibSection: 2
  },
  {
    chapter: 24, rule: '24.2.2/24.2.4', name: 'UK — Pre-1963 non-Imperial Act: NO jurisdiction, comma after year, comma before pinpoint (rr 24.2.2, 24.2.4)',
    source: {
      type: 'uk-act',
      fields: { title: 'Artificers and Apprentices Act', year: '1562', jurisdiction: '', regnalCitation: '5 Eliz 1, c 4' },
      creators: []
    },
    cite: { pinpoint: 's 3' },
    firstHtml: '<i>Artificers and Apprentices Act 1562</i>, 5 Eliz 1, c 4, s 3.',
    bibHtml: '<i>Artificers and Apprentices Act 1562</i>, 5 Eliz 1, c 4',
    bibSection: 2
  },
  {
    chapter: 24, rule: '24.2.2/24.2.4', name: 'UK — Imperial Act: Commonwealth of Australia Constitution Act 1900 (Imp) 63 & 64 Vict, c 12, s 9 + short title (n X)!',
    source: {
      type: 'uk-act',
      fields: {
        title: 'Commonwealth of Australia Constitution Act',
        year: '1900',
        jurisdiction: 'Imp',
        regnalCitation: '63 & 64 Vict, c 12',
        shortTitle: 'Constitution Act 1900'
      },
      creators: []
    },
    cite: { pinpoint: 's 9' },
    firstHtml: '<i>Commonwealth of Australia Constitution Act 1900</i> (Imp) 63 &amp; 64 Vict, c 12, s 9 (\u2018<i>Constitution Act 1900</i>\u2019).',
    subsequentHtml: '<i>Constitution Act 1900</i> (n 1) s 9.',
    bibHtml: '<i>Commonwealth of Australia Constitution Act 1900</i> (Imp) 63 &amp; 64 Vict, c 12',
    bibSection: 2
  },
  {
    chapter: 24, rule: '24.3', name: 'UK — Statutory Instrument (r 24.3)',
    source: {
      type: 'uk-si',
      fields: { title: 'Undersized Bass Order', year: '2007', jurisdiction: 'UK', instrumentNumber: 'SI 2007/809' },
      creators: []
    },
    cite: { pinpoint: 'ord 6' },
    firstHtml: '<i>Undersized Bass Order 2007</i> (UK) SI 2007/809, ord 6.',
    bibSection: 2
  },
  {
    chapter: 24, rule: '24.4.1', name: 'UK — Parliamentary Debates with volume & column (r 24.4.1)',
    source: {
      type: 'uk-hansard',
      fields: { chamber: 'House of Commons', date: '16 February 1998', volume: '306', speaker: 'Jack Straw' },
      creators: []
    },
    cite: { pinpoint: 'col 778' },
    firstHtml: 'United Kingdom, <i>Parliamentary Debates</i>, House of Commons, 16 February 1998, vol 306, col 778 (Jack Straw).',
    bibSection: 4
  },
  {
    chapter: 24, rule: '24.4.2', name: 'UK — Command Paper (r 24.4.2)',
    source: {
      type: 'uk-command',
      fields: { author: 'Department for Transport (UK)', title: 'Low Carbon Transport: A Greener Future \u2014 A Carbon Reduction Strategy for Transport', paperNumber: 'Cm 7682', year: '2009' },
      creators: []
    },
    cite: { pinpoint: '18' },
    firstHtml: 'Department for Transport (UK), <i>Low Carbon Transport: A Greener Future \u2014 A Carbon Reduction Strategy for Transport</i> (Cm 7682, 2009) 18.',
    bibSection: 0
  },
  {
    chapter: 24, rule: '24.4.3', name: 'UK — Parliamentary Paper (r 24.4.3)',
    source: {
      type: 'uk-paper',
      fields: { author: 'National Audit Office', title: 'Regenerating the English Coalfields', paperRef: 'House of Commons Paper No 84', session: '2009–10' },
      creators: []
    },
    cite: { pinpoint: '11' },
    firstHtml: 'National Audit Office, <i>Regenerating the English Coalfields</i> (House of Commons Paper No 84, Session 2009\u201310) 11.',
    bibSection: 0
  },

  /* ===================== CH 25: UNITED STATES ===================== */
  {
    chapter: 25, rule: '25.1.8', name: 'US — Supreme Court case with judge BEFORE (Year) (r 25.1.8)',
    source: {
      type: 'us-case',
      fields: { caseName: 'Re Gault', volume: '387', reporter: 'US', firstPage: '1', court: '', year: '1967' },
      creators: []
    },
    cite: { pinpoint: '13–14, 27–8', judge: 'Fortas J' },
    firstHtml: '<i>Re Gault</i>, 387 US 1, 13\u201314, 27\u20138 (Fortas J) (1967).',
    bibSection: 1
  },
  {
    chapter: 25, rule: '25.1.3', name: 'US — Pre-1875 Supreme Court early nominative reporter (r 25.1.3)',
    source: {
      type: 'us-case',
      fields: { caseName: 'Marbury v Madison', volume: '5', reporter: 'US', earlyReporter: '1 Cranch', firstPage: '137', court: '', year: '1803' },
      creators: []
    },
    cite: { pinpoint: '177' },
    firstHtml: '<i>Marbury v Madison</i>, 5 US (1 Cranch) 137, 177 (1803).',
    bibSection: 1
  },
  {
    chapter: 25, rule: '25.1.7', name: 'US — Unreported slip opinion (r 25.1.7)',
    source: {
      type: 'us-case-unreported',
      fields: { caseName: 'Torres v Oklahoma', court: 'Okla Ct Crim App', docketNumber: 'No PCD-04-442', date: '13 May 2004', slipOp: true },
      creators: []
    },
    cite: { pinpoint: '7' },
    firstHtml: '<i>Torres v Oklahoma</i> (Okla Ct Crim App, No PCD-04-442, 13 May 2004) slip op 7.',
    bibSection: 1
  },
  {
    chapter: 25, rule: '25.2', name: 'US — State Code with publisher (r 25.2)',
    source: {
      type: 'us-statute',
      fields: { codeName: 'Ohio Rev Code Ann', sections: '§ 5.245', publisher: 'LexisNexis', year: '2016' },
      creators: []
    },
    cite: {},
    firstHtml: 'Ohio Rev Code Ann § 5.245 (LexisNexis 2016).',
    bibSection: 2
  },
  {
    chapter: 25, rule: '25.3', name: 'US — Session Law (r 25.3)',
    source: {
      type: 'us-session-law',
      fields: { title: 'Voting Rights Act of 1965', lawNumber: 'Pub L No 89-110', origPinpoint: '§ 2', volume: '79', sessionSeries: 'Stat', firstPage: '437' },
      creators: []
    },
    cite: { pinpoint: '437' },
    firstHtml: '<i>Voting Rights Act of 1965</i>, Pub L No 89-110, § 2, 79 Stat 437, 437.',
    bibSection: 2
  },
  {
    chapter: 25, rule: '25.4', name: 'US — Federal Constitution (r 25.4)',
    source: { type: 'us-constitution', fields: { title: 'United States Constitution' }, creators: [] },
    cite: { pinpoint: 'art IV § 3' },
    firstHtml: '<i>United States Constitution</i> art IV § 3.',
    bibSection: 2
  },
  {
    chapter: 25, rule: '25.5.1', name: 'US — Code of Federal Regulations (r 25.5.1)',
    source: { type: 'us-reg', fields: { codeTitle: '8', codeName: 'CFR', sections: '§ 101.1', date: '1986' }, creators: [] },
    cite: {},
    firstHtml: '8 CFR § 101.1 (1986).',
    bibSection: 2
  },
  {
    chapter: 25, rule: '25.6.1', name: 'US — Congressional Record daily edition (r 25.6.1)',
    source: { type: 'us-congress-debate', fields: { volume: '156', page: 'H148', speaker: 'Ann Kirkpatrick', editionNote: 'daily ed, 19 January 2010' }, creators: [] },
    cite: {},
    firstHtml: '156 <i>Congressional Record</i> H148 (Ann Kirkpatrick) (daily ed, 19 January 2010).',
    bibSection: 4
  },
  {
    chapter: 25, rule: '25.6.2', name: 'US — Congressional Bill (r 25.6.2)',
    source: { type: 'us-congress-bill', fields: { title: 'Guam Commonwealth Act', billNumber: 'HR 100', congress: '105th Congress', year: '1997' }, creators: [] },
    cite: {},
    firstHtml: 'Guam Commonwealth Act, HR 100, 105<sup>th</sup> Congress (1997).',
    bibSection: 2
  },
  {
    chapter: 25, rule: '25.7', name: 'US — American Law Institute Restatement (r 25.7)',
    source: { type: 'us-restatement', fields: { title: 'Restatement (Second) of Contracts', year: '1981' }, creators: [] },
    cite: { pinpoint: '§ 176' },
    firstHtml: 'American Law Institute, <i>Restatement (Second) of Contracts</i> (1981) § 176.',
    bibSection: 0
  },

  /* ===================== CH 26: OTHER FOREIGN ===================== */
  {
    chapter: 26, rule: '26.2', name: 'Other Foreign — Italian Constitutional Court decision (r 26.2)',
    source: {
      type: 'foreign-case',
      fields: { courtOriginal: 'Corte costituzionale', courtEnglish: 'Italian Constitutional Court', caseNumber: 'No 239', date: '29 December 1982', reportedIn: '[1983] I Il Foro Italiano: Raccolta Generale di Giurisprudenza 2' },
      creators: []
    },
    cite: { pinpoint: '4–5' },
    firstHtml: 'Corte costituzionale [Italian Constitutional Court], No 239, 29 December 1982 reported in [1983] I Il Foro Italiano: Raccolta Generale di Giurisprudenza 2, 4\u20135.',
    bibSection: 1
  },
  {
    chapter: 26, rule: '26.1/26.3', name: 'Other Foreign — Belgian statute with named translator (rr 26.1, 26.3)',
    source: {
      type: 'foreign-legislation',
      fields: {
        titleOriginal: 'Loi du 15 D\u00e9cembre 1980 sur l\u2019acc\u00e8s au Territoire, le s\u00e9jour, l\u2019\u00e9tablissement et l\u2019\u00e9loignement des \u00e9trangers',
        titleEnglish: 'Law of 15 December 1980 on the Access to the Territory, the Stay, the Establishment and the Removal of Foreigners',
        jurisdiction: 'Belgium',
        translation: 'tr Nawaar Hassan'
      },
      creators: []
    },
    cite: { pinpoint: 'art 21' },
    firstHtml: '<i>Loi du 15 D\u00e9cembre 1980 sur l\u2019acc\u00e8s au Territoire, le s\u00e9jour, l\u2019\u00e9tablissement et l\u2019\u00e9loignement des \u00e9trangers</i> [Law of 15 December 1980 on the Access to the Territory, the Stay, the Establishment and the Removal of Foreigners] (Belgium) art 21 [tr Nawaar Hassan].',
    bibSection: 2
  },

  /* ===================== OPTION C AUDIT EXPANSION (ALL 40 ITEMS VERIFIED) ===================== */
  {
    chapter: 2, rule: '1.5.7', name: 'Quotation clause placed after judge and BEFORE (Court) & Short Title (r 1.5.7)',
    source: {
      type: 'case-reported-round',
      fields: { caseName: 'Yanner v Eaton', year: '1999', volume: '201', reporter: 'CLR', firstPage: '351', courtNote: 'High Court of Australia', shortTitle: 'Yanner' },
      creators: []
    },
    cite: { pinpoint: '372 [37]', judge: 'Gleeson CJ, Gaudron, Kirby and Hayne JJ', quoteClause: '(emphasis in original) (citations omitted)' },
    firstHtml: '<i>Yanner v Eaton</i> (1999) 201 CLR 351, 372 [37] (Gleeson CJ, Gaudron, Kirby and Hayne JJ) (emphasis in original) (citations omitted) (High Court of Australia) (\u2018<i>Yanner</i>\u2019).',
    bibSection: 1
  },
  {
    chapter: 2, rule: '2.1.2', name: 'Case name normalises corporate abbreviations, insolvency & Re / ex rel (rr 2.1.2, 2.1.8, 2.1.10)',
    source: {
      type: 'case-reported-round',
      fields: { caseName: 'In the matter of Alpha Proprietary Limited (in liquidation) v Beta Incorporated', year: '2020', volume: '100', reporter: 'NSWLR', firstPage: '1' },
      creators: []
    },
    cite: { pinpoint: '121-127' },
    firstHtml: '<i>Re Alpha Pty Ltd (in liq) v Beta Inc</i> (2020) 100 NSWLR 1, 121\u20137.',
    bibSection: 1
  },
  {
    chapter: 3, rule: '3.1.7', name: 'Individual part of legislation with own short title (Australian Consumer Law, r 3.1.7)',
    source: {
      type: 'act',
      fields: { title: 'Competition and Consumer Act', year: '2010', jurisdiction: 'Cth', partPinpoint: 'sch 2', shortTitle: 'Australian Consumer Law' },
      creators: []
    },
    cite: { pinpoint: 's 18' },
    firstHtml: '<i>Competition and Consumer Act 2010</i> (Cth) sch 2 (\u2018<i>Australian Consumer Law</i>\u2019) s 18.',
    subsequentHtml: '<i>Australian Consumer Law</i> (n 1) s 18.',
    bibSection: 2
  },
  {
    chapter: 3, rule: '3.9.1', name: 'Gazette Notice with "in" and starting page (r 3.9.1 Ex 71)',
    source: {
      type: 'gazette',
      fields: {
        author: 'Minister for Lands (WA)',
        noticeTitle: 'Notice of Intention to Take Land for a Public Work',
        jurisdiction: 'Western Australia',
        gazetteTitle: 'Western Australian Government Gazette',
        number: 'No 27',
        date: '18 February 1997',
        firstPage: '1142'
      },
      creators: []
    },
    cite: { pinpoint: '1143' },
    firstHtml: 'Minister for Lands (WA), \u2018Notice of Intention to Take Land for a Public Work\u2019 in Western Australia, <i>Western Australian Government Gazette</i>, No 27, 18 February 1997, 1142, 1143.',
    bibSection: 4
  },
  {
    chapter: 3, rule: '3.9.4', name: 'Unreported Practice Direction italicised with Court (r 3.9.4 Ex 79)',
    source: {
      type: 'practice-direction',
      fields: { court: 'Supreme Court of Victoria', number: 'Practice Note SC Gen 10', title: 'Conduct of Group Proceedings (Class Actions)', date: '30 January 2017' },
      creators: []
    },
    cite: { pinpoint: 'para 4.1' },
    firstHtml: 'Supreme Court of Victoria, <i>Practice Note SC Gen 10: Conduct of Group Proceedings (Class Actions)</i>, 30 January 2017, para 4.1.',
    bibSection: 4
  },
  {
    chapter: 4, rule: '4.2', name: 'Embedded italics & nested double quotes inside article title + strip leading The on journal (rr 4.2, 5.5)',
    source: {
      type: 'journal-article',
      fields: { title: "The 'Malaysia Solution' following *IceTV*", year: '2012', volume: '13', issue: '1', journal: 'The Melbourne Journal of International Law', firstPage: '395' },
      creators: [{ role: 'author', first: 'Michelle', last: 'Foster' }]
    },
    cite: {},
    firstHtml: 'Michelle Foster, \u2018The \u201cMalaysia Solution\u201d following <i>IceTV</i>\u2019 (2012) 13(1) <i>Melbourne Journal of International Law</i> 395.',
    bibSection: 0
  },
  {
    chapter: 6, rule: '6.3.1', name: 'Book omits publisher when identical to corporate author (r 6.3.1 Ex 12)',
    source: {
      type: 'book',
      fields: { title: 'Legal Directory 2006', publisher: 'Law Institute of Victoria', year: '2005' },
      creators: [{ role: 'author', last: 'Law Institute of Victoria', single: true }]
    },
    cite: {},
    firstHtml: 'Law Institute of Victoria, <i>Legal Directory 2006</i> (2005).',
    bibSection: 0
  },
  {
    chapter: 6, rule: '6.3.4', name: 'Multi-volume book ongoing year span (1975–, r 6.3.4)',
    source: {
      type: 'book',
      fields: { title: 'Collected Papers', publisher: 'Oxford University Press', year: '1975', endYear: 'ongoing', volume: '2' },
      creators: [{ role: 'author', first: 'John', last: 'Finis' }]
    },
    cite: { pinpoint: '15' },
    firstHtml: 'John Finis, <i>Collected Papers</i> (Oxford University Press, 1975\u2013) vol 2, 15.',
    bibSection: 0
  },
  {
    chapter: 6, rule: '6.7', name: 'Translated book with [trans of: *Original Title* (Year)] (r 6.7 Ex 39)',
    source: {
      type: 'book',
      fields: { title: 'Being and Nothingness: An Essay on Phenomenological Ontology', publisher: 'Methuen', year: '1969', originalTitle: 'L\u2019Etre et le N\u00e9ant', originalYear: '1943' },
      creators: [
        { role: 'author', first: 'Jean-Paul', last: 'Sartre' },
        { role: 'translator', first: 'Hazel E', last: 'Barns' }
      ]
    },
    cite: { pinpoint: '151' },
    firstHtml: 'Jean-Paul Sartre, <i>Being and Nothingness: An Essay on Phenomenological Ontology</i>, tr Hazel E Barns (Methuen, 1969) 151 [trans of: <i>L\u2019Etre et le N\u00e9ant</i> (1943)].',
    bibSection: 0
  },
  {
    chapter: 7, rule: '7.1.3', name: 'Authorless multi-volume Royal Commission report (r 7.1.3)',
    source: {
      type: 'report',
      fields: { title: 'Final Report of the Royal Commission into Institutional Responses to Child Sexual Abuse', date: 'December 2017', volume: '2' },
      creators: []
    },
    cite: { pinpoint: '14–16' },
    firstHtml: '<i>Final Report of the Royal Commission into Institutional Responses to Child Sexual Abuse</i> (December 2017) vol 2, 14\u201316.',
    bibSection: 0
  },
  {
    chapter: 7, rule: '7.2.4', name: 'Seminar Paper custom paperType & URL (r 7.2.4)',
    source: {
      type: 'conference-paper',
      fields: { title: 'Equity in Transition', paperType: 'Seminar Paper', conference: 'Melbourne Law School Seminar', date: '10 May 2022', url: 'https://example.edu.au/paper' },
      creators: [{ role: 'author', first: 'Sam', last: 'Lee' }]
    },
    cite: { pinpoint: '5' },
    firstHtml: 'Sam Lee, \u2018Equity in Transition\u2019 (Seminar Paper, Melbourne Law School Seminar, 10 May 2022) 5 &lt;https://example.edu.au/paper&gt;.',
    bibSection: 0
  },
  {
    chapter: 7, rule: '7.6', name: 'Dictionary homograph superscript (v2 -> v², r 7.6)',
    source: {
      type: 'dictionary',
      fields: { dictionaryTitle: 'Oxford English Dictionary', online: true, accessDate: '1 March 2024', entry: 'trust' },
      creators: []
    },
    cite: { pinpoint: 'v2, def 1' },
    firstHtml: '<i>Oxford English Dictionary</i> (online at 1 March 2024) \u2018trust\u2019 (v<sup>2</sup>, def 1).',
    bibSection: 4
  },
  {
    chapter: 7, rule: '7.7', name: 'Print legal encyclopedia with volume number (r 7.7 Ex 64)',
    source: {
      type: 'encyclopedia',
      fields: { publisher: 'LexisNexis', encyclopediaTitle: 'Halsbury\u2019s Laws of Australia', online: false, volume: '15', date: '25 May 2009', titleNumber: '235', titleName: 'Insurance', chapter: '2 General Principles' },
      creators: []
    },
    cite: { pinpoint: '[235-270]' },
    firstHtml: 'LexisNexis, <i>Halsbury\u2019s Laws of Australia</i>, vol 15 (at 25 May 2009) 235 Insurance, \u20182 General Principles\u2019 [235-270].',
    bibSection: 4
  },
  {
    chapter: 7, rule: '7.11.4', name: 'Untitled newspaper letter (no single quotes, r 7.11.4 Ex 92)',
    source: {
      type: 'newspaper',
      fields: { title: 'Letter to the Editor', untitled: true, newspaper: 'The Herald Sun', place: 'Melbourne', date: '10 June 2002', firstPage: '16' },
      creators: [{ role: 'author', first: 'Rose', last: 'Healy' }]
    },
    cite: {},
    firstHtml: 'Rose Healy, Letter to the Editor, <i>The Herald Sun</i> (Melbourne, 10 June 2002) 16.',
    bibSection: 4
  },
  {
    chapter: 7, rule: '7.13', name: 'Interview with interviewee position (r 7.13 Ex 96)',
    source: {
      type: 'interview',
      fields: { form: 'Conversation', intervieweePosition: 'Chief Justice of the Supreme Court of the United States', forum: 'Melbourne Law School', date: '20 July 2017' },
      creators: [
        { role: 'interviewee', first: 'Chief Justice John G', last: 'Roberts Jr' },
        { role: 'interviewer', first: 'Carolyn', last: 'Evans' }
      ]
    },
    cite: {},
    firstHtml: 'Conversation with Chief Justice John G Roberts Jr, Chief Justice of the Supreme Court of the United States (Carolyn Evans, Melbourne Law School, 20 July 2017).',
    bibSection: 4
  },
  {
    chapter: 10, rule: '10.4.2', name: 'Unreported ICJ Pleadings (r 10.4.2)',
    source: {
      type: 'icj-unreported-pleadings',
      fields: { docTitle: 'Application Instituting Proceedings', caseName: 'Aerial Herbicide Spraying (Ecuador v Colombia)', generalListNo: '138', date: '31 March 2008' },
      creators: []
    },
    cite: { pinpoint: '28 [41]' },
    firstHtml: '\u2018Application Instituting Proceedings\u2019, <i>Aerial Herbicide Spraying (Ecuador v Colombia)</i> (International Court of Justice, General List No 138, 31 March 2008) 28 [41].',
    bibSection: 4
  },
  {
    chapter: 12, rule: '12.1.2', name: 'ICC Rules auto-prepends Doc No prefix (r 12.1.2 Ex 6)',
    source: {
      type: 'icc-rules',
      fields: { tribunal: 'International Criminal Court', title: 'Rules of Procedure and Evidence', docNumber: 'ICC-ASP/1/3', adoptedDate: '9 September 2002' },
      creators: []
    },
    cite: { pinpoint: 'r 74' },
    firstHtml: 'International Criminal Court, <i>Rules of Procedure and Evidence</i>, Doc No ICC-ASP/1/3 (adopted 9 September 2002) r 74.',
    bibSection: 4
  },
  {
    chapter: 13, rule: '13.1.1', name: 'WTO Marrakesh Agreement annexed instrument with dual title + short title (r 13.1.1 Ex 3)',
    source: {
      type: 'treaty',
      fields: {
        title: 'Marrakesh Agreement Establishing the World Trade Organization',
        dateOpened: '15 April 1994',
        treatySeries: '1867 UNTS 3',
        dateInForce: '1 January 1995',
        annex: 'annex 2',
        annexTitle: 'Understanding on Rules and Procedures Governing the Settlement of Disputes',
        shortTitle: 'DSU'
      },
      creators: []
    },
    cite: {},
    firstHtml: '<i>Marrakesh Agreement Establishing the World Trade Organization</i>, opened for signature 15 April 1994, 1867 UNTS 3 (entered into force 1 January 1995) annex 2 (\u2018<i>Understanding on Rules and Procedures Governing the Settlement of Disputes</i>\u2019) (\u2018<i>DSU</i>\u2019).',
    bibSection: 3
  },
  {
    chapter: 14, rule: '14.3.2', name: 'ECtHR Series B Pleadings (r 14.3.2 Ex 34)',
    source: {
      type: 'echr-pleading',
      fields: { docTitle: 'The Case of Gerard Richard Lawless \u2014 Memorial Submitted by the European Commission of Human Rights', caseName: 'Lawless v Ireland', year: '1960–61', firstPage: '193' },
      creators: []
    },
    cite: { pinpoint: '201' },
    firstHtml: '\u2018The Case of Gerard Richard Lawless \u2014 Memorial Submitted by the European Commission of Human Rights\u2019, <i>Lawless v Ireland</i> [1960\u201361] Eur Court HR (ser B) 193, 201.',
    bibSection: 4
  },
  {
    chapter: 15, rule: '15.2.3', name: 'Canada — Statute with superscript Supplement & DLR (4th) series (rr 15.1.2, 15.2.3)',
    source: {
      type: 'ca-statute',
      fields: { title: 'Access to Information Act', volumeJur: 'RSC', year: '1985', sessionOrSupp: '1st Supp', chapter: '27' },
      creators: []
    },
    cite: { pinpoint: 's 4' },
    firstHtml: '<i>Access to Information Act</i>, RSC 1985 (1<sup>st</sup> Supp), c 27, s 4.',
    bibSection: 2
  },
  {
    chapter: 16, rule: '16.4', name: 'China — Chinese-language book with full subsequent author (r 16.4.2)',
    source: {
      type: 'cn-book',
      fields: { authorOriginal: '王利明', authorPinyin: 'Wang Liming', titleOriginal: '合同法研究', titleEnglish: 'Research on Contract Law', publisherOriginal: '中国人民大学出版社', publisherEnglish: 'China Renmin University Press', year: '2015' },
      creators: []
    },
    cite: { pinpoint: '45' },
    firstHtml: '王利明 [Wang Liming], \u00ab合同法研究\u00bb [Research on Contract Law] (中国人民大学出版社 [China Renmin University Press], 2015) 45.',
    subsequentHtml: '王利明 [Wang Liming] (n 1) 45.',
    bibSection: 0
  },
  {
    chapter: 24, rule: '24.4.1', name: 'UK — Historical Cobbett’s Parliamentary History override (r 24.4.1)',
    source: {
      type: 'uk-hansard',
      fields: { polity: 'England', seriesTitle: 'Cobbett\u2019s Parliamentary History of England', date: '1558', volume: '1' },
      creators: []
    },
    cite: { pinpoint: 'col 633' },
    firstHtml: 'England, <i>Cobbett\u2019s Parliamentary History of England</i>, 1558, vol 1, col 633.',
    bibSection: 4
  },
  {
    chapter: 25, rule: '25.1.5.1', name: 'US — Circuit ordinal superscript (1st Cir, r 25.1.5.1)',
    source: {
      type: 'us-case',
      fields: { caseName: 'United States v Jones', volume: '615', reporter: 'F 3d', firstPage: '544', court: '1st Cir', year: '2010' },
      creators: []
    },
    cite: { pinpoint: '550' },
    firstHtml: '<i>United States v Jones</i>, 615 F 3d 544, 550 (1<sup>st</sup> Cir, 2010).',
    bibSection: 1
  },
  {
    chapter: 25, rule: '25.3.1', name: 'US — Unnamed Roman session law (Act of 29 January 1937, r 25.3.1)',
    source: {
      type: 'us-session-law',
      fields: { title: 'Act of 29 January 1937', unnamed: true, lawNumber: 'ch 7', volume: '50', sessionSeries: 'Stat', firstPage: '5' },
      creators: []
    },
    cite: {},
    firstHtml: 'Act of 29 January 1937, ch 7, 50 Stat 5.',
    bibSection: 2
  },
  {
    chapter: 25, rule: '25.5.1', name: 'US — Federal Register comma before pinpoint (r 25.5.1)',
    source: {
      type: 'us-reg',
      fields: { codeTitle: '74', codeName: 'Fed Reg', sections: '68983', date: '30 December 2009' },
      creators: []
    },
    cite: { pinpoint: '68985' },
    firstHtml: '74 Fed Reg 68983, 68985 (30 December 2009).',
    bibSection: 2
  },
  {
    chapter: 26, rule: '26.4', name: 'Non-English secondary book with [English Title] (r 26.4)',
    source: {
      type: 'book',
      fields: { title: 'Der Reformvertrag von Lissabon', titleEnglish: 'The Reform Treaty of Lisbon', publisher: 'Nomos', year: '2009' },
      creators: [{ role: 'author', first: 'J\u00fcrgen', last: 'Schwarze' }]
    },
    cite: { pinpoint: '181' },
    firstHtml: 'J\u00fcrgen Schwarze, <i>Der Reformvertrag von Lissabon</i> [The Reform Treaty of Lisbon] (Nomos, 2009) 181.',
    bibSection: 0
  }
];
