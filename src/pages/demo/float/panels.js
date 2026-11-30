// Float demo panels: the agent trace, the answer with figure chips and its generated view, the
// proposed action with its preview, the transactions drawer behind every figure, the audit log and
// the eval panel. Kit components (demos/ui) for cards, tool calls, checks, approvals and the audit
// trail; the small charts here are plain CSS on the tokens: the current month in the accent, the
// earlier month hatched (kit convention: hatching = "the rest"), one hue per chart.
import {
  ApprovalCard,
  AuditTrail,
  Button,
  Card,
  CardHead,
  CardTitle,
  CheckList,
  MiniLabel,
  Pill,
  StatusIcon,
  ToolCall,
  ToolCallList,
  TypingDots,
  formatMs,
} from 'demos/ui';
import { useEffect, useRef } from 'react';
import { BILLS, cardLabel, personName, txnById } from './data';
import { factDisplay, money } from './tools';
import styles from './Float.module.css';

const TOOL_WORDS = {
  query_transactions: 'Query transactions',
  group_by: 'Group spend',
  compare_periods: 'Compare months',
  find_missing_receipts: 'Find missing receipts',
  budget_status: 'Check the budget',
  list_cards: 'List cards',
  list_bills: 'List bills',
};

// ---- figure chips ---------------------------------------------------------------------------------

export function FactChip({ fact, onOpen }) {
  if (!fact) return null;
  const clickable = fact.ids?.length > 0;
  const text = factDisplay(fact);
  if (!clickable) {
    return (
      <span className={styles.fact} data-static title={`${fact.label} (computed in code)`}>
        {text}
      </span>
    );
  }
  return (
    <button type="button" className={styles.fact} onClick={() => onOpen(fact)} title={`${fact.label}: open the ${fact.ids.length} charges behind it`}>
      {text}
      <span className={styles.factCount} aria-hidden>
        {fact.ids.length}
      </span>
    </button>
  );
}

export function AnswerText({ text, facts, onOpen }) {
  const parts = String(text || '').split(/\[(F\d+)\]/);
  return (
    <p className={styles.answerText}>
      {parts.map((part, index) =>
        index % 2 ? <FactChip key={index} fact={facts[part]} onOpen={onOpen} /> : <span key={index}>{part}</span>
      )}
    </p>
  );
}

// ---- the agent's steps ----------------------------------------------------------------------------

export function Trace({ run, label }) {
  const thinking = run.status === 'running' && !run.answer;
  return (
    <div className={styles.trace}>
      {run.plan ? (
        <ol className={styles.plan} aria-label="The agent's plan">
          {run.plan.map((step, index) => (
            <li key={step}>
              <span className={styles.planIndex}>{index + 1}</span>
              {step}
            </li>
          ))}
        </ol>
      ) : (
        run.status === 'running' && <TypingDots label="Planning" />
      )}
      {run.calls.length > 0 && (
        <ToolCallList label={label} className={styles.calls}>
          {run.calls.map(call => (
            <ToolCall
              key={call.step}
              name={call.name}
              args={call.args}
              summary={call.pending ? 'running…' : `${call.summary}${call.data?.repairs?.length ? ` · code ${call.data.repairs.join('; ')}` : ''}`}
              tone={call.pending ? 'warn' : call.ok ? 'ok' : 'bad'}
              ms={call.pending ? null : call.ms}
              result={call.pending ? null : call.ok ? { facts: call.facts.map(id => `${id} = ${factDisplay(run.facts[id])} · ${run.facts[id]?.label}`) } : call.error}
              argsLabel={TOOL_WORDS[call.name] || 'arguments'}
              resultLabel="facts (computed in code)"
            />
          ))}
        </ToolCallList>
      )}
      {(run.retries || []).map(retry => (
        <p key={`${retry.turn}-${retry.reason}`} className={styles.retry}>
          Code sent the answer back: {retry.reason === 'scope' ? retry.detail?.join(' ') : 'it was empty.'}
        </p>
      ))}
      {thinking && run.calls.length > 0 && <TypingDots label="Reading the results" />}
      {run.turns > 0 && (
        <p className={styles.traceMeta}>
          {run.turns} LLM {run.turns === 1 ? 'turn' : 'turns'} · {run.calls.length} tool {run.calls.length === 1 ? 'call' : 'calls'}
          {run.done?.ms ? ` · ${formatMs(run.done.ms)}` : ''}
        </p>
      )}
    </div>
  );
}

