// Finni Health demo: a prior-auth tracker agent. A payer's authorization letter becomes a typed record
// in seconds, every field pointing at the line it came from; code flags what a person must confirm;
// the tracker computes utilization against the schedule and raises the flags that lose a practice
// money; an expiring authorization gets a re-auth draft for review. Then the eval behind it.
// Live at /demo/finni/ (unlisted, noindex). Without a demo key the page replays runs recorded through
// /api/demo/finni/extract/ and /api/demo/finni/reauth/; with one it calls them. Notes in ./README.md.
import { DemoLayout } from 'demos/DemoLayout';
import { getDemoKey, postJson, streamFromApi } from 'demos/client';
import {
  ApprovalCard,
  Button,
  Card,
  CardHead,
  CardTitle,
  CheckList,
  InlineCode,
  Notice,
  NoteGrid,
  Pill,
  PipelineStrip,
  SectionHead,
  SegmentedControl,
  SourceText,
  Spinner,
  StatGrid,
  StatTile,
} from 'demos/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FiCheckCircle, FiClock, FiDollarSign, FiPlay, FiShield } from 'react-icons/fi';
import { EVAL, EXAMPLES, REAUTH } from './data';
import { SAMPLE_LETTERS, TODAY, letterById } from './letters.mjs';
import { reauthFacts } from './reauth.mjs';
import { SEEDED, byUrgency, longDate, scheduleIdFor, utilization } from './tracker.mjs';
import {
  AuthCard,
  CaseCard,
  DraftText,
  EvalCases,
  LetterPicker,
  RecordCard,
  RequestTable,
} from './panels';
import styles from './Finni.module.css';

const PREVIEW_NOTE = 'Preview mode: live reads need the private link from my message.';
const NAV = [
  { href: '#read', label: 'Letter to record' },
  { href: '#tracker', label: 'Tracker' },
  { href: '#reauth', label: 'Re-auth' },
  { href: '#evals', label: 'How I know it works' },
];

const FLOW = [
  { label: 'Read', what: 'The LLM reads the letter line by line into typed fields, each citing its line', cost: '~$0.0004' },
  { label: 'Check', what: 'Code checks every quote, converts hours to units, flags conflicts and unclear characters', cost: 'free' },
  { label: 'Confirm', what: 'A person taps only the flagged fields; nothing is guessed', cost: '1 tap each' },
  { label: 'Track', what: 'Code measures units used vs approved against the schedule, and drafts re-auths', cost: 'free · ~$0.0002' },
];

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const seconds = ms => `${(ms / 1000).toFixed(1)} s`;
const usd = value => `$${value.toFixed(4)}`;
const RECORDED = longDate(EVAL.summary.recorded);
const REPLAY_MS = 3200; // a recorded read replays in about this long

/** Applies a person's confirmations to the extracted record (a picked end date moves the tracker). */
function confirmedRecord(result, fixes) {
  if (!result) return null;
  const record = { ...result.record, units: { ...result.record.units }, weekly: { ...result.record.weekly } };
  const map = { client_name: 'clientName', member_id: 'memberId', payer: 'payer', auth_number: 'authNumber', start_date: 'startDate', end_date: 'endDate' };
  for (const [key, fix] of Object.entries(fixes)) if (fix && map[key]) record[map[key]] = fix.value;
  return record;
}

const openFlags = (result, fixes) =>
  result
    ? [...result.fields, ...result.services.map(s => ({ key: `cpt_${s.cpt}`, flags: s.flags }))].filter(
        f => f.flags.length && !fixes[f.key]
      ).length
    : 0;

