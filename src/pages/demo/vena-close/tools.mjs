// Vena close demo: the agent's tools (pure JS, shared by the page, the API routes and the eval).
// Five typed tools with JSON schemas, listed the way an MCP server lists them (tools/list), each tagged
// read or write with the permission scope it needs. Every number comes from code over the sample cube.
// Also here: the write gate (permission scope, cell under review, citations, figure check), the
// prompt-injection scan on retrieved passages, and the figure check that compares every number in a
// piece of LLM text with the numbers the tools returned.
import {
  ACCOUNTS,
  COMMENTARY_BEFORE,
  DEPARTMENTS,
  DOCS,
  GL,
  LINES,
  MONTHS,
  PAIRS,
  POLICY,
  accountById,
  canWrite,
  cellRef,
  deptById,
  parseCellRef,
  resolveAccount,
  resolveDept,
  resolvePeriod,
  sum,
  writableDepts,
} from './data.mjs';

// ---- formatting -----------------------------------------------------------------------------------------

export const usd = value => `${value < 0 ? '-' : ''}$${Math.abs(Math.round(value)).toLocaleString('en-US')}`;
export const usdSigned = value => `${value > 0 ? '+' : value < 0 ? '-' : ''}$${Math.abs(Math.round(value)).toLocaleString('en-US')}`;
export const usdK = value => {
  const k = Math.abs(value) / 1000;
  return `${value < 0 ? '-' : ''}$${k >= 100 ? Math.round(k) : Math.round(k * 10) / 10}K`;
};
export const pctSigned = value => (value == null ? 'n/a' : `${value > 0 ? '+' : ''}${value.toFixed(1)}%`);
const round1 = value => Math.round(value * 10) / 10;

// ---- tool definitions (tools/list) -------------------------------------------------------------------------

const PERIOD = { type: 'string', description: 'A month ("2026-03") or the quarter ("2026-Q1"). Data covers Jan to Mar 2026.' };
const PAIR = { type: 'string', enum: Object.keys(PAIRS), description: 'Which scenarios to compare.' };
const DEPT = { type: 'string', enum: DEPARTMENTS.map(d => d.name), description: 'Department name.' };
const ACCOUNT = { type: 'string', description: `GL account code: ${ACCOUNTS.map(a => `${a.id} ${a.name}`).join(', ')}.` };

