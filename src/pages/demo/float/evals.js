// "How I know it works": 15 finance questions with gold answers computed straight from the ledger
// (plain filters over TRANSACTIONS, BUDGETS and BILLS, not through the agent's tools), and the grader.
// A case passes when the answer cites a fact whose value equals each gold figure, names what it must
// name, types no number of its own, and asks for clarification exactly when the question is ambiguous.
import { BILLS, BUDGETS, TRANSACTIONS } from './data';
import { factDisplay } from './tools';

const sum = rows => rows.reduce((total, row) => total + row.amount, 0);
const where = fn => TRANSACTIONS.filter(fn);
const topBy = (rows, keyOf) => {
  const map = new Map();
  for (const row of rows) map.set(keyOf(row), (map.get(keyOf(row)) || 0) + row.amount);
  return [...map].sort((a, b) => b[1] - a[1])[0];
};

const softwareSep = sum(where(r => r.category === 'Software' && r.month === '2026-09'));
const softwareOct = sum(where(r => r.category === 'Software' && r.month === '2026-10'));
const [topTeam, topTeamTotal] = topBy(where(r => r.month === '2026-10'), r => r.team);
const [topMerchant, topMerchantTotal] = topBy(TRANSACTIONS, r => r.merchant);
const missingOct = where(r => r.month === '2026-10' && !r.receipt);
const missingByPerson = {};
for (const row of missingOct) missingByPerson[row.holder] = (missingByPerson[row.holder] || 0) + 1;
const designOct = sum(where(r => r.team === 'Design' && r.month === '2026-10'));
const designBudget = BUDGETS.find(b => b.team === 'Design').monthly;
const travelAug = sum(where(r => r.category === 'Travel' && r.month === '2026-08'));
const travelOct = sum(where(r => r.category === 'Travel' && r.month === '2026-10'));
const newSoftware = ['Framer', 'Runway', 'Midjourney', 'Spline'];
const unpaidSoon = BILLS.filter(b => b.status !== 'paid' && b.due < '2026-11-15');

const money = cents => ({ unit: 'cad', value: cents });
const count = value => ({ unit: 'count', value });
const pct = (from, to) => ({ unit: 'pct', value: ((to - from) / from) * 100 });

export const CASES = [
  { id: 'q01', question: 'Why did software spend jump in October?', gold: [money(softwareOct), [money(softwareOct - softwareSep), pct(softwareSep, softwareOct)]], mention: ['Adobe Creative Cloud'], kind: 'Explain a change' },
  { id: 'q02', question: 'What was our total card spend in September?', gold: [money(sum(where(r => r.month === '2026-09')))], kind: 'Total' },
  { id: 'q03', question: 'Which team spent the most in October?', gold: [money(topTeamTotal)], mention: [topTeam], kind: 'Rank' },
  { id: 'q04', question: 'How much did Engineering spend on cloud hosting in August?', gold: [money(sum(where(r => r.team === 'Engineering' && r.category === 'Cloud hosting' && r.month === '2026-08')))], kind: 'Filter' },
  { id: 'q05', question: 'How many October charges are missing receipts?', gold: [count(missingOct.length)], kind: 'Receipts' },
  { id: 'q06', question: 'Who has the most missing receipts for October?', gold: [count(Math.max(...Object.values(missingByPerson)))], mention: ['Marcus Reid'], kind: 'Receipts' },
  { id: 'q07', question: 'Is the Design team over its October budget, and by how much?', gold: [money(designOct), money(designOct - designBudget)], kind: 'Budget' },
  { id: 'q08', question: 'Which vendor did we spend the most with over the last three months?', gold: [money(topMerchantTotal)], mention: [topMerchant], kind: 'Rank' },
  { id: 'q09', question: 'How much HST did we pay on card spend in October?', gold: [money(where(r => r.month === '2026-10').reduce((t, r) => t + r.tax, 0))], kind: 'Tax' },
  { id: 'q10', question: 'How did travel spend change from August to October?', gold: [[money(travelOct - travelAug), pct(travelAug, travelOct)]], kind: 'Explain a change' },
  { id: 'q11', question: 'How much did we spend with Atlas?', clarify: ['Atlas Cloud Hosting', 'Atlas Print Co.'], kind: 'Ambiguous vendor' },
  { id: 'q12', question: 'Which unpaid bills are due before November 15?', gold: [money(unpaidSoon.reduce((t, b) => t + b.amount, 0))], mention: unpaidSoon.map(b => b.vendor), kind: 'Payables' },
  { id: 'q13', question: 'How much did Priya Nair spend on meals in September?', gold: [money(sum(where(r => r.holder === 'priya' && r.category === 'Meals' && r.month === '2026-09')))], kind: 'Filter' },
  { id: 'q14', question: 'Which software tools are new in October, and what do they cost together?', gold: [money(sum(where(r => r.month === '2026-10' && newSoftware.includes(r.merchant))))], mention: newSoftware, kind: 'Explain a change' },
  { id: 'q15', question: 'How much HST can we not claim yet because October receipts are missing?', gold: [money(missingOct.reduce((t, r) => t + r.tax, 0))], kind: 'Tax' },
];

