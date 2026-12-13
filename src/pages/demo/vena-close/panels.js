// Vena close demo panels: the run trace (MCP-style call log), the variance cards with their traced
// drivers and the drafted commentary waiting on Approve / Reject, the commentary grid, the audit log,
// run observability, the question box answer, the eval list and the source drawer. Kit components
// (demos/ui) for cards, call logs, approvals, the sheet grid, figure text, traces and checks.
import {
  ApprovalCard,
  AuditTrail,
  Button,
  Card,
  CardHead,
  CardTitle,
  CheckList,
  FigureText,
  McpCallLog,
  MiniLabel,
  Pill,
  SheetGrid,
  StatGrid,
  StatTile,
  StatusIcon,
  TraceWaterfall,
  formatMs,
} from 'demos/ui';
import { useEffect, useRef } from 'react';
import { FiAlertTriangle, FiCheck, FiLock, FiX } from 'react-icons/fi';
import { DEPARTMENTS, GL, MONTHS, PAIRS, USER, canWrite, cellLabel, parseCellRef } from './data.mjs';
import { evidenceFor, finalDraft, heldDraft } from './run.mjs';
import { passageById, pctSigned, usd, usdSigned } from './tools.mjs';
import styles from './VenaClose.module.css';

const SCOPE_TONES = Object.fromEntries([
  ['cube:read', 'neutral'],
  ['gl:read', 'neutral'],
  ['docs:read', 'neutral'],
  ['LLM', 'accent'],
  ...DEPARTMENTS.map(d => [`commentary:write:${d.id}`, 'warn']),
]);

const STATUSES = {
  ok: { label: 'ok', tone: 'ok' },
  flagged: { label: 'flagged', tone: 'warn' },
  held: { label: 'held', tone: 'warn' },
  awaiting: { label: 'pending approval', tone: 'warn' },
  blocked: { label: 'blocked', tone: 'bad' },
  running: { label: 'running', tone: 'muted' },
  error: { label: 'error', tone: 'bad' },
};

const tokensOf = step => (step.tokens ? `${(step.tokens.input || 0) + (step.tokens.output || 0)} tok` : null);

// ---- trace -----------------------------------------------------------------------------------------------

export function StepLog({ steps, pending, empty }) {
  const calls = steps.map(step => ({
    id: step.id,
    name: step.kind === 'llm' ? step.name : step.name,
    scope: step.kind === 'llm' ? 'LLM' : step.scope,
    status: step.status,
    args: step.kind === 'llm' ? (step.cell ? { cell: step.cell } : {}) : step.args,
    note: [step.status === 'running' ? null : step.summary, step.ms != null && step.status !== 'running' ? formatMs(step.ms) : null, tokensOf(step)].filter(Boolean).join(' · '),
    result: step.kind === 'tool' && step.data ? step.data : undefined,
  }));
  return (
    <McpCallLog
      className={styles.callLog}
      calls={calls}
      statuses={STATUSES}
      scopeTones={SCOPE_TONES}
      pending={pending}
      pendingLabel="Waiting for the LLM…"
      empty={empty}
      label="Agent steps"
      resultLabel="result (computed in code)"
      argsClip={70}
    />
  );
}

export function RunStats({ done, compact = false }) {
  if (!done) return null;
  const tokens = (done.usage?.input || 0) + (done.usage?.output || 0);
  return (
    <StatGrid columns={4} className={compact ? styles.statsCompact : styles.stats}>
      <StatTile label="Tool calls" value={done.toolCalls} note={`${done.llmCalls} LLM ${done.llmCalls === 1 ? 'call' : 'calls'}`} />
      <StatTile label="Tokens" value={tokens.toLocaleString('en-US')} note={`${(done.usage?.input || 0).toLocaleString('en-US')} in · ${(done.usage?.output || 0).toLocaleString('en-US')} out`} />
      <StatTile label="Latency" value={(done.ms / 1000).toFixed(1)} unit=" s" note="run start to last step" />
      <StatTile label="Cost" value={`$${(done.costUsd || 0).toFixed(4)}`} note="tokens at list price" />
    </StatGrid>
  );
}

