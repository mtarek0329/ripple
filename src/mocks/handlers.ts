// src/mocks/handlers.ts — MSW handlers for /api/v1/*
// Deterministic data, consistent across pages. Latency 200–600ms.
// Scenario: Dr. Hassan is double-booked Mon 10:00–11:30 (CS201-L1 vs MATH210-L2).
// Candidate A moves CS201-L1 (120 students) to Tue 14:00–15:30, Lab B12:
//   22 affected (18 depth-0, 4 depth-1), 7 stranded, 15 remediable, severity 214.5 (HIGH).

import { http, HttpResponse, delay } from 'msw';
import { getSeverityBand } from '../lib/severity';
import type {
  AffectedStudent,
  BlastRadiusReport,
  Candidate,
  Conflict,
  ConflictListItem,
  ConfigScoring,
  HeatmapCell,
  HeatmapData,
  Meeting,
  Role,
  SeverityBand,
  TimetableSection,
  User,
} from '../api/types';

const BASE = '/api/v1';
const ERROR_RATE = Number(import.meta.env.VITE_MOCK_ERROR_RATE ?? 0);

const latency = () => delay(200 + Math.random() * 400);

const apiError = (status: number, code: string, message: string) =>
  HttpResponse.json({ code, message, details: {} }, { status });

const maybeError = () =>
  Math.random() < ERROR_RATE ? apiError(500, 'SERVER_ERROR', 'Internal server error') : null;

const omit = <T extends object, K extends keyof T>(obj: T, ...keys: K[]): Omit<T, K> => {
  const copy = { ...obj };
  keys.forEach((k) => delete copy[k]);
  return copy;
};

const hash = (s: string) => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);

// ── Reference data ──
const DEPARTMENTS = [
  { id: 'dep-cs', name: 'Computer Science' },
  { id: 'dep-math', name: 'Mathematics' },
  { id: 'dep-phys', name: 'Physics' },
  { id: 'dep-eng', name: 'Engineering' },
  { id: 'dep-bio', name: 'Biology' },
];
const deptName = (id: string) => DEPARTMENTS.find((d) => d.id === id)?.name ?? id;

const ROOMS: Record<string, string> = {
  'room-101': 'Lecture Hall 101',
  'room-202': 'Lecture Hall 202',
  'room-b12': 'Lab B12',
  'room-c305': 'Seminar C305',
  'room-d200': 'Lab D200',
};

type SectionSeed = Omit<TimetableSection, 'meetings' | 'conflictCount' | 'departmentName' | 'roomName'> & {
  roomId: string;
  instructorId: string;
};
const SECTION_SEEDS: SectionSeed[] = [
  { id: 's-cs201-l1', sectionCode: 'L1', courseCode: 'CS201', courseName: 'Data Structures & Algorithms', departmentId: 'dep-cs', instructorName: 'Dr. Hassan', instructorId: 'inst-hassan', roomId: 'room-101' },
  { id: 's-cs201-l2', sectionCode: 'L2', courseCode: 'CS201', courseName: 'Data Structures & Algorithms', departmentId: 'dep-cs', instructorName: 'Dr. Hassan', instructorId: 'inst-hassan', roomId: 'room-101' },
  { id: 's-math210-l2', sectionCode: 'L2', courseCode: 'MATH210', courseName: 'Linear Algebra', departmentId: 'dep-math', instructorName: 'Dr. Hassan', instructorId: 'inst-hassan', roomId: 'room-202' },
  { id: 's-cs202-l1', sectionCode: 'L1', courseCode: 'CS202', courseName: 'Database Systems', departmentId: 'dep-cs', instructorName: 'Dr. Rodriguez', instructorId: 'inst-rodriguez', roomId: 'room-202' },
  { id: 's-phys101-l1', sectionCode: 'L1', courseCode: 'PHYS101', courseName: 'Introduction to Physics', departmentId: 'dep-phys', instructorName: 'Dr. Rodriguez', instructorId: 'inst-rodriguez', roomId: 'room-c305' },
  { id: 's-eng101-l1', sectionCode: 'L1', courseCode: 'ENG101', courseName: 'Engineering Fundamentals', departmentId: 'dep-eng', instructorName: 'Prof. Okonkwo', instructorId: 'inst-okonkwo', roomId: 'room-101' },
  { id: 's-biol201-l1', sectionCode: 'L1', courseCode: 'BIOL201', courseName: 'Cell Biology', departmentId: 'dep-bio', instructorName: 'Dr. Müller', instructorId: 'inst-muller', roomId: 'room-d200' },
  { id: 's-cs301-l1', sectionCode: 'L1', courseCode: 'CS301', courseName: 'Operating Systems', departmentId: 'dep-cs', instructorName: 'Dr. Hassan', instructorId: 'inst-hassan', roomId: 'room-b12' },
];

