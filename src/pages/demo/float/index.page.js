// Float demo: "Ask your CFO agent" over a fictional sample company (Northwind Studio, CAD).
// Live at /demo/float/ (unlisted, noindex). The finance lead asks a question; the LLM plans and calls
// typed tools over the sample ledger (each step streams in), and answers in a few sentences that cite
// figures by id: code computes every number, and each figure opens the charges behind it. The answer
// can carry a generated view (chart or table) and one proposed action (a card limit, receipt
// reminders) that waits for an explicit Approve, is applied once under an idempotency key and lands
// in the audit log. The eval panel shows 15 questions with gold answers computed in code. Presets
// replay runs recorded through the real route; other questions run live with a demo key.
import { DemoLayout } from 'demos/DemoLayout';
import { getDemoKey, postJson } from 'demos/client';
import {
  Button,
  Card,
  CardHead,
  CardTitle,
  CheckList,
  Chip,
  EmptyState,
  Notice,
  NoteGrid,
  Pill,
  SectionHead,
  Spinner,
  StatGrid,
  StatTile,
  TypingDots,
  srOnly,
} from 'demos/ui';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BUDGETS, BILLS, COMPANY, TRANSACTIONS, TEAMS } from './data';
import { decide, memoryStore, SESSION_PATTERN } from './ledger';
import { EVAL } from './evalResults';
import { EXAMPLES } from './examples';
import { ActionCard, AnswerText, AnswerView, AuditPanel, Drawer, EvalCases, Trace, TxnTable, guardItems } from './panels';
import { money } from './tools';
import styles from './Float.module.css';

const ASK_PATH = '/api/demo/float/ask/';
const ACTION_PATH = '/api/demo/float/action/';

const NAV = [
  { href: '#ask', label: 'Ask' },
  { href: '#audit', label: 'Audit' },
  { href: '#evals', label: 'Evals' },
  { href: '#data', label: 'Sample data' },
];

export const PRESETS = [
  { question: 'Why did software spend jump in October?', label: 'Why did software jump?' },
  { question: 'Which October receipts are still missing?', label: 'Missing receipts' },
  { question: 'How much did we spend with Atlas?', label: 'A vague vendor name' },
];

const NOTES = [
  {
    title: 'Numbers come from code',
    text: 'Every tool returns facts with ids. The LLM writes the sentence and cites [F4]; code puts the number in. Any digit the model types itself is flagged under the answer, and the eval fails it.',
  },
  {
    title: 'Typed tools, checked arguments',
    text: 'Seven tools with JSON schemas. Months, teams and categories are checked against the ledger; a vendor name that matches two vendors is refused, so the agent asks instead of adding them up.',
  },
  {
    title: 'The LLM proposes, a person approves',
    text: 'An action is rebuilt from its typed payload on the server, previewed in code (the diff, what a limit would have declined) and applied only after Approve.',
  },
  {
    title: 'Retries cannot double-apply',
    text: 'The idempotency key is the action type plus a hash of its exact payload, claimed once (SET NX) before anything changes. A retry gets the first result back, marked as replayed in the audit log.',
  },
  {
    title: 'Generative UI with a short menu',
    text: 'The model picks the view (compare, ranked bars or a table) and the step it comes from; code checks that step can draw it and renders it. It cannot invent a chart.',
  },
  {
    title: 'Small and cheap',
    text: 'One question is two to four LLM turns, about a quarter of a US cent. One question at a time, at most three LLM calls in flight; identical questions replay from the stored run.',
  },
];

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const recordedDay = date => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

const EMPTY_RUN = { question: '', kind: 'example', status: 'idle', plan: null, calls: [], facts: {}, answer: null, turns: 0, done: null, error: '' };

/** Folds one streamed agent event into the run state (the same events live, cached or recorded). */
function applyEvent(run, event) {
  switch (event.t) {
    case 'plan':
      return { ...run, plan: event.steps };
    case 'llm':
      return { ...run, turns: Math.max(run.turns, event.turn) };
    case 'call':
      return { ...run, calls: [...run.calls, { step: event.step, name: event.name, args: event.args, pending: true, facts: [] }] };
    case 'result': {
      const facts = { ...run.facts };
      for (const fact of event.factList || []) facts[fact.id] = fact;
      return { ...run, facts, calls: run.calls.map(call => (call.step === event.step ? { ...call, ...event, pending: false } : call)) };
    }
    case 'retry':
      return { ...run, retries: [...(run.retries || []), event] };
    case 'answer':
      return { ...run, answer: event.answer };
    case 'done':
      return { ...run, done: event, status: 'done' };
    case 'error':
      return { ...run, status: 'error', error: event.message };
    default:
      return run;
  }
}

