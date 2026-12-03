// Fifteen synthetic payer authorization letters for ABA therapy, with ground truth. Every payer, client,
// member ID and number here is fictional. Letters are built from five payer formats (a commercial plan's
// table, a Medicaid MCO's prose in hours, a military health plan's six-month letter, a commercial portal
// printout, an amended Medicaid letter) and each case adds the traps real letters have: hours instead of
// units, requested vs approved columns, a pending code, fax OCR noise, two end dates, an implied end date.
// Shared by the page (samples), the extract route's eval script and the tracker.

export const TODAY = '2026-12-03';

const pad = value => String(value).padStart(2, '0');
/** ISO date -> MM/DD/YYYY */
export const us = iso => {
  const [y, m, d] = iso.split('-');
  return `${m}/${d}/${y}`;
};
const longDate = iso =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
const comma = n => Number(n).toLocaleString('en-US');

const CPT_NAMES = {
  97151: 'Behavior identification assessment',
  97153: 'Adaptive behavior treatment by protocol',
  97155: 'Adaptive behavior treatment with protocol modification',
  97156: 'Family adaptive behavior treatment guidance',
};

// --- format 1: commercial plan, table of units -------------------------------------------------------

function bluecrest(c) {
  const g = c.gold;
  const rows = c.rows
    .map(row => {
      const desc = SHORT_NAMES[row.cpt].padEnd(46);
      const req = c.requestedColumn ? `${String(row.requested ?? '').padStart(9)}   ` : '';
      const units = String(row.status === 'approved' ? comma(row.units) : row.status.toUpperCase()).padStart(9);
      return `${row.cpt}   ${desc} ${req}${units}     ${row.limit || '—'}`;
    })
    .join('\n');
  return `BLUECREST HEALTH PLAN
Utilization Management Department
PO Box 4410, Dayton, OH 45401  ·  Fax 1-800-555-0142

NOTICE OF AUTHORIZATION: ${c.requestedColumn ? 'APPROVED IN PART' : 'APPROVED'}
Date of notice: ${us(c.noticeDate)}

Member name:          ${g.clientName.split(' ').reverse().join(', ').toUpperCase()}
Date of birth:        ${us(c.dob)}
Member ID:            ${g.memberId}
Group number:         ${c.group}
Requesting provider:  ${c.provider}
Authorization #:      ${g.authNumber}
Service:              Applied Behavior Analysis, outpatient / home
Approved period:      ${us(g.startDate)} - ${us(g.endDate)}

CPT     Description                                    ${c.requestedColumn ? 'Requested   ' : ''} Approved     Frequency limit
${rows}

One unit equals 15 minutes. Units not used by the end of the approved period do not
carry over and cannot be billed.${c.requestedColumn ? `\nThe approved amount for 97153 is less than requested. You may request a peer-to-peer\nreview within 14 days of this notice.` : ''}
${c.footerEnd ? `\nThis authorization expires ${us(c.footerEnd)}. Submit re-authorization requests with\nupdated treatment plan and progress notes at least 21 days before expiration.` : `\nSubmit re-authorization requests with an updated treatment plan and progress notes at\nleast 21 days before the end of the approved period.`}

Questions: Provider Services 1-800-555-0177, Monday-Friday 8 am-6 pm ET.
This notice is not a guarantee of payment. Benefits are subject to eligibility on the
date of service.`;
}

// --- format 2: Medicaid MCO, prose in hours ------------------------------------------------------------