const m = (sectionId: string, dayOfWeek: number, startTime: string, endTime: string, roomId: string, instructorId: string): [string, Meeting] => [
  sectionId,
  { id: `m-${sectionId}-${dayOfWeek}-${startTime}`, dayOfWeek, startTime, endTime, roomId, instructorId },
];
const MEETINGS: Array<[string, Meeting]> = [
  m('s-cs201-l1', 1, '10:00', '11:30', 'room-101', 'inst-hassan'),
  m('s-cs201-l1', 3, '14:00', '15:30', 'room-101', 'inst-hassan'),
  m('s-cs201-l2', 3, '09:00', '10:30', 'room-101', 'inst-hassan'),
  m('s-math210-l2', 1, '10:00', '11:30', 'room-202', 'inst-hassan'),
  m('s-cs202-l1', 1, '11:00', '12:30', 'room-b12', 'inst-rodriguez'),
  m('s-phys101-l1', 2, '10:00', '11:30', 'room-c305', 'inst-rodriguez'),
  m('s-eng101-l1', 3, '14:00', '15:30', 'room-101', 'inst-okonkwo'),
  m('s-biol201-l1', 4, '10:00', '11:30', 'room-d200', 'inst-muller'),
  m('s-cs301-l1', 5, '10:00', '11:30', 'room-b12', 'inst-hassan'),
];

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const overlaps = (a: Meeting, b: Meeting) =>
  a.dayOfWeek === b.dayOfWeek && toMin(a.startTime) < toMin(b.endTime) && toMin(b.startTime) < toMin(a.endTime);

function buildTimetable(): TimetableSection[] {
  return SECTION_SEEDS.map((full) => {
    const { roomId } = full;
    const seed = omit(full, 'roomId', 'instructorId');
    const mine = MEETINGS.filter(([id]) => id === seed.id).map(([, mt]) => mt);
    // A conflict = another section's meeting overlaps and shares the instructor or the room.
    const conflictCount = mine.reduce(
      (n, a) =>
        n +
        MEETINGS.filter(([id, b]) => id !== seed.id && overlaps(a, b) && (a.instructorId === b.instructorId || a.roomId === b.roomId)).length,
      0,
    );
    return { ...seed, departmentName: deptName(seed.departmentId), roomName: ROOMS[roomId] ?? roomId, meetings: mine, conflictCount };
  });
}

// ── Conflicts ──
type ConflictSeed = Conflict & { candidateCount: number; bestCandidateSeverity?: SeverityBand };

const mk = (
  id: string, type: Conflict['type'], status: Conflict['status'], dep: string, day: number,
  description: string, sections: string[], instructors: string[], rooms: string[],
  severityClass: SeverityBand, candidateCount: number,
): ConflictSeed => ({
  id, type, status, departmentId: dep, departmentName: deptName(dep), timetableVersion: 3,
  detectedAt: `2026-11-${String(day).padStart(2, '0')}T08:30:00Z`, description,
  involvedSections: sections, involvedInstructors: instructors, involvedRooms: rooms,
  severityClass, candidateCount, bestCandidateSeverity: candidateCount ? severityClass : undefined,
});

