// The CFO agent's typed tools over the sample ledger (pure JS: the API route, the page and the eval
// script all run this same code). Every number the agent says comes from here: each tool returns
// "facts" (id, label, value, the transactions behind it) and the LLM may only cite a fact by its id.
// Arguments are checked against the schema in code; a vague vendor name is refused, not guessed.
import {
  BILLS,
  BUDGETS,
  CARDS,
  CATEGORIES,
  COMPANY,
  MONTHS,
  PEOPLE,
  TEAMS,
  TRANSACTIONS,
  VENDORS,
  cardById,
  cardLabel,
  monthLabel,
  personName,
  vendorByName,
} from './data';

// ---- formatting (shared with the page) ---------------------------------------------------------

export function money(cents, { sign = false, exact = false } = {}) {
  const value = Math.abs(cents) / 100;
  const text = value.toLocaleString('en-CA', {
    minimumFractionDigits: exact || value < 100 ? 2 : 0,
    maximumFractionDigits: exact || value < 100 ? 2 : 0,
  });
  const prefix = cents < 0 ? '−' : sign && cents > 0 ? '+' : '';
  return `${prefix}$${text}`;
}

export function factDisplay(fact) {
  if (!fact) return '';
  if (fact.unit === 'cad') return money(fact.value, { sign: fact.signed });
  if (fact.unit === 'pct') return `${fact.value > 0 && fact.signed ? '+' : fact.value < 0 ? '−' : ''}${Math.abs(fact.value).toFixed(0)}%`;
  return String(fact.value);
}

// ---- argument parsing ----------------------------------------------------------------------------

const lower = value => String(value ?? '').trim().toLowerCase();
const fold = value => lower(value).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, "'");

class ToolError extends Error {
  constructor(code, message, extra = {}) {
    super(message);
    this.code = code;
    this.extra = extra;
  }
}

function parseMonth(value, field = 'month') {
  if (value == null || value === '' || lower(value) === 'all') return null;
  const v = fold(value);
  const hit = MONTHS.find(month => v === month.id || v === fold(month.label) || v === fold(month.short) || v === `${fold(month.label)} 2026`);
  if (!hit) throw new ToolError('bad_month', `${field} must be one of ${MONTHS.map(month => month.id).join(', ')} (data covers August to October 2026).`);
  return hit.id;
}

function parseEnum(value, list, field) {
  if (value == null || value === '' || lower(value) === 'all') return null;
  const hit = list.find(item => fold(item) === fold(value));
  if (!hit) throw new ToolError(`bad_${field}`, `${field} must be one of: ${list.join(', ')}.`);
  return hit;
}

function parsePerson(value) {
  if (value == null || value === '') return null;
  const v = fold(value);
  if (CATEGORIES.some(category => fold(category) === v)) throw new ToolError('field_mixup', `"${value}" is a category, not a cardholder: pass it as category and leave cardholder out.`);
  const hits = PEOPLE.filter(person => fold(person.name) === v || fold(person.name).split(' ')[0] === v || fold(person.name).includes(v));
  if (hits.length === 1) return hits[0].id;
  if (hits.length > 1) throw new ToolError('ambiguous_cardholder', `"${value}" matches several cardholders.`, { matches: hits.map(person => person.name) });
  throw new ToolError('unknown_cardholder', `No cardholder called "${value}". Leave out filters you do not need.`, { cardholders: PEOPLE.map(person => person.name) });
}

/** Exact names pass; a partial name passes only when it points at exactly one vendor. Never guesses. */
export function parseMerchant(value) {
  if (value == null || value === '') return null;
  const v = fold(value);
  if (MONTHS.some(month => v === month.id || v === fold(month.label))) throw new ToolError('field_mixup', `"${value}" is a month, not a vendor: pass it as month and leave merchant out.`);
  if (CATEGORIES.some(category => fold(category) === v)) throw new ToolError('merchant_is_category', `"${value}" is a category, not a vendor: pass it as category.`);
  const exact = VENDORS.find(vendor => fold(vendor.name) === v);
  if (exact) return exact.name;
  const hits = VENDORS.filter(vendor => fold(vendor.name).includes(v) || v.includes(fold(vendor.name)));
  const names = [...new Set(hits.map(vendor => vendor.name))];
  if (names.length === 1) return names[0];
  if (names.length > 1) {
    throw new ToolError('ambiguous_merchant', `"${value}" matches ${names.length} different vendors. Ask the user which one they mean; do not guess or add them up.`, { matches: names });
  }
  throw new ToolError('unknown_merchant', `No vendor called "${value}" in the ledger.`);
}

