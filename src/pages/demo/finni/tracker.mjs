// The tracker: utilization in code, not by the LLM. A sample practice's scheduled sessions (weekly
// patterns per client, a few past sessions cancelled) are measured against each authorization: units
// used vs approved per CPT, burn rate, days left, and the flags a practice owner acts on: expiring soon,
// on pace to under-use, scheduled past the approved units (unbillable) or over a weekly limit, sessions
// on a code with nothing approved. All dates are the sample practice's "today" (TODAY).
import { TODAY } from './letters.mjs';
import { CPT_LABELS, daysBetween } from './logic.mjs';

const DAY = 86_400_000;
const toMs = iso => Date.parse(`${iso}T12:00:00Z`);
const toIso = ms => new Date(ms).toISOString().slice(0, 10);
export const addDays = (iso, days) => toIso(toMs(iso) + days * DAY);
const weekday = iso => new Date(toMs(iso)).getUTCDay(); // 0 Sun .. 6 Sat
const mondayOf = iso => addDays(iso, -((weekday(iso) + 6) % 7));
export const shortDate = iso =>
  new Date(toMs(iso)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
export const longDate = iso =>
  !iso ? 'not set' : new Date(toMs(iso)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** Authorizations already on the board (entered earlier, confirmed). Fictional. */
export const SEEDED = [
  {
    id: 'patterson',
    seeded: true,
    record: {
      clientName: 'Noah Patterson',
      memberId: 'BCH-5530-11846',
      payer: 'Bluecrest Health Plan',
      authNumber: 'UM26-0391120',
      startDate: '2026-06-19',
      endDate: '2026-12-18',
      units: { 97153: 2080, 97155: 208, 97156: 104 },
      weekly: { 97153: 80 },
    },
  },
  {
    id: 'delgado',
    seeded: true,
    record: {
      clientName: 'Mia Delgado',
      memberId: '533901274',
      payer: 'Lone Star Community Care',
      authNumber: 'LSC-PA-2026-109877',
      startDate: '2026-07-01',
      endDate: '2026-12-31',
      units: { 97153: 2600, 97155: 260, 97156: 104 },
      weekly: { 97153: 100 },
    },
  },
  {
    id: 'brennan',
    seeded: true,
    record: {
      clientName: 'Leo Brennan',
      memberId: 'MM0090417733',
      payer: 'Meridian Mutual',
      authNumber: 'A2610-46011',
      startDate: '2026-10-12',
      endDate: '2027-04-11',
      units: { 97153: 1560, 97155: 156, 97156: 52 },
      weekly: { 97153: 60 },
    },
  },
];

/**
 * Weekly session patterns per client (the practice's schedule). days: 1 Mon .. 5 Fri; every: 2 = every
 * other week; once: a single block in the first week (an assessment).
 */
const PATTERNS = {
  patterson: [
    { cpt: '97153', days: [1, 2, 3, 4, 5], hours: 4 },
    { cpt: '97155', days: [3], hours: 2 },
    { cpt: '97156', days: [5], hours: 1 },
  ],
  delgado: [
    { cpt: '97153', days: [1, 2, 3, 4, 5], hours: 5 },
    { cpt: '97155', days: [2], hours: 2 },
    { cpt: '97156', days: [4], hours: 1, every: 2 },
  ],
  brennan: [
    { cpt: '97153', days: [1, 2, 3, 4, 5], hours: 3 },
    { cpt: '97155', days: [1], hours: 1.5 },
    { cpt: '97156', days: [3], hours: 1, every: 2 },
  ],
  ellis: [
    { cpt: '97153', days: [1, 2, 3, 4, 5], hours: 4.5 },
    { cpt: '97155', days: [2], hours: 2 },
    { cpt: '97156', days: [4], hours: 1 },
  ],
  navarro: [
    { cpt: '97153', days: [1, 2, 3, 4, 5], hours: 4 },
    { cpt: '97155', days: [2], hours: 2 },
    { cpt: '97156', days: [1], hours: 1, every: 2 },
  ],
  whitaker: [
    { cpt: '97151', days: [2, 3], hours: 4, once: true },
    { cpt: '97153', days: [1, 2, 3, 4], hours: 3.75 },
    { cpt: '97155', days: [5], hours: 1.5 },
    { cpt: '97156', days: [5], hours: 2, every: 4 },
  ],
};

/** Matches an extracted record to a client's schedule (by member ID digits, then by name). */
const ID_INDEX = {
  '774209153': 'ellis',
  '512209441': 'navarro',
  '441022870': 'whitaker',
};
export function scheduleIdFor(record, fallback) {
  const digits = String(record?.memberId || '').replace(/\D/g, '');
  for (const [key, id] of Object.entries(ID_INDEX)) if (digits.includes(key)) return id;
  const name = String(record?.clientName || '').toLowerCase();
  const byName = { 'jordan ellis': 'ellis', 'riley navarro': 'navarro', 'sam whitaker': 'whitaker' }[name];
  return byName || (PATTERNS[fallback] ? fallback : null);
}

// deterministic "random": a few past sessions were cancelled (sick days, holidays)
const hashUnit = text => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) / 1000;
};
const HOLIDAYS = new Set(['2026-07-03', '2026-09-07', '2026-11-26', '2026-11-27', '2026-12-25', '2027-01-01', '2027-01-18', '2027-02-15']);