const CONFLICT_SEEDS: ConflictSeed[] = [
  mk('conf-hassan-double', 'INSTRUCTOR_DOUBLE_BOOKING', 'PROPOSALS_READY', 'dep-cs', 15, 'Dr. Hassan is double-booked Monday 10:00–11:30 between CS201-L1 and MATH210-L2', ['s-cs201-l1', 's-math210-l2'], ['inst-hassan'], ['room-101', 'room-202'], 'HIGH', 3),
  mk('conf-room101-overlap', 'ROOM_DOUBLE_BOOKING', 'DETECTED', 'dep-cs', 14, 'Lecture Hall 101 is double-booked Wednesday 14:00–15:30 by ENG101-L1 and CS201-L1', ['s-eng101-l1', 's-cs201-l1'], ['inst-okonkwo', 'inst-hassan'], ['room-101'], 'MEDIUM', 2),
  mk('conf-phys-clash', 'STUDENT_TIMETABLE_CLASH', 'PROPOSALS_READY', 'dep-phys', 13, '45 students enrolled in both PHYS101-L1 and MATH301-L1 clash on Tuesday 10:00', ['s-phys101-l1'], ['inst-rodriguez'], ['room-c305'], 'MEDIUM', 3),
  mk('conf-capacity-cs201', 'ROOM_CAPACITY_VIOLATION', 'DETECTED', 'dep-cs', 12, 'CS201-L1 has 120 enrolled students in a room that seats fewer', ['s-cs201-l1'], ['inst-hassan'], ['room-101'], 'LOW', 1),
  mk('conf-cs301-room', 'ROOM_TYPE_MISMATCH', 'ANALYSING', 'dep-cs', 15, 'CS301-L1 (lab component) is scheduled in a lecture room instead of a lab', ['s-cs301-l1'], ['inst-hassan'], ['room-b12'], 'MEDIUM', 2),
  mk('conf-math-clash', 'STUDENT_TIMETABLE_CLASH', 'DISMISSED', 'dep-math', 11, '12 students in MATH210-L2 and PHYS101-L1 clash on Monday 10:00–11:30', ['s-math210-l2', 's-phys101-l1'], ['inst-hassan', 'inst-rodriguez'], ['room-202', 'room-c305'], 'LOW', 2),
];

// Extra deterministic conflicts so the list has realistic volume (15+).
const EXTRA_TYPES: Conflict['type'][] = ['ROOM_DOUBLE_BOOKING', 'INSTRUCTOR_DOUBLE_BOOKING', 'STUDENT_TIMETABLE_CLASH', 'ROOM_CAPACITY_VIOLATION', 'EXAM_CLASH'];
const EXTRA_STATUS: Conflict['status'][] = ['DETECTED', 'PROPOSALS_READY', 'ANALYSING', 'APPROVED', 'APPLIED', 'STALE'];
const EXTRA_BANDS: SeverityBand[] = ['LOW', 'MEDIUM', 'HIGH', 'MEDIUM', 'CRITICAL'];
for (let i = 0; i < 10; i++) {
  const sec = SECTION_SEEDS[i % SECTION_SEEDS.length]!;
  const type = EXTRA_TYPES[i % EXTRA_TYPES.length]!;
  CONFLICT_SEEDS.push(
    mk(`conf-auto-${i + 1}`, type, EXTRA_STATUS[i % EXTRA_STATUS.length]!, sec.departmentId, 1 + i,
      `${type.replace(/_/g, ' ').toLowerCase()} affecting ${sec.courseCode}-${sec.sectionCode}`.replace(/^./, (c) => c.toUpperCase()),
      [sec.id], [sec.instructorId], [sec.roomId], EXTRA_BANDS[i % EXTRA_BANDS.length]!, 1 + (i % 3)),
  );
}