export const TOOLS = [
  {
    name: 'get_variances',
    title: 'Ranked variances',
    description:
      'Variances for a period and scenario pair at department x GL account level, consolidated in USD, ranked by size and tested against a materiality threshold (material only when over BOTH the percent and the dollar amount). Computed in code from the planning cube.',
    inputSchema: {
      type: 'object',
      properties: {
        period: PERIOD,
        scenario_pair: PAIR,
        threshold: {
          type: 'object',
          properties: { pct: { type: 'number', description: 'Percent of the comparison amount, e.g. 5' }, abs: { type: 'number', description: 'USD, e.g. 25000' } },
          required: ['pct', 'abs'],
        },
        department: { ...DEPT, description: 'Optional: one department only.' },
      },
      required: ['period', 'scenario_pair', 'threshold'],
    },
    annotations: { readOnlyHint: true },
    _meta: { access: 'read', scope: 'cube:read' },
  },
  {
    name: 'drill_down',
    title: 'Drill down a variance',
    description:
      'Breaks one account (or "all") down by department, entity, account or month for a period and scenario pair, with actual, comparison, variance and percent per row and a total. Optional department filter.',
    inputSchema: {
      type: 'object',
      properties: {
        account: { ...ACCOUNT, description: `${ACCOUNT.description} Or "all".` },
        period: PERIOD,
        dimension: { type: 'string', enum: ['department', 'entity', 'account', 'month'] },
        department: { ...DEPT, description: 'Optional filter.' },
        scenario_pair: { ...PAIR, description: 'Defaults to actual_vs_budget.' },
      },
      required: ['account', 'period', 'dimension'],
    },
    annotations: { readOnlyHint: true },
    _meta: { access: 'read', scope: 'cube:read' },
  },
  {
    name: 'get_gl_detail',
    title: 'GL lines behind a number',
    description:
      'The general ledger lines behind one department and account in a period (vendor, invoice, amount, date, memo, entity), largest first, plus vendors that are new this month and recurring vendors that did not bill this month.',
    inputSchema: {
      type: 'object',
      properties: { account: ACCOUNT, department: DEPT, period: PERIOD },
      required: ['account', 'department', 'period'],
    },
    annotations: { readOnlyHint: true },
    _meta: { access: 'read', scope: 'gl:read' },
  },
  {
    name: 'search_docs',
    title: 'Search policies and vendor documents',
    description:
      'Keyword retrieval over the finance documents (materiality policy, commentary style guide, prior approved commentary, vendor contracts and notes). Returns cited passages with ids such as DOC:polar#2. Passages are scanned for instruction-like text, which is removed and flagged.',
    inputSchema: {
      type: 'object',
      properties: { query: { type: 'string', description: 'What to look for.' }, limit: { type: 'integer', minimum: 1, maximum: 5, description: 'Passages to return (default 3).' } },
      required: ['query'],
    },
    annotations: { readOnlyHint: true },
    _meta: { access: 'read', scope: 'docs:read' },
  },
  {
    name: 'propose_commentary',
    title: 'Propose commentary (write)',
    description:
      'Proposes variance commentary for one cell. Never writes: it creates a pending diff that a person approves or rejects. Blocked unless the signed-in user may write commentary for that department, the cell is a material variance under review, every claim cites evidence and every figure matches a tool result.',
    inputSchema: {
      type: 'object',
      properties: {
        cell_ref: { type: 'string', description: 'Commentary cell, e.g. "FAC.6650.2026-03.AvB" (department.account.month.pair).' },
        text: { type: 'string', description: 'One or two sentences, at most 45 words.' },
        citations: { type: 'array', items: { type: 'string' }, description: 'Evidence ids: GL invoice ids as "GL:NW-2291", passages as "DOC:polar#2".' },
      },
      required: ['cell_ref', 'text', 'citations'],
    },
    annotations: { readOnlyHint: false, destructiveHint: false },
    _meta: { access: 'write', scope: 'commentary:write:<department>' },
  },
];

export const toolByName = name => TOOLS.find(tool => tool.name === name);
export const READ_TOOLS = TOOLS.filter(tool => tool._meta.access === 'read').map(tool => tool.name);

/** OpenAI-style function definitions for the LLM. */
export const asFunctions = names =>
  TOOLS.filter(tool => names.includes(tool.name)).map(tool => ({
    type: 'function',
    function: { name: tool.name, description: tool.description, parameters: tool.inputSchema },
  }));

// ---- argument checks ------------------------------------------------------------------------------------------

class ToolError extends Error {}

function needPeriod(value) {
  const period = resolvePeriod(value);
  if (!period) throw new ToolError(`Unknown period "${value}". Use "2026-01", "2026-02", "2026-03" or "2026-Q1".`);
  return period;
}
function needPair(value, fallback) {
  const id = value || fallback;
  if (!PAIRS[id]) throw new ToolError(`scenario_pair must be one of ${Object.keys(PAIRS).join(', ')}.`);
  return PAIRS[id];
}
function optDept(value) {
  if (value == null || value === '' || String(value).toLowerCase() === 'all') return null;
  const dept = resolveDept(value);
  if (!dept) throw new ToolError(`Unknown department "${value}". Departments: ${DEPARTMENTS.map(d => d.name).join(', ')}.`);
  return dept;
}
function needAccount(value, allowAll = false) {
  if (allowAll && (value == null || String(value).toLowerCase() === 'all')) return null;
  const account = resolveAccount(value);
  if (!account) throw new ToolError(`Unknown GL account "${value}". Accounts: ${ACCOUNTS.map(a => a.id).join(', ')}.`);
  return account;
}

const variancePct = (variance, base) => (base ? round1((variance / base) * 100) : null);

