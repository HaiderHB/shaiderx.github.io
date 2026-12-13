// Folds the streamed events of a close or question run into one state object (the page and the eval
// script use the same reducer, so what the eval scores is what the page shows), plus the selectors that
// read the evidence for each variance out of the trace.

export const EMPTY_RUN = { status: 'idle', kind: 'example', steps: [], drafts: [], answer: null, done: null, error: '' };

export function applyEvent(run, event) {
  switch (event.t) {
    case 'start':
      return { ...run, kind: event.cached ? 'cached' : run.kind, recorded: event.recorded || run.recorded };
    case 'step':
      return { ...run, steps: [...run.steps, { ...event.step }] };
    case 'stepDone':
      return { ...run, steps: run.steps.map(step => (step.id === event.id ? { ...step, ...event, t: undefined, at: undefined } : step)) };
    case 'draft':
      return { ...run, drafts: [...run.drafts, event.draft] };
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

export const foldEvents = (events, start = { ...EMPTY_RUN, status: 'running' }) => events.reduce(applyEvent, start);

export const stepNamed = (run, name, cell) => run.steps.find(step => step.name === name && (cell === undefined || step.cell === cell));

/** The variance list the close ranked (from the get_variances step). */
export function variancesOf(run) {
  const step = stepNamed(run, 'get_variances');
  return step?.data ? { material: step.data.material, watch: step.data.over_one_threshold_only, below: step.data.below_both, threshold: step.data.threshold } : null;
}

/** The final draft for a cell (the redraft when the first one was held). */
export const finalDraft = (run, cell) => run.drafts.filter(d => d.forCell === cell && !d.superseded).at(-1) || null;
export const heldDraft = (run, cell) => run.drafts.find(d => d.forCell === cell && d.superseded) || null;

/** Evidence the close gathered for one material variance. */
export function evidenceFor(run, cell) {
  const drill = stepNamed(run, 'drill_down', cell);
  const gl = stepNamed(run, 'get_gl_detail', cell);
  const docs = stepNamed(run, 'search_docs', cell);
  return { drill: drill?.data || null, gl: gl?.data || null, docs: docs?.data || null, docsStep: docs || null };
}

/** Every passage the run flagged as instruction-like. */
export function flaggedPassages(run) {
  const out = [];
  for (const step of run.steps) for (const passage of step.data?.passages || []) if (passage.flagged && !out.some(p => p.id === passage.id)) out.push({ ...passage, step: step.id });
  return out;
}