// ── Candidates ──
const CONFIG: ConfigScoring = {
  severityWeights: {
    statusRemediable: 1, statusStranded: 3, requirementElective: 1, requirementRequired: 1.5,
    requirementCritical: 2, graduationNormal: 1, graduationNear: 1.5, depthBase: 1, depthIncrement: 0.25,
  },
  severityBands: { low: 25, medium: 100, high: 300, critical: 300 },
  maxCascadeDepth: 3,
  slotGranularityMinutes: 30,
};

interface CandidateSeed { id: string; conflictId: string; total: number; affected: number; stranded: number; description: string; rationale: string; change: Candidate['changes'][number] }

const HASSAN_SEEDS: CandidateSeed[] = [
  { id: 'cand-hassan-c', conflictId: 'conf-hassan-double', total: 18.5, affected: 4, stranded: 0,
    description: 'Assign MATH210-L2 to Prof. Chen for Monday 10:00–11:30',
    rationale: 'Frees Dr. Hassan without moving any meeting; only 4 students need to re-confirm a lecturer change.',
    change: { id: 'chg-c1', changeType: 'CHANGE_INSTRUCTOR', targetId: 's-math210-l2', targetType: 'SECTION', before: { instructor: 'Dr. Hassan' }, after: { instructor: 'Prof. Chen' } } },
  { id: 'cand-hassan-b', conflictId: 'conf-hassan-double', total: 96, affected: 12, stranded: 2,
    description: 'Move MATH210-L2 to Wednesday 10:00–11:30',
    rationale: 'Clears the clash with a single meeting move, but 12 students in other Wednesday courses are affected.',
    change: { id: 'chg-b1', changeType: 'MOVE_MEETING', targetId: 's-math210-l2', targetType: 'SECTION', before: { day: 'Mon', time: '10:00–11:30' }, after: { day: 'Wed', time: '10:00–11:30' } } },
  { id: 'cand-hassan-a', conflictId: 'conf-hassan-double', total: 214.5, affected: 22, stranded: 7,
    description: 'Move CS201-L1 to Tuesday 14:00–15:30 in Lab B12',
    rationale: 'Resolves the clash, but 120 enrolled students must move; 7 would be stranded without an alternative section.',
    change: { id: 'chg-a1', changeType: 'MOVE_MEETING', targetId: 's-cs201-l1', targetType: 'SECTION', before: { day: 'Mon', time: '10:00–11:30', room: 'Lecture Hall 101' }, after: { day: 'Tue', time: '14:00–15:30', room: 'Lab B12' } } },
];

function genericSeeds(c: ConflictSeed): CandidateSeed[] {
  return Array.from({ length: c.candidateCount }, (_, k) => {
    const h = hash(`${c.id}-${k}`);
    const affected = 3 + (h % 14) + k * 4;
    return {
      id: `cand-${c.id}-${k + 1}`, conflictId: c.id, affected,
      stranded: Math.floor(affected * 0.2), total: Math.round(affected * (3.2 + k * 1.1) * 10) / 10,
      description: `Option ${k + 1}: ${['change room', 'move meeting', 'swap instructor'][k % 3]} for ${c.involvedSections[0]?.replace('s-', '').toUpperCase()}`,
      rationale: 'Generated mock candidate for demonstration.',
      change: { id: `chg-${c.id}-${k + 1}`, changeType: (['CHANGE_ROOM', 'MOVE_MEETING', 'CHANGE_INSTRUCTOR'] as const)[k % 3]!, targetId: c.involvedSections[0] ?? '', targetType: 'SECTION', before: {}, after: {} },
    };
  });
}

const SEEDS_BY_CONFLICT = new Map<string, CandidateSeed[]>(
  CONFLICT_SEEDS.map((c) => [c.id, c.id === 'conf-hassan-double' ? HASSAN_SEEDS : genericSeeds(c)]),
);
const ALL_SEEDS = [...SEEDS_BY_CONFLICT.values()].flat();

