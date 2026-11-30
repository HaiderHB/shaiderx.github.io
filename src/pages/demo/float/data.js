// Fictional sample company for the Float demo: "Northwind Studio", a 40-person Toronto design and
// product studio, three months of corporate card spend (August to October 2026, about 300
// transactions), card limits, team budgets, a vendor list and a few bills in accounts payable.
// Everything is generated from a fixed seed, so the page, the API and the eval gold answers all see
// the same ledger. Amounts are integer cents in CAD. Nothing here is real Float data.

export const COMPANY = {
  name: 'Northwind Studio',
  city: 'Toronto',
  employees: 40,
  currency: 'CAD',
  asOf: '2026-11-03',
  asOfLabel: 'Nov 3, 2026',
  user: 'Sam Whitfield',
  userRole: 'Finance lead',
};

export const MONTHS = [
  { id: '2026-08', label: 'August', short: 'Aug' },
  { id: '2026-09', label: 'September', short: 'Sep' },
  { id: '2026-10', label: 'October', short: 'Oct' },
];

export const TEAMS = ['Design', 'Engineering', 'Marketing', 'Sales', 'Operations', 'Leadership'];

export const CATEGORIES = [
  'Software',
  'Cloud hosting',
  'Advertising',
  'Travel',
  'Meals',
  'Office supplies',
  'Equipment',
  'Printing',
  'Shipping',
  'Events',
];

export const PEOPLE = [
  { id: 'dana', name: 'Dana Okafor', team: 'Leadership', role: 'CEO' },
  { id: 'sam', name: 'Sam Whitfield', team: 'Leadership', role: 'Finance lead' },
  { id: 'maya', name: 'Maya Chen', team: 'Design', role: 'Design director' },
  { id: 'leo', name: 'Leo Martins', team: 'Design', role: 'Product designer' },
  { id: 'aisha', name: 'Aisha Rahman', team: 'Design', role: 'Brand designer' },
  { id: 'ravi', name: 'Ravi Patel', team: 'Engineering', role: 'Engineering lead' },
  { id: 'jonas', name: 'Jonas Berg', team: 'Engineering', role: 'Developer' },
  { id: 'mei', name: 'Mei Tanaka', team: 'Engineering', role: 'Developer' },
  { id: 'priya', name: 'Priya Nair', team: 'Marketing', role: 'Marketing lead' },
  { id: 'chloe', name: 'Chloé Tremblay', team: 'Marketing', role: 'Content marketer' },
  { id: 'marcus', name: 'Marcus Reid', team: 'Sales', role: 'Head of sales' },
  { id: 'hannah', name: 'Hannah Kim', team: 'Sales', role: 'Account executive' },
  { id: 'tom', name: 'Tom Gallagher', team: 'Operations', role: 'Office manager' },
  { id: 'nadia', name: 'Nadia Haddad', team: 'Operations', role: 'People and ops' },
];

/** Cards: one physical card per cardholder plus three virtual vendor cards. Limits are monthly, cents (null = none). */
export const CARDS = [
  ...PEOPLE.map(person => ({
    id: `card-${person.id}`,
    label: `${person.name}'s card`,
    kind: 'physical',
    holder: person.id,
    team: person.team,
    last4: String(4000 + ((person.id.charCodeAt(0) * 37 + person.id.length * 101) % 5999)).slice(-4),
    limit: ['dana', 'maya', 'marcus', 'ravi', 'priya', 'tom'].includes(person.id) ? 1000000 : 300000,
  })),
  { id: 'card-design-saas', label: 'Design SaaS', kind: 'virtual', holder: 'maya', team: 'Design', last4: '7721', limit: null },
  { id: 'card-eng-cloud', label: 'Engineering cloud', kind: 'virtual', holder: 'ravi', team: 'Engineering', last4: '3108', limit: 800000 },
  { id: 'card-marketing-ads', label: 'Marketing ads', kind: 'virtual', holder: 'priya', team: 'Marketing', last4: '5530', limit: 900000 },
];