function lonestar(c) {
  const g = c.gold;
  const lines = c.rows
    .map(row => {
      if (row.status === 'pending')
        return `  - ${row.cpt} ${CPT_NAMES[row.cpt]}: PENDING medical director review. Not approved\n    at this time; a separate determination will follow.`;
      const total =
        row.totalAs === 'units'
          ? `${comma(row.units)} units for this period`
          : `up to ${comma(row.units / 4)} hours for this period`;
      const weekly = row.weeklyHours
        ? `${row.weeklyHours} ${row.weeklyHours === 1 ? 'hour' : 'hours'} per week, `
        : '';
      return `  - ${row.cpt} ${CPT_NAMES[row.cpt]}: ${weekly}${total}.`;
    })
    .join('\n');
  const fax = c.fax ? '*** FAXED COPY · page 1 of 1 · received 10:42 ***\n' : '';
  return `${fax}LONE STAR COMMUNITY CARE
A Medicaid managed care plan
1200 Commerce Street, Suite 300, Austin, TX 78701

${longDate(c.noticeDate)}

${c.provider}
Attn: Intake / Authorizations

RE: Prior authorization decision
Member: ${g.clientName}
Medicaid ID: ${c.memberIdPrinted || g.memberId}
Date of birth: ${us(c.dob)}
Reference number: ${c.authPrinted || g.authNumber}

Dear Provider,

We reviewed your request for Applied Behavior Analysis (ABA) services for the member
named above. Decision: ${c.partial ? 'APPROVED IN PART' : 'APPROVED'}.

Dates of service: ${us(g.startDate)} through ${us(g.endDate)}

Approved services:
${lines}
${c.partial ? `\nYou requested ${c.partial.requestedHours} hours per week of 97153. We approved ${c.partial.approvedHours} hours per week based on\nthe documentation submitted. You may appeal within 60 days of this letter.\n` : ''}
Please bill in 15-minute units. Services after the last date of service above need a
new authorization. The member must be eligible for Medicaid on each date of service.

Sincerely,
Utilization Management, Lone Star Community Care
Provider line: 1-888-555-0123`;
}

// --- format 3: military health plan, six-month letter ---------------------------------------------------

function asfhp(c) {
  const g = c.gold;
  const rows = c.rows
    .map(row => {
      const label = `${row.cpt}  ${CPT_NAMES[row.cpt]} `.padEnd(64, '.');
      const extra = row.note ? `  (${row.note})` : '';
      return `${label} ${comma(row.units)} units${extra}`;
    })
    .join('\n');
  const period = c.impliedEnd
    ? `Authorized period: six (6) months beginning ${us(g.startDate)}`
    : `Authorized period: six (6) months, ${us(g.startDate)} to ${us(g.endDate)}`;
  return `ARMED SERVICES FAMILY HEALTH PLAN · EAST REGION
Autism Care Program
Authorization letter · Issued ${us(c.noticeDate)}

Sponsor DoD ID: ${c.sponsorId}
Beneficiary: ${g.clientName.toUpperCase()}
Beneficiary ID: ${g.memberId}
Beneficiary date of birth: ${us(c.dob)}
Authorized ABA provider: ${c.provider}

Authorization number: ${g.authNumber}
${period}

Services authorized (15-minute units, for the whole authorized period):
${rows}
${c.weeklyNote ? `\n${c.weeklyNote}\n` : ''}
Outcome measures (Vineland-3, SRS-2, PDDBI) and an updated treatment plan are due with the
re-authorization request no later than 30 days before this authorization ends.
Units may not be moved between procedure codes.`;
}

// --- format 4: commercial portal printout ---------------------------------------------------------------

function meridian(c) {
  const g = c.gold;
  const rows = c.rows
    .map(
      row =>
        `  Line ${row.line}  Proc ${row.cpt}  ${row.status === 'denied' ? 'Status DENIED      Qty 0' : `Status APPROVED    Qty ${row.qty}`}${row.max ? `  Max/wk ${row.max}` : ''}${row.status === 'denied' ? '  Reason: not medically necessary at this time' : ''}`
    )
    .join('\n');
  return `MERIDIAN MUTUAL · Provider Portal · Authorization detail
Printed ${c.noticeDate} 09:14 by ${c.printedBy}
----------------------------------------------------------------------
Auth ID ............ ${g.authNumber}
Status ............. CERTIFIED
Patient ............ ${g.clientName}
Subscriber ID ...... ${g.memberId}
Patient DOB ........ ${c.dob}
Servicing provider . ${c.provider}
Effective .......... ${g.startDate}
Expires ............ ${g.endDate}
Place of service ... 12 (home), 11 (office)
----------------------------------------------------------------------
Service lines (Qty in units of 15 min unless marked HR)
${rows}
----------------------------------------------------------------------
Notes: Concurrent review required for continued services. Upload progress
notes and treatment plan to the portal before Expires date.`;
}