function toCandidate(seed: CandidateSeed, rank: number): Candidate {
  const depth1 = seed.affected > 8 ? Math.round(seed.affected * 0.18) : 0;
  return {
    id: seed.id, conflictId: seed.conflictId, rank, status: 'VALID', totalSeverity: seed.total,
    severityBand: getSeverityBand(seed.total, CONFIG.severityBands), affectedCount: seed.affected,
    strandedCount: seed.stranded, remediableCount: seed.affected - seed.stranded,
    maxDepthReached: depth1 > 0 ? 1 : 0, truncated: false, changes: [seed.change],
    description: seed.description, rationale: seed.rationale,
  };
}

/** Candidates for a conflict, best (lowest severity) first. */
function candidatesFor(conflictId: string): Candidate[] {
  const seeds = [...(SEEDS_BY_CONFLICT.get(conflictId) ?? [])].sort((a, b) => a.total - b.total);
  return seeds.map((s, i) => toCandidate(s, i + 1));
}

const findCandidate = (id: string) => {
  const seed = ALL_SEEDS.find((s) => s.id === id);
  if (!seed) return undefined;
  const rank = candidatesFor(seed.conflictId).find((c) => c.id === id)?.rank ?? 1;
  return toCandidate(seed, rank);
};

// ── Blast radius ──
const FIRST = ['Sarah', 'Marcus', 'Emily', 'James', 'Olivia', 'Liam', 'Aisha', 'Noah', 'Priya', 'Mateo', 'Hana', 'Omar', 'Chloe', 'Ravi', 'Zoe', 'Ethan', 'Fatima', 'Lucas', 'Mei', 'Jonas', 'Amara', 'Diego', 'Ingrid', 'Kofi', 'Leila', 'Tomás', 'Yuki', 'Anders', 'Nia', 'Sven'];
const LAST = ['Chen', 'Johnson', 'Rodriguez', 'Wilson', 'Smith', 'Patel', 'Kim', 'Nguyen', 'Garcia', 'Okafor', 'Silva', 'Haddad', 'Novak', 'Ivanov', 'Tanaka', 'Murphy', 'Costa', 'Singh', 'Larsen', 'Mensah'];
const PROGRAMS = DEPARTMENTS.map((d) => d.name);
const CLASH_COURSES = ['MATH210', 'CS202', 'PHYS101', 'ENG101', 'BIOL201'];

function buildStudents(c: Candidate): AffectedStudent[] {
  const n = c.affectedCount;
  const depth0 = n > 8 ? n - Math.round(n * 0.18) : n;
  const strideStep = c.strandedCount > 0 ? Math.floor(n / c.strandedCount) : 0;
  const stranded = new Set(Array.from({ length: c.strandedCount }, (_, i) => i * strideStep));

  const raw = Array.from({ length: n }, (_, i) => {
    const year = ((i * 3) % 4) + 1;
    const depth = i < depth0 ? 0 : 1;
    const status = stranded.has(i) ? ('STRANDED' as const) : ('REMEDIABLE' as const);
    const graduating = year === 4;
    const w = CONFIG.severityWeights;
    const weight = (status === 'STRANDED' ? w.statusStranded : w.statusRemediable) * (graduating ? w.graduationNear : w.graduationNormal) * (w.depthBase + w.depthIncrement * depth);
    return { i, year, depth, status, graduating, weight };
  });
  const sum = raw.reduce((s, r) => s + r.weight, 0) || 1;
  const scale = c.totalSeverity / sum;

  return raw
    .map((r): AffectedStudent => {
      const clashCourse = CLASH_COURSES[(r.i + hash(c.id)) % CLASH_COURSES.length]!;
      return {
        studentId: `st-${String(r.i + 1).padStart(3, '0')}`,
        name: `${FIRST[(r.i * 7 + 3) % FIRST.length]} ${LAST[(r.i * 11 + 5) % LAST.length]}`,
        program: PROGRAMS[r.i % PROGRAMS.length]!,
        year: r.year, graduating: r.graduating, depth: r.depth, status: r.status,
        severity: Math.round(r.weight * scale * 10) / 10,
        clashes: [{
          meetingA: { sectionCode: 'L1', courseCode: 'CS201', day: 'Tue', time: '14:00–15:30' },
          meetingB: { sectionCode: 'L1', courseCode: clashCourse, day: 'Tue', time: '14:00–15:30' },
        }],
        reasons: [r.status === 'STRANDED' ? 'No alternative section available' : 'Alternative section exists', ...(r.graduating ? ['Graduating this term'] : [])],
      };
    })
    .sort((a, b) => b.severity - a.severity);
}

