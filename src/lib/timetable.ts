import type { Meeting, TimetableSection } from '../api/types';

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
export const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
export const DAY_END_MIN = 18 * 60;

export interface Slot {
  /** 1 = Monday … 5 = Friday */
  day: number;
  startTime: string;
  endTime: string;
}

/** A staged (unsaved) move of one meeting. */
export interface Move {
  sectionId: string;
  meetingId: string;
  from: Slot;
  to: Slot;
}

export interface Entry {
  section: TimetableSection;
  meeting: Meeting;
  clash: boolean;
  proposed: boolean;
}

type Timed = Pick<Meeting, 'dayOfWeek' | 'startTime' | 'endTime'>;

export const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export const toTime = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
export const slotKey = (day: number, hour: number) => `${day}-${hour}`;
export const slotLabel = (s: Slot) => `${DAYS[s.day - 1]} ${s.startTime}–${s.endTime}`;
export const slotOf = (m: Meeting): Slot => ({ day: m.dayOfWeek, startTime: m.startTime, endTime: m.endTime });

/** Hour rows a meeting touches: 10:00–11:30 covers the 10:00 and 11:00 rows. */
export const coversHour = (m: Pick<Meeting, 'startTime' | 'endTime'>, hour: number) =>
  toMin(m.startTime) < (hour + 1) * 60 && toMin(m.endTime) > hour * 60;

export const meetingsOverlap = (a: Timed, b: Timed) =>
  a.dayOfWeek === b.dayOfWeek && toMin(a.startTime) < toMin(b.endTime) && toMin(b.startTime) < toMin(a.endTime);

/** Apply staged moves on top of the server timetable; the latest move per meeting wins. */
export function applyMoves(sections: TimetableSection[], moves: Move[]): TimetableSection[] {
  if (moves.length === 0) return sections;
  const latest = new Map(moves.map((m) => [m.meetingId, m.to] as const));
  return sections.map((s) => ({
    ...s,
    meetings: s.meetings.map((m) => {
      const to = latest.get(m.id);
      return to ? { ...m, dayOfWeek: to.day, startTime: to.startTime, endTime: to.endTime } : m;
    }),
  }));
}

/**
 * Hour-row grid keyed by slotKey(day, hour). An entry clashes when another section's
 * meeting in the same row shares its instructor or room.
 */
export function buildGrid(sections: TimetableSection[], movedMeetingIds: ReadonlySet<string>): Map<string, Entry[]> {
  const grid = new Map<string, Entry[]>();
  sections.forEach((section) =>
    section.meetings.forEach((meeting) =>
      HOURS.filter((h) => coversHour(meeting, h)).forEach((h) => {
        const key = slotKey(meeting.dayOfWeek, h);
        grid.set(key, [...(grid.get(key) ?? []), { section, meeting, clash: false, proposed: movedMeetingIds.has(meeting.id) }]);
      }),
    ),
  );
  grid.forEach((entries) =>
    entries.forEach((a) => {
      a.clash = entries.some(
        (b) => b !== a && b.section.id !== a.section.id && (b.meeting.instructorId === a.meeting.instructorId || b.meeting.roomId === a.meeting.roomId),
      );
    }),
  );
  return grid;
}