export default function FinniDemo() {
  const [hasKey, setHasKey] = useState(false);
  const [letterId, setLetterId] = useState('ellis');
  const [custom, setCustom] = useState(null);
  const [notice, setNotice] = useState('');
  const [reads, setReads] = useState({}); // letter id -> { kind, result }
  const [fixesBy, setFixesBy] = useState({}); // letter id -> { field: { value } }
  const [run, setRun] = useState({ status: 'empty', items: [], id: 'ellis' });
  const [hoverLine, setHoverLine] = useState(null);
  const token = useRef(0);

  const currentId = custom ? 'custom' : letterId;
  const letterText = custom ? custom.text : letterById(letterId).text;
  const read = reads[currentId];
  const result = run.id === currentId && run.status === 'loading' ? null : read?.result || null;
  const fixes = useMemo(() => fixesBy[currentId] || {}, [fixesBy, currentId]);
  const busy = run.status === 'loading';

  // --- read a letter -------------------------------------------------------------------------------------

  async function replay(id) {
    const my = (token.current += 1);
    const example = EXAMPLES[id];
    setNotice('');
    setRun({ status: 'loading', items: [], id, kind: 'example' });
    const last = example.items.at(-1)?.ms || 1;
    const speed = reducedMotion() ? 1000 : Math.max(1, last / REPLAY_MS);
    let shown = 0;
    for (const entry of example.items) {
      await sleep(Math.max(0, entry.ms / speed - shown));
      shown = entry.ms / speed;
      if (my !== token.current) return;
      setRun(current => ({ ...current, items: [...current.items, entry.item] }));
    }
    await sleep(reducedMotion() ? 0 : 350);
    if (my !== token.current) return;
    setReads(current => ({ ...current, [id]: { kind: 'example', result: example, speed } }));
    setRun({ status: 'done', items: [], id, kind: 'example' });
  }

  async function readLive(id, text) {
    const my = (token.current += 1);
    setNotice('');
    setRun({ status: 'loading', items: [], id, kind: 'live' });
    let done = null;
    let failed = null;
    try {
      await streamFromApi('/api/demo/finni/extract/', { text, letterId: id === 'custom' ? null : id }, (_, full) => {
        if (my !== token.current) return;
        const events = full
          .split('\n')
          .filter(line => line.trim())
          .map(line => {
            try {
              return JSON.parse(line);
            } catch {
              return null;
            }
          })
          .filter(Boolean);
        done = events.find(event => event.type === 'done') || null;
        failed = events.find(event => event.type === 'error') || null;
        const items = events.filter(event => event.type === 'item').map(event => event.item);
        setRun(current => ({ ...current, items }));
      });
      if (my !== token.current) return;
      if (failed || !done) throw new Error(failed?.error || 'The read did not finish. Try again.');
      setFixesBy(current => ({ ...current, [id]: {} }));
      setReads(current => ({ ...current, [id]: { kind: 'live', result: done } }));
      setRun({ status: 'done', items: [], id, kind: 'live' });
    } catch (error) {
      if (my !== token.current) return;
      setRun({ status: 'error', items: [], id, error: error.message });
    }
  }

  function readLetter() {
    if (hasKey) return readLive(currentId, letterText);
    if (custom) {
      setNotice(`${PREVIEW_NOTE} Pick a sample letter to replay its recorded run.`);
      return undefined;
    }
    return replay(letterId);
  }

  function pick(id) {
    if (busy) token.current += 1;
    setCustom(null);
    setLetterId(id);
    setHoverLine(null);
    setNotice('');
    if (!reads[id]) replay(id);
    else setRun({ status: 'done', items: [], id, kind: reads[id].kind });
  }

  function onCustom(value, error) {
    if (error) return setNotice(error);
    token.current += 1;
    setCustom({ ...value, text: value.text.slice(0, 6000) });
    setReads(current => {
      const next = { ...current };
      delete next.custom;
      return next;
    });
    setRun({ status: 'empty', items: [], id: 'custom' });
    setNotice(hasKey ? '' : PREVIEW_NOTE);
    return undefined;
  }

  const onFix = (key, fix) =>
    setFixesBy(current => ({ ...current, [currentId]: { ...(current[currentId] || {}), [key]: fix || undefined } }));

  useEffect(() => {
    setHasKey(Boolean(getDemoKey()));
    replay('ellis');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // source-line marks: the line being read, flagged lines, the hovered chip
  const liveItems = useMemo(
    () => (run.status === 'loading' && run.id === currentId ? run.items : []),
    [run, currentId]
  );
  const readingLine = liveItems.length ? Math.max(...liveItems.map(item => item.line || 0)) : null;
  const marks = useMemo(() => {
    const out = {};
    if (result) {
      for (const field of result.fields) if (field.line) out[field.line] = field.flags.length && !fixes[field.key] ? 'warn' : 'ok';
      for (const s of result.services) if (s.line) out[s.line] = s.flags.length && !fixes[`cpt_${s.cpt}`] ? 'warn' : 'ok';
      for (const field of result.fields)
        for (const alt of field.alternatives || []) if (alt.line && !fixes[field.key]) out[alt.line] = 'warn';
    } else for (const item of liveItems) if (item.line) out[item.line] = 'accent';
    return out;
  }, [result, liveItems, fixes]);

  const readMeta = result
    ? [
        ['Fields', result.stats.fields],
        ['To confirm', openFlags(result, fixes)],
        ['First field', seconds(result.firstMs || 0)],
        ['Full read', seconds(result.ms)],
        ['Cost', usd(result.costUsd)],
      ]
    : [];

  // --- tracker ---------------------------------------------------------------------------------------------

  const board = useMemo(() => {
    const fromLetters = Object.entries(reads)
      .filter(([, value]) => value?.result)
      .map(([id, value]) => {
        const record = confirmedRecord(value.result, fixesBy[id] || {});
        const letter = id === 'custom' ? null : letterById(id);
        return {
          id,
          record,
          source: `From the ${letter ? letter.payerKind.toLowerCase() : 'uploaded'} letter`,
          unconfirmed: openFlags(value.result, fixesBy[id] || {}),
          scheduleId: scheduleIdFor(record, id),
        };
      });
    return [...fromLetters, ...SEEDED.map(auth => ({ ...auth, scheduleId: auth.id }))]
      .map(auth => ({ ...auth, util: utilization(auth.record, auth.scheduleId) }))
      .sort(byUrgency);
  }, [reads, fixesBy]);

  const boardCounts = useMemo(() => {
    const flags = board.flatMap(auth => auth.util.flags);
    return {
      expiring: flags.filter(f => f.code === 'expiring').length,
      over: flags.filter(f => f.code === 'over' || f.code === 'none').length,
      under: flags.filter(f => f.code === 'under').length,
    };
  }, [board]);

  // --- re-auth ---------------------------------------------------------------------------------------------

  const [reauthId, setReauthId] = useState('patterson');
  const [drafts, setDrafts] = useState({}); // id -> { kind, data }
  const [draftStatus, setDraftStatus] = useState('idle');
  const [draftError, setDraftError] = useState('');
  const [approval, setApproval] = useState({});
  const expiring = SEEDED.filter(auth => utilization(auth.record, auth.id).daysLeft <= 30);
  const reauthAuth = SEEDED.find(auth => auth.id === reauthId);
  const facts = useMemo(() => reauthFacts(reauthAuth, reauthAuth.id), [reauthAuth]);
  const draft = drafts[reauthId];

  async function draftReauth() {
    setDraftError('');
    setDraftStatus('running');
    setApproval(current => ({ ...current, [reauthId]: 'pending' }));
    try {
      if (!hasKey) {
        await sleep(reducedMotion() ? 0 : 1100);
        setDrafts(current => ({ ...current, [reauthId]: { kind: 'example', data: REAUTH.runs[reauthId] } }));
      } else {
        const data = await postJson('/api/demo/finni/reauth/', { authId: reauthId });
        setDrafts(current => ({ ...current, [reauthId]: { kind: 'live', data } }));
      }
    } catch (error) {
      setDraftError(error.message);
    }
    setDraftStatus('idle');
  }

  function goReauth(id) {
    setReauthId(id);
    document.getElementById('reauth')?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });
  }

  // --- eval ------------------------------------------------------------------------------------------------

  const s = EVAL.summary;
  const failure = EVAL.cases.find(item => item.wrong > 0) || EVAL.cases[0];
  const [evalId, setEvalId] = useState(failure.id);
  const evalCase = EVAL.cases.find(item => item.id === evalId);
  const flagCounts = useMemo(() => {
    const counts = {};
    for (const item of EVAL.cases) for (const flag of item.flags) counts[flag.code] = (counts[flag.code] || 0) + 1;
    return counts;
  }, []);

  const exampleRead = read?.kind === 'example' && result;

  return (
    <DemoLayout
      company="Finni Health"
      title="Prior-auth tracker agent"
      tagline="Drop in a payer's authorization letter. The LLM reads it into a typed record where every field points at the line it came from, code flags anything uncertain for a person to confirm, and the tracker computes units used against the schedule: what expires, what goes unused, what will not be paid. Expiring authorizations get a re-auth draft to review."
      accent="cobalt"
      nav={NAV}
      wide
      hero={
        <StatGrid columns={1} className={styles.heroStats}>
          <StatTile
            tone="accent"
            label="Wrong values that reached the tracker"
            value={s.silent}
            unit={`of ${s.fields} fields`}
            note={`${s.letters} test letters; every wrong read was flagged`}
          />
          <StatTile label="First field on screen" value={(s.medianFirstMs / 1000).toFixed(1)} unit="s" icon={<FiClock />} />
          <StatTile label="Cost per letter" value={`$${s.medianCostUsd.toFixed(4)}`} icon={<FiDollarSign />} />
        </StatGrid>
      }
    >
      <div className={styles.page}>
        <p className={styles.evidence} data-kit="evidence">
          <strong>Why this:</strong> a Finni practice owner in a published case study spent about 55 hours a month
          tracking prior authorizations in a spreadsheet. Here the letter becomes a record in seconds, and the
          tracking is done by code. All clients, payers and numbers are fictional sample data.
        </p>

        <PipelineStrip steps={FLOW} />

        <section id="read" className={styles.section} aria-labelledby="read-heading">
          <SectionHead
            variant="numbered"
            index={1}
            kicker="Authorization letter → typed record"
            titleId="read-heading"
            title="Every field shows the line it came from. Unsure ones wait for you."
            lede="Three sample letters in three payer formats, each with a trap real letters have. Pick one; with the private link, drop or paste your own."
          />
          <LetterPicker
            letters={SAMPLE_LETTERS}
            value={letterId}
            onPick={pick}
            custom={custom}
            onCustom={onCustom}
            hasKey={hasKey}
            disabled={false}
          />
          <div className={styles.readGrid}>
            <div className={styles.letterCol}>
              <SourceText
                data-kit="letter"
                title={custom ? custom.name : `${letterById(letterId).payer} · sample letter`}
                meta={custom ? `${letterText.split('\n').length} lines` : `Sample data · ${letterById(letterId).payerKind}`}
                text={letterText}
                marks={marks}
                active={hoverLine || readingLine}
                reading={busy && run.id === currentId ? readingLine || 0 : null}
                onHover={setHoverLine}
                label="Authorization letter"
              />
              <div className={styles.runBox}>
                <Button onClick={readLetter} disabled={busy} data-kit="read">
                  {busy ? <Spinner /> : <FiPlay aria-hidden />}{' '}
                  {busy ? 'Reading' : hasKey ? 'Read this letter live' : 'Replay the recorded read'}
                </Button>
                <span className={styles.runNote}>
                  {read?.kind === 'live' && result
                    ? `Live: ${seconds(result.ms)}, ${usd(result.costUsd)}${result.cached ? ' (same letter, cached)' : ''}`
                    : hasKey
                    ? 'Live: first field in about a second, the rest in under 10'
                    : 'Preview: replays a run recorded through the live route'}
                </span>
              </div>
              {exampleRead && (
                <Pill className={styles.examplePill}>
                  Example run, recorded {longDate(read.result.recorded)} · replayed {Math.round(read.speed || 3)}× faster;
                  the live read took {seconds(result.ms)}
                </Pill>
              )}
              {notice && (
                <Notice size="s" role="status">
                  {notice}
                </Notice>
              )}
              {run.status === 'error' && run.id === currentId && (
                <Notice kind="error" size="s" role="alert">
                  {run.error}
                </Notice>
              )}
            </div>
            <div className={styles.recordCol}>
              <RecordCard
                items={liveItems}
                result={result}
                status={busy && run.id === currentId ? 'loading' : result ? 'ready' : run.status === 'error' ? 'error' : 'empty'}
                fixes={fixes}
                onFix={onFix}
                onHover={setHoverLine}
                activeLine={hoverLine}
                meta={readMeta}
                aside={<Pill>Waiting for a letter</Pill>}
              />
              {!result && !busy && (
                <p className={styles.recordEmpty}>
                  {custom ? 'Your letter is loaded. Read it to get the typed record.' : 'Pick a letter to read it.'}
                </p>
              )}
            </div>
          </div>
        </section>

        <section id="tracker" className={styles.section} aria-labelledby="tracker-heading">
          <SectionHead
            variant="numbered"
            index={2}
            kicker="Tracker"
            titleId="tracker-heading"
            title="Units used against what the payer approved, computed in code"
            lede={`Sample practice, today ${longDate(TODAY)}. Letters you read join three authorizations already on file; utilization comes from the practice's scheduled sessions (a few past ones cancelled), not from the LLM. Confirming a field on a letter updates its card.`}
          />
          <div className={styles.boardSummary} data-kit="boardsummary">
            <span>
              <strong>{board.length}</strong> authorizations
            </span>
            <span data-tone="bad">
              <strong>{boardCounts.expiring}</strong> expiring within 30 days
            </span>
            <span data-tone="bad">
              <strong>{boardCounts.over}</strong> with sessions that will not be paid
            </span>
            <span data-tone="warn">
              <strong>{boardCounts.under}</strong> codes on pace to go unused
            </span>
            <span className={styles.legend} aria-hidden>
              <i data-k="used" /> used <i data-k="booked" /> scheduled <i data-k="over" /> past approved <i data-k="pace" /> where use should be today
            </span>
          </div>
          <div className={styles.board}>
            {board.map(auth => (
              <AuthCard
                key={auth.id}
                auth={auth}
                util={auth.util}
                highlight={auth.id === currentId}
                onReauth={auth.seeded ? () => goReauth(auth.id) : undefined}
              />
            ))}
          </div>
        </section>

        <section id="reauth" className={styles.section} aria-labelledby="reauth-heading">
          <SectionHead
            variant="numbered"
            index={3}
            kicker="Re-authorization draft"
            titleId="reauth-heading"
            title="Expiring soon: the request is drafted, a person sends it"
            lede="Code works out the next period and the units to request from what was actually delivered. The LLM writes the summary from those facts only and leaves the clinical parts as marked placeholders; code checks every number. Nothing is sent."
          />
          <SegmentedControl
            className={styles.reauthPick}
            options={expiring.map(auth => ({
              value: auth.id,
              label: `${auth.record.clientName} · ${utilization(auth.record, auth.id).daysLeft} days`,
            }))}
            value={reauthId}
            onChange={setReauthId}
            label="Expiring authorization"
          />
          <div className={styles.reauthGrid}>
            <Card data-kit="request">
              <CardHead aside={<Pill>Computed, not written</Pill>}>
                <CardTitle>What to request</CardTitle>
              </CardHead>
              <dl className={styles.reqMeta}>
                <div>
                  <dt>Client</dt>
                  <dd>{reauthAuth.record.clientName}</dd>
                </div>
                <div>
                  <dt>Current</dt>
                  <dd>
                    <span className={styles.mono}>{reauthAuth.record.authNumber}</span> · ends {longDate(reauthAuth.record.endDate)}
                  </dd>
                </div>
                <div>
                  <dt>Next period</dt>
                  <dd>
                    {longDate(facts.start)} to {longDate(facts.end)}
                  </dd>
                </div>
              </dl>
              <RequestTable facts={facts} />
              <p className={styles.reqNote}>
                Units requested = average delivered a week this period, to the nearest hour, × {facts.weeks} weeks. The BCBA
                can raise a line when the treatment plan calls for more.
              </p>
            </Card>
            <div className={styles.reauthDraft}>
              {draft ? (
                <ApprovalCard
                  data-kit="approval"
                  title={`Re-authorization request · ${reauthAuth.record.clientName}`}
                  status={approval[reauthId] || 'pending'}
                  statusText={{
                    pending: 'Draft for a person to review',
                    approved: 'Marked ready (simulated): nothing was sent to the payer',
                    rejected: 'Discarded',
                  }}
                  meta={[
                    ['To', `${reauthAuth.record.payer} · utilization review`],
                    ['Attach', 'Treatment plan, progress notes, assessment scores'],
                    [
                      'Run',
                      draft.kind === 'example'
                        ? `Example, recorded ${longDate(REAUTH.recorded)} · ${seconds(draft.data.ms)}`
                        : `Live · ${seconds(draft.data.ms)}${draft.data.cached ? ' (cached)' : ''}`,
                    ],
                  ]}
                  approveLabel="Mark ready to submit"
                  rejectLabel="Discard"
                  approveDisabled={!draft.data.ok}
                  onApprove={() => setApproval(current => ({ ...current, [reauthId]: 'approved' }))}
                  onReject={() => setApproval(current => ({ ...current, [reauthId]: 'rejected' }))}
                >
                  <DraftText paragraphs={draft.data.paragraphs} />
                  <CheckList className={styles.checks} items={draft.data.checks} label="Checks on the draft" />
                </ApprovalCard>
              ) : (
                <div className={styles.draftEmpty}>
                  {draftStatus === 'running' ? <Spinner /> : null}
                  <p>
                    {draftStatus === 'running'
                      ? 'Writing the summary from the computed facts…'
                      : `${reauthAuth.record.clientName}'s authorization ends in ${facts.daysLeft} days. Draft the request now so it reaches the payer in time.`}
                  </p>
                  {draftStatus !== 'running' && (
                    <Button onClick={draftReauth} data-kit="draft">
                      {hasKey ? 'Draft the re-authorization live' : 'Draft it (recorded example)'}
                    </Button>
                  )}
                  {draftError && (
                    <Notice kind="error" size="s" role="alert">
                      {draftError}
                    </Notice>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        <section id="evals" className={styles.section} aria-labelledby="evals-heading">
          <SectionHead
            variant="numbered"
            index={4}
            kicker="How I know it works"
            titleId="evals-heading"
            title={`${s.letters} synthetic letters, ground truth for every field`}
            lede={`Precomputed eval, ${RECORDED}: each letter went through the same route as the page and every field was compared with the values the letter was written from. A letter passes when no wrong value could reach the tracker unflagged.`}
          />
          <div data-kit="evalstats">
            <StatGrid className={styles.evalStats}>
              <StatTile tone="accent" label="Letters passed" value={`${s.passed}/${s.letters}`} icon={<FiCheckCircle />} />
              <StatTile
                label="Fields right"
                value={`${s.correct}/${s.fields}`}
                note={`${((s.correct / s.fields) * 100).toFixed(1)}% field-level accuracy`}
              />
              <StatTile label="Wrong values unflagged" value={s.silent} note={s.silent ? `${s.caught} of ${s.wrong} wrong values flagged` : `all ${s.wrong} wrong values were flagged`} icon={<FiShield />} />
              <StatTile label="Flags on right values" value={s.falseFlags} note="designed asks: two end dates, a pending code" />
              <StatTile label="Median read" value={(s.medianMs / 1000).toFixed(1)} unit="s" note={`first field ${seconds(s.medianFirstMs)}`} />
              <StatTile label="Cost per letter" value={`$${s.medianCostUsd.toFixed(4)}`} note={`$${s.totalCostUsd.toFixed(4)} for all ${s.letters}`} />
            </StatGrid>
          </div>
          <div className={styles.evalGrid}>
            <EvalCases cases={EVAL.cases} active={evalId} onSelect={setEvalId} />
            <CaseCard item={evalCase} letterText={letterById(evalCase.id)?.text} />
          </div>
          <p className={styles.evalFoot}>
            Checks that fired across the {s.letters} letters: unclear characters {flagCounts.ocr || 0}, two dates for one
            field {flagCounts.conflict || 0}, dates not printed {flagCounts.computed || 0}, codes not approved{' '}
            {flagCounts.status || 0}. The letters were composed for this demo in five payer formats, so the ground truth is
            exact; real letters would need their own gold set. Re-run it with{' '}
            <InlineCode>node src/pages/demo/finni/tools/run-eval.mjs &lt;key&gt;</InlineCode>.
          </p>
        </section>

        <section id="notes" className={styles.section} aria-labelledby="notes-heading">
          <SectionHead titleId="notes-heading" title="Design choices" flush />
          <NoteGrid items={NOTES} />
        </section>
      </div>
    </DemoLayout>
  );
}

const NOTES = [
  {
    title: 'The LLM reads; code decides what is true',
    text: 'Each field comes back with its line number and the exact words it read there. Code checks that those words are on that line and contain the value, converts hours to 15-minute units, and looks across the whole letter for a second end date.',
  },
  {
    title: 'Ask a person only about what is uncertain',
    text: 'A letter O among digits, two end dates, an end date that was worked out instead of printed, a pending code: each is flagged with one-tap fixes. The tracker shows the authorization as unconfirmed until someone picks.',
  },
  {
    title: 'Utilization is arithmetic, not a model',
    text: 'Units used, scheduled, burn rate, the date scheduled sessions cross the approved units, weekly limits: all computed from the schedule, so the flags are exact and free to recompute every night.',
  },
  {
    title: 'Measured and cheap',
    text: 'About $0.0004 a letter and the first field in about a second, streamed. The same letter is read once. The eval runs the real route over 15 letters with ground truth, so a prompt or model change shows up as a number before it ships.',
  },
];
