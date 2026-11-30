// Owner demo: a photo of a paper menu becomes a live, mobile-first ordering page in seconds.
// Live at /demo/owner/ (unlisted, noindex). A vision model reads the photo into a typed menu; code
// validates it, parses every price as a number and flags what it is unsure of for one-tap review.
// Then a win-back campaign drafted from a fictional order history, and the eval behind it all.
// Without a demo key the page replays runs recorded through the real routes; with one it calls
// /api/demo/owner/extract/ and /api/demo/owner/campaign/. Notes in ./README.md.
import { DemoLayout } from 'demos/DemoLayout';
import { getDemoKey, postJson } from 'demos/client';
import {
  ApprovalCard,
  Button,
  Card,
  CardHead,
  CardTitle,
  CheckList,
  DocumentScan,
  Funnel,
  Notice,
  NoteGrid,
  Pill,
  PipelineStrip,
  ProbabilityBars,
  SectionHead,
  SegmentedControl,
  Spinner,
  StatGrid,
  StatTile,
  Timeline,
  TimelineStep,
} from 'demos/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FiCheckCircle,
  FiClock,
  FiDollarSign,
  FiPlay,
  FiShield,
  FiTarget,
} from 'react-icons/fi';
import { EXPIRES, OFFERS, OFFER_IDS, personalise } from './campaign.mjs';
import {
  CAMPAIGN,
  EVAL,
  EXAMPLES,
  SAMPLES,
  UPLOAD_BRAND,
  imageFor,
  sampleById,
} from './data';
import { money2 } from './logic.mjs';
import { winBackAudience } from './orders.mjs';
import {
  EmailPreview,
  EvalCases,
  MenuPicker,
  OrderPage,
  ReviewCard,
  SmsBubble,
} from './panels';
import styles from './Owner.module.css';

const PREVIEW_NOTE = 'Preview mode: live runs need the private link from my message.';
const NAV = [
  { href: '#build', label: 'Menu to ordering' },
  { href: '#winback', label: 'Win-back' },
  { href: '#evals', label: 'How I know it works' },
  { href: '#notes', label: 'Design' },
];

const FLOW = [
  {
    label: 'Read',
    what: 'A vision model reads the photo into a typed menu',
    cost: '~$0.002',
  },
  {
    label: 'Check',
    what: 'Code parses prices, sizes, add-ons; flags what looks off',
    cost: 'free',
  },
  {
    label: 'Confirm',
    what: 'The owner taps only the flagged fields',
    cost: '1 tap each',
  },
  {
    label: 'Publish',
    what: 'The ordering page renders from the same typed menu',
    cost: 'instant',
  },
];

const dayLabel = iso =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
const RECORDED = dayLabel(EVAL.summary.recorded);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const reducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const seconds = ms => `${(ms / 1000).toFixed(1)} s`;
const usd = value => (value < 0.01 ? `$${value.toFixed(4)}` : `$${value.toFixed(3)}`);

async function imageDataUrl(src) {
  const blob = await (await fetch(src)).blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not load the image.'));
    reader.readAsDataURL(blob);
  });
}

