// Bet tracker UI helpers: date presets, filter <-> URL, labels. Pure and browser-safe.
import { BetFilterSchema, type BetFilter, type BetResult } from '@blueline/contracts';
import { addDaysYmd } from './time';

export const RESULT_LABEL: Record<BetResult, string> = {
  pending: 'Pending',
  win: 'Win',
  loss: 'Loss',
  push: 'Push',
  void: 'Void',
  cashout: 'Cash-out',
};

/** The browser's local calendar date, YYYY-MM-DD (the owner bets from the Philippines, not ET). */
export function todayLocal(now: Date = new Date()): string {
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${m}-${d}`;
}

export type RangePreset = 'today' | 'yesterday' | '7d' | '30d' | 'all';

export const PRESET_LABEL: Record<RangePreset, string> = {
  today: 'Today',
  yesterday: 'Yesterday',
  '7d': '7 days',
  '30d': '30 days',
  all: 'All time',
};

/** from/to for a preset: Yesterday is that one day; the rest end today (inclusive). */
export function presetRange(preset: RangePreset, today: string): { from?: string; to?: string } {
  switch (preset) {
    case 'today':
      return { from: today, to: today };
    case 'yesterday': {
      const y = addDaysYmd(today, -1);
      return { from: y, to: y };
    }
    case '7d':
      return { from: addDaysYmd(today, -6), to: today };
    case '30d':
      return { from: addDaysYmd(today, -29), to: today };
    case 'all':
      return {};
  }
}

/** Which preset the filter's range equals, or null for a custom range. */
export function activePreset(f: Pick<BetFilter, 'from' | 'to'>, today: string): RangePreset | null {
  for (const p of ['all', 'today', 'yesterday', '7d', '30d'] as const) {
    const r = presetRange(p, today);
    if (r.from === f.from && r.to === f.to) return p;
  }
  return null;
}

/** "?from=…&book=…" (empty string when nothing is set). Keys are stable-ordered. */
export function filterToQuery(f: BetFilter): string {
  const p = new URLSearchParams();
  for (const k of ['from', 'to', 'book', 'result', 'currency'] as const) {
    const v = f[k];
    if (v) p.set(k, v);
  }
  const s = p.toString();
  return s ? `?${s}` : '';
}

/** Parse page searchParams; anything invalid is dropped rather than failing the page. */
export function parseBetFilter(sp: Record<string, string | string[] | undefined>): BetFilter {
  const raw: Record<string, string> = {};
  for (const k of ['from', 'to', 'book', 'result', 'currency'] as const) {
    const v = Array.isArray(sp[k]) ? sp[k][0] : sp[k];
    if (typeof v === 'string' && v !== '') raw[k] = v;
  }
  const whole = BetFilterSchema.safeParse(raw);
  if (whole.success) return whole.data;
  const ok: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    const one = BetFilterSchema.safeParse({ [k]: v });
    if (one.success) ok[k] = v;
  }
  return BetFilterSchema.parse(ok);
}

/** "Nov 18, 2026" for a YYYY-MM-DD date; with `currentYear`, that year is left off ("Nov 18"). */
export function formatDay(ymd: string, currentYear?: string): string {
  const d = new Date(`${ymd}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return ymd;
  const sameYear = currentYear !== undefined && ymd.startsWith(`${currentYear}-`);
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(d);
}

export interface BetTitle {
  /** Headline: "4-leg SGM", or the whole description for a single bet. */
  title: string;
  /** One entry per leg; empty when the bet is not a multi-leg description. */
  legs: string[];
}

/** Joins legs saved from the bet form. " · " can appear inside a leg ("Under 63.5 · 1st Quarter"). */
export const LEG_SEP = ' | ';

function splitLegs(body: string): string[] {
  return body
    .split(body.includes(LEG_SEP) ? LEG_SEP : ' · ')
    .map((l) => l.trim())
    .filter(Boolean);
}

/**
 * Splits a parlay description into a headline and legs. The form saves "Title: Leg A | Leg B";
 * imported slips read "4-leg SGM: Leg A · Leg B · …"; other parlays only split on " · ".
 * Singles are untouched unless they carry an "N-leg …:" headline.
 */
export function parseBetTitle(description: string, betType: string, legCount: number): BetTitle {
  const headed = /^([^:]+):\s*(.+)$/.exec(description);
  if (headed) {
    const head = headed[1]!.trim();
    const legs = splitLegs(headed[2]!);
    if (betType === 'parlay' && legs.length > 0) return { title: head, legs };
    if (/^\d+-leg/i.test(head) && legs.length > 1) return { title: head, legs };
  }
  if (betType === 'parlay') {
    const legs = description
      .split(' · ')
      .map((l) => l.trim())
      .filter(Boolean);
    if (legs.length > 1)
      return { title: `${legCount > 1 ? legCount : legs.length}-leg parlay`, legs };
  }
  return { title: description, legs: [] };
}

/** The form's parlay title and legs as one description ("Title: Leg A | Leg B"); blank legs dropped. */
export function joinBetTitle(title: string, legs: string[]): string {
  const clean = legs.map((l) => l.replace(/\|/g, '/').trim()).filter(Boolean);
  const head = title.trim() || `${legs.length}-leg parlay`;
  return clean.length > 0 ? `${head}: ${clean.join(LEG_SEP)}` : title.trim();
}

/** "2026-11" gives "Nov 2026". */
export function formatMonth(ym: string): string {
  const d = new Date(`${ym}-01T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return ym;
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

/** The known filter params of a request URL; unknown params are ignored, not rejected. */
export function filterParams(url: string): Record<string, string> {
  const sp = new URL(url).searchParams;
  const out: Record<string, string> = {};
  for (const k of ['from', 'to', 'book', 'result', 'currency'] as const) {
    const v = sp.get(k);
    if (v !== null) out[k] = v;
  }
  return out;
}