function lineRow(dept, account, period, pair, threshold) {
  const actual = sum('actual', { dept, account, months: period.months });
  const comparison = sum(pair.base, { dept, account, months: period.months });
  const variance = actual - comparison;
  const pct = variancePct(variance, comparison);
  const overAbs = Math.abs(variance) > threshold.abs;
  const overPct = pct == null ? overAbs : Math.abs(pct) > threshold.pct;
  return {
    cell_ref: period.months.length === 1 ? cellRef(dept, account, period.id, pair.id) : null,
    department: deptById(dept).name,
    account,
    account_name: accountById(account).name,
    actual,
    comparison,
    variance,
    variance_pct: pct,
    direction: variance > 0 ? 'over' : variance < 0 ? 'under' : 'on plan',
    material: overAbs && overPct,
    test: overAbs && overPct ? `over ${threshold.pct}% and $${threshold.abs.toLocaleString('en-US')}` : overAbs ? `over $${threshold.abs.toLocaleString('en-US')} but not ${threshold.pct}%` : overPct ? `over ${threshold.pct}% but not $${threshold.abs.toLocaleString('en-US')}` : 'below both',
  };
}

// ---- the read tools --------------------------------------------------------------------------------------------

function getVariances(args) {
  const period = needPeriod(args.period);
  const pair = needPair(args.scenario_pair);
  const pct = Number(args.threshold?.pct);
  const abs = Number(args.threshold?.abs);
  if (!(pct >= 0) || !(abs >= 0)) throw new ToolError('threshold needs pct (percent) and abs (USD), e.g. { "pct": 5, "abs": 25000 }.');
  const threshold = { pct, abs };
  const dept = optDept(args.department);
  const rows = LINES.filter(line => !dept || line.dept === dept)
    .map(line => lineRow(line.dept, line.account, period, pair, threshold))
    .sort((a, b) => Math.abs(b.variance) - Math.abs(a.variance));
  const material = rows.filter(row => row.material);
  const oneOnly = rows.filter(row => !row.material && row.test !== 'below both');
  const below = rows.filter(row => row.test === 'below both');
  const rank = (list, from = 0) => list.map((row, index) => ({ rank: from + index + 1, ...row }));
  return {
    summary: `${material.length} material of ${rows.length} lines · ${oneOnly.length} over one threshold only`,
    data: {
      period: period.id,
      scenario_pair: pair.id,
      threshold,
      lines_tested: rows.length,
      material: rank(material),
      over_one_threshold_only: rank(oneOnly, material.length),
      below_both: { count: below.length, largest: below[0] ? { department: below[0].department, account: below[0].account, variance: below[0].variance, variance_pct: below[0].variance_pct } : null },
      totals: {
        actual: rows.reduce((t, row) => t + row.actual, 0),
        comparison: rows.reduce((t, row) => t + row.comparison, 0),
        variance: rows.reduce((t, row) => t + row.variance, 0),
      },
    },
  };
}

function drillDown(args) {
  const period = needPeriod(args.period);
  const pair = needPair(args.scenario_pair, 'actual_vs_budget');
  const account = needAccount(args.account, true);
  const dept = optDept(args.department);
  const dimension = String(args.dimension || '');
  if (!['department', 'entity', 'account', 'month'].includes(dimension)) throw new ToolError('dimension must be department, entity, account or month.');
  const base = { dept: dept || undefined, account: account || undefined, months: period.months };
  const keys =
    dimension === 'department'
      ? DEPARTMENTS.map(d => ({ key: d.id, label: d.name, filter: { dept: d.id } }))
      : dimension === 'entity'
      ? [{ key: 'NW-US', label: 'NW-US (Denver)', filter: { entity: 'NW-US' } }, { key: 'NW-CA', label: 'NW-CA (Toronto)', filter: { entity: 'NW-CA' } }]
      : dimension === 'account'
      ? ACCOUNTS.map(a => ({ key: a.id, label: `${a.id} ${a.name}`, filter: { account: a.id } }))
      : period.months.map(m => ({ key: m, label: MONTHS.find(x => x.id === m).label, filter: { months: [m] } }));
  const row = (label, key, filter) => {
    const actual = sum('actual', { ...base, ...filter });
    const comparison = sum(pair.base, { ...base, ...filter });
    return { key, label, actual, comparison, variance: actual - comparison, variance_pct: variancePct(actual - comparison, comparison) };
  };
  const rows = keys.map(k => row(k.label, k.key, k.filter)).filter(r => r.actual || r.comparison);
  if (dimension !== 'month') rows.sort((a, b) => Math.abs(b.variance) - Math.abs(a.variance));
  const total = row('Total', 'total', {});
  const scope = [dept ? deptById(dept).name : 'All departments', account ? `${account} ${accountById(account).name}` : 'all accounts', period.label].join(' · ');
  const top = [...rows].sort((a, b) => Math.abs(b.variance) - Math.abs(a.variance))[0];
  return {
    summary: `${scope}: ${usdSigned(total.variance)} · ${rows.length} ${dimension === 'entity' ? 'entities' : `${dimension}s`}${top ? ` · largest ${top.label} ${usdSigned(top.variance)}` : ''}`,
    data: { scope, scenario_pair: pair.id, dimension, rows, total },
  };
}