// ---- generated views ------------------------------------------------------------------------------

function CompareView({ data, facts, onOpen }) {
  const max = Math.max(1, ...data.drivers.flatMap(driver => [driver.a, driver.b]));
  return (
    <figure className={styles.view}>
      <figcaption className={styles.viewHead}>
        <span>
          {data.scope}: what moved, {data.from} → {data.to}
        </span>
        <span className={styles.legend}>
          <span className={styles.keyPrev} aria-hidden /> {data.from}
          <span className={styles.keyNow} aria-hidden /> {data.to}
        </span>
      </figcaption>
      <ul className={styles.pairs}>
        {data.drivers.map(driver => {
          const delta = facts[driver.deltaFact];
          return (
            <li key={driver.key} className={styles.pair}>
              <button type="button" className={styles.pairLabel} onClick={() => onOpen(delta)} title={`Open the charges for ${driver.key}`}>
                {driver.key}
                {driver.isNew && <span className={styles.newTag}>new</span>}
              </button>
              <span className={styles.pairBars}>
                <span className={styles.barPrev} style={{ width: `${(driver.a / max) * 100}%` }} title={`${data.from}: ${money(driver.a, { exact: true })}`} />
                <span className={styles.barNow} style={{ width: `${(driver.b / max) * 100}%` }} title={`${data.to}: ${money(driver.b, { exact: true })}`} />
              </span>
              <span className={styles.pairDelta}>{factDisplay(delta)}</span>
            </li>
          );
        })}
      </ul>
      <p className={styles.viewFoot}>
        Total {factDisplay(facts[data.totalA])} → {factDisplay(facts[data.totalB])} ({factDisplay(facts[data.delta])}). Largest changes shown.
      </p>
    </figure>
  );
}

function BarsView({ data, facts, onOpen }) {
  const items = data.items.map(item => ({ ...item, fact: facts[item.fact] })).filter(item => item.fact);
  const max = Math.max(1, ...items.map(item => Math.abs(item.fact.value)));
  return (
    <figure className={styles.view}>
      <figcaption className={styles.viewHead}>
        <span>{data.title}</span>
      </figcaption>
      <ul className={styles.ranks}>
        {items.map(item => (
          <li key={item.key}>
            <button type="button" className={styles.rank} onClick={() => onOpen(item.fact)} title={`${item.fact.label}: open the charges`}>
              <span className={styles.rankLabel}>{item.key}</span>
              <span className={styles.rankTrack}>
                <span className={styles.barNow} style={{ width: `${(Math.abs(item.fact.value) / max) * 100}%` }} />
              </span>
              <span className={styles.rankValue}>{factDisplay(item.fact)}</span>
            </button>
          </li>
        ))}
      </ul>
    </figure>
  );
}