/** Scales an uploaded photo to at most 1600 px on its long side, as JPEG (keeps requests small). */
async function readUpload(file) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type))
    throw new Error('Use a PNG, JPEG or WebP photo.');
  if (file.size > 15_000_000) throw new Error('That photo is over 15 MB.');
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('Could not open that photo.'));
      element.src = url;
    });
    const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
    const width = Math.round(image.naturalWidth * scale);
    const height = Math.round(image.naturalHeight * scale);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    if (dataUrl.length > 2_600_000)
      throw new Error('That photo is too detailed; try a smaller one.');
    return { dataUrl, width, height, name: file.name.slice(0, 28) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

const AUDIENCE = winBackAudience();
const SEGMENT_OPTIONS = AUDIENCE.segments.map(segment => ({
  value: segment.id,
  label: `${
    { regulars: 'Regulars', occasional: 'Occasional', once: 'One-time' }[segment.id]
  } · ${segment.customers}`,
}));
const OFFER_OPTIONS = OFFER_IDS.map(id => ({ value: id, label: OFFERS[id].label }));

export default function OwnerDemo() {
  const [hasKey, setHasKey] = useState(false);
  const [sampleId, setSampleId] = useState('nonna');
  const [upload, setUpload] = useState(null);
  const [run, setRun] = useState({
    status: 'empty',
    kind: 'example',
    result: null,
    key: 0,
  });
  const [fixes, setFixes] = useState({});
  const [published, setPublished] = useState(false);
  const [notice, setNotice] = useState('');
  const runToken = useRef(0);

  const sample = sampleById(sampleId);
  const busy = run.status === 'loading';
  const brand = upload ? UPLOAD_BRAND : sample.brand;
  const photo = upload
    ? { src: upload.dataUrl, width: upload.width, height: upload.height }
    : sample.image;

  // --- menu → ordering page -------------------------------------------------------------------------

  function show(kind, result) {
    setFixes({});
    setPublished(false);
    setRun(current => ({
      status: 'ready',
      kind,
      result,
      key: current.key + 1,
      fresh: true,
    }));
  }

  async function playExample(id) {
    const token = (runToken.current += 1);
    setNotice('');
    setRun(current => ({ ...current, status: 'loading', kind: 'example' }));
    await sleep(reducedMotion() ? 0 : 1500);
    if (token !== runToken.current) return;
    show('example', EXAMPLES[id]);
  }

  async function readLive() {
    const token = (runToken.current += 1);
    setNotice('');
    setRun(current => ({ ...current, status: 'loading', kind: 'live' }));
    try {
      const image = upload?.dataUrl || (await imageDataUrl(sample.image.src));
      const result = await postJson('/api/demo/owner/extract/', {
        image,
        sampleId: upload ? null : sampleId,
      });
      if (token !== runToken.current) return;
      show('live', result);
    } catch (error) {
      if (token !== runToken.current) return;
      setRun(current => ({ ...current, status: 'error', error: error.message }));
    }
  }

  function readMenu() {
    if (hasKey) return readLive();
    if (upload) {
      setNotice(`${PREVIEW_NOTE} Pick a sample menu to replay its recorded run.`);
      return undefined;
    }
    return playExample(sampleId);
  }

  function pick(id) {
    if (busy) return;
    setUpload(null);
    setSampleId(id);
    setNotice('');
    // a sample's recorded run plays at once; with a key, "Read this menu" runs it live
    const token = (runToken.current += 1);
    setRun(current => ({ ...current, status: 'loading', kind: 'example' }));
    sleep(reducedMotion() ? 0 : 1500).then(() => {
      if (token === runToken.current) show('example', EXAMPLES[id]);
    });
  }

  async function onUpload(file) {
    setNotice('');
    try {
      const image = await readUpload(file);
      runToken.current += 1;
      setUpload(image);
      setRun(current => ({
        status: 'empty',
        kind: 'live',
        result: null,
        key: current.key + 1,
      }));
      if (!hasKey) setNotice(PREVIEW_NOTE);
    } catch (error) {
      setNotice(error.message);
    }
  }

  const onFix = (itemId, fix) =>
    setFixes(current => ({ ...current, [itemId]: fix || undefined }));

  useEffect(() => {
    setHasKey(Boolean(getDemoKey()));
    playExample('nonna');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // the fresh-render animation runs once per result
  useEffect(() => {
    if (!run.fresh) return undefined;
    const timer = setTimeout(
      () => setRun(current => ({ ...current, fresh: false })),
      1600
    );
    return () => clearTimeout(timer);
  }, [run.fresh, run.key]);

  const result = run.status === 'ready' ? run.result : null;
  const phoneState =
    run.status === 'loading'
      ? 'loading'
      : result
      ? run.fresh
        ? 'fresh'
        : 'ready'
      : 'empty';
  const readMeta = result
    ? [
        ['Sections', result.stats.sections],
        ['Dishes', result.stats.items],
        ['Options', result.stats.options],
        ['Read time', seconds(result.ms)],
        ['Cost', usd(result.costUsd)],
      ]
    : [];

  // --- win-back ------------------------------------------------------------------------------------------

  const [segmentId, setSegmentId] = useState('regulars');
  const [drafts, setDrafts] = useState({}); // segment -> { kind, data }
  const [draftStatus, setDraftStatus] = useState('idle');
  const [draftError, setDraftError] = useState('');
  const [approval, setApproval] = useState({});
  const segment = AUDIENCE.segments.find(item => item.id === segmentId);
  const draft = drafts[segmentId];

  async function draftCampaign() {
    setDraftError('');
    setDraftStatus('running');
    setApproval(current => ({ ...current, [segmentId]: 'pending' }));
    try {
      if (!hasKey) {
        await sleep(reducedMotion() ? 0 : 1300);
        setDrafts(current => ({
          ...current,
          [segmentId]: { kind: 'example', data: CAMPAIGN.runs[segmentId] },
        }));
      } else {
        const data = await postJson('/api/demo/owner/campaign/', { segment: segmentId });
        setDrafts(current => ({ ...current, [segmentId]: { kind: 'live', data } }));
      }
      setDraftStatus('idle');
    } catch (error) {
      setDraftError(error.message);
      setDraftStatus('idle');
    }
  }

  const offerId = draft?.data.offerId;
  const sampleName = segment.sample?.name || 'Kira';
  const sampleFavourite = segment.sample?.favourite || segment.topItems[0]?.name;

  // --- evals -------------------------------------------------------------------------------------------------

  const failure = EVAL.cases.find(item => item.misses.length) || EVAL.cases[0];
  const [evalId, setEvalId] = useState(failure.id);
  const evalCase = EVAL.cases.find(item => item.id === evalId);
  const s = EVAL.summary;
  const checkCounts = useMemo(() => {
    const counts = {};
    for (const item of EVAL.cases)
      for (const flag of item.flags) counts[flag.code] = (counts[flag.code] || 0) + 1;
    return counts;
  }, []);

  return (
    <DemoLayout
      company="Owner"
      title="Menu photo to online ordering, in seconds"
      tagline="A restaurant owner snaps their paper menu. A vision model reads it into a typed menu, code checks every price, the owner taps to confirm the two or three things it was unsure of, and a mobile ordering page is live. Then the agent drafts the owner's first win-back campaign."
      accent="coral"
      nav={NAV}
      wide
      hero={
        <StatGrid columns={1} className={styles.heroStats}>
          <StatTile
            tone="accent"
            label="Wrong prices that went live"
            value="0"
            unit={`of ${s.items}`}
            note={`${s.menus} test menus, every wrong read caught`}
          />
          <StatTile
            label="Median read"
            value={(s.medianMs / 1000).toFixed(1)}
            unit="s"
            icon={<FiClock />}
          />
          <StatTile
            label="Cost per menu"
            value={`$${s.medianCostUsd.toFixed(4)}`}
            icon={<FiDollarSign />}
          />
        </StatGrid>
      }
    >
      <div className={styles.page}>
        <p className={styles.evidence} data-kit="evidence">
          <strong>Why this:</strong> restaurant owners reviewing Owner on Capterra and G2
          describe online-ordering setup that took too long and menus that needed fixing
          after launch. Here the menu step takes seconds, and the owner only checks what
          the reader was unsure of.
        </p>

        <PipelineStrip steps={FLOW} />

        <section id="build" className={styles.section} aria-labelledby="build-heading">
          <SectionHead
            variant="numbered"
            index={1}
            kicker="Menu photo → ordering page"
            titleId="build-heading"
            title="Snap the paper menu. Get a page customers can order from."
            lede="Four fictional sample restaurants, each photographed the way owners do it: at an angle, with glare, stains or handwriting. Pick one, or upload your own with the private link."
          />
          <MenuPicker
            samples={SAMPLES}
            value={sampleId}
            onPick={pick}
            upload={upload}
            onUpload={onUpload}
            disabled={busy}
          />
          <div className={styles.buildGrid}>
            <div className={styles.photoCol}>
              <div
                className={styles.photoFit}
                data-kit="photofit"
                style={{ '--ar': photo.width / photo.height, '--maxH': '560px' }}
              >
                <DocumentScan
                  className={styles.photo}
                  src={photo.src}
                  alt={
                    upload
                      ? 'Your uploaded menu photo'
                      : `Photo of the ${sample.name} paper menu (fictional)`
                  }
                  width={photo.width}
                  height={photo.height}
                  scanning={busy}
                  done={Boolean(result)}
                  href={upload ? undefined : photo.src}
                  caption={
                    upload
                      ? 'Your photo'
                      : `${sample.name} · fictional sample · ${sample.hard}`
                  }
                />
              </div>
              <div className={styles.runBox}>
                <Button onClick={readMenu} disabled={busy} data-kit="read">
                  {busy ? <Spinner /> : <FiPlay aria-hidden />}{' '}
                  {busy
                    ? 'Reading'
                    : hasKey
                    ? 'Read this menu live'
                    : 'Replay the example'}
                </Button>
                <span className={styles.runNote}>
                  {run.status === 'ready' && run.kind === 'live'
                    ? `Live: ${seconds(result.ms)}, ${usd(result.costUsd)}${
                        result.cached ? ' (same photo, cached)' : ''
                      }`
                    : hasKey
                    ? 'Live: about 3 s and a fifth of a cent'
                    : 'Preview: replays the recorded run'}
                </span>
              </div>
              {run.status === 'ready' && run.kind === 'example' && (
                <Pill className={styles.examplePill}>
                  Example run, recorded {RECORDED} · live read took {seconds(result.ms)}
                </Pill>
              )}
              {notice && (
                <Notice size="s" role="status">
                  {notice}
                </Notice>
              )}
              {run.status === 'error' && (
                <Notice kind="error" size="s" role="alert">
                  {run.error}
                </Notice>
              )}
            </div>
            <div className={styles.phoneCol}>
              <OrderPage
                menu={result?.menu}
                brand={brand}
                fixes={fixes}
                state={phoneState}
                runKey={run.key}
              />
            </div>
            <div className={styles.reviewCol}>
              <ReviewCard
                menu={result?.menu}
                fixes={fixes}
                onFix={onFix}
                status={run.status === 'ready' ? 'ready' : run.status}
                published={published}
                onPublish={() => setPublished(true)}
                meta={readMeta}
              />
            </div>
          </div>
        </section>

        <section
          id="winback"
          className={styles.section}
          aria-labelledby="winback-heading"
        >
          <SectionHead
            variant="numbered"
            index={2}
            kicker="The owner’s first win-back campaign"
            titleId="winback-heading"
            title="Find who stopped ordering. Bring them back with their usual."
            lede={`Nonna Rosa’s fictional order history: ${AUDIENCE.orders} online orders from ${AUDIENCE.customers} customers since May. Code finds who has not ordered in 45+ days and segments them; a fast decision model picks the offer for each segment; the LLM drafts the text and email with real dishes; code checks the draft. Nothing is sent.`}
          />
          <div className={styles.winGrid}>
            <Card className={styles.audience} data-kit="audience">
              <CardHead>
                <CardTitle>Who to win back</CardTitle>
              </CardHead>
              <Funnel
                steps={[
                  {
                    label: 'Online orders',
                    value: AUDIENCE.orders,
                    note: 'May 4 – Nov 29',
                  },
                  { label: 'Customers', value: AUDIENCE.customers },
                  { label: 'No order in 45+ days', value: AUDIENCE.lapsed },
                  { label: segment.label, value: segment.customers, note: segment.rule },
                ]}
                label="Win-back audience"
              />
              <SegmentedControl
                className={styles.segments}
                options={SEGMENT_OPTIONS}
                value={segmentId}
                onChange={setSegmentId}
                label="Segment"
              />
              <dl className={styles.segStats}>
                <div>
                  <dt>Average ticket</dt>
                  <dd>{money2(segment.avgTicket)}</dd>
                </div>
                <div>
                  <dt>Last order</dt>
                  <dd>{segment.avgDaysSince} days ago</dd>
                </div>
                <div>
                  <dt>Can text / email</dt>
                  <dd>
                    {segment.sms} / {segment.email}
                  </dd>
                </div>
                <div>
                  <dt>Monthly sales at stake</dt>
                  <dd>${segment.monthlyAtStake.toLocaleString('en-US')}</dd>
                </div>
              </dl>
              <p className={styles.topItems}>
                <span>They order most</span>
                {segment.topItems.map(item => (
                  <em key={item.name}>{item.name}</em>
                ))}
              </p>
            </Card>

            <Card className={styles.agentCard} data-kit="agent">
              <CardHead
                aside={
                  draft ? (
                    <Pill>
                      {draft.kind === 'example'
                        ? `Example run, recorded ${dayLabel(CAMPAIGN.recorded)}`
                        : 'Live run'}
                    </Pill>
                  ) : null
                }
              >
                <CardTitle>The agent’s plan</CardTitle>
              </CardHead>
              {!draft && draftStatus !== 'running' ? (
                <div className={styles.agentStart}>
                  <p>
                    {segment.customers} customers, about $
                    {segment.monthlyAtStake.toLocaleString('en-US')} a month they used to
                    spend. Let the agent pick the offer and write the messages.
                  </p>
                  <Button onClick={draftCampaign} data-kit="draft">
                    <FiTarget aria-hidden />{' '}
                    {hasKey
                      ? 'Draft this campaign live'
                      : 'Draft this campaign (example)'}
                  </Button>
                  {draftError && (
                    <Notice kind="error" size="s" role="alert">
                      {draftError}
                    </Notice>
                  )}
                </div>
              ) : (
                <>
                  <Timeline>
                    <TimelineStep
                      index={0}
                      status="done"
                      title="Audience from the order history"
                      detail={`${segment.customers} customers · code, no model`}
                    />
                    <TimelineStep
                      index={1}
                      status={draft ? 'done' : 'running'}
                      title="Pick the offer"
                      detail="A fast decision model, probabilities shown"
                      ms={draft?.data.decideMs}
                    />
                    <TimelineStep
                      index={2}
                      status={draft ? 'done' : 'pending'}
                      title="Draft the text and email"
                      detail={
                        draft
                          ? `The LLM, ${
                              draft.data.rounds === 2
                                ? 'second draft after a failed check'
                                : 'first draft passed'
                            }`
                          : 'The LLM'
                      }
                      ms={draft?.data.ms}
                    />
                    <TimelineStep
                      index={3}
                      status={draft ? 'done' : 'pending'}
                      title="Check it in code"
                      detail="Length, opt-out, offer, real dishes, prices"
                    />
                  </Timeline>
                  <div className={styles.offerBox} data-kit="offer">
                    <span className={styles.miniLabel}>Which offer brings them back</span>
                    <ProbabilityBars
                      options={OFFER_OPTIONS}
                      probabilities={draft?.data.offers[segmentId].probabilities || {}}
                      choice={offerId}
                      pending={!draft}
                    />
                  </div>
                  {draft && (
                    <CheckList
                      className={styles.checks}
                      items={draft.data.checks}
                      statusLabels={{ fixed: 'Fixed' }}
                      label="Checks on the draft"
                    />
                  )}
                </>
              )}
            </Card>

            <div className={styles.messages}>
              {draft ? (
                <>
                  <SmsBubble
                    name={sampleName}
                    text={personalise(draft.data.draft.sms, {
                      name: sampleName,
                      favourite: sampleFavourite,
                    })}
                  />
                  <ApprovalCard
                    data-kit="approval"
                    title={`Win-back: ${segment.label.toLowerCase()}`}
                    status={approval[segmentId] || 'pending'}
                    statusText={{
                      pending: 'Waiting for the owner',
                      approved: 'Scheduled (simulated): nothing was sent',
                      rejected: 'Discarded',
                    }}
                    meta={[
                      ['Send', 'Thu, Dec 3 · 4:00 pm, before dinner'],
                      ['To', `${segment.sms} texts (opted in) · ${segment.email} emails`],
                      [
                        'Offer',
                        `${OFFERS[offerId].label} · code ${draft.data.code} · ends ${EXPIRES}`,
                      ],
                    ]}
                    approveLabel="Schedule"
                    rejectLabel="Discard"
                    onApprove={() =>
                      setApproval(current => ({ ...current, [segmentId]: 'approved' }))
                    }
                    onReject={() =>
                      setApproval(current => ({ ...current, [segmentId]: 'rejected' }))
                    }
                  />
                  <p className={styles.simNote}>
                    Simulated: personalised for one sample customer; no text or email
                    leaves this page.
                  </p>
                  <EmailPreview
                    subject={personalise(draft.data.draft.emailSubject, {
                      name: sampleName,
                      favourite: sampleFavourite,
                    })}
                    preview={personalise(draft.data.draft.emailPreview, {
                      name: sampleName,
                      favourite: sampleFavourite,
                    })}
                    body={personalise(draft.data.draft.emailBody, {
                      name: sampleName,
                      favourite: sampleFavourite,
                    })}
                  />
                </>
              ) : (
                <div className={styles.messagesEmpty}>
                  {draftStatus === 'running' ? <Spinner /> : null}
                  <p>
                    {draftStatus === 'running'
                      ? 'Writing the text and the email…'
                      : 'The text and email preview appear here.'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        <section id="evals" className={styles.section} aria-labelledby="evals-heading">
          <SectionHead
            variant="numbered"
            index={3}
            kicker="How I know it works"
            titleId="evals-heading"
            title="15 menu photos, a gold price list for each"
            lede={`Precomputed eval, ${RECORDED}: each photo went through the same route as the page, and every dish and price was compared with the menu it was made from. A menu passes when every dish is found and no wrong price could go live unflagged.`}
          />
          <div data-kit="evalstats">
            <StatGrid className={styles.evalStats}>
              <StatTile
                tone="accent"
                label="Menus passed"
                value={`${s.passed}/${s.menus}`}
                icon={<FiCheckCircle />}
              />
              <StatTile
                label="Dishes found"
                value={`${s.found}/${s.items}`}
                note="item recall 100%"
              />
              <StatTile
                label="Prices exact"
                value={`${s.pricesRight}/${s.found}`}
                note={`${((s.pricesRight / s.found) * 100).toFixed(1)}% exact match`}
              />
              <StatTile
                label="Wrong prices that went live"
                value={s.silent}
                note={`${s.caught} wrong read, flagged`}
                icon={<FiShield />}
              />
              <StatTile
                label="Median read"
                value={(s.medianMs / 1000).toFixed(1)}
                unit="s"
              />
              <StatTile
                label="Cost per menu"
                value={`$${s.medianCostUsd.toFixed(4)}`}
                note={`$${s.totalCostUsd.toFixed(2)} for all 15`}
              />
            </StatGrid>
          </div>
          <div className={styles.evalGrid}>
            <EvalCases
              cases={EVAL.cases}
              imageFor={imageFor}
              active={evalId}
              onSelect={setEvalId}
            />
            <Card className={styles.caseCard} data-kit="case">
              <CardHead
                aside={
                  evalCase.misses.length ? (
                    <Pill tone="warn">The failure case</Pill>
                  ) : (
                    <Pill tone="ok">Pass</Pill>
                  )
                }
              >
                <CardTitle>{evalCase.restaurant}</CardTitle>
              </CardHead>
              <div
                className={styles.photoFit}
                data-kit="casephoto"
                style={{
                  '--ar': imageFor(evalCase.id).width / imageFor(evalCase.id).height,
                  '--maxH': '300px',
                }}
              >
                <DocumentScan
                  className={styles.casePhoto}
                  src={imageFor(evalCase.id).src}
                  alt={`Photo of the ${evalCase.restaurant} menu (fictional)`}
                  width={imageFor(evalCase.id).width}
                  height={imageFor(evalCase.id).height}
                  href={imageFor(evalCase.id).src}
                  done
                  caption={evalCase.hard}
                />
              </div>
              {evalCase.misses.map(miss => (
                <div key={miss.name} className={styles.miss} data-kit="miss">
                  <p>
                    <strong>{miss.name}</strong>: the menu says {money2(miss.gold)}; the
                    reader returned {miss.price == null ? 'no price' : money2(miss.price)}
                    .
                  </p>
                  <p>
                    {miss.flagged
                      ? `Caught: “${String(miss.flagText).replace(
                          /\.$/,
                          ''
                        )}”. The dish shows “Price to confirm” and cannot be ordered until the owner sets it.`
                      : 'Not caught: this price would have gone live.'}
                  </p>
                </div>
              ))}
              {evalCase.flags.filter(
                flag => !evalCase.misses.some(miss => miss.name === flag.item)
              ).length > 0 ? (
                <ul className={styles.caseFlags}>
                  {evalCase.flags
                    .filter(
                      flag => !evalCase.misses.some(miss => miss.name === flag.item)
                    )
                    .map(flag => (
                      <li key={`${flag.item}-${flag.code}`}>
                        <strong>{flag.item}</strong> <span>{flag.text}</span>
                      </li>
                    ))}
                </ul>
              ) : (
                <p className={styles.caseClean}>
                  {evalCase.misses.length
                    ? 'Nothing else flagged.'
                    : 'Every dish and price read exactly; nothing flagged.'}
                </p>
              )}
            </Card>
          </div>
          <p className={styles.evalFoot}>
            Checks that fired across the 15 menus: unsure reads {checkCounts.unsure || 0},
            market prices {checkCounts.market || 0}, out-of-line prices{' '}
            {checkCounts.outlier || 0}. {s.falseFlags} flags were on prices that were in
            fact right: the cost of caution is {s.falseFlags} extra taps across {s.items}{' '}
            dishes. Sizes and add-ons found: {s.optionHits}/{s.options}. The menus and
            photos were composed for this demo; real menus would need their own gold set.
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
    title: 'The model reads; code decides what a price is',
    text: 'The vision model returns text shaped by a schema. Code turns "$14.50", "14½" and "MP" into numbers or a market-price flag, pulls add-ons like "add burrata +5" out of descriptions, and refuses anything it cannot parse.',
  },
  {
    title: 'Ask the owner only about what is uncertain',
    text: 'The reader marks fields it could not see clearly, and code flags prices out of line with their section. Flagged dishes cannot be ordered until confirmed, so a misread price never reaches a customer; everything else is live at once.',
  },
  {
    title: 'An agent that proposes, an owner who approves',
    text: 'The win-back audience is computed, not guessed. A decision model picks each segment’s offer with its probabilities shown; the LLM drafts; code checks length, opt-out, the offer and that every dish is real. The send waits for the owner.',
  },
  {
    title: 'Measured, cheap, cached',
    text: 'About a fifth of a cent and two seconds a menu. The same photo is read once. The eval runs the real route over 15 photos with gold lists, so a prompt or model change shows up as a number before it ships.',
  },
];