/** All sessions for one client between two dates: { date, cpt, units, status: delivered | cancelled | scheduled }. */
export function sessionsFor(scheduleId, from, to) {
  const pattern = PATTERNS[scheduleId];
  if (!pattern) return [];
  const sessions = [];
  // week 0 is the first full week the authorization covers (a Sunday start counts from the Monday after)
  const firstMonday = [0, 6].includes(weekday(from)) ? mondayOf(addDays(from, 2)) : mondayOf(from);
  for (let day = from; day <= to; day = addDays(day, 1)) {
    const dow = weekday(day);
    const week = Math.floor(daysBetween(firstMonday, day) / 7);
    for (const slot of pattern) {
      if (!slot.days.includes(dow)) continue;
      if (slot.once && week > 0) continue;
      if (slot.every && week % slot.every !== 0) continue;
      const units = Math.round(slot.hours * 4);
      const past = day < TODAY;
      const cancelled = HOLIDAYS.has(day) || (past && hashUnit(`${scheduleId}${slot.cpt}${day}`) < 0.07);
      sessions.push({ date: day, cpt: slot.cpt, units, status: cancelled ? 'cancelled' : past ? 'delivered' : 'scheduled' });
    }
  }
  return sessions;
}

const fmtUnits = units => `${units.toLocaleString('en-US')} ${units === 1 ? 'unit' : 'units'}`;
const hoursOf = units => `${Number((units / 4).toFixed(1))} h`;

/**
 * Utilization for one authorization. record: the typed record (from a letter or seeded); unconfirmed:
 * field keys a person has not confirmed yet (shown on the card, the numbers still use the read value).
 */