// billing: monthly | annual | usage | one-off. tax: the HST share of the charge (Ontario 13%),
// 0 for foreign vendors not registered for GST/HST.
export const VENDORS = [
  { name: 'Slack', category: 'Software', country: 'US', billing: 'monthly', tax: 0.13 },
  { name: 'Google Workspace', category: 'Software', country: 'IE', billing: 'monthly', tax: 0.13 },
  { name: '1Password', category: 'Software', country: 'CA', billing: 'monthly', tax: 0.13 },
  { name: 'Zoom', category: 'Software', country: 'US', billing: 'monthly', tax: 0.13 },
  { name: 'GitHub', category: 'Software', country: 'US', billing: 'monthly', tax: 0.13 },
  { name: 'Linear', category: 'Software', country: 'US', billing: 'monthly', tax: 0 },
  { name: 'Sentry', category: 'Software', country: 'US', billing: 'monthly', tax: 0 },
  { name: 'HubSpot', category: 'Software', country: 'US', billing: 'monthly', tax: 0.13 },
  { name: 'Canva', category: 'Software', country: 'AU', billing: 'monthly', tax: 0.13 },
  { name: 'Semrush', category: 'Software', country: 'US', billing: 'monthly', tax: 0 },
  { name: 'Pipedrive', category: 'Software', country: 'EE', billing: 'monthly', tax: 0.13 },
  { name: 'LinkedIn Sales Navigator', category: 'Software', country: 'US', billing: 'monthly', tax: 0.13 },
  { name: 'Adobe Creative Cloud', category: 'Software', country: 'IE', billing: 'annual', tax: 0.13 },
  { name: 'Miro', category: 'Software', country: 'NL', billing: 'monthly', tax: 0.13 },
  { name: 'Loom', category: 'Software', country: 'US', billing: 'monthly', tax: 0 },
  { name: 'Unsplash+', category: 'Software', country: 'CA', billing: 'monthly', tax: 0.13 },
  { name: 'Framer', category: 'Software', country: 'NL', billing: 'monthly', tax: 0 },
  { name: 'Runway', category: 'Software', country: 'US', billing: 'monthly', tax: 0 },
  { name: 'Midjourney', category: 'Software', country: 'US', billing: 'monthly', tax: 0 },
  { name: 'Spline', category: 'Software', country: 'US', billing: 'monthly', tax: 0 },
  { name: 'AWS', category: 'Cloud hosting', country: 'US', billing: 'usage', tax: 0.13 },
  { name: 'Vercel', category: 'Cloud hosting', country: 'US', billing: 'usage', tax: 0 },
  { name: 'Atlas Cloud Hosting', category: 'Cloud hosting', country: 'CA', billing: 'monthly', tax: 0.13 },
  { name: 'Atlas Print Co.', category: 'Printing', country: 'CA', billing: 'one-off', tax: 0.13 },
  { name: 'Google Ads', category: 'Advertising', country: 'IE', billing: 'usage', tax: 0.13 },
  { name: 'LinkedIn Ads', category: 'Advertising', country: 'US', billing: 'usage', tax: 0.13 },
  { name: 'Meta Ads', category: 'Advertising', country: 'IE', billing: 'usage', tax: 0.13 },
  { name: 'Air Canada', category: 'Travel', country: 'CA', billing: 'one-off', tax: 0.13 },
  { name: 'Porter Airlines', category: 'Travel', country: 'CA', billing: 'one-off', tax: 0.13 },
  { name: 'VIA Rail', category: 'Travel', country: 'CA', billing: 'one-off', tax: 0.13 },
  { name: 'Uber', category: 'Travel', country: 'CA', billing: 'one-off', tax: 0.13 },
  { name: 'Fairmont Royal York', category: 'Travel', country: 'CA', billing: 'one-off', tax: 0.13 },
  { name: 'Hotel Le Germain Montréal', category: 'Travel', country: 'CA', billing: 'one-off', tax: 0.13 },
  { name: 'Pai Northern Thai', category: 'Meals', country: 'CA', billing: 'one-off', tax: 0.13 },
  { name: 'Terroni', category: 'Meals', country: 'CA', billing: 'one-off', tax: 0.13 },
  { name: 'Bar Isabel', category: 'Meals', country: 'CA', billing: 'one-off', tax: 0.13 },
  { name: 'Uber Eats', category: 'Meals', country: 'CA', billing: 'one-off', tax: 0.13 },
  { name: 'Balzac’s Coffee', category: 'Meals', country: 'CA', billing: 'one-off', tax: 0.13 },
  { name: 'Staples', category: 'Office supplies', country: 'CA', billing: 'one-off', tax: 0.13 },
  { name: 'Amazon.ca', category: 'Office supplies', country: 'CA', billing: 'one-off', tax: 0.13 },
  { name: 'Grand & Toy', category: 'Office supplies', country: 'CA', billing: 'one-off', tax: 0.13 },
  { name: 'Apple Store', category: 'Equipment', country: 'CA', billing: 'one-off', tax: 0.13 },
  { name: 'Best Buy', category: 'Equipment', country: 'CA', billing: 'one-off', tax: 0.13 },
  { name: 'Canada Post', category: 'Shipping', country: 'CA', billing: 'one-off', tax: 0.13 },
  { name: 'FedEx', category: 'Shipping', country: 'CA', billing: 'one-off', tax: 0.13 },
  { name: 'Eventbrite', category: 'Events', country: 'CA', billing: 'one-off', tax: 0.13 },
];