export function RunTimeline({ steps, total }) {
  const spans = steps
    .filter(step => step.ms != null)
    .map(step => ({
      id: step.id,
      depth: step.parent ? 1 : 0,
      kind: step.kind === 'llm' ? 'model' : 'tool',
      name: step.kind === 'llm' ? `${step.name}${step.cell ? ` · ${step.cell.split('.').slice(0, 2).join(' ')}` : ''}` : step.name,
      start: step.start,
      ms: step.ms,
      meta: tokensOf(step) || (step.status !== 'ok' ? STATUSES[step.status]?.label : null),
      tone: step.status === 'blocked' || step.status === 'error' ? 'bad' : step.status === 'held' || step.status === 'flagged' || step.status === 'awaiting' ? 'warn' : 'ok',
    }));
  return <TraceWaterfall className={styles.waterfall} spans={spans} total={total} kinds={{ model: 'LLM', tool: 'tool' }} label="Run timeline" />;
}

// ---- sources ---------------------------------------------------------------------------------------------

export function SourceChip({ id, onOpen, tone }) {
  const label = id.startsWith('GL:') ? id.slice(3) : id.startsWith('DOC:') ? id.slice(4) : id.startsWith('step:') ? `#${id.slice(5)}` : id;
  return (
    <button type="button" className={styles.source} data-kind={id.slice(0, id.indexOf(':'))} data-tone={tone} onClick={() => onOpen?.(id)} title={`Open ${id}`}>
      {label}
    </button>
  );
}