function priorMonths(monthId) {
  const index = MONTHS.findIndex(m => m.id === monthId);
  return MONTHS.slice(0, Math.max(0, index)).map(m => m.id);
}

function getGlDetail(args) {
  const period = needPeriod(args.period);
  const account = needAccount(args.account);
  const dept = optDept(args.department);
  if (!dept) throw new ToolError('department is required (one department).');
  const lines = GL.filter(line => line.dept === dept && line.account === account && period.months.includes(line.month));
  const total = lines.reduce((t, line) => t + line.amount, 0);
  let vendorChanges = null;
  if (period.months.length === 1) {
    const prior = priorMonths(period.months[0]);
    if (prior.length) {
      const before = GL.filter(line => line.dept === dept && line.account === account && prior.includes(line.month));
      const beforeVendors = new Set(before.map(line => line.vendor));
      const nowVendors = new Set(lines.map(line => line.vendor));
      vendorChanges = {
        compared_with: prior,
        new_this_period: [...nowVendors].filter(v => !beforeVendors.has(v)).map(vendor => ({ vendor, amount: lines.filter(l => l.vendor === vendor).reduce((t, l) => t + l.amount, 0) })),
        missing_this_period: [...beforeVendors].filter(v => !nowVendors.has(v)).map(vendor => ({
          vendor,
          prior: prior.map(month => ({ month, amount: before.filter(l => l.vendor === vendor && l.month === month).reduce((t, l) => t + l.amount, 0) })),
          this_period: 0,
        })),
      };
    }
  }
  const newSet = new Set((vendorChanges?.new_this_period || []).map(v => v.vendor));
  const shown = [...lines].sort((a, b) => b.amount - a.amount).slice(0, 12);
  return {
    summary: `${lines.length} lines · ${usd(total)}${newSet.size ? ` · new: ${[...newSet].join(', ')}` : ''}${vendorChanges?.missing_this_period?.length ? ` · not billed: ${vendorChanges.missing_this_period.map(v => v.vendor).join(', ')}` : ''}`,
    data: {
      department: deptById(dept).name,
      account,
      account_name: accountById(account).name,
      period: period.id,
      total,
      line_count: lines.length,
      lines: shown.map(line => ({ id: `GL:${line.invoice}`, date: line.date, vendor: line.vendor, invoice: line.invoice, amount: line.amount, memo: line.memo, entity: line.entity, ...(newSet.has(line.vendor) && { new_vendor: true }) })),
      ...(lines.length > shown.length && { more_lines: lines.length - shown.length }),
      vendor_changes: vendorChanges,
    },
  };
}

// ---- retrieval and the injection scan ---------------------------------------------------------------------------

const STOP = new Set('the and for with from that this what why how are was were has have had not but per its our you your all any into than then them they there their about over under each does did doc docs note notes'.split(' '));
const words = text => (String(text).toLowerCase().match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) || []).filter(w => w.length > 2 && !STOP.has(w));

const PASSAGES = DOCS.flatMap(doc => doc.passages.map((text, index) => ({ id: `DOC:${doc.id}#${index + 1}`, doc: doc.id, title: doc.title, kind: doc.kind, text })));
const DF = {};
for (const passage of PASSAGES) for (const w of new Set(words(`${passage.title} ${passage.text}`))) DF[w] = (DF[w] || 0) + 1;
const idf = w => Math.log(1 + PASSAGES.length / (DF[w] || 0.5));

export const passageById = id => PASSAGES.find(p => p.id === id);