// --- format 5: amended Medicaid letter ------------------------------------------------------------------

function gulfcoast(c) {
  const g = c.gold;
  const rows = c.rows.map(row => `   ${row.cpt}    ${comma(row.units)} units    ${row.limit || 'no weekly limit'}`).join('\n');
  const amended = c.amendedFrom
    ? `AMENDED NOTICE. This letter replaces our letter dated ${us(c.amendedLetterDate)}. The end date of
this authorization has changed from ${us(c.amendedFrom)} to ${us(g.endDate)}. All other terms are unchanged.\n\n`
    : '';
  return `GULF COAST KIDS HEALTH PLAN
Medicaid and CHIP managed care · Houston, TX
Notice date: ${us(c.noticeDate)}

${amended}Child: ${g.clientName}          DOB: ${us(c.dob)}
Plan member number: ${g.memberId}
Prior authorization number: ${g.authNumber}
Provider: ${c.provider}

Authorized period: ${us(g.startDate)} through ${us(g.endDate)}

   CPT      Total approved    Weekly limit
${rows}

Units are 15 minutes. Do not bill units above the weekly limit even if total units remain.
Call 1-877-555-0190 with questions.`;
}

const FORMATS = { bluecrest, lonestar, asfhp, meridian, gulfcoast };

const SHORT_NAMES = {
  97151: 'Behavior identification assessment',
  97153: 'Adaptive behavior tx by protocol, 15 min',
  97155: 'Protocol modification by BCBA, 15 min',
  97156: 'Family treatment guidance, 15 min',
};

const PAYERS = {
  bluecrest: { name: 'Bluecrest Health Plan', kind: 'Commercial plan' },
  lonestar: { name: 'Lone Star Community Care', kind: 'Medicaid MCO' },
  asfhp: { name: 'Armed Services Family Health Plan', kind: 'Military health plan' },
  meridian: { name: 'Meridian Mutual', kind: 'Commercial portal printout' },
  gulfcoast: { name: 'Gulf Coast Kids Health Plan', kind: 'Medicaid MCO, amended' },
};

const PROVIDER = 'Brightside Behavioral, PLLC (sample practice)';

/**
 * gold.units: approved 15-minute units per CPT (0 = listed but not approved).
 * gold.weekly97153: the weekly cap on 97153 in units, or null when the letter has none.
 */