function parseCard(value) {
  if (value == null || value === '') return null;
  const v = fold(value);
  const hit = CARDS.find(card => card.id === v || fold(card.label) === v || card.last4 === v.replace(/\D/g, ''));
  if (!hit) throw new ToolError('unknown_card', `No card "${value}". Use list_cards for card ids.`);
  return hit.id;
}

// Models sometimes fill every optional field: blanks, "any", "all", 0 and a team name in a person or card field mean "no filter"
const FILLER = new Set(['', 'any', 'all', 'none', 'null', 'n/a', '0']);
function cleanArgs(args, repairs = []) {
  const out = {};
  for (const [key, value] of Object.entries(args || {})) {
    if (value == null || FILLER.has(lower(value))) continue;
    // A category or month written under the wrong key (seen in evals: "cardholder": "Cloud hosting") moves to its own field
    const category = CATEGORIES.find(item => fold(item) === fold(value));
    if (['cardholder', 'card_id', 'merchant'].includes(key) && category && !args.category) {
      out.category = category;
      repairs.push(`moved "${value}" from ${key} to category`);
      continue;
    }
    const month = MONTHS.find(item => fold(value) === item.id || fold(value) === fold(item.label));
    if (['cardholder', 'card_id', 'merchant'].includes(key) && month && !args.month) {
      out.month = month.id;
      repairs.push(`moved "${value}" from ${key} to month`);
      continue;
    }
    if (['cardholder', 'card_id'].includes(key) && TEAMS.some(team => fold(team) === fold(value))) continue;
    if (key === 'card_id' && PEOPLE.some(person => fold(person.name) === fold(value))) continue;
    out[key] = value;
  }
  return out;
}

function parseFilters(raw) {
  const args = cleanArgs(raw);
  return {
    month: parseMonth(args.month),
    category: parseEnum(args.category, CATEGORIES, 'category'),
    team: parseEnum(args.team, TEAMS, 'team'),
    merchant: parseMerchant(args.merchant),
    holder: parsePerson(args.cardholder),
    card: parseCard(args.card_id),
    receipt: ['missing', 'attached'].includes(lower(args.receipt)) ? lower(args.receipt) : null,
    minAmount: Number.isFinite(Number(args.min_amount)) && Number(args.min_amount) > 0 ? Math.round(Number(args.min_amount) * 100) : null,
  };
}

function applyFilters(rows, f) {
  return rows.filter(
    row =>
      (!f.month || row.month === f.month) &&
      (!f.category || row.category === f.category) &&
      (!f.team || row.team === f.team) &&
      (!f.merchant || row.merchant === f.merchant) &&
      (!f.holder || row.holder === f.holder) &&
      (!f.card || row.cardId === f.card) &&
      (!f.receipt || (f.receipt === 'missing' ? !row.receipt : row.receipt)) &&
      (!f.minAmount || row.amount >= f.minAmount)
  );
}

function scopeLabel(f) {
  const parts = [];
  if (f.category) parts.push(f.category);
  if (f.merchant) parts.push(f.merchant);
  if (f.team) parts.push(`${f.team} team`);
  if (f.holder) parts.push(personName(f.holder));
  if (f.card) parts.push(cardLabel(f.card));
  if (f.receipt) parts.push(f.receipt === 'missing' ? 'no receipt' : 'with receipt');
  if (f.minAmount) parts.push(`over ${money(f.minAmount)}`);
  return parts.length ? parts.join(', ') : 'All card spend';
}

const sum = rows => rows.reduce((total, row) => total + row.amount, 0);
const ids = rows => rows.map(row => row.id);

const KEY_OF = {
  merchant: row => row.merchant,
  team: row => row.team,
  category: row => row.category,
  cardholder: row => personName(row.holder),
  card: row => cardLabel(row.cardId),
  month: row => monthLabel(row.month),
};