function buildReport(c: Candidate): BlastRadiusReport {
  const students = buildStudents(c);
  const sumOf = (f: (s: AffectedStudent) => boolean) => students.filter(f).reduce((t, s) => t + s.severity, 0);
  const depths = [...new Set(students.map((s) => s.depth))].sort();
  const byCourse = new Map<string, { count: number; sev: number }>();
  students.forEach((s) => {
    const code = s.clashes[0]!.meetingB.courseCode;
    const cur = byCourse.get(code) ?? { count: 0, sev: 0 };
    byCourse.set(code, { count: cur.count + 1, sev: cur.sev + s.severity });
  });
  const w = CONFIG.severityWeights;
  return {
    candidateId: c.id, timetableVersion: 3, totalSeverity: c.totalSeverity, severityBand: c.severityBand,
    affectedCount: c.affectedCount, strandedCount: c.strandedCount, remediableCount: c.remediableCount,
    maxDepthReached: c.maxDepthReached, truncated: c.truncated,
    byDepth: depths.map((d) => ({ depth: d, affectedCount: students.filter((s) => s.depth === d).length, severitySum: Math.round(sumOf((s) => s.depth === d) * 10) / 10 })),
    affectedStudents: students,
    topAffectedCourses: [...byCourse.entries()]
      .map(([courseCode, v]) => ({ courseCode, courseName: SECTION_SEEDS.find((s) => s.courseCode === courseCode)?.courseName ?? courseCode, affectedCount: v.count, totalSeverity: Math.round(v.sev * 10) / 10 }))
      .sort((a, b) => b.totalSeverity - a.totalSeverity).slice(0, 5),
    severityFactorBreakdown: [
      { factor: 'Stranded students', weight: w.statusStranded, contribution: sumOf((s) => s.status === 'STRANDED') },
      { factor: 'Remediable students', weight: w.statusRemediable, contribution: sumOf((s) => s.status === 'REMEDIABLE') },
      { factor: 'Graduating (included above)', weight: w.graduationNear, contribution: sumOf((s) => s.graduating) },
    ],
  };
}

// ── Heatmap ──
function buildHeatmap(c: Candidate): HeatmapData {
  const primaryDay = 1 + (hash(c.id) % 5);
  const plan = [
    { day: primaryDay, hour: 14, f: 0.55 },
    { day: primaryDay, hour: 15, f: 0.2 },
    { day: (primaryDay % 5) + 1, hour: 10, f: 0.15 },
    { day: ((primaryDay + 1) % 5) + 1, hour: 9, f: 0.1 },
  ];
  let left = c.affectedCount;
  const cells: HeatmapCell[] = plan.map((p, i) => {
    const students = i === plan.length - 1 ? left : Math.min(left, Math.max(1, Math.round(c.affectedCount * p.f)));
    left -= students;
    const partner = CLASH_COURSES[(hash(c.id) + i) % CLASH_COURSES.length]!;
    return {
      day: p.day, hour: p.hour, studentsWithNewClashes: students,
      totalSeverity: Math.round(c.totalSeverity * p.f * 10) / 10,
      coursePairs: students > 0 ? [{ courseA: 'CS201', courseB: partner, count: students }] : [],
    };
  });
  return {
    cells,
    maxStudents: Math.max(...cells.map((x) => x.studentsWithNewClashes), 1),
    maxSeverity: Math.max(...cells.map((x) => x.totalSeverity), 1),
  };
}

