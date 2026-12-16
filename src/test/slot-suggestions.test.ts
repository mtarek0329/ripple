import { describe, expect, it } from 'vitest';
import type { Meeting, TimetableSection } from '../api/types';
import { evaluateSlots } from '../lib/slotSuggestions';
import { applyMoves, buildGrid, slotKey } from '../lib/timetable';

const mt = (id: string, day: number, start: string, end: string, room: string, inst: string): Meeting => ({ id, dayOfWeek: day, startTime: start, endTime: end, roomId: room, instructorId: inst });
const sec = (id: string, course: string, dept: string, inst: string, room: string, meetings: Meeting[]): TimetableSection => ({
  id, sectionCode: 'L1', courseCode: course, courseName: course, departmentId: dept, departmentName: dept,
  instructorName: inst, roomName: room, meetings, conflictCount: 0,
});

// Hassan is double-booked Mon 10:00–11:30; he also teaches Wed 14:00. Room r1 is used Tue 9:00.
const A = sec('a', 'CS201', 'cs', 'Hassan', 'r1', [mt('a1', 1, '10:00', '11:30', 'r1', 'h')]);
const B = sec('b', 'MATH210', 'math', 'Hassan', 'r2', [mt('b1', 1, '10:00', '11:30', 'r2', 'h')]);
const C = sec('c', 'CS301', 'cs', 'Hassan', 'r3', [mt('c1', 3, '14:00', '15:30', 'r3', 'h')]);
const D = sec('d', 'CS202', 'cs', 'Rod', 'r1', [mt('d1', 2, '09:00', '10:30', 'r1', 'r')]);
const E = sec('e', 'CS250', 'cs', 'Kim', 'r9', [mt('e1', 2, '14:00', '15:30', 'r9', 'k')]);
const ALL = [A, B, C, D, E];

const find = (list: ReturnType<typeof evaluateSlots>, day: number, hour: number) => list.find((s) => s.day === day && s.startHour === hour);

describe('evaluateSlots', () => {
  const list = evaluateSlots(ALL, 'a1');

  it('never offers the meeting’s current slot', () => {
    expect(find(list, 1, 10)).toBeUndefined();
  });

  it('blocks slots where the instructor is already teaching', () => {
    const s = find(list, 3, 14)!;
    expect(s.tier).toBe('blocked');
    expect(s.notes[0]!.text).toMatch(/Hassan is teaching CS301/);
    expect(s.rank).toBeUndefined();
  });

  it('blocks slots where the room is already booked', () => {
    const s = find(list, 2, 9)!; // r1 is used by CS202
    expect(s.tier).toBe('blocked');
    expect(s.notes.some((n) => n.text.includes('booked by CS202'))).toBe(true);
  });

  it('also blocks a slot that only partly overlaps a busy meeting', () => {
    expect(find(list, 3, 15)!.tier).toBe('blocked'); // 15:00–16:30 overlaps Wed 14:00–15:30
  });

  it('does not offer starts that would run past 18:00', () => {
    expect(find(list, 2, 17)).toBeUndefined(); // 17:00–18:30
    expect(find(list, 2, 16)).toBeDefined(); // 16:00–17:30
  });

  it('ranks usable slots best-first with 1-based ranks, blocked last', () => {
    const usable = list.filter((s) => s.tier !== 'blocked');
    expect(usable.map((s) => s.rank)).toEqual(usable.map((_, i) => i + 1));
    for (let i = 1; i < usable.length; i++) expect(usable[i - 1]!.score).toBeGreaterThanOrEqual(usable[i]!.score);
    expect(list.slice(usable.length).every((s) => s.tier === 'blocked')).toBe(true);
  });

  it('penalises overlapping same-department sections more than a free slot', () => {
    const clashing = find(list, 2, 14)!; // overlaps CS250 (same dept)
    const free = find(list, 4, 14)!;
    expect(clashing.score).toBeLessThan(free.score);
    expect(clashing.notes.some((n) => n.tone === 'warn' && /Overlaps 1/.test(n.text))).toBe(true);
  });

  it('prefers staying on the same day over moving to another day (all else equal)', () => {
    expect(find(list, 1, 13)!.score).toBeGreaterThan(find(list, 4, 13)!.score);
  });

  it('penalises lunch overlap', () => {
    expect(find(list, 4, 12)!.notes.some((n) => /lunch/i.test(n.text))).toBe(true);
    expect(find(list, 4, 12)!.score).toBeLessThan(find(list, 4, 14)!.score);
  });

  it('returns nothing for an unknown meeting', () => {
    expect(evaluateSlots(ALL, 'nope')).toEqual([]);
  });
});

describe('staged moves', () => {
  const move = { sectionId: 'b', meetingId: 'b1', from: { day: 1, startTime: '10:00', endTime: '11:30' }, to: { day: 4, startTime: '14:00', endTime: '15:30' } };

  it('applyMoves relocates the meeting without mutating the source', () => {
    const next = applyMoves(ALL, [move]);
    expect(next.find((s) => s.id === 'b')!.meetings[0]).toMatchObject({ dayOfWeek: 4, startTime: '14:00', endTime: '15:30' });
    expect(B.meetings[0]!.dayOfWeek).toBe(1);
  });

  it('the latest move per meeting wins', () => {
    const next = applyMoves(ALL, [move, { ...move, from: move.to, to: { day: 5, startTime: '09:00', endTime: '10:30' } }]);
    expect(next.find((s) => s.id === 'b')!.meetings[0]!.dayOfWeek).toBe(5);
  });

  it('moving one side of a double-booking clears the clash on both', () => {
    const clash = (secs: TimetableSection[]) => (buildGrid(secs, new Set()).get(slotKey(1, 10)) ?? []).filter((e) => e.clash).length;
    expect(clash(ALL)).toBe(2);
    expect(clash(applyMoves(ALL, [move]))).toBe(0);
  });

  it('flags moved meetings as proposed', () => {
    const grid = buildGrid(applyMoves(ALL, [move]), new Set(['b1']));
    expect(grid.get(slotKey(4, 14))!.find((e) => e.meeting.id === 'b1')!.proposed).toBe(true);
  });
});