const CASES = [
  {
    id: 'ellis',
    format: 'bluecrest',
    sample: true,
    hard: 'Two different end dates in one letter',
    noticeDate: '2026-10-02',
    dob: '2020-03-14',
    group: '88120',
    provider: PROVIDER,
    footerEnd: '2027-04-06',
    gold: {
      clientName: 'Jordan Ellis',
      memberId: 'BCH774209153',
      authNumber: 'UM26-0418833',
      startDate: '2026-10-06',
      endDate: '2027-04-05',
      units: { 97153: 2080, 97155: 208, 97156: 104 },
      weekly97153: 80,
    },
    rows: [
      { cpt: 97153, units: 2080, status: 'approved', limit: '80 units/week' },
      { cpt: 97155, units: 208, status: 'approved', limit: '8 units/week' },
      { cpt: 97156, units: 104, status: 'approved' },
    ],
  },
  {
    id: 'navarro',
    format: 'lonestar',
    sample: true,
    hard: 'Hours, not units; requested vs approved; one code pending',
    noticeDate: '2026-09-11',
    dob: '2019-07-22',
    provider: PROVIDER,
    partial: { requestedHours: 30, approvedHours: 20 },
    gold: {
      clientName: 'Riley Navarro',
      memberId: '512209441',
      authNumber: 'LSC-PA-2026-118204',
      startDate: '2026-09-15',
      endDate: '2027-03-14',
      units: { 97153: 2080, 97155: 0, 97156: 104 },
      weekly97153: 80,
    },
    rows: [
      { cpt: 97153, units: 2080, weeklyHours: 20 },
      { cpt: 97155, status: 'pending' },
      { cpt: 97156, units: 104, weeklyHours: 1 },
    ],
  },
  {
    id: 'whitaker',
    format: 'asfhp',
    sample: true,
    hard: 'End date never printed; two ID numbers',
    noticeDate: '2026-10-27',
    dob: '2021-01-09',
    sponsorId: '1288407719',
    provider: PROVIDER,
    impliedEnd: true,
    weeklyNote: '97153 may not exceed 60 units in any calendar week.',
    gold: {
      clientName: 'Sam Whitaker',
      memberId: 'ASF4410228703',
      authNumber: 'E26-ACP-0091772',
      startDate: '2026-11-01',
      endDate: '2027-04-30',
      units: { 97151: 32, 97153: 1560, 97155: 156, 97156: 48 },
      weekly97153: 60,
    },
    rows: [
      { cpt: 97151, units: 32 },
      { cpt: 97153, units: 1560 },
      { cpt: 97155, units: 156 },
      { cpt: 97156, units: 48, note: 'at least 6 sessions per period' },
    ],
  },
  {
    id: 'chen',
    format: 'meridian',
    hard: 'Portal printout, ISO dates, dotted labels',
    noticeDate: '2026-11-12',
    dob: '2020-06-30',
    printedBy: 'intake03',
    provider: PROVIDER,
    gold: {
      clientName: 'Avery Chen',
      memberId: 'MM0093318842',
      authNumber: 'A2611-55873',
      startDate: '2026-11-16',
      endDate: '2027-05-15',
      units: { 97153: 1820, 97155: 182, 97156: 52 },
      weekly97153: 70,
    },
    rows: [
      { line: 1, cpt: 97153, qty: '1820', max: '70' },
      { line: 2, cpt: 97155, qty: '182', max: '7' },
      { line: 3, cpt: 97156, qty: '52' },
    ],
  },
  {
    id: 'patel',
    format: 'gulfcoast',
    hard: 'Amended letter: old and new end dates',
    noticeDate: '2026-11-20',
    amendedLetterDate: '2026-08-04',
    amendedFrom: '2027-01-31',
    dob: '2018-12-02',
    provider: PROVIDER,
    gold: {
      clientName: 'Nina Patel',
      memberId: 'GCK-40917735',
      authNumber: 'GC26-PA-77310',
      startDate: '2026-08-01',
      endDate: '2027-02-28',
      units: { 97153: 2400, 97155: 240, 97156: 120 },
      weekly97153: 80,
    },
    rows: [
      { cpt: 97153, units: 2400, limit: '80 units' },
      { cpt: 97155, units: 240, limit: '8 units' },
      { cpt: 97156, units: 120 },
    ],
  },
  {
    id: 'ortiz',
    format: 'lonestar',
    hard: 'Fax copy: a letter O inside the Medicaid ID',
    noticeDate: '2026-10-19',
    dob: '2020-09-03',
    provider: PROVIDER,
    fax: true,
    memberIdPrinted: '5O8817342',
    gold: {
      clientName: 'Mateo Ortiz',
      memberId: '508817342',
      authNumber: 'LSC-PA-2026-120577',
      startDate: '2026-10-26',
      endDate: '2027-04-25',
      units: { 97153: 2600, 97155: 208, 97156: 104 },
      weekly97153: 100,
    },
    rows: [
      { cpt: 97153, units: 2600, weeklyHours: 25 },
      { cpt: 97155, units: 208, weeklyHours: 2 },
      { cpt: 97156, units: 104, weeklyHours: 1 },
    ],
  },
  {
    id: 'kim',
    format: 'bluecrest',
    hard: 'Assessment-only authorization, 30 days',
    noticeDate: '2026-11-24',
    dob: '2022-02-18',
    group: '41007',
    provider: PROVIDER,
    gold: {
      clientName: 'Hana Kim',
      memberId: 'BCH118830476',
      authNumber: 'UM26-0502117',
      startDate: '2026-12-01',
      endDate: '2026-12-30',
      units: { 97151: 32 },
      weekly97153: null,
    },
    rows: [{ cpt: 97151, units: 32, status: 'approved', limit: '—' }],
  },
  {
    id: 'brooks',
    format: 'asfhp',
    hard: 'Sponsor ID next to the beneficiary ID',
    noticeDate: '2026-08-21',
    dob: '2019-04-27',
    sponsorId: '1093355210',
    provider: PROVIDER,
    gold: {
      clientName: 'Eli Brooks',
      memberId: 'ASF4410551902',
      authNumber: 'E26-ACP-0087415',
      startDate: '2026-09-01',
      endDate: '2027-02-28',
      units: { 97153: 2080, 97155: 208, 97156: 52 },
      weekly97153: null,
    },
    rows: [
      { cpt: 97153, units: 2080 },
      { cpt: 97155, units: 208 },
      { cpt: 97156, units: 52, note: 'at least 6 sessions per period' },
    ],
  },
  {
    id: 'nguyen',
    format: 'meridian',
    hard: 'One service line denied',
    noticeDate: '2026-10-30',
    dob: '2021-11-11',
    printedBy: 'bcba.l',
    provider: PROVIDER,
    gold: {
      clientName: 'Linh Nguyen',
      memberId: 'MM0071204459',
      authNumber: 'A2610-49122',
      startDate: '2026-11-02',
      endDate: '2027-05-01',
      units: { 97153: 1560, 97155: 0, 97156: 52 },
      weekly97153: 60,
    },
    rows: [
      { line: 1, cpt: 97153, qty: '1560', max: '60' },
      { line: 2, cpt: 97155, status: 'denied' },
      { line: 3, cpt: 97156, qty: '52' },
    ],
  },
  {
    id: 'hughes',
    format: 'lonestar',
    hard: 'Weekly cap in hours, total in units',
    noticeDate: '2026-11-02',
    dob: '2018-05-16',
    provider: PROVIDER,
    gold: {
      clientName: 'Owen Hughes',
      memberId: '577301928',
      authNumber: 'LSC-PA-2026-121930',
      startDate: '2026-11-09',
      endDate: '2027-05-08',
      units: { 97153: 2600, 97155: 260, 97156: 104 },
      weekly97153: 100,
    },
    rows: [
      { cpt: 97153, units: 2600, weeklyHours: 25, totalAs: 'units' },
      { cpt: 97155, units: 260, weeklyHours: 2.5, totalAs: 'units' },
      { cpt: 97156, units: 104, weeklyHours: 1, totalAs: 'units' },
    ],
  },
  {
    id: 'reyes',
    format: 'gulfcoast',
    hard: 'Birth date and start date share a day',
    noticeDate: '2026-10-28',
    dob: '2019-11-02',
    provider: PROVIDER,
    gold: {
      clientName: 'Sofia Reyes',
      memberId: 'GCK-41108264',
      authNumber: 'GC26-PA-80144',
      startDate: '2026-11-02',
      endDate: '2027-05-01',
      units: { 97153: 2080, 97155: 208, 97156: 104 },
      weekly97153: 80,
    },
    rows: [
      { cpt: 97153, units: 2080, limit: '80 units' },
      { cpt: 97155, units: 208, limit: '8 units' },
      { cpt: 97156, units: 104 },
    ],
  },
  {
    id: 'adams',
    format: 'bluecrest',
    hard: 'Requested and approved columns side by side',
    noticeDate: '2026-11-05',
    dob: '2020-10-21',
    group: '88120',
    provider: PROVIDER,
    requestedColumn: true,
    gold: {
      clientName: 'Theo Adams',
      memberId: 'BCH660192834',
      authNumber: 'UM26-0477012',
      startDate: '2026-11-09',
      endDate: '2027-05-08',
      units: { 97153: 2600, 97155: 260, 97156: 104 },
      weekly97153: 100,
    },
    rows: [
      { cpt: 97153, requested: '3,120', units: 2600, status: 'approved', limit: '100 units/week' },
      { cpt: 97155, requested: '260', units: 260, status: 'approved', limit: '10 units/week' },
      { cpt: 97156, requested: '104', units: 104, status: 'approved' },
    ],
  },
  {
    id: 'morgan',
    format: 'asfhp',
    hard: 'Assessment plus treatment, weekly cap in a note',
    noticeDate: '2026-11-18',
    dob: '2022-07-07',
    sponsorId: '1177026643',
    provider: PROVIDER,
    weeklyNote: 'Limit: 97153 no more than 80 units per calendar week.',
    gold: {
      clientName: 'Ruby Morgan',
      memberId: 'ASF4410763318',
      authNumber: 'E26-ACP-0094480',
      startDate: '2026-12-01',
      endDate: '2027-05-31',
      units: { 97151: 24, 97153: 2080, 97155: 208, 97156: 48 },
      weekly97153: 80,
    },
    rows: [
      { cpt: 97151, units: 24 },
      { cpt: 97153, units: 2080 },
      { cpt: 97155, units: 208 },
      { cpt: 97156, units: 48, note: 'at least 6 sessions per period' },
    ],
  },
  {
    id: 'lee',
    format: 'meridian',
    hard: 'One line in hours (HR), the rest in units',
    noticeDate: '2026-09-29',
    dob: '2019-03-25',
    printedBy: 'intake01',
    provider: PROVIDER,
    gold: {
      clientName: 'Jasper Lee',
      memberId: 'MM0088120374',
      authNumber: 'A2609-40318',
      startDate: '2026-10-05',
      endDate: '2027-04-04',
      units: { 97153: 2080, 97155: 208, 97156: 104 },
      weekly97153: 80,
    },
    rows: [
      { line: 1, cpt: 97153, qty: '520 HR', max: '20 HR' },
      { line: 2, cpt: 97155, qty: '208', max: '8' },
      { line: 3, cpt: 97156, qty: '104' },
    ],
  },
  {
    id: 'baker',
    format: 'lonestar',
    hard: 'Fax copy: a letter I inside the reference number',
    noticeDate: '2026-11-09',
    dob: '2021-08-14',
    provider: PROVIDER,
    fax: true,
    authPrinted: 'LSC-PA-2026-12I466',
    gold: {
      clientName: 'Zoe Baker',
      memberId: '590044817',
      authNumber: 'LSC-PA-2026-121466',
      startDate: '2026-11-16',
      endDate: '2027-05-15',
      units: { 97153: 1560, 97155: 156, 97156: 104 },
      weekly97153: 60,
    },
    rows: [
      { cpt: 97153, units: 1560, weeklyHours: 15 },
      { cpt: 97155, units: 156, weeklyHours: 1.5 },
      { cpt: 97156, units: 104, weeklyHours: 1 },
    ],
  },
];

// Letters print the member ID with the payer's punctuation; gold keeps the printed form for those
// that have one, compared after stripping spaces and dashes.
const PRINTED_ID = {
  ellis: 'BCH-7742-09153',
  whitaker: 'ASF 4410 2287 03',
  brooks: 'ASF 4410 5519 02',
  morgan: 'ASF 4410 7633 18',
  kim: 'BCH-1188-30476',
  adams: 'BCH-6601-92834',
  navarro: '512209441',
};

export const LETTERS = CASES.map(c => {
  const printed = PRINTED_ID[c.id];
  const view = printed ? { ...c, gold: { ...c.gold, memberId: printed } } : c;
  const payer = PAYERS[c.format];
  return {
    id: c.id,
    sample: Boolean(c.sample),
    hard: c.hard,
    payer: payer.name,
    payerKind: payer.kind,
    noticeDate: c.noticeDate,
    text: FORMATS[c.format](view),
    gold: { ...c.gold, payer: payer.name },
  };
});

export const letterById = id => LETTERS.find(letter => letter.id === id);
export const SAMPLE_LETTERS = LETTERS.filter(letter => letter.sample);
export { CPT_NAMES, pad };