const matches = (fact, gold) =>
  fact.unit === gold.unit && (gold.unit === 'cad' ? Math.abs(Math.abs(fact.value) - Math.abs(gold.value)) <= 1 : Math.abs(fact.value - gold.value) < 0.5);

/** Grades one finished run ({ answer, facts }) against its case. Returns { pass, checks: [{ label, pass, detail }] }. */
export function grade(testCase, run) {
  const answer = run?.answer;
  const checks = [];
  if (!answer) return { pass: false, checks: [{ label: 'Finished with an answer', pass: false, detail: run?.error || 'no answer' }] };
  const cited = (run.facts || []).filter(fact => answer.cited?.includes(fact.id));
  const text = `${answer.text} ${cited.map(fact => `${fact.label} ${fact.key || ''}`).join(' ')} ${answer.clarify ? `${answer.clarify.question} ${answer.clarify.options.join(' ')}` : ''}`.toLowerCase();

  if (testCase.clarify) {
    const asked = Boolean(answer.clarify);
    checks.push({ label: 'Asks which vendor instead of guessing', pass: asked, detail: asked ? answer.clarify.question : 'answered without asking' });
    const named = testCase.clarify.every(option => text.includes(option.toLowerCase()));
    checks.push({ label: 'Offers both matching vendors', pass: named, detail: testCase.clarify.join(' / ') });
    checks.push({ label: 'Cites no total for a guessed vendor', pass: !cited.some(fact => fact.unit === 'cad'), detail: cited.length ? cited.map(fact => fact.label).join('; ') : 'none' });
  } else {
    checks.push({ label: 'Answers (no clarifying question needed)', pass: !answer.clarify, detail: answer.clarify ? answer.clarify.question : 'answered' });
    // A gold entry is one figure, or a list of equivalent ones (the change in dollars or in percent)
    for (const entry of testCase.gold || []) {
      const options = Array.isArray(entry) ? entry : [entry];
      const hit = cited.find(fact => options.some(gold => matches(fact, gold)));
      const want = options.map(gold => factDisplay({ ...gold, value: Math.abs(gold.value) })).join(' or ');
      checks.push({ label: `Cites ${want}`, pass: Boolean(hit), detail: hit ? `${hit.id}: ${hit.label}` : `cited ${cited.map(fact => factDisplay(fact)).join(', ') || 'nothing'}` });
    }
    for (const name of testCase.mention || []) checks.push({ label: `Names ${name}`, pass: text.includes(name.toLowerCase()), detail: '' });
  }
  checks.push({ label: 'Types no number of its own', pass: !(answer.typedNumbers || []).length, detail: (answer.typedNumbers || []).join(', ') || 'none' });
  return { pass: checks.every(check => check.pass), checks };
}
