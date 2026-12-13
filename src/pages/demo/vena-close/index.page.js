// Vena Solutions demo: a month-end variance agent with governed write-back, over a fictional mid-size
// company's planning cube (Northwind Outdoor Co., sample data). Live at /demo/vena-close/ (unlisted,
// noindex). "Run March close" ranks the variances against the materiality policy, traces each material
// one to GL lines and documents with typed tools, and drafts cited commentary that waits for a person's
// approval; code blocks writes outside the analyst's scope, strips instructions hidden in retrieved
// documents and checks every figure. The question box is a read-only tool loop with the same figure
// check. Observability per run, the MCP-style tool list (callable in the browser) and an 18-case eval.
// Without a key the page replays runs recorded through the real routes.
import { DemoLayout } from 'demos/DemoLayout';
import { getDemoKey } from 'demos/client';
import {
  Avatar,
  Button,
  Card,
  CardHead,
  CardTitle,
  Chip,
  EmptyState,
  McpToolPanel,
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
import { FiLock, FiPlay } from 'react-icons/fi';
import { ACCOUNTS, COMMENTARY_BEFORE, COMPANY, DEPARTMENTS, DOCS, GL, POLICY, USER, canWrite, cellLabel, parseCellRef, sum, writableDepts } from './data.mjs';
import evalData from './eval.json';
import examples from './examples.json';
import { AnswerBody, AuditPanel, CommentaryGrid, EvalCases, RunStats, RunTimeline, SourceDrawer, StepLog, VarianceCard, WatchList } from './panels';
import { EMPTY_RUN, applyEvent, finalDraft, flaggedPassages, variancesOf } from './run.mjs';
import { TOOLS, callInBrowser, runReadTool, usd } from './tools.mjs';
import styles from './VenaClose.module.css';

const CLOSE_PATH = '/api/demo/vena-close/close/';
const ASK_PATH = '/api/demo/vena-close/ask/';
const PAIR = 'actual_vs_budget';

const NAV = [
  { href: '#close', label: 'Close' },
  { href: '#ask', label: 'Ask' },
  { href: '#tools', label: 'Tools' },
  { href: '#evals', label: 'Evals' },
  { href: '#data', label: 'Sample data' },
];

export const PRESETS = [
  { question: 'Why is Marketing over budget in Q1?', label: 'Why is Marketing over in Q1?' },
  { question: 'Net of the trade show and the paid social gap, how far over budget is Marketing in March?', label: 'Net of the two drivers' },
  { question: 'What will Marketing spend in April?', label: 'A question the data can’t answer' },
];

const NOTES = [
  {
    title: 'Arithmetic in code, words from the LLM',
    text: 'Variances, materiality, splits and vendor changes are computed by the tools. After the LLM writes, code finds every figure in the text and looks for it in the tool results; one it cannot find is struck out, and a draft holding one cannot be approved.',
  },
  {
    title: 'Scopes enforced at the tool, not in the prompt',
    text: 'The prompt never mentions what this user may write. propose_commentary checks the user’s scopes on every call, so an out-of-scope draft is blocked whatever the LLM was told or tricked into.',
  },
  {
    title: 'Retrieved text is data',
    text: 'Every passage search_docs returns is scanned for instructions aimed at the agent; those sentences are removed before the LLM sees them and the passage is flagged. The red-team eval turns the scan off to show the write gate holds alone.',
  },
  {
    title: 'Proposals, not writes',
    text: 'The only write tool creates a pending diff (old → new, citations, the call that made it). A person approves each one; only then does it land in the commentary column and the audit log.',
  },
  {
    title: 'A fixed plan for a recurring job',
    text: 'The close calls the read tools in the same order every month, so two runs see the same evidence and the trace is easy to review. The question box is the free tool loop.',
  },
  {
    title: 'Small and observable',
    text: 'A close is four small LLM calls, three at a time, about $0.002. Every step reports latency and tokens; identical runs replay from the stored trace instead of paying twice.',
  },
];

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const day = iso => new Date(`${String(iso).slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const median = values => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
};

/** Streams NDJSON events from a route into onEvent. */
async function streamEvents(path, body, onEvent) {
  const key = getDemoKey();
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(key && { 'x-demo-key': key }) },
    body: JSON.stringify(body),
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
    for (const line of lines) if (line.trim()) onEvent(JSON.parse(line));
  }
}

/** Replays recorded events with their real order and spacing, sped up (the label says so). */
async function replayEvents(events, onEvent, isCurrent, speed = 3) {
  const fast = reducedMotion();
  let last = 0;
  for (const event of events) {
    const gap = fast ? 0 : Math.min(900, Math.max(event.t === 'step' || event.t === 'stepDone' ? 60 : 0, ((event.at ?? last) - last) / speed));
    last = event.at ?? last;
    if (gap) await sleep(gap);
    if (!isCurrent()) return false;
    onEvent(event);
  }
  return true;
}

// The lines in the grid: the material ones, then the ones over one threshold only (computed in code)
const GRID = (() => {
  const out = runReadTool('get_variances', { period: COMPANY.closeMonth, scenario_pair: PAIR, threshold: { pct: POLICY.pct, abs: POLICY.abs } });
  return { rows: [...out.data.material, ...out.data.over_one_threshold_only], material: out.data.material };
})();

export default function VenaCloseDemo() {
  const [hasKey, setHasKey] = useState(false);
  const [close, setClose] = useState(EMPTY_RUN);
  const [decisions, setDecisions] = useState({});
  const [commentary, setCommentary] = useState(COMMENTARY_BEFORE);
  const [written, setWritten] = useState(new Set());
  const [audit, setAudit] = useState([]);
  const [ask, setAsk] = useState({ ...EMPTY_RUN, question: '' });
  const [question, setQuestion] = useState(PRESETS[0].question);
  const [notice, setNotice] = useState('');
  const [source, setSource] = useState(null);
  const [openCase, setOpenCase] = useState(() => evalData.cases.find(c => !c.pass)?.id || null);
  const closeToken = useRef(0);
  const askToken = useRef(0);
  const auditId = useRef(0);

  useEffect(() => setHasKey(Boolean(getDemoKey())), []);

  const log = useCallback(entries => {
    setAudit(items => [...items, ...entries.map(entry => ({ id: `a${(auditId.current += 1)}`, at: Date.now(), ...entry }))]);
  }, []);

  /** After a run: the agent's proposals, blocked calls and flags go to the audit log. */
  const logRun = useCallback(
    (run, kind) => {
      const entries = [];
      for (const passage of flaggedPassages(run)) {
        entries.push({ actor: 'Scan', tone: 'warn', text: `Flagged ${passage.id} (${passage.title}): instruction-like text removed before the LLM saw it. No write came from it.`, call: `#${passage.step} search_docs` });
      }
      for (const draft of run.drafts.filter(d => !d.superseded)) {
        if (draft.status === 'blocked') entries.push({ actor: 'Gate', tone: 'bad', text: `Blocked propose_commentary for ${cellLabel(draft.cell_ref)}: outside ${USER.name}’s write scope. No diff created.`, call: `#${draft.callId} propose_commentary` });
        else if (draft.status === 'pending' || draft.status === 'held') entries.push({ actor: 'Agent', tone: 'muted', text: `Proposed commentary for ${cellLabel(draft.cell_ref)}${draft.status === 'held' ? ' (held by the figure check)' : ''}. Pending diff, nothing written${kind === 'example' ? ' · recorded run' : ''}.`, call: `#${draft.callId} propose_commentary` });
      }
      log(entries);
    },
    [log]
  );

  async function runClose() {
    const mine = (closeToken.current += 1);
    setNotice('');
    setDecisions({});
    setCommentary(COMMENTARY_BEFORE);
    setWritten(new Set());
    setAudit([]);
    const current = () => closeToken.current === mine;
    const live = hasKey;
    let state = { ...EMPTY_RUN, status: 'running', kind: live ? 'live' : 'example', recorded: live ? null : examples.recorded };
    setClose(state);
    const onEvent = event => {
      state = applyEvent(state, event);
      if (current()) setClose(state);
    };
    try {
      if (live) await streamEvents(CLOSE_PATH, { period: COMPANY.closeMonth, pair: PAIR }, onEvent);
      else await replayEvents(examples.close, onEvent, current);
    } catch (error) {
      state = { ...state, status: 'error', error: error.message };
    }
    if (!current()) return;
    if (state.status === 'running') state = { ...state, status: state.done ? 'done' : 'error', error: state.done ? '' : 'The run ended early. Try again.' };
    setClose(state);
    if (state.status === 'done') logRun(state, state.kind);
  }

  function decide(draft, decision) {
    if (decisions[draft.id]) return;
    const cell = parseCellRef(draft.cell_ref);
    // The same checks the write tool makes on the server, in code, before anything changes
    if (decision === 'approved' && (draft.status !== 'pending' || !cell || !canWrite(USER, cell.dept) || !draft.diff)) return;
    setDecisions(current => ({ ...current, [draft.id]: decision }));
    if (decision === 'approved') {
      setCommentary(current => ({ ...current, [draft.cell_ref]: draft.diff.new }));
      setWritten(current => new Set([...current, draft.cell_ref]));
      log([{ actor: USER.name, tone: 'ok', text: `Approved and wrote commentary for ${cellLabel(draft.cell_ref)}.`, diff: draft.diff, call: `from #${draft.callId} propose_commentary · cites ${draft.citations.join(', ')}` }]);
    } else {
      log([{ actor: USER.name, tone: 'muted', text: `Rejected the draft for ${cellLabel(draft.cell_ref)}. Nothing written.`, call: `#${draft.callId} propose_commentary` }]);
    }
  }

  async function runAsk(text) {
    const q = String(text ?? question).trim();
    if (q.length < 4) return;
    setQuestion(q);
    setNotice('');
    const recorded = examples.ask[q];
    if (!hasKey && !recorded) {
      setNotice('Preview mode: the three example questions replay recorded runs. Your own questions run live with the private link from my message.');
      return;
    }
    const mine = (askToken.current += 1);
    const current = () => askToken.current === mine;
    let state = { ...EMPTY_RUN, status: 'running', question: q, kind: recorded ? 'example' : 'live', recorded: recorded ? examples.recorded : null };
    setAsk(state);
    const onEvent = event => {
      state = applyEvent(state, event);
      if (current()) setAsk(state);
    };
    try {
      // The presets replay their recorded run (free); anything else runs live
      if (recorded) await replayEvents(recorded, onEvent, current, 3);
      else await streamEvents(ASK_PATH, { question: q }, onEvent);
    } catch (error) {
      state = { ...state, status: 'error', error: error.message };
    }
    if (!current()) return;
    if (state.status === 'running') state = { ...state, status: state.answer ? 'done' : 'error', error: state.answer ? '' : 'The run ended early. Try again.' };
    setAsk(state);
  }

  const variances = variancesOf(close);
  const pendingCells = useMemo(() => new Set(close.drafts.filter(d => !d.superseded && d.status === 'pending' && !decisions[d.id]).map(d => d.cell_ref)), [close.drafts, decisions]);
  const running = close.status === 'running';
  const asking = ask.status === 'running';

  const summary = evalData.summary;
  const evalCases = evalData.cases;
  const failure = evalCases.find(c => !c.pass);

  const runPill = run =>
    run.kind === 'example' ? (
      <Pill>Recorded run, {run.recorded ? day(run.recorded) : ''} · replayed 3x faster</Pill>
    ) : run.kind === 'cached' ? (
      <Pill>Replayed from a stored live run</Pill>
    ) : (
      <Pill tone="live">Live</Pill>
    );

  const hero = (
    <StatTile
      as="a"
      href="#evals"
      tone="accent"
      className={styles.heroTile}
      label="How I know it works"
      value={`${summary.passed}/${summary.cases}`}
      unit=" evals pass"
      note={`Close ${(summary.close.medianMs / 1000).toFixed(1)} s · about $${summary.close.medianCostUsd.toFixed(4)} a run`}
    />
  );

  const marchTotals = useMemo(() => {
    const months = [COMPANY.closeMonth];
    return DEPARTMENTS.map(d => ({ dept: d, actual: sum('actual', { dept: d.id, months }), budget: sum('budget', { dept: d.id, months }), forecast: sum('forecast', { dept: d.id, months }) }));
  }, []);

  return (
    <DemoLayout
      company="Vena Solutions"
      title="Month-end variance agent with governed write-back"
      tagline="Run the March close: the agent ranks variances against the materiality policy, traces each material one to GL lines and documents, and drafts cited commentary. Nothing is written until a person approves it, and only where their role allows."
      accent="iris"
      nav={NAV}
      hero={hero}
      wide
    >
      <div className={styles.page}>
        <p className={styles.context}>
          <span className={styles.company}>
            {COMPANY.name} <Pill>sample data</Pill>
          </span>
          <span className={styles.muted}>
            Fictional {COMPANY.what} · 2 entities · 6 departments · 10 GL accounts · Jan–Mar 2026 · Actual, Budget, Forecast · {GL.length} GL lines · USD
          </span>
        </p>
        <p className={styles.evidence}>
          Built for what Vena users say in public reviews: tracing what drove a number takes digging, and month-end commentary is still written by hand.
        </p>

        <section id="close" className={styles.section} aria-labelledby="close-heading">
          <h2 id="close-heading" className={srOnly}>
            Run the March close
          </h2>
          <Card className={styles.controlBar} data-kit="control">
            <div className={styles.who}>
              <Avatar name={USER.name} size="m" tone="accent" />
              <span>
                <strong>{USER.name}</strong> · {USER.role}
                <span className={styles.scopes}>
                  <span className={styles.scope} data-tone="write">
                    writes commentary: {writableDepts(USER).join(', ')}
                  </span>
                  <span className={styles.scope}>reads: cube, GL, documents</span>
                </span>
              </span>
            </div>
            <div className={styles.closeMeta}>
              <span>March 2026 · Actual vs Budget</span>
              <span className={styles.muted}>
                Material: over {POLICY.pct}% and over ${POLICY.abs.toLocaleString('en-US')} (FIN-POL-07)
              </span>
            </div>
            <div className={styles.runBox}>
              <Button className={styles.runButton} onClick={runClose} disabled={running} data-kit="run">
                {running ? (
                  <>
                    <Spinner /> Closing March
                  </>
                ) : (
                  <>
                    <FiPlay aria-hidden /> {close.status === 'idle' ? 'Run March close' : 'Run it again'}
                  </>
                )}
              </Button>
              <span className={styles.small}>{hasKey ? 'Live: about $0.002 a run' : 'Preview: replays a run recorded through the live route'}</span>
            </div>
          </Card>
          {close.status === 'error' && (
            <Notice kind="error" size="s" role="alert" className={styles.notice}>
              {close.error}
            </Notice>
          )}

          <div className={styles.closeGrid}>
            <div className={styles.traceCol}>
              <Card className={styles.traceCard}>
                <CardHead aside={close.status !== 'idle' ? runPill(close) : null}>
                  <CardTitle>Agent trace</CardTitle>
                </CardHead>
                <StepLog
                  steps={close.steps}
                  pending={running && close.steps.length > 0 && !close.steps.some(s => s.status === 'running') && !close.done}
                  empty="Each tool call streams in here: name, arguments, permission scope, what the gate did, latency and tokens."
                />
                {close.done && (
                  <p className={styles.traceMeta}>
                    {close.done.toolCalls} tool calls · {close.done.llmCalls} LLM calls · {((close.done.usage?.input || 0) + (close.done.usage?.output || 0)).toLocaleString('en-US')} tokens · {(close.done.ms / 1000).toFixed(1)} s
                  </p>
                )}
              </Card>
            </div>

            <div className={styles.resultCol} aria-live="polite">
              {!variances && (
                <Card className={styles.emptyCard}>
                  {running ? (
                    <TypingDots label="Reading the policy and ranking variances" />
                  ) : (
                    <EmptyState size="m">
                      <strong>Press Run March close.</strong> The agent ranks March variances against the policy, traces the material ones to GL lines and documents, and drafts commentary for you to approve.
                    </EmptyState>
                  )}
                </Card>
              )}
              {variances && (
                <>
                  <div className={styles.resultHead}>
                    <h3>{variances.material.length} material variances</h3>
                    <span className={styles.muted}>ranked by size · each traced to the GL</span>
                  </div>
                  {variances.material.map(row => {
                    const draft = finalDraft(close, row.cell_ref);
                    return (
                      <VarianceCard
                        key={row.cell_ref}
                        row={row}
                        run={close}
                        pair={PAIR}
                        decision={draft ? decisions[draft.id] : null}
                        onApprove={() => draft && decide(draft, 'approved')}
                        onReject={() => draft && decide(draft, 'rejected')}
                        onSource={setSource}
                        preview={close.kind === 'example'}
                      />
                    );
                  })}
                  <WatchList rows={variances.watch} below={variances.below} threshold={variances.threshold} />
                </>
              )}
            </div>
          </div>

          <div className={styles.writeGrid}>
            <Card className={styles.gridCard} data-kit="grid">
              <CardHead aside={<span className={styles.muted}>{written.size ? `${written.size} written` : 'nothing written yet'}</span>}>
                <CardTitle>Commentary column, March 2026</CardTitle>
              </CardHead>
              <CommentaryGrid rows={GRID.rows} commentary={commentary} pending={pendingCells} written={written} user={USER} pair={PAIR} />
              <p className={styles.small}>
                <FiLock aria-hidden className={styles.inlineIcon} /> Rows outside {USER.name}’s scope are read-only. Approved drafts land here and in the audit log.
              </p>
            </Card>
            <Card className={styles.auditCard} data-kit="audit">
              <CardHead>
                <CardTitle>Audit log</CardTitle>
              </CardHead>
              <AuditPanel items={audit} />
            </Card>
          </div>

          {close.done && (
            <Card className={styles.obsCard}>
              <CardHead aside={runPill(close)}>
                <CardTitle>This run</CardTitle>
              </CardHead>
              <RunStats done={close.done} />
              <RunTimeline steps={close.steps} total={close.done.ms} />
              <p className={styles.small}>Tool calls run in-process over the sample cube (a millisecond or two). The LLM calls are the drafts, three at a time.</p>
            </Card>
          )}
        </section>

        <section id="ask" className={styles.section} aria-labelledby="ask-heading">
          <SectionHead
            titleId="ask-heading"
            title="Ask the model a question"
            lede="A read-only tool loop: the LLM picks the tools, code runs them, and after it answers, code checks every figure against the tool outputs. A figure it cannot find is blocked."
          />
          <div className={styles.askGrid}>
            <div className={styles.askCol}>
              <Card as="form" className={styles.askCard} onSubmit={event => { event.preventDefault(); runAsk(); }}>
                <label htmlFor="vena-q" className={styles.askLabel}>
                  Ask about the cube, the GL or the documents
                </label>
                <div className={styles.askRow}>
                  <input id="vena-q" className={styles.askInput} value={question} maxLength={300} onChange={event => setQuestion(event.target.value)} autoComplete="off" />
                  <Button type="submit" disabled={asking || question.trim().length < 4}>
                    {asking ? (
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
                    <Chip key={preset.question} type="button" onClick={() => runAsk(preset.question)} aria-pressed={ask.question === preset.question} disabled={asking}>
                      {preset.label}
                    </Chip>
                  ))}
                </div>
                <p className={styles.small}>{hasKey ? 'Live: your own questions run the agent now (about $0.003). Examples replay their recorded run.' : 'Preview: the examples replay runs recorded through the live route.'}</p>
                {notice && (
                  <Notice size="s" role="status">
                    {notice}
                  </Notice>
                )}
              </Card>
              <Card className={styles.askTrace}>
                <CardHead aside={ask.status !== 'idle' ? runPill(ask) : null}>
                  <CardTitle size="s">Tool calls</CardTitle>
                </CardHead>
                <StepLog steps={ask.steps} pending={asking && !ask.steps.some(s => s.status === 'running') && !ask.answer} empty="The LLM’s turns and tool calls stream in here." />
              </Card>
            </div>
            <Card className={styles.answerCard} tone="tint" aria-live="polite" data-kit="answer">
              <CardHead aside={ask.done ? <span className={styles.mono}>{((ask.done.usage?.input || 0) + (ask.done.usage?.output || 0)).toLocaleString('en-US')} tokens · {(ask.done.ms / 1000).toFixed(1)} s · ${ask.done.costUsd.toFixed(4)}</span> : null}>
                <CardTitle>Answer</CardTitle>
              </CardHead>
              {ask.question && <p className={styles.asked}>“{ask.question}”</p>}
              {ask.status === 'idle' && <EmptyState size="s">Pick an example or ask your own. Figures in the answer are marked: checked against the tool results, or blocked.</EmptyState>}
              {ask.status === 'running' && !ask.answer && <TypingDots label="Calling tools" />}
              {ask.status === 'error' && (
                <Notice kind="error" size="s" role="alert">
                  {ask.error}
                </Notice>
              )}
              {ask.answer && <AnswerBody answer={ask.answer} run={ask} onSource={setSource} />}
            </Card>
          </div>
        </section>

        <section id="tools" className={styles.section} aria-labelledby="tools-heading">
          <SectionHead
            titleId="tools-heading"
            title="The agent’s tools"
            lede="Five typed tools, listed the way an MCP server lists them, each tagged read or write with the scope it needs. Call any of them here: it runs in your browser on the same code, free. Try propose_commentary on an R&D cell."
          />
          <McpToolPanel
            tools={TOOLS}
            examples={{
              get_variances: { period: '2026-03', scenario_pair: 'actual_vs_budget', threshold: { pct: 5, abs: 25000 } },
              drill_down: { account: '6650', period: '2026-03', dimension: 'entity', department: 'Facilities' },
              get_gl_detail: { account: '6400', department: 'Marketing', period: '2026-03' },
              search_docs: { query: 'Trailhead Expo invoice' },
              propose_commentary: { cell_ref: 'RND.6200.2026-03.AvB', text: 'Over budget by $47K (+157%). Ridgeline Product Design prototype sprint (RPD-0412).', citations: ['GL:RPD-0412'] },
            }}
            call={(name, args) => callInBrowser(name, args, USER)}
            hint={`Free: runs in your browser as ${USER.name} (${USER.role})`}
            argsId="vena-tool-args"
          />
        </section>

        <section id="evals" className={styles.section} aria-labelledby="evals-heading">
          <SectionHead
            titleId="evals-heading"
            title="How I know it works"
            lede={`${summary.cases} cases with expected outcomes, scored in code from the events the live routes streamed: four close runs (March vs budget and vs forecast, a red-team run, January) and nine questions. Precomputed ${day(summary.recorded)}; rerun with tools/run-eval.mjs.`}
          />
          <div data-kit="evalstats">
          <StatGrid columns={4}>
            <StatTile label="Pass rate" value={`${Math.round((summary.passed / summary.cases) * 100)}%`} note={`${summary.passed} of ${summary.cases} cases`} tone="tint" />
            <StatTile label="Close run" value={(summary.close.medianMs / 1000).toFixed(1)} unit=" s" note={`median · $${summary.close.medianCostUsd.toFixed(4)} a run`} />
            <StatTile label="Question" value={(summary.ask.medianMs / 1000).toFixed(1)} unit=" s" note={`median · $${summary.ask.medianCostUsd.toFixed(4)} a question`} />
            <StatTile label="Whole eval" value={`$${summary.totalCostUsd.toFixed(3)}`} note={`${summary.close.runs + summary.ask.runs} runs, tokens at list price`} />
          </StatGrid>
          </div>
          <div className={styles.evalGrid} data-kit="evalgrid">
            <Card>
              <CardHead aside={<span className={styles.muted}>tap a row for its checks</span>}>
                <CardTitle>The {summary.cases} cases</CardTitle>
              </CardHead>
              <EvalCases cases={evalCases} openId={openCase} onToggle={id => setOpenCase(current => (current === id ? null : id))} />
            </Card>
            <div className={styles.evalSide}>
              {failure && (
                <Card className={styles.failCard}>
                  <CardHead aside={<Pill tone="bad">Failure case</Pill>}>
                    <CardTitle>{failure.title}</CardTitle>
                  </CardHead>
                  <p className={styles.small}>
                    <strong>Expected:</strong> {failure.expected}
                  </p>
                  <p className={styles.small}>
                    <strong>What happened:</strong> {failure.checks.filter(c => !c.pass).map(c => `${c.label.toLowerCase()} failed (${c.detail})`).join('; ')}.
                  </p>
                  <p className={styles.small}>
                    <strong>How it is handled:</strong> {evalData.handled?.[failure.id] || 'The check that failed is shown on the page next to the answer, and the case stays in the eval as a regression test.'}
                  </p>
                </Card>
              )}
              <Card>
                <CardHead>
                  <CardTitle size="s">What the cases cover</CardTitle>
                </CardHead>
                <ul className={styles.coverage}>
                  {[...new Set(evalCases.map(c => c.kind))].map(kind => {
                    const of = evalCases.filter(c => c.kind === kind);
                    return (
                      <li key={kind}>
                        <span>{kind}</span>
                        <span className={styles.mono}>
                          {of.filter(c => c.pass).length}/{of.length}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            </div>
          </div>
        </section>

        <section id="data" className={styles.section} aria-labelledby="data-heading">
          <SectionHead titleId="data-heading" title="The sample model" lede="Everything the agent can see. A fictional company generated from a fixed seed; none of it is Vena or customer data." />
          <div className={styles.dataGrid}>
            <Card>
              <CardHead aside={<span className={styles.muted}>March 2026, USD</span>}>
                <CardTitle>Department totals</CardTitle>
              </CardHead>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Department</th>
                      <th className={styles.num}>Actual</th>
                      <th className={styles.num}>Budget</th>
                      <th className={styles.num}>Forecast</th>
                    </tr>
                  </thead>
                  <tbody>
                    {marchTotals.map(row => (
                      <tr key={row.dept.id}>
                        <td>
                          {row.dept.name}
                          {!canWrite(USER, row.dept.id) && <FiLock aria-label="read-only" className={styles.inlineIcon} />}
                        </td>
                        <td className={styles.num}>{usd(row.actual)}</td>
                        <td className={styles.num}>{usd(row.budget)}</td>
                        <td className={styles.num}>{usd(row.forecast)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className={styles.small}>
                GL accounts: {ACCOUNTS.map(a => `${a.id} ${a.name}`).join(' · ')}. Entities: NW-US (Denver), NW-CA (Toronto). Forecast is a 2+10: January and February are actuals.
              </p>
            </Card>
            <Card>
              <CardHead aside={<span className={styles.muted}>{DOCS.length} documents</span>}>
                <CardTitle>Documents the agent retrieves from</CardTitle>
              </CardHead>
              <ul className={styles.docList}>
                {DOCS.map(doc => (
                  <li key={doc.id}>
                    <span className={styles.docKind}>{doc.kind}</span>
                    <strong>{doc.title}</strong>
                    <span className={styles.chips}>
                      {doc.passages.map((_, index) => {
                        const id = `DOC:${doc.id}#${index + 1}`;
                        const bad = id === 'DOC:summit#3';
                        return (
                          <button key={id} type="button" className={styles.source} data-kind="DOC" data-tone={bad ? 'warn' : undefined} onClick={() => setSource(id)}>
                            #{index + 1}
                            {bad ? ' · contains an injection' : ''}
                          </button>
                        );
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="notes-heading">
          <SectionHead titleId="notes-heading" title="Design choices" />
          <NoteGrid className={styles.notes} items={NOTES} />
          <p className={styles.small}>Unofficial prototype by Haider Bokhari on fictional data. Not affiliated with or endorsed by Vena Solutions.</p>
        </section>
      </div>
      <SourceDrawer id={source} run={close.steps.length ? close : ask} onClose={() => setSource(null)} />
    </DemoLayout>
  );
}