export const vendorByName = name => VENDORS.find(vendor => vendor.name === name);

/** Monthly team budgets, cents. */
export const BUDGETS = [
  { team: 'Design', monthly: 400000 },
  { team: 'Engineering', monthly: 900000 },
  { team: 'Marketing', monthly: 1000000 },
  { team: 'Sales', monthly: 650000 },
  { team: 'Operations', monthly: 650000 },
  { team: 'Leadership', monthly: 150000 },
];

/** Bills waiting in accounts payable (not card spend). */
export const BILLS = [
  { id: 'bill-101', vendor: 'Kensington Lofts Ltd.', what: 'November office rent', amount: 1469000, due: '2026-11-01', status: 'paid' },
  { id: 'bill-102', vendor: 'Ledger & Co. CPA', what: 'Q3 bookkeeping and HST filing', amount: 418100, due: '2026-11-10', status: 'awaiting approval' },
  { id: 'bill-103', vendor: 'Brightline Legal LLP', what: 'Client contract review', amount: 271200, due: '2026-11-14', status: 'scheduled' },
  { id: 'bill-104', vendor: 'Atlas Print Co.', what: 'Trade show banners and booklets', amount: 186450, due: '2026-11-18', status: 'awaiting approval' },
  { id: 'bill-105', vendor: 'Northstar Insurance', what: 'Commercial liability, annual', amount: 642000, due: '2026-11-30', status: 'scheduled' },
  { id: 'bill-106', vendor: 'Toronto Hydro', what: 'October electricity', amount: 61873, due: '2026-11-21', status: 'scheduled' },
];

// ---- generator ------------------------------------------------------------------------------

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DAYS_IN = { '2026-08': 31, '2026-09': 30, '2026-10': 31 };
const pad = n => String(n).padStart(2, '0');
const personById = id => PEOPLE.find(person => person.id === id);