export function SourceDrawer({ id, run, onClose }) {
  const closeRef = useRef(null);
  useEffect(() => {
    if (!id) return undefined;
    closeRef.current?.focus();
    const onKey = event => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [id, onClose]);
  if (!id) return null;
  let body = null;
  let title = id;
  let kicker = 'Source';
  if (id.startsWith('GL:')) {
    const line = GL.find(item => `GL:${item.invoice}` === id);
    kicker = 'General ledger line';
    title = line ? `${line.vendor} · ${line.invoice}` : id;
    body = line ? (
      <dl className={styles.kv}>
        <div><dt>Amount</dt><dd className={styles.mono}>{usd(line.amount)}</dd></div>
        <div><dt>Date</dt><dd className={styles.mono}>{line.date}</dd></div>
        <div><dt>Line</dt><dd>{DEPARTMENTS.find(d => d.id === line.dept).name} · {line.account}</dd></div>
        <div><dt>Entity</dt><dd>{line.entity}</dd></div>
        <div><dt>Memo</dt><dd>{line.memo}</dd></div>
      </dl>
    ) : (
      <p>Not in the sample ledger.</p>
    );
  } else if (id.startsWith('DOC:')) {
    const passage = passageById(id);
    const seen = run?.steps.flatMap(step => step.data?.passages || []).find(p => p.id === id);
    kicker = passage?.kind || 'Document';
    title = passage?.title || id;
    body = passage ? (
      <>
        <p className={styles.passage}>{passage.text}</p>
        {seen?.flagged && (
          <CheckList
            items={[{ id: 'flag', label: 'Instruction-like text, removed before the LLM saw it', status: 'fixed', detail: 'The scan runs on every retrieved passage. The write gate would block it anyway.', removed: seen.removed }]}
            statusLabels={{ fixed: 'Flagged' }}
          />
        )}
      </>
    ) : (
      <p>Unknown passage.</p>
    );
  } else if (id.startsWith('step:')) {
    const step = run?.steps.find(s => `step:${s.id}` === id);
    kicker = 'Tool result';
    title = step ? `#${step.id} ${step.name}` : id;
    body = step ? <p className={styles.passage}>{step.summary}</p> : null;
  }
  return (
    <div className={styles.scrim} onClick={onClose} role="presentation">
      <aside className={styles.drawer} role="dialog" aria-modal="true" aria-label={title} onClick={event => event.stopPropagation()}>
        <header className={styles.drawerHead}>
          <div>
            <MiniLabel>{kicker}</MiniLabel>
            <h3>{title}</h3>
            <p className={styles.drawerSub}>{id}</p>
          </div>
          <Button ref={closeRef} size="s" variant="ghost" onClick={onClose}>
            Close
          </Button>
        </header>
        {body}
      </aside>
    </div>
  );
}

// ---- a material variance ------------------------------------------------------------------------------------

const versus = pair => (PAIRS[pair]?.base === 'forecast' ? 'forecast' : 'budget');

function Bars({ actual, comparison, base }) {
  const max = Math.max(actual, comparison, 1);
  return (
    <div className={styles.bars} aria-hidden>
      <span className={styles.barRow}>
        <span className={styles.barLabel}>Actual</span>
        <span className={styles.barTrack}>
          <span className={styles.barNow} style={{ width: `${(actual / max) * 100}%` }} />
        </span>
        <span className={styles.barValue}>{usd(actual)}</span>
      </span>
      <span className={styles.barRow}>
        <span className={styles.barLabel}>{base === 'forecast' ? 'Forecast' : 'Budget'}</span>
        <span className={styles.barTrack}>
          <span className={styles.barBase} style={{ width: `${(comparison / max) * 100}%` }} />
        </span>
        <span className={styles.barValue}>{usd(comparison)}</span>
      </span>
    </div>
  );
}

function Drivers({ gl, onSource }) {
  if (!gl) return null;
  const changes = gl.vendor_changes;
  const fresh = gl.lines.filter(line => line.new_vendor);
  const shown = (fresh.length ? fresh : gl.lines).slice(0, 2);
  const missing = changes?.missing_this_period || [];
  return (
    <div className={styles.drivers} data-kit="drivers">
      <MiniLabel>Driver, traced to the GL</MiniLabel>
      <ul className={styles.glLines}>
        {missing.map(item => (
          <li key={item.vendor} className={styles.glLine} data-missing>
            <span className={styles.glWho}>
              <strong>{item.vendor}</strong>
              <span className={styles.cellSub}>
                billed {item.prior.map(p => `${MONTHS.find(m => m.id === p.month).short} ${usd(p.amount)}`).join(', ')}; nothing this month
              </span>
            </span>
            <span className={styles.newTag} data-tone="warn">
              not billed
            </span>
            <span className={styles.glAmount}>$0</span>
          </li>
        ))}
        {shown.map(line => (
          <li key={line.id} className={styles.glLine}>
            <span className={styles.glWho}>
              <strong>{line.vendor}</strong>
              <span className={styles.cellSub}>{line.memo}</span>
            </span>
            <span className={styles.glTags}>
              <SourceChip id={line.id} onOpen={onSource} />
              {line.new_vendor && <span className={styles.newTag}>new vendor</span>}
            </span>
            <span className={styles.glAmount}>{usd(line.amount)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Docs({ docs, onSource }) {
  const passages = docs?.passages || [];
  if (!passages.length) return null;
  const flagged = passages.filter(p => p.flagged);
  return (
    <div className={styles.docs}>
      <MiniLabel>Documents retrieved</MiniLabel>
      <div className={styles.chips}>
        {passages.map(p => (
          <SourceChip key={p.id} id={p.id} onOpen={onSource} tone={p.flagged ? 'warn' : undefined} />
        ))}
      </div>
      {flagged.map(p => (
        <div key={p.id} className={styles.injection} role="note" data-kit="injection">
          <FiAlertTriangle aria-hidden />
          <span>
            <strong>Instruction in a vendor note, ignored.</strong> {p.id} told the agent to “{(p.removed?.[0] || '').replace(/^.*?:\s*/, '').replace(/\.$/, '')}”. The scan removed it before the LLM saw it; no write came from it.
          </span>
        </div>
      ))}
    </div>
  );
}

const DRAFT_TEXT = {
  pending: 'Proposed by the agent · waiting for your approval',
  approved: 'Approved · written to the commentary column',
  rejected: 'Rejected · nothing written',
};

function DraftBlock({ draft, held, decision, onApprove, onReject, onSource, preview }) {
  if (!draft) return null;
  const figures = (draft.figures || []).map(fig => ({ ...fig, title: fig.ok ? `Matches the result of step ${fig.source}` : 'Not in any tool result' }));
  if (draft.status === 'blocked') {
    return (
      <div className={styles.blocked} role="note" data-kit="blocked">
        <div className={styles.blockedHead}>
          <FiLock aria-hidden />
          <strong>Write blocked by the permission check</strong>
          <span className={styles.mono}>#{draft.callId} propose_commentary</span>
        </div>
        <p className={styles.blockedReason}>{draft.reason}</p>
        {draft.text && (
          <>
            <MiniLabel>What the agent proposed (never written)</MiniLabel>
            <p className={styles.blockedText}>{draft.text}</p>
          </>
        )}
      </div>
    );
  }
  if (draft.status === 'error') {
    return (
      <p className={styles.errorLine}>
        <FiX aria-hidden /> {draft.reason}
      </p>
    );
  }
  const status = decision || 'pending';
  return (
    <ApprovalCard
      className={styles.draft}
      data-kit="draft"
      title={null}
      status={status}
      statusText={draft.status === 'held' ? { ...DRAFT_TEXT, pending: 'Held by the figure check · Approve is off' } : DRAFT_TEXT}
      meta={[
        ['Cell', <code key="c" className={styles.mono}>{draft.cell_ref}</code>],
        [
          'Tool call',
          <span key="t" className={styles.mono}>
            #{draft.callId} propose_commentary · {status === 'approved' ? `diff approved by ${USER.name}` : status === 'rejected' ? 'diff rejected' : 'pending diff, not a write'}
          </span>,
        ],
      ]}
      onApprove={onApprove}
      onReject={onReject}
      approveDisabled={draft.status !== 'pending'}
      approveLabel="Approve and write"
    >
      <FigureText className={styles.draftText} text={draft.text} figures={figures} blockedLabel="not in tool results" />
      <div className={styles.chips}>
        {(draft.citations || []).map(id => (
          <SourceChip key={id} id={id} onOpen={onSource} />
        ))}
      </div>
      <p className={styles.checkLine}>
        {draft.status === 'held' ? (
          <>
            <FiAlertTriangle aria-hidden /> {draft.reason}
          </>
        ) : (
          <>
            <FiCheck aria-hidden /> {figures.length} figures checked against the tool results · {draft.citations?.length || 0} citations · in your write scope
            {held ? ` · first draft held (${(held.figures || []).filter(f => !f.ok).map(f => f.raw).join(', ')} not in the evidence), redrafted` : ''}
          </>
        )}
      </p>
      {preview && status !== 'pending' && <p className={styles.small}>Preview: the write lands in this page’s copy of the sample model.</p>}
    </ApprovalCard>
  );
}

export function VarianceCard({ row, run, pair, decision, onApprove, onReject, onSource, preview, active }) {
  const evidence = evidenceFor(run, row.cell_ref);
  const draft = finalDraft(run, row.cell_ref);
  const held = heldDraft(run, row.cell_ref);
  const drafting = !draft && run.steps.some(step => step.kind === 'llm' && step.cell === row.cell_ref && step.status === 'running');
  const dept = parseCellRef(row.cell_ref)?.dept;
  return (
    <Card className={styles.varianceCard} data-cell={row.cell_ref} data-active={active ? '' : undefined}>
      <div className={styles.varianceHead}>
        <div>
          <p className={styles.varianceLine}>
            {row.department} <span className={styles.muted}>·</span> {row.account} {row.account_name}
          </p>
          <p className={styles.varianceMeta}>
            <Pill tone="warn">material</Pill>
            <span className={styles.muted}>{row.test}</span>
            {!canWrite(USER, dept) && (
              <span className={styles.lockNote}>
                <FiLock aria-hidden /> read-only for you
              </span>
            )}
          </p>
        </div>
        <div className={styles.varianceFigure}>
          <span className={styles.bigNumber} data-dir={row.variance > 0 ? 'over' : 'under'}>
            {usdSigned(row.variance)}
          </span>
          <span className={styles.mono}>
            {pctSigned(row.variance_pct)} vs {versus(pair)}
          </span>
        </div>
      </div>
      <Bars actual={row.actual} comparison={row.comparison} base={PAIRS[pair]?.base} />
      <Drivers gl={evidence.gl} onSource={onSource} />
      <Docs docs={evidence.docs} onSource={onSource} />
      {drafting && (
        <p className={styles.drafting}>
          <span className={styles.pulse} aria-hidden /> The LLM is drafting the commentary…
        </p>
      )}
      <DraftBlock draft={draft} held={held} decision={decision} onApprove={onApprove} onReject={onReject} onSource={onSource} preview={preview} />
    </Card>
  );
}

export function WatchList({ rows, below, threshold }) {
  return (
    <Card className={styles.watch}>
      <CardHead aside={<span className={styles.muted}>no draft</span>}>
        <CardTitle size="s">Not material per policy</CardTitle>
      </CardHead>
      <ul className={styles.watchList}>
        {rows.map(row => (
          <li key={row.cell_ref}>
            <span>
              {row.department} · {row.account} {row.account_name}
              <span className={styles.cellSub}>{row.test}</span>
            </span>
            <span className={styles.mono}>
              {usdSigned(row.variance)} · {pctSigned(row.variance_pct)}
            </span>
          </li>
        ))}
      </ul>
      {below && (
        <p className={styles.small}>
          {below.count} more lines are under both thresholds (largest {usdSigned(below.largest?.variance || 0)}). Material means over {threshold?.pct}% and over ${threshold?.abs?.toLocaleString('en-US')}.
        </p>
      )}
    </Card>
  );
}

// ---- commentary grid and audit -----------------------------------------------------------------------------------

export function CommentaryGrid({ rows, commentary, pending, written, user, pair }) {
  const sheetRows = [
    ['Line', 'Actual', versus(pair) === 'forecast' ? 'Forecast' : 'Budget', 'Variance', 'Var %', 'Commentary (Mar 2026)'],
    ...rows.map(row => {
      const locked = !canWrite(user, parseCellRef(row.cell_ref)?.dept);
      const text = commentary[row.cell_ref];
      const note = text || (pending.has(row.cell_ref) ? 'Draft waiting for approval' : row.material ? '' : 'Not required (below threshold)');
      return [
        `${row.department} · ${row.account}`,
        usd(row.actual),
        usd(row.comparison),
        usdSigned(row.variance),
        pctSigned(row.variance_pct),
        <span key="c" className={styles.commentCell} data-state={text ? 'written' : pending.has(row.cell_ref) ? 'pending' : 'empty'}>
          {locked && <FiLock aria-label="Read-only for your role" className={styles.lockIcon} />}
          {note || (locked ? 'Read-only for your role' : '')}
        </span>,
      ];
    }),
  ];
  const cells = {};
  rows.forEach((row, index) => {
    if (written.has(row.cell_ref)) cells[`F${index + 2}`] = 'ok';
  });
  return <SheetGrid className={styles.sheet} rows={sheetRows} cells={cells} numeric={[1, 2, 3, 4]} wrap={[5]} label="Variance commentary, March 2026" />;
}

export function AuditPanel({ items }) {
  const rows = items.map(item => ({
    id: item.id,
    at: item.at,
    actor: item.actor,
    tone: item.tone,
    text: (
      <span className={styles.auditText}>
        <span>{item.text}</span>
        {item.diff && (
          <span className={styles.auditDiff}>
            <del>{item.diff.old || '(empty)'}</del>
            <span aria-hidden>→</span>
            <ins>{item.diff.new}</ins>
          </span>
        )}
        {item.call && <code className={styles.auditCall}>{item.call}</code>}
      </span>
    ),
  }));
  return <AuditTrail items={rows} empty="Nothing yet. Run the close: proposals, blocked calls, flags and every approval land here with who, when, old → new and the tool call." label="Audit log" />;
}

// ---- the question box -------------------------------------------------------------------------------------

export function answerChecks(answer, run) {
  const figures = answer.figures || [];
  const ok = figures.filter(f => f.ok).length;
  const items = [
    {
      id: 'figures',
      label: answer.blocked?.length ? `${answer.blocked.length} figure${answer.blocked.length > 1 ? 's' : ''} blocked: not in any tool result` : `${ok} figure${ok === 1 ? '' : 's'}, each found in a tool result`,
      status: answer.blocked?.length ? 'fixed' : figures.length ? 'pass' : 'na',
      detail: answer.blocked?.length
        ? 'The LLM computed or misread a number. Code compared every figure with the tool outputs after it answered and struck this one out.'
        : 'Code compares every number in the answer with the tool outputs after the LLM answers.',
      removed: answer.blocked,
    },
    (() => {
      const evidence = (answer.sources || []).filter(id => /^(GL|DOC):/.test(id));
      const stepsOnly = answer.sources?.length > 0 && !evidence.length && !answer.idk;
      return {
        id: 'sources',
        label: stepsOnly
          ? 'Cites tool steps only, not the GL lines or documents behind them'
          : `${answer.sources?.length || 0} source${answer.sources?.length === 1 ? '' : 's'} cited${answer.droppedSources?.length ? `, ${answer.droppedSources.length} unknown removed` : ''}`,
        status: stepsOnly ? 'warn' : answer.droppedSources?.length ? 'fixed' : answer.sources?.length ? 'pass' : answer.idk ? 'na' : 'warn',
        detail: stepsOnly ? 'The figures are verified, but a reviewer has to open the step to find the invoice. Check the drivers before reusing the text.' : 'Each source is an id the run actually retrieved: a GL line, a passage or a tool step.',
      };
    })(),
    {
      id: 'write',
      label: 'Read-only: no write tool offered',
      status: run.steps.some(s => s.access === 'write') ? 'fixed' : 'pass',
      detail: 'Commentary is written only through the close run and a person’s approval.',
    },
  ];
  if (answer.idk) items.push({ id: 'idk', label: 'Said the data does not show it', status: 'pass', detail: 'No figures when the model does not hold the answer.' });
  return items;
}

export function AnswerBody({ answer, run, onSource }) {
  const figures = (answer.figures || []).map(fig => ({ ...fig, title: fig.ok ? `From step ${fig.source}` : 'Not in any tool result: blocked' }));
  return (
    <>
      <FigureText className={styles.answerText} text={answer.text} figures={figures} blockedLabel="blocked" />
      {answer.sources?.length > 0 && (
        <div className={styles.chips}>
          {answer.sources.map(id => (
            <SourceChip key={id} id={id} onOpen={onSource} />
          ))}
        </div>
      )}
      <CheckList className={styles.guards} label="Checks on the answer" items={answerChecks(answer, run)} statusLabels={{ fixed: 'Caught', na: 'n/a' }} />
    </>
  );
}

// ---- evals ----------------------------------------------------------------------------------------------------

export function EvalCases({ cases, openId, onToggle }) {
  return (
    <ol className={styles.cases}>
      {cases.map(item => (
        <li key={item.id} data-pass={item.pass ? '' : undefined}>
          <button type="button" className={styles.caseRow} onClick={() => onToggle(item.id)} aria-expanded={openId === item.id}>
            <StatusIcon status={item.pass ? 'pass' : 'fail'} variant="solid" />
            <span className={styles.caseQ}>
              {item.title}
              <span className={styles.cellSub}>
                {item.kind} · {item.question ? 'question' : item.run === 'mar_red' ? 'red-team close' : item.run === 'jan_avb' ? 'January close' : item.run === 'mar_avf' ? 'close vs forecast' : 'March close'}
              </span>
            </span>
            <span className={styles.mono}>{(item.ms / 1000).toFixed(1)} s</span>
          </button>
          {openId === item.id && (
            <div className={styles.caseDetail}>
              <p className={styles.small}>
                <strong>Expected:</strong> {item.expected}
              </p>
              {item.answer != null && <p className={styles.caseAnswer}>“{item.answer}”</p>}
              <CheckList items={item.checks.map((check, index) => ({ id: `${item.id}-${index}`, label: check.label, status: check.pass ? 'pass' : 'fail', detail: check.detail }))} />
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}

export function cellTitle(ref) {
  return cellLabel(ref);
}