// ── Handlers ──
const USER: User = { id: 'u-1', name: 'Alex Rivera', email: 'alex.rivera@university.edu', role: 'SYSTEM_ADMIN' satisfies Role, department: 'Computer Science' };

const guarded = async <T extends Response>(fn: () => T | Promise<T>) => {
  await latency();
  return maybeError() ?? fn();
};

export const handlers = [
  http.get(`${BASE}/me`, () => guarded(() => HttpResponse.json({ user: USER }))),

  http.get(`${BASE}/conflicts`, ({ request }) =>
    guarded(() => {
      const q = new URL(request.url).searchParams;
      const type = q.get('type'), status = q.get('status'), dept = q.get('department'), search = q.get('search')?.toLowerCase();
      const limit = Number(q.get('limit') ?? 50), offset = Number(q.get('offset') ?? 0);
      const rows: ConflictListItem[] = CONFLICT_SEEDS.filter(
        (c) =>
          (!type || c.type === type) && (!status || c.status === status) &&
          (!dept || c.departmentId === dept || c.departmentName === dept) &&
          (!search || c.description.toLowerCase().includes(search) || c.id.includes(search)),
      );
      return HttpResponse.json({ data: rows.slice(offset, offset + limit), total: rows.length, limit, offset, hasMore: offset + limit < rows.length });
    }),
  ),

  http.get(`${BASE}/conflicts/:id`, ({ params }) =>
    guarded(() => {
      const id = String(params['id']);
      const seed = CONFLICT_SEEDS.find((c) => c.id === id);
      if (!seed) return apiError(404, 'NOT_FOUND', `Conflict ${id} not found`);
      const conflict = omit(seed, 'candidateCount', 'bestCandidateSeverity');
      return HttpResponse.json({ conflict, candidates: candidatesFor(id) });
    }),
  ),

  http.get(`${BASE}/conflicts/:id/candidates`, ({ params }) =>
    guarded(() => HttpResponse.json({ candidates: candidatesFor(String(params['id'])) })),
  ),

  http.get(`${BASE}/timetable`, ({ request }) =>
    guarded(() => HttpResponse.json({ version: Number(new URL(request.url).searchParams.get('version') ?? 3), sections: buildTimetable() })),
  ),

  http.get(`${BASE}/candidates/:id/blast-radius`, ({ params, request }) =>
    guarded(() => {
      const cand = findCandidate(String(params['id']));
      if (!cand) return apiError(404, 'NOT_FOUND', 'Candidate not found');
      const q = new URL(request.url).searchParams;
      const limit = Number(q.get('limit') ?? 50), offset = Number(q.get('offset') ?? 0);
      const { affectedStudents, ...rest } = buildReport(cand);
      return HttpResponse.json({
        report: { ...rest, affectedStudents: [] },
        students: { data: affectedStudents.slice(offset, offset + limit), total: affectedStudents.length, limit, offset, hasMore: offset + limit < affectedStudents.length },
      });
    }),
  ),

  http.get(`${BASE}/candidates/:id/heatmap`, ({ params }) =>
    guarded(() => {
      const cand = findCandidate(String(params['id']));
      return cand ? HttpResponse.json({ heatmap: buildHeatmap(cand) }) : apiError(404, 'NOT_FOUND', 'Candidate not found');
    }),
  ),

  http.get(`${BASE}/config/scoring`, () => guarded(() => HttpResponse.json({ config: CONFIG }))),

  http.put(`${BASE}/config/scoring`, ({ request }) =>
    guarded(async () => {
      const body = (await request.json()) as { config?: Partial<ConfigScoring> };
      const next = body.config ?? {};
      Object.assign(CONFIG, {
        ...next,
        severityWeights: { ...CONFIG.severityWeights, ...next.severityWeights },
        severityBands: { ...CONFIG.severityBands, ...next.severityBands },
      });
      return HttpResponse.json({ config: CONFIG });
    }),
  ),
];