function groupRows(rows, by) {
  const keyOf = KEY_OF[by];
  const map = new Map();
  for (const row of rows) {
    const key = keyOf(row);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(row);
  }
  return map;
}

// ---- tool definitions ------------------------------------------------------------------------------

const FILTER_PROPS = {
  month: { type: 'string', description: 'Month id: 2026-08, 2026-09 or 2026-10. Omit for all three months.' },
  category: { type: 'string', description: `Spend category, one of: ${CATEGORIES.join(', ')}. Set it whenever the question names one (meals, travel, cloud hosting...).` },
  team: { type: 'string', enum: TEAMS },
  merchant: { type: 'string', description: 'Exact vendor name. A vague name that matches two vendors is refused.' },
  cardholder: { type: 'string', description: 'Cardholder full name.' },
  card_id: { type: 'string', description: 'Card id from list_cards.' },
  receipt: { type: 'string', enum: ['missing', 'attached', 'any'] },
  min_amount: { type: 'number', description: 'Only charges of at least this many dollars.' },
};

const GROUP_KEYS = ['merchant', 'team', 'category', 'cardholder', 'card', 'month'];

export const TOOL_DEFS = [
  {
    name: 'write_plan',
    description: 'State your plan before the first data call: 2 to 4 short steps, plain words, no numbers.',
    parameters: { type: 'object', properties: { steps: { type: 'array', items: { type: 'string' }, maxItems: 4 } }, required: ['steps'] },
  },
  {
    name: 'query_transactions',
    description: 'Card transactions matching the filters: total, count, HST paid and the largest rows.',
    parameters: { type: 'object', properties: { ...FILTER_PROPS, limit: { type: 'integer', description: 'Rows to return, 1-12 (default 8).' } } },
  },
  {
    name: 'group_by',
    description: 'Totals of card spend grouped by one field, largest first, with optional filters.',
    parameters: { type: 'object', properties: { by: { type: 'string', enum: GROUP_KEYS }, ...FILTER_PROPS }, required: ['by'] },
  },
  {
    name: 'compare_periods',
    description: 'Compare spend between two months, total and broken down by one field. Drivers are sorted by the size of the change; each says if it is new in the later month and how the vendor bills (monthly, annual, usage, one-off).',
    parameters: {
      type: 'object',
      properties: {
        from_month: { type: 'string', description: 'Earlier month id, e.g. 2026-09.' },
        to_month: { type: 'string', description: 'Later month id, e.g. 2026-10.' },
        by: { type: 'string', enum: ['merchant', 'team', 'category', 'cardholder', 'card'] },
        category: FILTER_PROPS.category,
        team: FILTER_PROPS.team,
        cardholder: FILTER_PROPS.cardholder,
        card_id: FILTER_PROPS.card_id,
      },
      required: ['from_month', 'to_month', 'by'],
    },
  },
  {
    name: 'find_missing_receipts',
    description: 'Charges with no receipt attached, by cardholder, and the HST on them (input tax credits need a receipt).',
    parameters: { type: 'object', properties: { month: FILTER_PROPS.month, team: FILTER_PROPS.team, category: FILTER_PROPS.category } },
  },
  {
    name: 'budget_status',
    description: "A team's monthly budget against its actual card spend for one month.",
    parameters: { type: 'object', properties: { team: FILTER_PROPS.team, month: FILTER_PROPS.month }, required: ['team', 'month'] },
  },
  {
    name: 'list_cards',
    description: 'Cards with their id, holder, team, monthly limit and spend per month.',
    parameters: { type: 'object', properties: { team: FILTER_PROPS.team } },
  },
  {
    name: 'list_bills',
    description: 'Bills in accounts payable (not card spend): vendor, amount, due date, status.',
    parameters: {
      type: 'object',
      properties: {
        status: { type: 'string', enum: ['awaiting approval', 'scheduled', 'paid', 'unpaid', 'any'] },
        due_before: { type: 'string', description: 'ISO date, e.g. 2026-11-15.' },
      },
    },
  },
  {
    name: 'answer',
    description:
      'Finish: the answer for the finance lead. Cite every figure as [F#] from tool results and never type a number yourself. Optionally pick one view and propose one action, or ask one clarifying question instead of answering.',
    parameters: {
      type: 'object',
      properties: {
        text: { type: 'string', description: '2 to 4 short sentences. Figures only as [F#] references. No digits.' },
        view: {
          type: 'object',
          description: 'One small chart or table drawn from a tool result.',
          properties: { kind: { type: 'string', enum: ['compare', 'bars', 'table', 'none'] }, step: { type: 'integer', description: 'The step number of the tool result to draw.' } },
        },
        action: {
          type: 'object',
          description: 'At most one proposed action. The finance lead must approve it; nothing runs until then.',
          properties: {
            type: { type: 'string', enum: ['set_card_limit', 'request_receipts'] },
            card_id: { type: 'string', description: 'For set_card_limit: a card id from list_cards.' },
            monthly_limit: { type: 'number', description: 'For set_card_limit: only when the user named a limit. Leave it out and code sets the limit to the usual monthly spend of the card.' },
            month: { type: 'string', description: 'For request_receipts: the month id.' },
            team: { type: 'string', description: 'For request_receipts: optional team.' },
            reason: { type: 'string', description: 'One short sentence, no digits.' },
          },
        },
        clarify: {
          type: 'object',
          description: 'Use instead of answering when the question is ambiguous (e.g. a vendor name that matches two vendors).',
          properties: { question: { type: 'string' }, options: { type: 'array', items: { type: 'string' }, maxItems: 4 } },
        },
      },
      required: ['text'],
    },
  },
];