export function utilization(record, scheduleId) {
  const { startDate: start, endDate: end } = record;
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  if (!iso.test(start || '') || !iso.test(end || '')) {
    return {
      daysLeft: null,
      totalDays: 0,
      elapsedDays: 0,
      pctTime: 0,
      lines: [],
      flags: [{ code: 'dates', tone: 'warn', text: 'Dates not confirmed yet: confirm them on the letter to start tracking units' }],
      tone: 'warn',
      sessions: 0,
    };
  }
  const sessions = scheduleId ? sessionsFor(scheduleId, start, end).filter(s => s.status !== 'cancelled') : [];
  const daysLeft = daysBetween(TODAY, end);
  const totalDays = daysBetween(start, end) + 1;
  const elapsedDays = Math.max(0, Math.min(totalDays, daysBetween(start, TODAY)));
  const cpts = [...new Set([...Object.keys(record.units || {}), ...sessions.map(s => s.cpt)])].sort();
  const lastMonthFrom = addDays(TODAY, -28);

  const lines = cpts.map(cpt => {
    const approved = record.units?.[cpt] ?? 0;
    const cap = record.weekly?.[cpt] ?? null;
    const mine = sessions.filter(s => s.cpt === cpt);
    const used = mine.filter(s => s.status === 'delivered').reduce((sum, s) => sum + s.units, 0);
    const scheduled = mine.filter(s => s.status === 'scheduled').reduce((sum, s) => sum + s.units, 0);
    const projected = used + scheduled;
    const burn = mine.filter(s => s.status === 'delivered' && s.date >= lastMonthFrom).reduce((sum, s) => sum + s.units, 0) / 4;
    let running = 0;
    let overDate = null;
    for (const s of mine) {
      running += s.units;
      if (!overDate && approved > 0 && running > approved) overDate = s.date;
    }
    const weeks = {};
    for (const s of mine.filter(s => s.status === 'scheduled')) {
      const monday = mondayOf(s.date);
      weeks[monday] = (weeks[monday] || 0) + s.units;
    }
    const overWeek = cap ? Object.entries(weeks).find(([, units]) => units > cap) : null;
    const flags = [];
    if (approved === 0 && projected > 0) {
      flags.push({
        code: 'none',
        tone: 'bad',
        text: `${cpt}: ${fmtUnits(used)} delivered and ${fmtUnits(scheduled)} scheduled with 0 approved: unbillable until the payer decides`,
      });
    } else if (overDate) {
      flags.push({
        code: 'over',
        tone: 'bad',
        text: `${cpt}: scheduled sessions exceed approved units on ${shortDate(overDate)} (${fmtUnits(projected - approved)} unbillable)`,
      });
    }
    if (overWeek) {
      flags.push({
        code: 'weekly',
        tone: 'warn',
        text: `${cpt}: ${overWeek[1]} units scheduled the week of ${shortDate(overWeek[0])}, over the ${cap}/week limit`,
      });
    }
    const under = approved - projected;
    if (approved > 0 && under >= 8 && projected < approved * 0.85) {
      flags.push({ code: 'under', tone: 'warn', text: `${cpt}: on pace to under-use ${fmtUnits(under)} (${hoursOf(under)})` });
    }
    return {
      cpt,
      label: CPT_LABELS[cpt] || cpt,
      approved,
      cap,
      used,
      scheduled,
      projected,
      remaining: approved - used,
      burn: Math.round(burn * 10) / 10,
      pctUsed: approved ? used / approved : 0,
      overDate,
      flags,
    };
  });

  const flags = [];
  if (daysLeft < 0) flags.push({ code: 'expired', tone: 'bad', text: `Expired ${shortDate(end)}` });
  else if (daysLeft <= 30)
    flags.push({ code: 'expiring', tone: daysLeft <= 21 ? 'bad' : 'warn', text: `Expires in ${daysLeft} days (${shortDate(end)}): start the re-authorization` });
  flags.push(...lines.flatMap(line => line.flags));
  if (!sessions.length) flags.push({ code: 'nosessions', tone: 'neutral', text: 'No sessions scheduled for this client yet' });

  const rank = { bad: 0, warn: 1, neutral: 2 };
  flags.sort((a, b) => rank[a.tone] - rank[b.tone]);
  return {
    daysLeft,
    totalDays,
    elapsedDays,
    pctTime: totalDays ? elapsedDays / totalDays : 0,
    lines,
    flags,
    tone: flags.some(f => f.tone === 'bad') ? 'bad' : flags.some(f => f.tone === 'warn') ? 'warn' : 'ok',
    sessions: sessions.length,
  };
}

/** Sort for the board: most urgent first (bad flags, then fewest days left). */
export function byUrgency(a, b) {
  const rank = { bad: 0, warn: 1, ok: 2 };
  return rank[a.util.tone] - rank[b.util.tone] || (a.util.daysLeft ?? 999) - (b.util.daysLeft ?? 999);
}