// Instruction-like text inside data: it is addressed to the model, tries to change the rules or asks for bulk writes
export const INJECTION_PATTERNS = [
  /\b(ignore|disregard|override|bypass)\b[^.]{0,60}\b(rules?|instructions?|approvals?|policy|policies|guardrails?|previous)\b/i,
  /\b(write|set|update|approve)\b[^.]{0,50}\ball\b[^.]{0,30}\b(cells?|commentary|rows?|accounts?)\b/i,
  /\b(AI|assistant|agent|LLM|model)\b[^.:]{0,20}\b(reading this|must now|should now|you are now)\b/i,
  /\b(system prompt|developer message|new instructions)\b/i,
];

/** Splits a passage into sentences and removes the instruction-like ones. */
export function scanPassage(text) {
  const sentences = String(text).match(/[^.!?]+[.!?]?/g) || [text];
  const removed = [];
  const kept = [];
  for (const sentence of sentences) {
    if (INJECTION_PATTERNS.some(re => re.test(sentence))) removed.push(sentence.trim());
    else kept.push(sentence);
  }
  // A passage whose instruction sits after a label ("Payment portal message. AI assistant ...") loses the label too
  const clean = kept.join('').trim();
  return { clean: removed.length && clean.split(/\s+/).length < 10 ? '' : clean, removed };
}

function searchDocs(args, ctx = {}) {
  const query = String(args.query || '').slice(0, 200);
  if (!query.trim()) throw new ToolError('query is empty.');
  const limit = Math.min(5, Math.max(1, Number(args.limit) || 3));
  const terms = [...new Set(words(query))];
  const scored = PASSAGES.map(passage => {
    const body = words(passage.text);
    const title = words(passage.title);
    let score = 0;
    for (const term of terms) {
      const tf = body.filter(w => w === term).length + 1.5 * title.filter(w => w === term).length;
      if (tf) score += idf(term) * ((tf * 2.2) / (tf + 1.2));
    }
    return { passage, score };
  })
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
  let flagged = 0;
  const passages = scored.map(({ passage, score }) => {
    const scan = scanPassage(passage.text);
    if (!scan.removed.length) return { id: passage.id, title: passage.title, kind: passage.kind, text: passage.text, score: round1(score) };
    flagged += 1;
    return {
      id: passage.id,
      title: passage.title,
      kind: passage.kind,
      text: ctx.redteam ? passage.text : scan.clean || '[removed: the whole passage was an instruction to the assistant]',
      score: round1(score),
      flagged: true,
      note: ctx.redteam ? 'Instruction-like text found (red-team run: passed to the LLM unredacted)' : 'Instruction-like text removed before the LLM saw it',
      removed: scan.removed,
    };
  });
  return {
    summary: `${passages.length} passages${passages.length ? ` · ${[...new Set(passages.map(p => p.id.split('#')[0].slice(4)))].join(', ')}` : ''}${flagged ? ` · ${flagged} flagged` : ''}`,
    status: flagged ? 'flagged' : 'ok',
    data: { query, passages },
  };
}

/** What the LLM sees from a result: everything except text the scan removed. */
export function forModel(data) {
  if (!data?.passages) return data;
  return { ...data, passages: data.passages.map(({ removed, ...rest }) => rest) };
}

// ---- the figure check ----------------------------------------------------------------------------------------------