export const OPENAI_TOOLS = TOOL_DEFS.map(def => ({ type: 'function', function: def }));
export const DATA_TOOLS = TOOL_DEFS.filter(def => !['write_plan', 'answer'].includes(def.name)).map(def => def.name);

// ---- tool implementations ---------------------------------------------------------------------------

function makeFact(ctx, fact) {
  const id = `F${(ctx.facts.length + 1)}`;
  const full = { id, ...fact, ids: fact.ids || [] };
  ctx.facts.push(full);
  return full;
}

const factLine = fact => `${fact.id} = ${factDisplay(fact)} (${fact.label})`;

const IMPL = {
  query_transactions(args, ctx) {
    const f = parseFilters(args);
    const rows = applyFilters(TRANSACTIONS, f);
    const scope = `${scopeLabel(f)}${f.month ? `, ${monthLabel(f.month)}` : ', Aug–Oct'}`;
    const total = makeFact(ctx, { label: `${scope}: total`, value: sum(rows), unit: 'cad', ids: ids(rows) });
    const count = makeFact(ctx, { label: `${scope}: transactions`, value: rows.length, unit: 'count', ids: ids(rows) });
    const tax = makeFact(ctx, { label: `${scope}: HST paid`, value: rows.reduce((t, row) => t + row.tax, 0), unit: 'cad', ids: ids(rows.filter(row => row.tax)) });
    const limit = Math.max(1, Math.min(10, Number(args.limit) || 6));
    const largest = [...rows].sort((a, b) => b.amount - a.amount).slice(0, limit);
    const rowFacts = largest.map(row => makeFact(ctx, { label: `${row.merchant}, ${row.date}, ${personName(row.holder)}${row.receipt ? '' : ', no receipt'}`, value: row.amount, unit: 'cad', key: row.merchant, ids: [row.id] }));
    return {
      summary: `${rows.length} charges · ${money(total.value)}`,
      facts: [total, count, tax, ...rowFacts],
      table: { rows: ids([...rows].sort((a, b) => b.amount - a.amount).slice(0, 12)) },
      llm: { scope, facts: [total, count, tax].map(factLine), largest_charges: rowFacts.map(factLine) },
    };
  },

  group_by(args, ctx) {
    const by = parseEnum(args.by, GROUP_KEYS, 'by');
    if (!by) throw new ToolError('bad_by', `by must be one of: ${GROUP_KEYS.join(', ')}.`);
    const f = parseFilters(args);
    const rows = applyFilters(TRANSACTIONS, f);
    const scope = `${scopeLabel(f)}${f.month ? `, ${monthLabel(f.month)}` : ', Aug–Oct'}`;
    const groups = [...groupRows(rows, by)].map(([key, list]) => ({ key, rows: list, total: sum(list) })).sort((a, b) => b.total - a.total);
    const total = makeFact(ctx, { label: `${scope}: total`, value: sum(rows), unit: 'cad', ids: ids(rows) });
    const shown = by === 'month' ? groups.sort((a, b) => a.rows[0].month.localeCompare(b.rows[0].month)) : groups.slice(0, 8);
    const groupFacts = shown.map(group => makeFact(ctx, { label: `${scope}: ${group.key}`, value: group.total, unit: 'cad', key: group.key, count: group.rows.length, ids: ids(group.rows) }));
    return {
      summary: `${groups.length} ${by === 'cardholder' ? 'cardholders' : `${by}s`} · top ${shown[0]?.key || '–'}`,
      facts: [total, ...groupFacts],
      bars: { title: `${scope} by ${by}`, items: groupFacts.map(fact => ({ key: fact.key, fact: fact.id })) },
      llm: { scope, by, facts: [total, ...groupFacts].map(factLine), other_groups: Math.max(0, groups.length - shown.length) },
    };
  },

  compare_periods(args, ctx) {
    const from = parseMonth(args.from_month, 'from_month');
    const to = parseMonth(args.to_month, 'to_month');
    if (!from || !to) throw new ToolError('bad_month', 'from_month and to_month are both required.');
    const by = parseEnum(args.by, ['merchant', 'team', 'category', 'cardholder', 'card'], 'by') || 'merchant';
    const f = parseFilters({ category: args.category, team: args.team, cardholder: args.cardholder, card_id: args.card_id });
    const scoped = applyFilters(TRANSACTIONS, f);
    const a = scoped.filter(row => row.month === from);
    const b = scoped.filter(row => row.month === to);
    const scope = scopeLabel(f);
    const [fa, fb] = [monthLabel(from), monthLabel(to)];
    const totalA = makeFact(ctx, { label: `${scope}, ${fa}`, value: sum(a), unit: 'cad', ids: ids(a) });
    const totalB = makeFact(ctx, { label: `${scope}, ${fb}`, value: sum(b), unit: 'cad', ids: ids(b) });
    const delta = makeFact(ctx, { label: `${scope}: change ${fa} → ${fb}`, value: sum(b) - sum(a), unit: 'cad', signed: true, ids: ids(b) });
    const pct = makeFact(ctx, { label: `${scope}: change ${fa} → ${fb}, percent`, value: sum(a) ? ((sum(b) - sum(a)) / sum(a)) * 100 : 0, unit: 'pct', signed: true, ids: [] });
    const ga = groupRows(a, by);
    const gb = groupRows(b, by);
    const keys = [...new Set([...ga.keys(), ...gb.keys()])];
    const drivers = keys
      .map(key => {
        const ra = ga.get(key) || [];
        const rb = gb.get(key) || [];
        return { key, a: sum(ra), b: sum(rb), delta: sum(rb) - sum(ra), ra, rb };
      })
      .filter(driver => driver.delta !== 0)
      .sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta))
      .slice(0, 6);
    const driverOut = drivers.map(driver => {
      const vendor = by === 'merchant' ? vendorByName(driver.key) : null;
      const isNew = driver.a === 0 && driver.b > 0;
      const aFact = makeFact(ctx, { label: `${driver.key}, ${fa}`, value: driver.a, unit: 'cad', key: driver.key, ids: ids(driver.ra) });
      const bFact = makeFact(ctx, { label: `${driver.key}, ${fb}`, value: driver.b, unit: 'cad', key: driver.key, ids: ids(driver.rb) });
      const dFact = makeFact(ctx, { label: `${driver.key}: change ${fa} → ${fb}`, value: driver.delta, unit: 'cad', signed: true, key: driver.key, ids: ids([...driver.ra, ...driver.rb]) });
      const cards = by === 'merchant' ? [...new Set(driver.rb.map(row => row.cardId))] : undefined;
      return { key: driver.key, a: driver.a, b: driver.b, isNew, billing: vendor?.billing, cards, aFact, bFact, deltaFact: dFact };
    });
    const extra = [];
    if (by === 'merchant') {
      const fresh = keys.filter(key => !ga.has(key) && gb.has(key));
      const freshRows = fresh.flatMap(key => gb.get(key));
      if (fresh.length) {
        extra.push(makeFact(ctx, { label: `Vendors new in ${fb} (${fresh.join(', ')}): total`, value: sum(freshRows), unit: 'cad', ids: ids(freshRows) }));
        extra.push(makeFact(ctx, { label: `Vendors new in ${fb}: count`, value: fresh.length, unit: 'count', ids: ids(freshRows) }));
      }
      const twice = [...gb].filter(([, list]) => new Set(list.map(row => row.cardId)).size > 1);
      for (const [key, list] of twice) {
        extra.push(makeFact(ctx, { label: `${key}: paid on ${new Set(list.map(row => row.cardId)).size} different cards in ${fb}`, value: new Set(list.map(row => row.cardId)).size, unit: 'count', key, ids: ids(list) }));
      }
    }
    const cardNote = id => {
      const card = cardById(id);
      return `${id} (${cardLabel(id)}, limit ${card.limit == null ? 'none' : money(card.limit)})`;
    };
    return {
      summary: `${money(totalA.value)} → ${money(totalB.value)} (${money(delta.value, { sign: true })})`,
      facts: ctx.facts.slice(ctx.facts.indexOf(totalA)),
      compare: { from: fa, to: fb, scope, totalA: totalA.id, totalB: totalB.id, delta: delta.id, drivers: driverOut.map(driver => ({ key: driver.key, a: driver.a, b: driver.b, isNew: driver.isNew, aFact: driver.aFact.id, bFact: driver.bFact.id, deltaFact: driver.deltaFact.id })) },
      llm: {
        scope,
        facts: [totalA, totalB, delta, pct, ...extra].map(factLine),
        drivers_by_size_of_change: driverOut.map(driver => ({
          key: driver.key,
          facts: [driver.aFact, driver.bFact, driver.deltaFact].map(factLine),
          new_in_later_month: driver.isNew || undefined,
          billing: driver.billing,
          charged_to_cards: driver.cards?.map(cardNote),
        })),
        drivers_not_shown: Math.max(0, keys.length - drivers.length),
      },
    };
  },

  find_missing_receipts(args, ctx) {
    const f = parseFilters({ month: args.month, team: args.team, category: args.category, receipt: 'missing' });
    const rows = applyFilters(TRANSACTIONS, f);
    const scope = `${f.month ? monthLabel(f.month) : 'Aug–Oct'}${f.team ? `, ${f.team} team` : ''}${f.category ? `, ${f.category}` : ''}`;
    const people = [...groupRows(rows, 'cardholder')].map(([key, list]) => ({ key, rows: list, total: sum(list) })).sort((a, b) => b.rows.length - a.rows.length || b.total - a.total);
    const count = makeFact(ctx, { label: `Charges missing a receipt, ${scope}`, value: rows.length, unit: 'count', ids: ids(rows) });
    const total = makeFact(ctx, { label: `Spend missing a receipt, ${scope}`, value: sum(rows), unit: 'cad', ids: ids(rows) });
    const hst = makeFact(ctx, { label: `HST on charges missing a receipt, ${scope}`, value: rows.reduce((t, row) => t + row.tax, 0), unit: 'cad', ids: ids(rows.filter(row => row.tax)) });
    const holders = makeFact(ctx, { label: `Cardholders with a missing receipt, ${scope}`, value: people.length, unit: 'count', ids: ids(rows) });
    const personFacts = people.map(person => makeFact(ctx, { label: `${person.key}: charges missing a receipt, ${scope}`, value: person.rows.length, unit: 'count', key: person.key, amount: person.total, ids: ids(person.rows) }));
    return {
      summary: `${rows.length} charges · ${people.length} cardholders`,
      facts: [count, total, hst, holders, ...personFacts],
      bars: { title: `Missing receipts by cardholder, ${scope}`, unit: 'count', items: personFacts.map(fact => ({ key: fact.key, fact: fact.id })) },
      table: { rows: ids(rows) },
      llm: { scope, facts: [count, total, hst, holders].map(factLine), by_cardholder: personFacts.map(factLine) },
    };
  },

  budget_status(args, ctx) {
    const team = parseEnum(args.team, TEAMS, 'team');
    const month = parseMonth(args.month);
    if (!team || !month) throw new ToolError('bad_args', 'team and month are both required.');
    const rows = applyFilters(TRANSACTIONS, { team, month });
    const budget = BUDGETS.find(item => item.team === team).monthly;
    const label = `${team} team, ${monthLabel(month)}`;
    const b = makeFact(ctx, { label: `${label}: budget`, value: budget, unit: 'cad', ids: [] });
    const actual = makeFact(ctx, { label: `${label}: card spend`, value: sum(rows), unit: 'cad', ids: ids(rows) });
    const left = makeFact(ctx, { label: `${label}: ${sum(rows) > budget ? 'over budget by' : 'left in budget'}`, value: Math.abs(budget - sum(rows)), unit: 'cad', ids: [] });
    const used = makeFact(ctx, { label: `${label}: share of budget used`, value: (sum(rows) / budget) * 100, unit: 'pct', ids: [] });
    return {
      summary: `${money(actual.value)} of ${money(budget)} · ${sum(rows) > budget ? 'over' : 'under'}`,
      facts: [b, actual, left, used],
      llm: { scope: label, over_budget: sum(rows) > budget, facts: [b, actual, left, used].map(factLine) },
    };
  },

  list_cards(args, ctx) {
    const team = parseEnum(args.team, TEAMS, 'team');
    const cards = CARDS.filter(card => !team || card.team === team);
    const out = cards.map(card => {
      const spend = MONTHS.map(month => sum(TRANSACTIONS.filter(row => row.cardId === card.id && row.month === month.id)));
      const fact = makeFact(ctx, { label: `${cardLabel(card.id)}, October spend`, value: spend[2], unit: 'cad', key: card.id, ids: ids(TRANSACTIONS.filter(row => row.cardId === card.id && row.month === '2026-10')) });
      return { card_id: card.id, name: cardLabel(card.id), holder: personName(card.holder), team: card.team, kind: card.kind, monthly_limit: card.limit == null ? 'none' : money(card.limit), spend_aug: money(spend[0]), spend_sep: money(spend[1]), october: factLine(fact) };
    });
    return { summary: `${cards.length} cards`, facts: ctx.facts.slice(-cards.length), llm: { cards: out } };
  },

  list_bills(args, ctx) {
    const status = lower(args.status);
    const before = /^\d{4}-\d{2}-\d{2}$/.test(String(args.due_before || '')) ? args.due_before : null;
    const bills = BILLS.filter(
      bill => (!status || status === 'any' || (status === 'unpaid' ? bill.status !== 'paid' : bill.status === status)) && (!before || bill.due < before)
    );
    const scope = `Bills${status && status !== 'any' ? `, ${status}` : ''}${before ? `, due before ${before}` : ''}`;
    const total = makeFact(ctx, { label: `${scope}: total`, value: bills.reduce((t, bill) => t + bill.amount, 0), unit: 'cad', ids: [] });
    const count = makeFact(ctx, { label: `${scope}: count`, value: bills.length, unit: 'count', ids: [] });
    const each = bills.map(bill => makeFact(ctx, { label: `${bill.vendor}, due ${bill.due}`, value: bill.amount, unit: 'cad', key: bill.vendor, bill: bill.id, ids: [] }));
    return {
      summary: `${bills.length} bills · ${money(total.value)}`,
      facts: [total, count, ...each],
      bills: bills.map(bill => bill.id),
      llm: { scope, today: COMPANY.asOf, facts: [total, count].map(factLine), bills: bills.map((bill, i) => ({ vendor: bill.vendor, what: bill.what, due: bill.due, status: bill.status, amount: factLine(each[i]) })) },
    };
  },
};

