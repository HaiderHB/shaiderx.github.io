// Panels for the Finni demo page: the letter picker, the typed record with its source-line chips and
// one-tap confirmations, the tracker cards, the re-auth request table and the eval table.
import { Button, Card, CardHead, CardTitle, Pill, StatusIcon, UsageBar } from 'demos/ui';
import { useRef, useState } from 'react';
import { FiAlertTriangle, FiCheck, FiFileText, FiUpload } from 'react-icons/fi';
import { CPT_LABELS, FIELDS, usDate } from './logic.mjs';
import { longDate, shortDate } from './tracker.mjs';
import styles from './Finni.module.css';

const n = value => Number(value || 0).toLocaleString('en-US');

// --- letter picker ------------------------------------------------------------------------------------------

export function LetterPicker({ letters, value, onPick, custom, onCustom, hasKey, disabled }) {
  const input = useRef(null);
  const [dragging, setDragging] = useState(false);

  async function readFile(file) {
    if (!file) return;
    if (!/text|plain/.test(file.type) && !/\.txt$/i.test(file.name)) {
      onCustom(null, 'Drop the letter as a .txt file, or paste its text.');
      return;
    }
    if (file.size > 20_000) {
      onCustom(null, 'That file is over 20 KB; one letter is usually under 4 KB.');
      return;
    }
    onCustom({ text: await file.text(), name: file.name.slice(0, 32) });
  }

  return (
    <div className={styles.picker} role="radiogroup" aria-label="Sample authorization letters">
      {letters.map(letter => (
        <button
          key={letter.id}
          type="button"
          role="radio"
          aria-checked={!custom && value === letter.id}
          className={styles.pick}
          onClick={() => onPick(letter.id)}
          disabled={disabled}
          data-kit={`pick-${letter.id}`}
        >
          <span className={styles.pickIcon} aria-hidden>
            <FiFileText />
          </span>
          <span className={styles.pickText}>
            <strong>{letter.payerKind}</strong>
            <small>{letter.payer}</small>
            <em>{letter.hard}</em>
          </span>
        </button>
      ))}
      <div
        className={styles.drop}
        data-dragging={dragging || undefined}
        data-active={Boolean(custom) || undefined}
        onDragOver={event => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={event => {
          event.preventDefault();
          setDragging(false);
          readFile(event.dataTransfer.files?.[0]);
        }}
      >
        <FiUpload aria-hidden />
        <span>
          <strong>{custom ? custom.name : 'Your own letter'}</strong>
          <small>{hasKey ? 'Drop a .txt or paste the text' : 'Live with the private link'}</small>
        </span>
        <span className={styles.dropActions}>
          <Button size="s" variant="secondary" onClick={() => input.current?.click()} disabled={disabled}>
            File
          </Button>
          <Button
            size="s"
            variant="secondary"
            disabled={disabled}
            onClick={async () => {
              try {
                const text = await navigator.clipboard.readText();
                if (text?.trim()) onCustom({ text, name: 'Pasted letter' });
                else onCustom(null, 'The clipboard is empty.');
              } catch {
                onCustom(null, 'Paste was blocked by the browser; drop a .txt file instead.');
              }
            }}
          >
            Paste
          </Button>
        </span>
        <input
          ref={input}
          type="file"
          accept=".txt,text/plain"
          hidden
          onChange={event => readFile(event.target.files?.[0])}
        />
      </div>
    </div>
  );
}

// --- the typed record -------------------------------------------------------------------------------------

const RESOLVED = 'Confirmed';

function SourceChip({ line, onHover, active }) {
  if (!line) return <span className={styles.chipNone}>no line</span>;
  return (
    <button
      type="button"
      className={styles.chip}
      data-active={active || undefined}
      onMouseEnter={() => onHover(line)}
      onFocus={() => onHover(line)}
      onClick={() => onHover(line)}
      aria-label={`Source: line ${line}`}
    >
      L{line}
    </button>
  );
}

const display = (key, value) =>
  value == null || value === '' ? '—' : key.endsWith('_date') ? usDate(value) : value;

/** Fix options for one flagged field: pick an alternative, take the corrected read, or confirm. */
function fixOptions(field, flag) {
  if ((flag.code === 'conflict' || flag.code === 'missing') && field.alternatives?.length)
    return field.alternatives.map(alt => ({ label: `Use ${usDate(alt.value)}`, value: alt.value }));
  if (flag.code === 'missing') return [];
  if (flag.code === 'ocr') {
    const fixed = String(field.value)
      .replace(/(?<=\d)[Oo]|[Oo](?=\d)/g, '0')
      .replace(/(?<=\d)[Il]|[Il](?=\d)/g, '1');
    return fixed !== field.value
      ? [
          { label: `Use ${fixed}`, value: fixed },
          { label: 'Keep as printed', value: field.value },
        ]
      : [{ label: 'Confirm', value: field.value }];
  }
  if (flag.code === 'status') return [{ label: 'Keep at 0 units', value: field.value }];
  return [{ label: `Confirm ${display(field.key, field.value)}`, value: field.value }];
}

function FieldRow({ field, fix, onFix, onHover, activeLine, pending }) {
  const flag = field.flags?.[0];
  const resolved = Boolean(fix);
  const tone = pending ? 'pending' : flag && !resolved ? 'warn' : 'ok';
  return (
    <li className={styles.fieldRow} data-tone={tone} data-kit={`field-${field.key}`}>
      <span className={styles.fieldLabel}>{field.label}</span>
      <span className={styles.fieldValue}>
        {pending && field.value === undefined ? (
          <span className={styles.skeleton} aria-label="Reading" />
        ) : (
          <>
            <span className={styles.value} data-mono={field.mono || undefined}>
              {resolved ? display(field.key, fix.value) : field.display ?? display(field.key, field.value)}
            </span>
            {field.sub && <small className={styles.sub}>{field.sub}</small>}
          </>
        )}
      </span>
      <SourceChip line={field.line} onHover={onHover} active={activeLine === field.line} />
      <span className={styles.fieldStatus}>
        {pending ? null : flag && !resolved ? (
          <FiAlertTriangle className={styles.warnIcon} aria-label="Needs a person" />
        ) : (
          <StatusIcon status="pass" variant="soft" />
        )}
      </span>
      {!pending && flag && (
        <div className={styles.flagBox} data-resolved={resolved || undefined} data-kit={`flag-${field.key}`}>
          {resolved ? (
            <p className={styles.flagDone}>
              <FiCheck aria-hidden /> {RESOLVED} by you: {display(field.key, fix.value)}
              <button type="button" className={styles.undo} onClick={() => onFix(field.key, null)}>
                Undo
              </button>
            </p>
          ) : (
            <>
              <p className={styles.flagText}>{flag.text}</p>
              <div className={styles.flagActions}>
                {fixOptions(field, flag).map(option => (
                  <Button
                    key={option.label}
                    size="s"
                    variant="secondary"
                    onClick={() => onFix(field.key, { value: option.value })}
                    data-kit={`fix-${field.key}`}
                  >
                    {option.label}
                  </Button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </li>
  );
}

/**
 * items: raw lines streamed so far (while reading); result: the checked record (when done).
 * Rows that have not arrived yet show a hatched placeholder.
 */
export function RecordCard({ items, result, status, fixes, onFix, onHover, activeLine, meta, aside }) {
  const reading = status === 'loading';
  const byKey = Object.fromEntries((items || []).filter(i => i.kind === 'field').map(i => [i.key, i]));
  const rows = result
    ? result.fields.map(field => ({ ...field, mono: /member|auth|date/.test(field.key) }))
    : FIELDS.map(({ key, label }) => ({
        key,
        label,
        value: byKey[key] ? byKey[key].value ?? '—' : undefined,
        line: byKey[key]?.line,
        mono: /member|auth|date/.test(key),
        flags: [],
      }));
  const services = result
    ? result.services.map(s => ({
        key: `cpt_${s.cpt}`,
        label: `${s.cpt} ${s.label}`,
        value: s.status === 'approved' ? `${n(s.units)} units` : `0 units · ${s.status}`,
        display: s.status === 'approved' ? `${n(s.units)} units` : `0 units · ${s.status}`,
        sub: [s.converted, s.weekly != null ? `limit ${s.weekly}/week${s.weeklyNote ? ` (${s.weeklyNote})` : ''}` : null]
          .filter(Boolean)
          .join(' · '),
        line: s.line,
        mono: true,
        flags: s.flags,
      }))
    : [...new Map((items || []).filter(i => i.kind === 'service').map(i => [i.cpt, i])).values()]
        .map(s => ({
          key: `cpt_${s.cpt}`,
          label: `${s.cpt} ${CPT_LABELS[s.cpt] || ''}`,
          value: s.status === 'approved' ? `${n(s.amount)} ${s.amount_unit}` : `0 · ${s.status}`,
          line: s.line,
          mono: true,
          flags: [],
        }));
  const flagged = result ? [...result.fields, ...result.services.map(s => ({ key: `cpt_${s.cpt}`, flags: s.flags }))].filter(f => f.flags.length) : [];
  const open = flagged.filter(f => !fixes[f.key]).length;

  return (
    <Card className={styles.record} data-kit="record">
      <CardHead
        aside={
          result ? (
            <Pill tone={open ? 'warn' : 'ok'}>{open ? `${open} to confirm` : 'All confirmed'}</Pill>
          ) : reading ? (
            <Pill tone="live">Reading</Pill>
          ) : (
            aside
          )
        }
      >
        <CardTitle>Typed authorization</CardTitle>
      </CardHead>
      {status === 'error' || status === 'empty' ? null : (
        <>
          <ul className={styles.fields} aria-live="polite">
            {rows.map(field => (
              <FieldRow
                key={field.key}
                field={field}
                fix={fixes[field.key]}
                onFix={onFix}
                onHover={onHover}
                activeLine={activeLine}
                pending={!result}
              />
            ))}
          </ul>
          <div className={styles.servicesHead}>
            <span>Approved services</span>
            <span>15-minute units</span>
          </div>
          <ul className={styles.fields} data-kit="services">
            {services.length === 0 && reading && (
              <li className={styles.fieldRow} data-tone="pending">
                <span className={styles.fieldLabel}>CPT codes</span>
                <span className={styles.fieldValue}>
                  <span className={styles.skeleton} />
                </span>
              </li>
            )}
            {services.map(field => (
              <FieldRow
                key={field.key}
                field={field}
                fix={fixes[field.key]}
                onFix={onFix}
                onHover={onHover}
                activeLine={activeLine}
                pending={!result}
              />
            ))}
          </ul>
          {meta?.length > 0 && (
            <dl className={styles.readMeta}>
              {meta.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </>
      )}
    </Card>
  );
}

// --- tracker ------------------------------------------------------------------------------------------------

const FLAG_ICON = { bad: 'fail', warn: 'warn', neutral: 'na' };

export function AuthCard({ auth, util, onReauth, highlight }) {
  const r = auth.record;
  const daysTone = util.daysLeft == null ? 'warn' : util.daysLeft <= 21 ? 'bad' : util.daysLeft <= 30 ? 'warn' : 'neutral';
  return (
    <article className={styles.auth} data-tone={util.tone} data-highlight={highlight || undefined} data-kit={`auth-${auth.id}`}>
      <header className={styles.authHead}>
        <div>
          <h4>{r.clientName}</h4>
          <p>
            {r.payer} · <span className={styles.mono}>{r.authNumber}</span>
          </p>
        </div>
        <Pill tone={daysTone === 'neutral' ? undefined : daysTone}>
          {util.daysLeft == null ? 'Dates needed' : util.daysLeft < 0 ? 'Expired' : `${util.daysLeft} days left`}
        </Pill>
      </header>
      {auth.source && (
        <p className={styles.authSource} data-open={auth.unconfirmed > 0 || undefined}>
          {auth.source}
          {auth.unconfirmed > 0 ? ` · ${auth.unconfirmed} field${auth.unconfirmed > 1 ? 's' : ''} not confirmed yet` : ' · confirmed'}
        </p>
      )}
      <div className={styles.period}>
        <span>{longDate(r.startDate)}</span>
        <span className={styles.periodBar} aria-hidden>
          <span style={{ width: `${Math.round(util.pctTime * 100)}%` }} />
        </span>
        <span>{longDate(r.endDate)}</span>
      </div>
      <ul className={styles.usage}>
        {util.lines.map(line => (
          <li key={line.cpt}>
            <span className={styles.usageLabel}>
              <strong>{line.cpt}</strong> <span>{line.label}</span>
            </span>
            <UsageBar
              used={line.used}
              booked={line.scheduled}
              budget={line.approved}
              pace={util.pctTime}
              tone={line.flags.some(f => f.code === 'under') ? 'warn' : 'accent'}
              label={`${line.cpt}: ${line.used} used and ${line.scheduled} scheduled of ${line.approved} approved units`}
            />
            <span className={styles.usageNums}>
              {n(line.used)}
              <small> / {n(line.approved)}</small>
            </span>
            <span className={styles.usageBurn}>{line.burn ? `${line.burn}/wk` : '—'}</span>
          </li>
        ))}
      </ul>
      {util.flags.length > 0 ? (
        <ul className={styles.authFlags}>
          {util.flags.map(flag => (
            <li key={flag.text} data-tone={flag.tone}>
              <StatusIcon status={FLAG_ICON[flag.tone]} variant="soft" />
              <span>{flag.text}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.authOk}>
          <StatusIcon status="pass" variant="soft" /> On pace: no flags
        </p>
      )}
      {onReauth && util.daysLeft != null && util.daysLeft >= 0 && util.daysLeft <= 30 && (
        <Button size="s" className={styles.authAction} onClick={onReauth} data-kit={`reauth-${auth.id}`}>
          Draft the re-authorization
        </Button>
      )}
    </article>
  );
}

// --- re-auth request ----------------------------------------------------------------------------------------

export function RequestTable({ facts }) {
  return (
    <div className={styles.reqTable} role="table" aria-label="Units to request, computed from utilization">
      <div className={styles.reqRow} role="row" data-head>
        <span role="columnheader">Code</span>
        <span role="columnheader">Approved now</span>
        <span role="columnheader">Used by end</span>
        <span role="columnheader">Request / week</span>
        <span role="columnheader">Request total</span>
      </div>
      {facts.lines.map(line => (
        <div key={line.cpt} className={styles.reqRow} role="row">
          <span role="cell">
            <strong>{line.cpt}</strong>
            <small>{line.label}</small>
          </span>
          <span role="cell" className={styles.mono} data-label="Approved">
            {n(line.approved)}
          </span>
          <span role="cell" className={styles.mono} data-label="Used by end" data-low={line.pct < 85 || undefined}>
            {n(line.projected)} <small>({line.pct}%)</small>
          </span>
          <span role="cell" className={styles.mono} data-label="Per week">
            {line.weekly} <small>({line.weekly / 4} h)</small>
          </span>
          <span role="cell" className={styles.mono} data-label="Total" data-strong>
            {n(line.requested)}
          </span>
        </div>
      ))}
    </div>
  );
}

/** The draft with [Clinician: …] placeholders marked so nobody sends it unfilled. */
export function DraftText({ paragraphs }) {
  return (
    <div className={styles.draft} data-kit="draft">
      {paragraphs.map((paragraph, index) => (
        <p key={index}>
          {paragraph.split(/(\[Clinician:[^\]]+\])/g).map((part, i) =>
            /^\[Clinician:/.test(part) ? (
              <mark key={i} className={styles.placeholder}>
                {part.slice(1, -1)}
              </mark>
            ) : (
              part
            )
          )}
        </p>
      ))}
    </div>
  );
}

// --- eval ----------------------------------------------------------------------------------------------------

export function EvalCases({ cases, active, onSelect }) {
  return (
    <div className={styles.evalTable} aria-label="Eval results per letter" data-kit="evaltable">
      <div className={styles.evalRow} data-head aria-hidden>
        <span>Letter</span>
        <span>Fields right</span>
        <span>Flagged</span>
        <span>Read</span>
        <span>Pass</span>
      </div>
      {cases.map(item => (
        <button
          key={item.id}
          type="button"
          className={styles.evalRow}
          aria-pressed={active === item.id}
          onClick={() => onSelect(item.id)}
          data-kit={`eval-${item.id}`}
        >
          <span className={styles.evalLetter}>
            <strong>
              {item.client} <span>· {item.payerKind}</span>
            </strong>
            <small>{item.hard}</small>
          </span>
          <span className={styles.num} data-label="Right" data-bad={item.wrong > 0 || undefined}>
            {item.correct}/{item.fields}
          </span>
          <span className={styles.num} data-label="Flagged">
            {item.flagged}
          </span>
          <span className={styles.num} data-label="Read">
            {(item.ms / 1000).toFixed(1)} s
          </span>
          <span className={styles.evalPass}>
            <StatusIcon status={item.pass ? 'pass' : 'fail'} variant="solid" />
          </span>
        </button>
      ))}
    </div>
  );
}

function missHandling(miss, flags) {
  if (!miss.flagged) return 'Not caught: this value would have reached the tracker.';
  const flag = flags.find(f => f.field === miss.field);
  const how =
    flag?.code === 'ocr'
      ? 'the field offers the digit-corrected value as a one-tap fix'
      : flag?.code === 'missing'
      ? 'the field stays empty and must be filled in; nothing is guessed'
      : 'the field waits for a person to confirm it';
  return `Caught in code (“${String(flag?.text || 'flagged').replace(/\.$/, '')}”): ${how}, and the tracker shows the authorization as unconfirmed until then.`;
}

export function CaseCard({ item, letterText }) {
  return (
    <Card className={styles.caseCard} data-kit="case">
      <CardHead aside={item.wrong ? <Pill tone="warn">Wrong read, caught</Pill> : <Pill tone="ok">Every field right</Pill>}>
        <CardTitle>
          {item.client} · {item.payer}
        </CardTitle>
      </CardHead>
      <p className={styles.caseHard}>{item.hard}</p>
      {item.misses.map(miss => (
        <div key={miss.label} className={styles.miss} data-kit="miss">
          <p>
            <strong>{miss.label}</strong>: the letter means <code>{String(miss.expected)}</code>; the LLM read{' '}
            {miss.value == null ? 'nothing (the field came back empty)' : <code>{String(miss.value)}</code>}.
          </p>
          <p>{missHandling(miss, item.flags)}</p>
        </div>
      ))}
      {item.flags.length > 0 ? (
        <ul className={styles.caseFlags}>
          {item.flags.map(flag => (
            <li key={`${flag.field}-${flag.code}`}>
              <strong>{flag.label}</strong> <span>{flag.text}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.caseClean}>Nothing flagged; every field matched the ground truth.</p>
      )}
      {letterText && (
        <details className={styles.caseLetter}>
          <summary>The letter</summary>
          <pre>{letterText}</pre>
        </details>
      )}
    </Card>
  );
}

export { shortDate };
