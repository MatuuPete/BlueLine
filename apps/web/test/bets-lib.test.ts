import { describe, expect, it } from 'vitest';
import {
  activePreset,
  filterToQuery,
  formatDay,
  parseBetTitle,
  joinBetTitle,
  formatMonth,
  parseBetFilter,
  presetRange,
  todayLocal,
} from '../lib/bets';

describe('bet UI helpers', () => {
  it('uses the local calendar date', () => {
    expect(todayLocal(new Date(2026, 10, 5, 23, 59))).toBe('2026-11-05');
    expect(todayLocal(new Date(2026, 0, 1, 0, 0))).toBe('2026-01-01');
  });

  it('builds preset ranges ending today', () => {
    expect(presetRange('7d', '2026-11-19')).toEqual({ from: '2026-11-13', to: '2026-11-19' });
    expect(presetRange('today', '2026-11-19')).toEqual({ from: '2026-11-19', to: '2026-11-19' });
    expect(presetRange('yesterday', '2026-11-19')).toEqual({
      from: '2026-11-18',
      to: '2026-11-18',
    });
    expect(presetRange('yesterday', '2026-12-01')).toEqual({
      from: '2026-11-30',
      to: '2026-11-30',
    });
    expect(presetRange('30d', '2026-11-19')).toEqual({ from: '2026-10-21', to: '2026-11-19' });
    expect(presetRange('all', '2026-11-19')).toEqual({});
  });

  it('recognises the active preset', () => {
    const t = '2026-11-19';
    expect(activePreset({}, t)).toBe('all');
    expect(activePreset(presetRange('today', t), t)).toBe('today');
    expect(activePreset(presetRange('7d', t), t)).toBe('7d');
    expect(activePreset(presetRange('yesterday', t), t)).toBe('yesterday');
    expect(activePreset(presetRange('30d', t), t)).toBe('30d');
    expect(activePreset({ from: '2026-11-02', to: t }, t)).toBeNull();
  });

  it('round-trips the filter through the URL, dropping invalid values', () => {
    expect(filterToQuery({})).toBe('');
    expect(filterToQuery({ from: '2026-11-01', result: 'win', currency: 'PHP' })).toBe(
      '?from=2026-11-01&result=win&currency=PHP',
    );
    expect(parseBetFilter({ from: '2026-11-01', result: ['loss', 'win'], book: 'Stake' })).toEqual({
      from: '2026-11-01',
      result: 'loss',
      book: 'Stake',
    });
    expect(parseBetFilter({ from: 'garbage', result: 'win', extra: 'x' })).toEqual({
      result: 'win',
    });
  });

  it('formats days and months', () => {
    expect(formatDay('2026-11-18')).toBe('Nov 18, 2026');
    expect(formatMonth('2026-11')).toBe('Nov 2026');
    expect(formatDay('nope')).toBe('nope');
  });
});

describe('formatDay with a current year', () => {
  it('drops the year only when it matches', () => {
    expect(formatDay('2026-11-19', '2026')).toBe('Nov 19');
    expect(formatDay('2025-12-31', '2026')).toBe('Dec 31, 2025');
  });
});

describe('parseBetTitle', () => {
  it('splits imported SGM descriptions into legs', () => {
    expect(parseBetTitle('4-leg SGM: A Over 1.5 · ✓ B Under 2 · C · D', 'parlay', 4)).toEqual({
      title: '4-leg SGM',
      legs: ['A Over 1.5', '✓ B Under 2', 'C', 'D'],
    });
  });
  it('falls back to " · " for other parlays and leaves singles alone', () => {
    expect(parseBetTitle('X · Y', 'parlay', 2)).toEqual({
      title: '2-leg parlay',
      legs: ['X', 'Y'],
    });
    expect(parseBetTitle('Over 61.5 · 3rd Quarter Total', 'single', 1)).toEqual({
      title: 'Over 61.5 · 3rd Quarter Total',
      legs: [],
    });
  });
  it('round-trips form legs, keeping " · " inside a leg', () => {
    const d = joinBetTitle('2 Leg Same Game Multi', [
      'Zion Williamson Over 20.5 Points',
      'Under 63.5 · 1st Quarter - Total',
    ]);
    expect(d).toBe(
      '2 Leg Same Game Multi: Zion Williamson Over 20.5 Points | Under 63.5 · 1st Quarter - Total',
    );
    expect(parseBetTitle(d, 'parlay', 2)).toEqual({
      title: '2 Leg Same Game Multi',
      legs: ['Zion Williamson Over 20.5 Points', 'Under 63.5 · 1st Quarter - Total'],
    });
  });
  it('saves just the title when no leg is filled in, and drops blank legs', () => {
    expect(joinBetTitle('2 Leg Multi', ['', '  '])).toBe('2 Leg Multi');
    expect(joinBetTitle('3 Leg Multi', ['A', '', 'B|C'])).toBe('3 Leg Multi: A | B/C');
    expect(parseBetTitle('2 Leg Multi', 'parlay', 2)).toEqual({ title: '2 Leg Multi', legs: [] });
  });
});