export function TxnTable({ ids, compact = false }) {
  const rows = ids.map(txnById).filter(Boolean);
  return (
    <div className={styles.tableWrap} data-compact={compact ? '' : undefined}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Date</th>
            <th>Merchant</th>
            <th>Cardholder</th>
            <th className={styles.num}>Amount</th>
            <th className={styles.num}>HST</th>
            <th>Receipt</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr key={row.id}>
              <td className={styles.mono}>{row.date.slice(5)}</td>
              <td>
                {row.merchant}
                <span className={styles.cellSub}>{row.category}</span>
              </td>
              <td>
                {personName(row.holder)}
                <span className={styles.cellSub}>{cardLabel(row.cardId)}</span>
              </td>
              <td className={styles.num}>{money(row.amount, { exact: true })}</td>
              <td className={styles.num}>{row.tax ? money(row.tax, { exact: true }) : '–'}</td>
              <td>{row.receipt ? <span className={styles.ok}>Attached</span> : <span className={styles.warn}>Missing</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BillsView({ ids }) {
  const bills = ids.map(id => BILLS.find(bill => bill.id === id)).filter(Boolean);
  return (
    <figure className={styles.view}>
      <figcaption className={styles.viewHead}>
        <span>Bills in accounts payable</span>
      </figcaption>
      <ul className={styles.bills}>
        {bills.map(bill => (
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
    </figure>
  );
}

export function AnswerView({ view, run, onOpen }) {
  if (!view) return null;
  const step = run.calls.find(call => call.step === view.step);
  const data = step?.data;
  if (!data) return null;
  if (view.kind === 'compare' && data.compare) return <CompareView data={data.compare} facts={run.facts} onOpen={onOpen} />;
  if (view.kind === 'bars' && data.bars) return <BarsView data={data.bars} facts={run.facts} onOpen={onOpen} />;
  if (view.kind === 'bars' && data.compare) return <CompareView data={data.compare} facts={run.facts} onOpen={onOpen} />;
  if (data.bills) return <BillsView ids={data.bills} />;
  if (data.table) {
    return (
      <figure className={styles.view}>
        <figcaption className={styles.viewHead}>
          <span>The charges</span>
        </figcaption>
        <TxnTable ids={data.table.rows.slice(0, 8)} compact />
      </figure>
    );
  }
  return null;
}

/** Code's checks on the answer, shown under it. */
export function guardItems(answer, run) {
  const cited = answer.cited.map(id => run.facts[id]).filter(Boolean);
  const items = [
    {
      id: 'facts',
      label: `${cited.length} figures, each computed by a tool`,
      status: cited.length ? 'pass' : 'na',
      detail: 'The model cites a figure by id; code fills in the number.',
    },
    {
      id: 'typed',
      label: answer.typedNumbers.length ? `The model typed ${answer.typedNumbers.length} number${answer.typedNumbers.length > 1 ? 's' : ''} itself` : 'No number typed by the model',
      status: answer.typedNumbers.length ? 'warn' : 'pass',
      detail: answer.typedNumbers.length ? `Unsourced: ${answer.typedNumbers.join(', ')}` : 'Any digit outside a cited figure is flagged here.',
    },
  ];
  if (answer.unknownRefs?.length) items.push({ id: 'unknown', label: 'Unknown figure ids removed', status: 'fixed', detail: answer.unknownRefs.join(', ') });
  for (const [index, warning] of (answer.warnings || []).entries()) items.push({ id: `w${index}`, label: 'Scope check', status: 'warn', detail: warning });
  if (answer.view) items.push({ id: 'view', label: answer.view.chosen === 'model' ? 'View picked by the model, drawn by code' : 'View picked by code', status: 'pass', detail: `From step ${answer.view.step}` });
  if (answer.action) items.push({ id: 'action', label: 'Proposed action rebuilt and previewed in code', status: 'pass', detail: 'Nothing runs until you approve.' });
  if (answer.actionDropped) items.push({ id: 'dropped', label: 'Proposed action dropped', status: 'fixed', detail: answer.actionDropped });
  return items;
}

// ---- the action, its preview and the approval ------------------------------------------------------

function ReasonText({ text, facts, onOpen }) {
  const parts = String(text).split(/\[(F\d+)\]/);
  return <span>{parts.map((part, index) => (index % 2 ? <FactChip key={index} fact={facts[part]} onOpen={onOpen} /> : part))}</span>;
}

function LimitPreview({ action, onOpenIds }) {
  const limit = action.payload.monthly_limit;
  const max = Math.max(limit, ...action.preview.months.map(month => month.spend)) * 1.1;
  const declined = action.preview.declinedInOctober;
  return (
    <div className={styles.preview}>
      <MiniLabel>Monthly spend on this card against the new limit</MiniLabel>
      <div className={styles.limitChart} role="img" aria-label={`Monthly spend: ${action.preview.months.map(month => `${month.month} ${money(month.spend)}`).join(', ')}; new limit ${money(limit)}`}>
        <span className={styles.limitLine} style={{ bottom: `${(limit / max) * 100}%` }}>
          <span>limit {money(limit)}</span>
        </span>
        {action.preview.months.map(month => (
          <span key={month.month} className={styles.limitCol}>
            <span className={styles.limitBar} data-over={month.over ? '' : undefined} style={{ height: `${(month.spend / max) * 100}%` }} title={`${month.month}: ${money(month.spend, { exact: true })}`} />
            <span className={styles.limitMonth}>{month.month}</span>
            <span className={styles.limitValue}>{money(month.spend)}</span>
          </span>
        ))}
      </div>
      {declined.length > 0 && (
        <button type="button" className={styles.linkish} onClick={() => onOpenIds(declined, `October charges this limit would have declined on ${action.title.split(' on ')[1]}`)}>
          At this limit, {declined.length} October charges would have been declined. See them
        </button>
      )}
    </div>
  );
}

function ReceiptsPreview({ action, onOpenIds }) {
  return (
    <div className={styles.preview}>
      <MiniLabel>The message each cardholder gets</MiniLabel>
      <p className={styles.message}>{action.preview.message.replace('{first name}', 'Marcus').replace('{count}', String(action.preview.people[0]?.count ?? '')).replace(' ({list})', '')}</p>
      <ul className={styles.people}>
        {action.preview.people.map(person => (
          <li key={person.name}>
            <button type="button" className={styles.linkish} onClick={() => onOpenIds(person.ids, `${person.name}: charges missing a receipt`)}>
              {person.name}
            </button>
            <span className={styles.mono}>
              {person.count} · {money(person.total)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ActionCard({ action, state, facts, onOpenFact, onApprove, onReject, onRetry, onOpenIds, preview }) {
  const status = state.status === 'applied' || state.status === 'replayed' ? 'approved' : state.status === 'rejected' ? 'rejected' : 'pending';
  return (
    <ApprovalCard
      className={styles.action}
      title={action.title}
      status={status}
      statusText={{ pending: 'Proposed by the agent · waiting for your approval', approved: 'Approved and applied once', rejected: 'Rejected · nothing changed' }}
      meta={[
        ['Why', action.reason ? <ReasonText key="r" text={action.reason} facts={facts} onOpen={onOpenFact} /> : '–'],
        ['Tool call', <code key="c" className={styles.mono}>{`${action.type}(${JSON.stringify(action.type === 'set_card_limit' ? { card_id: action.payload.card_id, monthly_limit: action.payload.monthly_limit / 100 } : { month: action.payload.month })})`}</code>],
      ]}
      onApprove={onApprove}
      onReject={onReject}
      busy={state.busy}
      approveLabel={state.busy ? 'Applying…' : 'Approve'}
    >
      <table className={styles.diff}>
        <thead>
          <tr>
            <th>{action.type === 'set_card_limit' ? 'Setting' : 'Cardholder'}</th>
            <th>Before</th>
            <th>After</th>
          </tr>
        </thead>
        <tbody>
          {action.diff.map(row => (
            <tr key={row.field}>
              <td>{row.field}</td>
              <td className={action.type === 'set_card_limit' ? styles.before : styles.mono}>{row.before}</td>
              <td className={styles.after}>{row.after}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {action.type === 'set_card_limit' ? <LimitPreview action={action} onOpenIds={onOpenIds} /> : <ReceiptsPreview action={action} onOpenIds={onOpenIds} />}
      {(state.status === 'applied' || state.status === 'replayed') && (
        <div className={styles.applied}>
          <p>
            <StatusIcon status="pass" variant="soft" /> {state.change}
          </p>
          <p className={styles.keyLine}>
            Idempotency key <code>{state.key}</code>
            {state.status === 'replayed' && <Pill tone="warn">retry replayed · no second change</Pill>}
          </p>
          <Button size="s" variant="secondary" onClick={onRetry} disabled={state.busy}>
            Send the approval again (simulate a retry)
          </Button>
          {preview && <p className={styles.small}>Preview mode: this ran on the same code in your browser, not on the server.</p>}
        </div>
      )}
      {state.error && <p className={styles.errorLine}>{state.error}</p>}
    </ApprovalCard>
  );
}

// ---- audit ----------------------------------------------------------------------------------------

export function AuditPanel({ items }) {
  const rows = items.map(item => ({
    id: item.id,
    at: item.at,
    actor: item.actor,
    tone: item.tone,
    text: (
      <span className={styles.auditText}>
        {item.text}
        {item.call && (
          <code className={styles.auditCall}>
            {item.call.name}({JSON.stringify(item.call.args)}){item.key ? ` · key ${item.key}` : ''}
          </code>
        )}
      </span>
    ),
  }));
  return <AuditTrail items={rows} empty="Nothing yet. Approve or reject a proposed action and it lands here: who, what, when and the exact tool call." label="Audit log" />;
}

// ---- drawer: the transactions behind a figure --------------------------------------------------------

export function Drawer({ open, title, sub, ids, onClose }) {
  const closeRef = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    closeRef.current?.focus();
    const onKey = event => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  const rows = ids.map(txnById).filter(Boolean);
  const total = rows.reduce((t, row) => t + row.amount, 0);
  return (
    <div className={styles.scrim} onClick={onClose} role="presentation">
      <aside className={styles.drawer} role="dialog" aria-modal="true" aria-label={title} onClick={event => event.stopPropagation()}>
        <header className={styles.drawerHead}>
          <div>
            <MiniLabel>The charges behind this figure</MiniLabel>
            <h3>{title}</h3>
            {sub && <p className={styles.drawerSub}>{sub}</p>}
          </div>
          <Button ref={closeRef} size="s" variant="ghost" onClick={onClose} aria-label="Close">
            Close
          </Button>
        </header>
        <p className={styles.drawerSum}>
          {rows.length} charges · sum <strong>{money(total, { exact: true })}</strong>
        </p>
        <TxnTable ids={ids} />
      </aside>
    </div>
  );
}

// ---- evals ----------------------------------------------------------------------------------------

export function EvalCases({ cases, openId, onToggle }) {
  return (
    <ol className={styles.cases}>
      {cases.map(item => (
        <li key={item.id} data-pass={item.pass ? '' : undefined}>
          <button type="button" className={styles.caseRow} onClick={() => onToggle(item.id)} aria-expanded={openId === item.id}>
            <StatusIcon status={item.pass ? 'pass' : 'fail'} variant="solid" />
            <span className={styles.caseQ}>
              {item.question}
              <span className={styles.cellSub}>{item.kind}</span>
            </span>
            <span className={styles.mono}>{(item.ms / 1000).toFixed(1)} s</span>
          </button>
          {openId === item.id && (
            <div className={styles.caseDetail}>
              <p className={styles.caseAnswer}>{item.answer || '–'}</p>
              <CheckList items={item.checks.map((check, index) => ({ id: `${item.id}-${index}`, label: check.label, status: check.pass ? 'pass' : 'fail', detail: check.detail }))} />
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}

export function Panel({ title, aside, children, className, ...rest }) {
  return (
    <Card className={className} {...rest}>
      <CardHead aside={aside}>
        <CardTitle>{title}</CardTitle>
      </CardHead>
      {children}
    </Card>
  );
}