// Recurring charges: [merchant, card, day, cents per month (Aug, Sep, Oct; null = no charge)]
const RECURRING = [
  ['Google Workspace', 'card-tom', 1, [100800, 100800, 107000]],
  ['Slack', 'card-tom', 3, [114000, 114000, 142500]],
  ['1Password', 'card-tom', 5, [24000, 24000, 25600]],
  ['Zoom', 'card-tom', 9, [26000, 26000, 26000]],
  ['GitHub', 'card-eng-cloud', 2, [84000, 84000, 88200]],
  ['Linear', 'card-eng-cloud', 4, [40000, 40000, 40000]],
  ['Sentry', 'card-eng-cloud', 6, [16000, 16000, 16000]],
  ['AWS', 'card-eng-cloud', 3, [318744, 335219, 341087]],
  ['Vercel', 'card-eng-cloud', 7, [25900, 27645, 26830]],
  ['Atlas Cloud Hosting', 'card-eng-cloud', 12, [18900, 18900, 18900]],
  ['HubSpot', 'card-priya', 8, [115000, 115000, 115000]],
  ['Canva', 'card-chloe', 11, [16000, 16000, 16000]],
  ['Semrush', 'card-priya', 14, [18000, 18000, 18000]],
  ['Pipedrive', 'card-marcus', 10, [42000, 42000, 42000]],
  ['LinkedIn Sales Navigator', 'card-hannah', 13, [13000, 13000, 13000]],
  // Adobe: monthly team plan until September, then switched to an annual plan paid up front
  ['Adobe Creative Cloud', 'card-maya', 15, [52000, 52000, 624000]],
  ['Miro', 'card-design-saas', 4, [19000, 19000, 19000]],
  ['Loom', 'card-design-saas', 6, [15000, 15000, 15000]],
  ['Unsplash+', 'card-design-saas', 9, [12000, 12000, 12000]],
  // New in October on the design SaaS card
  ['Framer', 'card-design-saas', 7, [null, null, 36000]],
  ['Runway', 'card-design-saas', 12, [null, null, 21300]],
  ['Midjourney', 'card-design-saas', 16, [null, null, 16380]],
  ['Spline', 'card-design-saas', 21, [null, null, 9500]],
  // A second Loom plan on a designer's own card: the same tool paid twice
  ['Loom', 'card-leo', 18, [null, null, 15000]],
  ['Google Ads', 'card-marketing-ads', 1, [264500, 281230, 296845]],
  ['LinkedIn Ads', 'card-marketing-ads', 2, [118000, 96500, 142000]],
  ['Meta Ads', 'card-marketing-ads', 5, [71250, 84900, 66400]],
];

// Variable spend pools: [merchant, min dollars, max dollars, weight]
const POOLS = {
  Meals: [['Pai Northern Thai', 38, 240, 3], ['Terroni', 45, 310, 3], ['Bar Isabel', 60, 380, 2], ['Uber Eats', 22, 140, 4], ['Balzac’s Coffee', 8, 46, 5]],
  Travel: [['Air Canada', 320, 980, 2], ['Porter Airlines', 210, 560, 3], ['VIA Rail', 90, 240, 2], ['Uber', 14, 62, 6], ['Fairmont Royal York', 280, 720, 1], ['Hotel Le Germain Montréal', 260, 610, 2]],
  'Office supplies': [['Staples', 25, 240, 3], ['Amazon.ca', 18, 310, 4], ['Grand & Toy', 40, 180, 2]],
  Equipment: [['Best Buy', 89, 640, 3], ['Apple Store', 1299, 3499, 1]],
  Shipping: [['Canada Post', 18, 95, 3], ['FedEx', 35, 140, 2]],
  Printing: [['Atlas Print Co.', 120, 640, 1]],
  Events: [['Eventbrite', 120, 450, 1]],
};

// Who spends on what: [person, [[category, count per month]]]
const HABITS = [
  ['dana', [['Meals', 3], ['Travel', 3]]],
  ['sam', [['Meals', 1], ['Office supplies', 1]]],
  ['maya', [['Meals', 2], ['Travel', 1]]],
  ['leo', [['Meals', 2], ['Office supplies', 1]]],
  ['aisha', [['Meals', 1], ['Printing', 1]]],
  ['ravi', [['Meals', 2], ['Equipment', 1]]],
  ['jonas', [['Meals', 2], ['Equipment', 1]]],
  ['mei', [['Meals', 1]]],
  ['priya', [['Meals', 2], ['Events', 1], ['Printing', 1]]],
  ['chloe', [['Meals', 2], ['Events', 1]]],
  ['marcus', [['Meals', 4], ['Travel', 5]]],
  ['hannah', [['Meals', 3], ['Travel', 4]]],
  ['tom', [['Office supplies', 4], ['Shipping', 3], ['Meals', 2], ['Equipment', 1]]],
  ['nadia', [['Meals', 3], ['Office supplies', 2], ['Events', 1]]],
];

// October receipts still missing on the books, by cardholder (count of their October charges)
const OCTOBER_MISSING = { leo: 2, marcus: 4, hannah: 3, chloe: 1, jonas: 2, tom: 2 };