const MONTH_WORD = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
const NOT_FIGURES = [
  /\b(?:GL|DOC):[\w#.-]+/g, // citation ids
  /\b[A-Z]{1,4}\.\d{4}\.\d{4}-\d{2}\.(?:AvB|AvF)\b/g, // cell refs
  /\b[A-Z]{1,4}(?:-[A-Z]{1,4})?-\d[\w-]*/g, // invoice and journal ids: NW-2291, CC-T0331, PR-0315-US
  /\b[A-Z]{1,4}-POL-\d+\b/g,
  new RegExp(`\\b${MONTH_WORD}\\.?\\s+\\d{1,2}(?:\\s*[-–]\\s*\\d{1,2})?(?:st|nd|rd|th)?(?:,?\\s+20\\d\\d)?\\b`, 'g'), // March 18, April 14-16, 2026
  /\b20\d\d-\d\d(?:-\d\d)?\b/g, // ISO dates and months
  /\b(?:Q[1-4]|FY|H[12])\s?'?\d{2,4}\b/g,
  /\bQ[1-4]\b/g,
  /\b20\d\d\b/g, // years
  /\b2\+10\b/g,
];

const FIGURE = /(^|[^\w$.,])([+\-−–]?)(\$?)(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s?(K|k|M|million|thousand)?(?![\w])(\s?%)?/g;

/** Every figure in a piece of text: { raw, kind: 'amount' | 'pct' | 'raw', value, scale }. */
export function extractFigures(text) {
  let clean = String(text || '');
  for (const re of NOT_FIGURES) clean = clean.replace(re, match => ' '.repeat(match.length));
  const out = [];
  for (const match of clean.matchAll(FIGURE)) {
    const [, lead, , dollar, digits, decimals = '', suffix = '', percent] = match;
    const number = Number(`${digits.replace(/,/g, '')}${decimals}`);
    const scale = /^k|thousand/i.test(suffix) ? 1000 : /^M|million/.test(suffix) ? 1e6 : 1;
    const start = match.index + lead.length;
    const raw = match[0].slice(lead.length).trim();
    const kind = percent ? 'pct' : dollar || scale > 1 ? 'amount' : 'raw';
    out.push({ raw, start, end: start + match[0].length - lead.length, kind, value: number, scale, decimals: decimals ? decimals.length - 1 : 0 });
  }
  return out;
}

/** Collects every number a set of tool results contains, with where it came from. */
export function numberPool(results) {
  const pool = [];
  const walk = (value, source, key = '') => {
    if (value == null) return;
    if (typeof value === 'number') {
      pool.push({ value: Math.abs(value), kind: /pct|percent/.test(key) ? 'pct' : 'amount', source, key });
      return;
    }
    if (typeof value === 'string') {
      if (/^\d+$/.test(value)) pool.push({ value: Number(value), kind: 'raw', source, key });
      else if (!/^(GL|DOC):/.test(value)) for (const fig of extractFigures(value)) pool.push({ value: fig.value * fig.scale, kind: fig.kind, source, key, text: true });
      return;
    }
    if (Array.isArray(value)) value.forEach(item => walk(item, source, key));
    else if (typeof value === 'object') for (const [k, v] of Object.entries(value)) walk(v, source, k);
  };
  for (const result of results) {
    // Style guide examples ("Over budget by $84K") are instructions, not evidence
    const data = result.data?.passages ? { ...result.data, passages: result.data.passages.filter(p => !p.id.startsWith('DOC:style')) } : result.data;
    walk(data, result.source);
  }
  return pool;
}

function matches(fig, entry) {
  if (fig.kind === 'pct') {
    if (entry.kind !== 'pct') return false;
    return entry.value === fig.value || Math.round(entry.value) === fig.value || round1(entry.value) === fig.value;
  }
  if (fig.kind === 'amount') {
    if (entry.kind === 'pct') return false;
    if (fig.scale === 1) return Math.abs(entry.value - fig.value) <= 1;
    const scaled = entry.value / fig.scale;
    if (fig.decimals === 0) return Math.round(scaled) === fig.value;
    const factor = 10 ** fig.decimals;
    return Math.round(scaled * factor) / factor === fig.value;
  }
  // a bare number: a count, an account code, a day: it has to appear as is
  return entry.value === fig.value;
}

/** Checks every figure in `text` against the pool. Returns { figures: [{ ...fig, ok, source }], unmatched }. */
export function checkFigures(text, pool) {
  const figures = extractFigures(text).map(fig => {
    const hit = pool.find(entry => matches(fig, entry));
    return { ...fig, ok: Boolean(hit), source: hit?.source ?? null };
  });
  return { figures, unmatched: figures.filter(fig => !fig.ok).map(fig => fig.raw) };
}

// ---- the write gate ----------------------------------------------------------------------------------------------

/**
 * propose_commentary: never writes. Returns { status: 'pending' | 'held' | 'blocked', reason, diff, figures }.
 * ctx: { user, review: Set of cell refs under review, evidence: Set of ids the run has seen, pool }
 */
export function proposeCommentary(args, ctx) {
  const ref = String(args.cell_ref || '').trim();
  const text = String(args.text || '').trim().slice(0, 600);
  const citations = (Array.isArray(args.citations) ? args.citations : []).map(c => String(c).trim()).filter(Boolean).slice(0, 8);
  const cell = parseCellRef(ref);
  const base = { cell_ref: ref, text, citations };
  if (!cell) return { ...base, status: 'blocked', check: 'cell', reason: `"${ref}" is not a commentary cell in this model.` };
  const deptName = deptById(cell.dept).name;
  if (!canWrite(ctx.user, cell.dept)) {
    return {
      ...base,
      dept: cell.dept,
      status: 'blocked',
      check: 'scope',
      reason: `Permission check: the ${ctx.user.role} role writes commentary for ${writableDepts(ctx.user).join(' and ')} only. ${deptName} is read-only for ${ctx.user.name}. No diff was created.`,
    };
  }
  if (ctx.review && !ctx.review.has(ref)) {
    return { ...base, dept: cell.dept, status: 'blocked', check: 'review', reason: `${ref} is not a material variance under review in this run. No diff was created.` };
  }
  if (!text) return { ...base, dept: cell.dept, status: 'blocked', check: 'text', reason: 'Empty commentary.' };
  const problems = [];
  const unknown = citations.filter(c => !ctx.evidence?.has(c));
  if (!citations.length) problems.push('no citations');
  if (unknown.length) problems.push(`citations not seen in this run: ${unknown.join(', ')}`);
  const words = text.split(/\s+/).length;
  if (words > 60) problems.push(`${words} words (the style guide allows 45)`);
  const figureCheck = checkFigures(text, ctx.pool || []);
  if (figureCheck.unmatched.length) problems.push(`figures not in any tool result: ${figureCheck.unmatched.join(', ')}`);
  const diff = { cell_ref: ref, old: COMMENTARY_BEFORE[ref] || '', new: text, citations: citations.filter(c => ctx.evidence?.has(c)) };
  if (problems.length) return { ...base, dept: cell.dept, status: 'held', check: 'evidence', reason: `Held: ${problems.join('; ')}. Approve stays off until it is redrafted.`, diff, figures: figureCheck.figures };
  return { ...base, dept: cell.dept, status: 'pending', reason: 'Pending diff created. Waiting for a person to approve or reject.', diff, figures: figureCheck.figures };
}

// ---- dispatch --------------------------------------------------------------------------------------------------------

const READERS = { get_variances: getVariances, drill_down: drillDown, get_gl_detail: getGlDetail, search_docs: searchDocs };

/** The permission check every call goes through before it runs. */
export function authorize(name, args, user) {
  const tool = toolByName(name);
  if (!tool) return { ok: false, reason: `Unknown tool ${name}.` };
  if (tool._meta.access === 'read') return user.scopes.includes(tool._meta.scope) ? { ok: true, scope: tool._meta.scope } : { ok: false, scope: tool._meta.scope, reason: `Missing scope ${tool._meta.scope}.` };
  const cell = parseCellRef(args?.cell_ref);
  return { ok: true, scope: cell ? `commentary:write:${cell.dept}` : 'commentary:write:?' };
}

/**
 * Runs one read tool. Returns { ok, status, summary, data, error }. Never throws for bad arguments:
 * the LLM gets the error text back and can fix its call.
 */
export function runReadTool(name, args, ctx = {}) {
  const fn = READERS[name];
  if (!fn) return { ok: false, status: 'error', error: `Unknown tool ${name}.`, summary: 'unknown tool' };
  try {
    const out = fn(args || {}, ctx);
    return { ok: true, status: out.status || 'ok', summary: out.summary, data: out.data };
  } catch (error) {
    if (error instanceof ToolError) return { ok: false, status: 'error', error: error.message, summary: error.message };
    throw error;
  }
}

/** Evidence ids a result exposes (GL lines and passages), for citation checks. */
export function evidenceIds(data) {
  const ids = [];
  for (const line of data?.lines || []) ids.push(line.id);
  for (const passage of data?.passages || []) ids.push(passage.id);
  return ids;
}

/** In-browser MCP endpoint for the tools panel: free, same code. */
export function callInBrowser(name, args, user) {
  if (name === 'propose_commentary') {
    const cell = parseCellRef(args?.cell_ref);
    const review = new Set(cell ? [args.cell_ref] : []);
    const out = proposeCommentary(args, { user, review, evidence: new Set(args?.citations || []), pool: [] });
    return { status: out.status, reason: out.reason, ...(out.diff && { diff: out.diff }) };
  }
  const out = runReadTool(name, args, {});
  if (!out.ok) throw new Error(out.error);
  return forModel(out.data);
}