function newSession() {
  const id = `s_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
  try {
    const kept = sessionStorage.getItem('floatSession');
    if (kept && SESSION_PATTERN.test(kept)) return kept;
    sessionStorage.setItem('floatSession', id);
  } catch {
    /* private mode: a fresh session per load is fine */
  }
  return id;
}

const median = values => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
};

export default function FloatDemo() {
  const [hasKey, setHasKey] = useState(false);
  const [question, setQuestion] = useState(PRESETS[0].question);
  const [run, setRun] = useState(EMPTY_RUN);
  const [actionState, setActionState] = useState({ status: 'pending' });
  const [audit, setAudit] = useState([]);
  const [drawer, setDrawer] = useState(null);
  const [notice, setNotice] = useState('');
  const [openCase, setOpenCase] = useState(EVAL?.failure?.id || null);
  const [ledgerAll, setLedgerAll] = useState(false);
  const token = useRef(0);
  const session = useRef(null);
  const browserStore = useRef(null);
  const running = run.status === 'running';

  useEffect(() => {
    setHasKey(Boolean(getDemoKey()));
    session.current = newSession();
    browserStore.current = memoryStore();
  }, []);

  const openFact = useCallback(fact => fact?.ids?.length && setDrawer({ title: fact.label, ids: fact.ids, sub: `Figure ${fact.id}, computed by a tool over the ledger` }), []);
  const openIds = useCallback((ids, title) => setDrawer({ title, ids }), []);

  const proposalLogged = useCallback((answer, kind) => {
    if (!answer?.action) return;
    setAudit(items => [
      ...items,
      { id: `p${Date.now()}`, at: Date.now(), actor: 'Agent', tone: 'muted', text: `Proposed: ${answer.action.title}${kind === 'example' ? ' (example run)' : ''}. Waiting for approval.` },
    ]);
  }, []);

  /** Replays a recorded run with its real order, compressed in time. */
  const replay = useCallback(
    async (example, kind = 'example') => {
      const mine = (token.current += 1);
      setActionState({ status: 'pending' });
      setRun({ ...EMPTY_RUN, question: example.question, kind, status: 'running', recorded: example.recorded });
      const fast = reducedMotion();
      let state = { ...EMPTY_RUN, question: example.question, kind, status: 'running', recorded: example.recorded };
      for (const event of example.events) {
        const gap = fast ? 0 : event.t === 'answer' ? 700 : event.t === 'call' ? 260 : event.t === 'result' ? 340 : event.t === 'plan' ? 380 : 120;
        if (gap) await sleep(gap);
        if (token.current !== mine) return;
        state = applyEvent(state, event);
        setRun(state);
      }
      state = applyEvent(state, example.done);
      setRun(state);
      proposalLogged(state.answer, kind);
    },
    [proposalLogged]
  );

  useEffect(() => {
    if (EXAMPLES[PRESETS[0].question]) replay(EXAMPLES[PRESETS[0].question]);
  }, [replay]);

  async function ask(text) {
    const q = String(text ?? question).trim();
    if (q.length < 4) return;
    setQuestion(q);
    setNotice('');
    const example = EXAMPLES[q];
    if (!hasKey) {
      if (example) return replay(example);
      setNotice('Preview mode: live questions need the private link from my email. The three presets replay recorded runs.');
      return;
    }
    if (example) return replay(example); // presets replay their recorded run, free; anything else runs live
    const mine = (token.current += 1);
    setActionState({ status: 'pending' });
    let state = { ...EMPTY_RUN, question: q, kind: 'live', status: 'running' };
    setRun(state);
    try {
      const key = getDemoKey();
      const response = await fetch(ASK_PATH, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(key && { 'x-demo-key': key }) },
        body: JSON.stringify({ question: q }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || `Request failed (${response.status})`);
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop();
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line);
          if (event.t === 'start') {
            state = { ...state, kind: event.cached ? 'cached' : 'live' };
          } else {
            state = applyEvent(state, event);
          }
          if (token.current === mine) setRun(state);
        }
      }
      if (state.status === 'running') state = { ...state, status: state.answer ? 'done' : 'error', error: state.answer ? '' : 'The run ended early. Try again.' };
      if (token.current === mine) setRun(state);
      proposalLogged(state.answer, state.kind);
    } catch (error) {
      if (token.current === mine) setRun({ ...state, status: 'error', error: error.message });
    }
  }

  async function clarifyWith(option) {
    const original = run.question;
    const text = `${original} I mean ${option}.`;
    setQuestion(text);
    const example = EXAMPLES[text];
    if (example) return replay(example);
    if (!hasKey) {
      setNotice('Preview mode: the follow-up runs live with the private link from my email.');
      return;
    }
    await ask(text);
  }

  async function act(op, attempt = 1) {
    const action = run.answer?.action;
    if (!action) return;
    setActionState(current => ({ ...current, busy: true, error: '' }));
    const body = { op, session: session.current, type: action.type, payload: action.payload, attempt };
    try {
      const result = hasKey ? await postJson(ACTION_PATH, body) : await decide(browserStore.current, body);
      setActionState({ status: result.status, key: result.key, change: result.change, attempt, busy: false, preview: !hasKey });
      setAudit(items => {
        const local = items.filter(item => !item.key);
        return [...local, ...result.audit].sort((a, b) => a.at - b.at);
      });
    } catch (error) {
      setActionState(current => ({ ...current, busy: false, error: error.message }));
    }
  }

  const evalSummary = useMemo(() => {
    if (!EVAL) return null;
    const passed = EVAL.cases.filter(item => item.pass).length;
    return { passed, total: EVAL.cases.length, median: median(EVAL.cases.map(item => item.ms)), cost: median(EVAL.cases.map(item => item.cost)) };
  }, []);

  const budgetRows = useMemo(
    () =>
      TEAMS.map(team => {
        const spend = TRANSACTIONS.filter(row => row.team === team && row.month === '2026-10').reduce((t, row) => t + row.amount, 0);
        const budget = BUDGETS.find(item => item.team === team).monthly;
        return { team, spend, budget };
      }),
    []
  );

  const answer = run.answer;
  const runLabel =
    run.kind === 'example' ? (
      <Pill>Example run, recorded {run.recorded ? recordedDay(run.recorded) : ''}</Pill>
    ) : run.kind === 'cached' ? (
      <Pill>Replayed from a stored live run</Pill>
    ) : (
      <Pill tone="live">Live</Pill>
    );

  const hero = evalSummary ? (
    <StatTile
      as="a"
      href="#evals"
      tone="accent"
      className={styles.heroTile}
      label="How I know it works"
      value={`${evalSummary.passed}/${evalSummary.total}`}
      unit=" evals pass"
      note={`Median ${(evalSummary.median / 1000).toFixed(1)} s · about $${evalSummary.cost.toFixed(4)} a question`}
    />
  ) : null;

  return (
    <DemoLayout
      company="Float"
      title="Ask your CFO agent"
      tagline="A finance lead asks about card spend. The agent plans, calls typed tools over the ledger, and answers with figures computed in code that open the charges behind them. Actions wait for your approval."
      accent="cobalt"
      nav={NAV}
      hero={hero}
    >
      <div className={styles.page}>
        <p className={styles.context}>
          <span className={styles.company}>
            {COMPANY.name} <Pill>fictional sample company</Pill>
          </span>
          <span className={styles.muted}>
            {COMPANY.employees} people · {COMPANY.city} · {TRANSACTIONS.length} card charges, Aug–Oct 2026 · CAD · books as of {COMPANY.asOfLabel}
          </span>
        </p>
        <p className={styles.evidence}>
          Why receipts and approvals: Float’s own customer stories describe chasing cardholders for receipts at month-end as “the worst part of your day”.
        </p>

        <section id="ask" className={styles.section} aria-labelledby="ask-heading">
          <h2 id="ask-heading" className={srOnly}>
            Ask the agent
          </h2>
          <div className={styles.askGrid}>
            <div className={styles.leftCol}>
              <Card as="form" className={styles.askCard} onSubmit={event => { event.preventDefault(); ask(); }}>
                <label htmlFor="float-q" className={styles.askLabel}>
                  Ask about spend, budgets, receipts or bills
                </label>
                <div className={styles.askRow}>
                  <input id="float-q" className={styles.askInput} value={question} maxLength={300} onChange={event => setQuestion(event.target.value)} autoComplete="off" />
                  <Button type="submit" disabled={running || question.trim().length < 4}>
                    {running ? (
                      <>
                        <Spinner /> Working
                      </>
                    ) : (
                      'Ask'
                    )}
                  </Button>
                </div>
                <div className={styles.presets} role="group" aria-label="Example questions">
                  {PRESETS.map(preset => (
                    <Chip key={preset.question} type="button" onClick={() => ask(preset.question)} aria-pressed={run.question === preset.question} disabled={running}>
                      {preset.label}
                    </Chip>
                  ))}
                </div>
                <p className={styles.small}>{hasKey ? 'Live: other questions run the agent now (about a quarter of a cent). Presets replay their recorded run.' : 'Preview: the presets replay runs recorded through the live route.'}</p>
                {notice && (
                  <Notice size="s" role="status">
                    {notice}
                  </Notice>
                )}
              </Card>

              <Card className={styles.traceCard} aria-live="polite">
                <CardHead aside={run.status !== 'idle' ? runLabel : null}>
                  <CardTitle>What the agent did</CardTitle>
                </CardHead>
                {run.status === 'idle' ? <EmptyState size="s">The plan and each tool call stream in here.</EmptyState> : <Trace run={run} label="Tool calls" />}
              </Card>
            </div>

            <div className={styles.rightCol}>
              <Card className={styles.answerCard} tone="tint" aria-live="polite">
                <CardHead aside={run.done?.usage ? <span className={styles.mono}>{run.done.usage.input + run.done.usage.output} tokens</span> : null}>
                  <CardTitle>Answer</CardTitle>
                </CardHead>
                {run.question && <p className={styles.asked}>“{run.question}”</p>}
                {!answer && run.status === 'running' && <TypingDots label="Working through the ledger" />}
                {!answer && run.status === 'idle' && <EmptyState size="s">Ask a question or pick an example.</EmptyState>}
                {run.status === 'error' && (
                  <Notice kind="error" size="s" role="alert">
                    {run.error}
                  </Notice>
                )}
                {answer && (
                  <>
                    <AnswerText text={answer.text} facts={run.facts} onOpen={openFact} />
                    {answer.clarify && (
                      <div className={styles.clarify}>
                        <p>
                          <strong>{answer.clarify.question}</strong>
                        </p>
                        <div className={styles.presets}>
                          {answer.clarify.options.map(option => (
                            <Chip key={option} type="button" onClick={() => clarifyWith(option)} disabled={running}>
                              {option}
                            </Chip>
                          ))}
                        </div>
                        <p className={styles.small}>The lookup tool refused the vague name, so the agent asks instead of guessing or adding two vendors together.</p>
                      </div>
                    )}
                    <AnswerView view={answer.view} run={run} onOpen={openFact} />
                    <CheckList className={styles.guards} label="Checks on the answer" items={guardItems(answer, run)} statusLabels={{ fixed: 'Fixed', warn: 'Look' }} />
                  </>
                )}
              </Card>

              {answer?.action && (
                <ActionCard
                  action={answer.action}
                  state={actionState}
                  facts={run.facts}
                  onOpenFact={openFact}
                  preview={actionState.preview}
                  onApprove={() => act('approve')}
                  onReject={() => act('reject')}
                  onRetry={() => act('approve', (actionState.attempt || 1) + 1)}
                  onOpenIds={openIds}
                />
              )}
            </div>
          </div>
        </section>

        <section id="audit" className={styles.section} aria-labelledby="audit-heading">
          <SectionHead
            titleId="audit-heading"
            title="Audit log"
            lede="Who did what, when, and the exact tool call. Approvals are applied once per idempotency key; a retry is recorded as a replay, not a second change."
          />
          <Card>
            <AuditPanel items={audit} />
          </Card>
        </section>

        <section id="evals" className={styles.section} aria-labelledby="evals-heading">
          <SectionHead
            titleId="evals-heading"
            title="How I know it works"
            lede={EVAL ? `15 finance questions with gold answers computed in code from the ledger. Run through the live route, one question at a time. Precomputed eval, ${recordedDay(EVAL.recorded)}.` : ''}
          />
          {EVAL && evalSummary && (
            <>
              <StatGrid columns={3}>
                <StatTile label="Pass rate" value={`${Math.round((evalSummary.passed / evalSummary.total) * 100)}%`} note={`${evalSummary.passed} of ${evalSummary.total} questions`} tone="tint" />
                <StatTile label="Median latency" value={(evalSummary.median / 1000).toFixed(1)} unit=" s" note="question to finished answer" />
                <StatTile label="Cost per question" value={`$${evalSummary.cost.toFixed(4)}`} note="median, from token counts at list price" />
              </StatGrid>
              <div className={styles.evalGrid}>
                <Card>
                  <CardHead aside={<span className={styles.muted}>tap a row for its checks</span>}>
                    <CardTitle>The 15 questions</CardTitle>
                  </CardHead>
                  <EvalCases cases={EVAL.cases} openId={openCase} onToggle={id => setOpenCase(current => (current === id ? null : id))} />
                </Card>
                <div className={styles.evalSide}>
                  {EVAL.failure && (
                    <Card className={styles.failCard}>
                      <CardHead aside={<Pill tone="bad">Failure case</Pill>}>
                        <CardTitle>{EVAL.failure.title}</CardTitle>
                      </CardHead>
                      <p className={styles.caseQ}>“{EVAL.failure.question}”</p>
                      <p>{EVAL.failure.what}</p>
                      <p className={styles.small}>
                        <strong>How it is handled:</strong> {EVAL.failure.handled}
                      </p>
                      {EVAL.failure.misses && <p className={styles.small}>{EVAL.failure.misses}</p>}
                    </Card>
                  )}
                  {EVAL.hard && (
                    <Card>
                      <CardHead aside={<Pill tone="ok">Handled</Pill>}>
                        <CardTitle>{EVAL.hard.title}</CardTitle>
                      </CardHead>
                      <p className={styles.caseQ}>“{EVAL.hard.question}”</p>
                      <p>{EVAL.hard.what}</p>
                    </Card>
                  )}
                </div>
              </div>
            </>
          )}
        </section>

        <section id="data" className={styles.section} aria-labelledby="data-heading">
          <SectionHead titleId="data-heading" title="The sample ledger" lede="Everything the agent can see. Generated from a fixed seed for a made-up company; none of it is Float data." />
          <div className={styles.dataGrid}>
            <Card>
              <CardHead>
                <CardTitle>October spend against team budgets</CardTitle>
              </CardHead>
              <ul className={styles.budgets}>
                {budgetRows.map(row => (
                  <li key={row.team}>
                    <span>{row.team}</span>
                    <span className={styles.budgetTrack} title={`${money(row.spend)} of ${money(row.budget)}`}>
                      <span className={styles.barNow} data-over={row.spend > row.budget ? '' : undefined} style={{ width: `${Math.min(100, (row.spend / row.budget) * 100)}%` }} />
                    </span>
                    <span className={styles.mono}>
                      {money(row.spend)} / {money(row.budget)}
                    </span>
                  </li>
                ))}
              </ul>
              <CardHead>
                <CardTitle>Bills in accounts payable</CardTitle>
              </CardHead>
              <ul className={styles.bills}>
                {BILLS.map(bill => (
                  <li key={bill.id}>
                    <span>
                      <strong>{bill.vendor}</strong>
                      <span className={styles.cellSub}>{bill.what}</span>
                    </span>
                    <span className={styles.mono}>due {bill.due.slice(5)}</span>
                    <Pill tone={bill.status === 'paid' ? 'ok' : bill.status === 'scheduled' ? 'neutral' : 'warn'}>{bill.status}</Pill>
                    <span className={styles.rankValue}>{money(bill.amount)}</span>
                  </li>
                ))}
              </ul>
            </Card>
            <Card>
              <CardHead aside={<span className={styles.muted}>{TRANSACTIONS.length} charges</span>}>
                <CardTitle>Card transactions, newest first</CardTitle>
              </CardHead>
              <TxnTable ids={[...TRANSACTIONS].reverse().slice(0, ledgerAll ? TRANSACTIONS.length : 25).map(row => row.id)} />
              {!ledgerAll && (
                <Button size="s" variant="secondary" className={styles.more} onClick={() => setLedgerAll(true)}>
                  Show all {TRANSACTIONS.length}
                </Button>
              )}
            </Card>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="notes-heading">
          <SectionHead titleId="notes-heading" title="Design choices" />
          <NoteGrid className={styles.notes} items={NOTES} />
          <p className={styles.small}>
            Unofficial prototype by Haider Bokhari on fictional data. Not affiliated with Float, and not financial or tax advice.
          </p>
        </section>
      </div>
      <Drawer open={Boolean(drawer)} title={drawer?.title} sub={drawer?.sub} ids={drawer?.ids || []} onClose={() => setDrawer(null)} />
    </DemoLayout>
  );
}
