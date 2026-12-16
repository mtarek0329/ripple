// Client-side slot ranking for the timetable board's drag-and-drop.
// A heuristic over the loaded timetable — NOT the blast-radius engine. When the backend
// exposes a suggestions endpoint, swap `evaluateSlots` for an API call with the same result shape.

import type { TimetableSection } from '../api/types';
import { DAY_END_MIN, HOURS, meetingsOverlap, toMin, toTime, type Slot } from './timetable';

export type Tier = 'best' | 'good' | 'poor' | 'blocked';

export interface Note {
  tone: 'ok' | 'warn' | 'block';
  text: string;
}

export interface SlotSuggestion extends Slot {
  /** Hour row the meeting would start in (the drop target). */
  startHour: number;
  /** 0–100; 0 for blocked slots. */
  score: number;
  tier: Tier;
  /** 1 = best. Undefined for blocked slots. */
  rank?: number;
  notes: Note[];
}

const BEST = 85;
const GOOD = 70;
const SAME_DEPT_OVERLAP = 18; // likely shared cohort
const OTHER_DEPT_OVERLAP = 6; // electives / cross-listed
const LUNCH = 8;
const EDGE_OF_DAY = 6;
const OTHER_DAY = 4;

/**
 * Score every whole-hour start for a meeting (same duration, same instructor and room).
 * Hard rule: the instructor and room must be free. Soft rules lower the score for overlapping
 * sections, lunch, very early/late times, and distance from the original slot.
 */
export function evaluateSlots(sections: TimetableSection[], meetingId: string): SlotSuggestion[] {
  const owner = sections.find((s) => s.meetings.some((m) => m.id === meetingId));
  const meeting = owner?.meetings.find((m) => m.id === meetingId);
  if (!owner || !meeting) return [];

  const duration = toMin(meeting.endTime) - toMin(meeting.startTime);
  const origStart = toMin(meeting.startTime);
  const others = sections.flatMap((section) => section.meetings.filter((m) => m.id !== meetingId).map((m) => ({ section, meeting: m })));

  const out: SlotSuggestion[] = [];
  for (let day = 1; day <= 5; day++) {
    for (const hour of HOURS) {
      const start = hour * 60;
      const end = start + duration;
      if (end > DAY_END_MIN) continue;
      if (day === meeting.dayOfWeek && start === origStart) continue; // where it already is

      const candidate = { dayOfWeek: day, startTime: toTime(start), endTime: toTime(end) };
      const overlapping = others.filter((o) => meetingsOverlap(candidate, o.meeting));
      const base: Slot = { day, startTime: candidate.startTime, endTime: candidate.endTime };

      const blockers: Note[] = overlapping.flatMap((o): Note[] => [
        ...(o.meeting.instructorId === meeting.instructorId
          ? [{ tone: 'block' as const, text: `${owner.instructorName} is teaching ${o.section.courseCode} ${o.section.sectionCode}` }]
          : []),
        ...(o.meeting.roomId === meeting.roomId
          ? [{ tone: 'block' as const, text: `${owner.roomName} is booked by ${o.section.courseCode} ${o.section.sectionCode}` }]
          : []),
      ]);
      if (blockers.length > 0) {
        out.push({ ...base, startHour: hour, score: 0, tier: 'blocked', notes: blockers });
        continue;
      }

      const notes: Note[] = [{ tone: 'ok', text: `${owner.instructorName} and ${owner.roomName} are free` }];
      let score = 100;

      // Other sections (not alternates of this same course) sharing the slot are a proxy for student clashes.
      const touching = new Map(overlapping.filter((o) => o.section.courseCode !== owner.courseCode).map((o) => [o.section.id, o.section] as const));
      const sameDept = [...touching.values()].filter((s) => s.departmentId === owner.departmentId);
      const otherDept = touching.size - sameDept.length;
      if (sameDept.length > 0) {
        score -= sameDept.length * SAME_DEPT_OVERLAP;
        notes.push({ tone: 'warn', text: `Overlaps ${sameDept.length} ${owner.departmentName} section${sameDept.length > 1 ? 's' : ''} (shared students likely)` });
      }
      if (otherDept > 0) {
        score -= otherDept * OTHER_DEPT_OVERLAP;
        notes.push({ tone: 'warn', text: `Overlaps ${otherDept} section${otherDept > 1 ? 's' : ''} from other departments` });
      }
      if (touching.size === 0) notes.push({ tone: 'ok', text: 'No other sections overlap' });

      if (Math.min(end, 13 * 60) - Math.max(start, 12 * 60) > 0) {
        score -= LUNCH;
        notes.push({ tone: 'warn', text: 'Overlaps lunch (12:00–13:00)' });
      }
      if (start < 9 * 60) {
        score -= EDGE_OF_DAY;
        notes.push({ tone: 'warn', text: 'Very early start' });
      }
      if (end > 17 * 60) {
        score -= EDGE_OF_DAY;
        notes.push({ tone: 'warn', text: 'Ends after 17:00' });
      }

      const shiftHours = Math.abs(start - origStart) / 60;
      if (day === meeting.dayOfWeek) {
        score -= shiftHours;
        notes.push({ tone: 'ok', text: `Same day, ${shiftHours}h ${start > origStart ? 'later' : 'earlier'}` });
      } else {
        score -= OTHER_DAY + shiftHours * 0.5;
      }

      const rounded = Math.max(0, Math.round(score));
      out.push({ ...base, startHour: hour, score: rounded, tier: rounded >= BEST ? 'best' : rounded >= GOOD ? 'good' : 'poor', notes });
    }
  }

  // Rank the usable slots: higher score first, then the smaller change from the original time.
  const dist = (s: SlotSuggestion) => (s.day === meeting.dayOfWeek ? 0 : 100) + Math.abs(toMin(s.startTime) - origStart) / 60;
  const usable = out.filter((s) => s.tier !== 'blocked').sort((a, b) => b.score - a.score || dist(a) - dist(b));
  usable.forEach((s, i) => (s.rank = i + 1));
  return [...usable, ...out.filter((s) => s.tier === 'blocked')];
}