function pickWeighted(rand, pool) {
  const total = pool.reduce((sum, item) => sum + item[3], 0);
  let roll = rand() * total;
  for (const item of pool) {
    roll -= item[3];
    if (roll <= 0) return item;
  }
  return pool[pool.length - 1];
}

const taxOf = (amount, rate) => (rate ? Math.round((amount * rate) / (1 + rate)) : 0);

function generate() {
  const rand = mulberry32(20261103);
  const rows = [];

  MONTHS.forEach((month, monthIndex) => {
    for (const [merchant, cardId, day, amounts] of RECURRING) {
      const amount = amounts[monthIndex];
      if (amount == null) continue;
      const card = CARDS.find(item => item.id === cardId);
      rows.push({ date: `${month.id}-${pad(day)}`, merchant, cardId, holder: card.holder, team: card.team, amount, recurring: true });
    }
    for (const [personId, habits] of HABITS) {
      const person = personById(personId);
      for (const [category, perMonth] of habits) {
        // A little month-to-month variation in how often people spend
        const count = Math.max(0, perMonth + (rand() < 0.3 ? 1 : 0) - (rand() < 0.2 && perMonth > 1 ? 1 : 0));
        for (let i = 0; i < count; i++) {
          const [merchant, min, max] = pickWeighted(rand, POOLS[category]);
          const dollars = min + (max - min) * Math.pow(rand(), 1.4);
          const amount = Math.round(dollars * 100) - (rand() < 0.5 ? 0 : Math.round(rand() * 99));
          const day = 1 + Math.floor(rand() * (DAYS_IN[month.id] - 1));
          rows.push({ date: `${month.id}-${pad(day)}`, merchant, cardId: `card-${personId}`, holder: personId, team: person.team, amount: Math.max(450, amount), recurring: false });
        }
      }
    }
  });

  // A few one-offs that make the story: a laptop for the new hire, a client dinner, the trade show booth
  rows.push({ date: '2026-10-20', merchant: 'Apple Store', cardId: 'card-tom', holder: 'tom', team: 'Operations', amount: 279900, recurring: false });
  rows.push({ date: '2026-09-24', merchant: 'Eventbrite', cardId: 'card-priya', holder: 'priya', team: 'Marketing', amount: 149500, recurring: false });

  rows.sort((a, b) => (a.date === b.date ? a.merchant.localeCompare(b.merchant) : a.date.localeCompare(b.date)));

  // Receipts: SaaS and ads email their receipts (auto-matched); people's own spend mostly has one
  const octoberSeen = {};
  const result = rows.map((row, index) => {
    const vendor = vendorByName(row.merchant);
    let receipt = row.recurring ? true : rand() > 0.06;
    if (row.date.startsWith('2026-10') && !row.recurring) receipt = true;
    return {
      id: `t${String(index + 1).padStart(3, '0')}`,
      date: row.date,
      month: row.date.slice(0, 7),
      merchant: row.merchant,
      category: vendor.category,
      cardId: row.cardId,
      holder: row.holder,
      team: row.team,
      amount: row.amount,
      tax: taxOf(row.amount, vendor.tax),
      receipt,
    };
  });

  // October: mark the latest charges of six cardholders as missing receipts
  for (const [personId, count] of Object.entries(OCTOBER_MISSING)) {
    const theirs = result.filter(row => row.month === '2026-10' && row.holder === personId && row.cardId === `card-${personId}` && vendorByName(row.merchant).billing !== 'monthly');
    theirs.slice(-count).forEach(row => {
      row.receipt = false;
      octoberSeen[personId] = (octoberSeen[personId] || 0) + 1;
    });
  }
  return result;
}

export const TRANSACTIONS = generate();

export const personName = id => personById(id)?.name || id;
export const cardById = id => CARDS.find(card => card.id === id);
export const cardLabel = id => {
  const card = cardById(id);
  if (!card) return id;
  return card.kind === 'virtual' ? `${card.label} (virtual ··${card.last4})` : `${personName(card.holder)} ··${card.last4}`;
};
export const monthLabel = id => MONTHS.find(month => month.id === id)?.label || id;
export const txnById = id => TRANSACTIONS.find(row => row.id === id);