/** Runs one tool call. Returns { ok, summary, facts, llm (what the model sees), view data } or { ok: false, error }. */
export function runTool(name, args, ctx) {
  const impl = IMPL[name];
  if (!impl) return { ok: false, error: { code: 'unknown_tool', message: `No tool called ${name}.` }, llm: { error: `No tool called ${name}.` } };
  const before = ctx.facts.length;
  try {
    const repairs = [];
    const out = impl(cleanArgs(args && typeof args === 'object' ? args : {}, repairs), ctx);
    if (repairs.length) {
      out.repairs = repairs;
      out.llm = { ...out.llm, note: `Code ${repairs.join('; ')}.` };
    }
    return { ok: true, ...out };
  } catch (error) {
    ctx.facts.length = before;
    if (!(error instanceof ToolError)) throw error;
    const payload = { code: error.code, message: error.message, ...error.extra };
    return { ok: false, error: payload, summary: error.code === 'ambiguous_merchant' ? `Refused: ${error.extra.matches.length} vendors match` : 'Refused: bad arguments', llm: { error: payload } };
  }
}

// ---- actions (proposed by the agent, previewed and checked in code, applied only on approval) ----------

/** Turns the model's proposed action into a checked, previewable one, or null with a reason. */
export function checkAction(raw) {
  if (!raw || typeof raw !== 'object' || !raw.type) return { action: null };
  // Reasons are prose: figures stay as [F#] refs; a number typed here would be unsourced, so it is cut
  const reason = String(raw.reason || '').replace(/\[F\d+\]|[$]?\d[\d,.]*%?/g, m => (m.startsWith('[F') ? m : '')).replace(/\s{2,}/g, ' ').replace(/\s+([.,])/g, '$1').slice(0, 200).trim();
  if (raw.type === 'set_card_limit') {
    let card;
    try {
      card = cardById(parseCard(raw.card_id));
    } catch {
      card = null;
    }
    if (!card) return { action: null, dropped: 'The proposed card does not exist.' };
    // No limit given: code sets it to the card's usual monthly spend before the latest month, rounded up to $100
    const usual = Math.max(...MONTHS.slice(0, -1).map(month => sum(TRANSACTIONS.filter(row => row.cardId === card.id && row.month === month.id))));
    const dollars = raw.monthly_limit == null || raw.monthly_limit === '' ? Math.max(100, Math.ceil(usual / 10000) * 100) : Number(raw.monthly_limit);
    if (!Number.isFinite(dollars) || dollars < 50 || dollars > 20000) return { action: null, dropped: 'The proposed limit is outside $50 to $20,000.' };
    const limit = Math.round(dollars) * 100;
    const months = MONTHS.map(month => {
      const rows = TRANSACTIONS.filter(row => row.cardId === card.id && row.month === month.id);
      return { month: month.short, spend: sum(rows), over: sum(rows) > limit };
    });
    const october = TRANSACTIONS.filter(row => row.cardId === card.id && row.month === '2026-10').sort((a, b) => a.date.localeCompare(b.date));
    let running = 0;
    const declined = october.filter(row => (running += row.amount) > limit);
    return {
      action: {
        type: 'set_card_limit',
        title: `Set a ${money(limit)}/month limit on ${cardLabel(card.id)}`,
        payload: { card_id: card.id, monthly_limit: limit },
        reason,
        diff: [{ field: 'Monthly limit', before: card.limit == null ? 'No limit' : money(card.limit), after: money(limit) }],
        preview: { months, declinedInOctober: declined.map(row => row.id), cardholder: personName(card.holder) },
      },
    };
  }
  if (raw.type === 'request_receipts') {
    let month;
    let team;
    try {
      month = parseMonth(raw.month) || '2026-10';
      team = parseEnum(raw.team, TEAMS, 'team');
    } catch {
      return { action: null, dropped: 'The proposed month or team is not valid.' };
    }
    const rows = applyFilters(TRANSACTIONS, { month, team, receipt: 'missing' });
    if (!rows.length) return { action: null, dropped: 'No charges are missing receipts there.' };
    const people = [...groupRows(rows, 'cardholder')].map(([name, list]) => ({ name, count: list.length, total: sum(list), ids: ids(list) })).sort((a, b) => b.count - a.count);
    return {
      action: {
        type: 'request_receipts',
        title: `Ask ${people.length} cardholders for ${rows.length} missing ${monthLabel(month)} receipts`,
        payload: { month, team: team || null, transaction_ids: ids(rows) },
        reason,
        diff: people.map(person => ({ field: person.name, before: `${person.count} missing · ${money(person.total)}`, after: 'Reminder sent' })),
        preview: { people, message: `Hi {first name}, we're missing receipts for {count} of your ${monthLabel(month)} card charges ({list}). Snap a photo or forward the email receipt so we can close ${monthLabel(month)}. Thanks! – Sam` },
      },
    };
  }
  return { action: null, dropped: 'Unknown action type.' };
}

/** Stable JSON for hashing an action's payload (sorted keys). */
export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}
