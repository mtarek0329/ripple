// src/api/types.ts — TypeScript types matching the /api/v1/* contract
// These types are shared between the API client and UI components.
// When the real backend is ready, these can be generated from its OpenAPI schema.

export type TimetableVersion = number;

export type Role = 'VIEWER' | 'DEPARTMENT_ADMIN' | 'REGISTRAR' | 'SYSTEM_ADMIN';

export type ConflictType =
  | 'ROOM_DOUBLE_BOOKING'
  | 'INSTRUCTOR_DOUBLE_BOOKING'
  | 'STUDENT_TIMETABLE_CLASH'
  | 'ROOM_CAPACITY_VIOLATION'
  | 'ROOM_TYPE_MISMATCH'
  | 'EXAM_CLASH';

export type ConflictStatus = 'DETECTED' | 'ANALYSING' | 'PROPOSALS_READY' | 'APPROVED' | 'APPLIED' | 'DISMISSED' | 'STALE';

export type SeverityBand = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type StudentStatus = 'REMEDIABLE' | 'STRANDED';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  department?: string;
}

export interface Department {
  id: string;
  name: string;
  code: string;
}

export interface Instructor {
  id: string;
  name: string;
  email: string;
  departmentId: string;
}

export interface Room {
  id: string;
  name: string;
  code: string;
  capacity: number;
  type: 'LECTURE_HALL' | 'LAB' | 'TUTORIAL_ROOM' | 'EXAM_HALL';
  departmentId: string;
}

export interface Course {
  id: string;
  code: string;
  name: string;
  credits: number;
  departmentId: string;
  requiredForProgram: boolean;
}

export interface Section {
  id: string;
  courseId: string;
  courseCode: string;
  courseName: string;
  componentType: 'LECTURE' | 'LAB' | 'TUTORIAL' | 'EXAM';
  sectionCode: string;
  capacity: number;
  enrolledCount: number;
  instructorId: string;
  instructorName: string;
  roomId: string;
  roomName: string;
  departmentId: string;
  departmentName: string;
}

export interface Conflict {
  id: string;
  type: ConflictType;
  status: ConflictStatus;
  departmentId: string;
  departmentName: string;
  timetableVersion: TimetableVersion;
  detectedAt: string;
  description: string;
  involvedSections: string[];
  involvedInstructors: string[];
  involvedRooms: string[];
  severityClass: SeverityBand;
}

export interface ConflictListItem extends Conflict {
  candidateCount: number;
  bestCandidateSeverity?: SeverityBand;
}

export interface CandidateChange {
  id: string;
  changeType: 'MOVE_MEETING' | 'CHANGE_ROOM' | 'CHANGE_INSTRUCTOR' | 'MOVE_STUDENT' | 'SPLIT_SECTION' | 'MERGE_SECTIONS';
  targetId: string;
  targetType: string;
  before: Record<string, unknown>;
  after: Record<string, unknown>;
}

export interface Candidate {
  id: string;
  conflictId: string;
  rank: number;
  status: 'VALID' | 'INVALID' | 'PENDING';
  totalSeverity: number;
  severityBand: SeverityBand;
  affectedCount: number;
  strandedCount: number;
  remediableCount: number;
  maxDepthReached: number;
  truncated: boolean;
  changes: CandidateChange[];
  description: string;
  rationale: string;
}

export interface AffectedStudent {
  studentId: string;
  name: string;
  program: string;
  year: number;
  graduating: boolean;
  depth: number;
  status: StudentStatus;
  severity: number;
  clashes: Array<{
    meetingA: { sectionCode: string; courseCode: string; day: string; time: string };
    meetingB: { sectionCode: string; courseCode: string; day: string; time: string };
  }>;
  reasons: string[];
}

export interface BlastRadiusReport {
  candidateId: string;
  timetableVersion: TimetableVersion;
  totalSeverity: number;
  severityBand: SeverityBand;
  affectedCount: number;
  strandedCount: number;
  remediableCount: number;
  maxDepthReached: number;
  truncated: boolean;
  byDepth: Array<{
    depth: number;
    affectedCount: number;
    severitySum: number;
  }>;
  affectedStudents: AffectedStudent[];
  topAffectedCourses: Array<{
    courseCode: string;
    courseName: string;
    affectedCount: number;
    totalSeverity: number;
  }>;
  severityFactorBreakdown: Array<{
    factor: string;
    weight: number;
    contribution: number;
  }>;
}

export interface HeatmapCell {
  day: number;
  hour: number;
  studentsWithNewClashes: number;
  totalSeverity: number;
  coursePairs: Array<{
    courseA: string;
    courseB: string;
    count: number;
  }>;
}

export interface HeatmapData {
  cells: HeatmapCell[];
  maxStudents: number;
  maxSeverity: number;
}

export interface ConfigScoring {
  severityWeights: {
    statusRemediable: number;
    statusStranded: number;
    requirementElective: number;
    requirementRequired: number;
    requirementCritical: number;
    graduationNormal: number;
    graduationNear: number;
    depthBase: number;
    depthIncrement: number;
  };
  severityBands: {
    low: number;
    medium: number;
    high: number;
    critical: number;
  };
  maxCascadeDepth: number;
  slotGranularityMinutes: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

export interface ApiError {
  code: string;
  message: string;
  details: Record<string, unknown>;
}

// ── API request/response types ──
export interface GetMeResponse {
  user: User;
}

export interface GetConflictsQuery {
  type?: ConflictType;
  status?: ConflictStatus;
  department?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export type GetConflictsResponse = PaginatedResponse<ConflictListItem>;

export interface GetConflictResponse {
  conflict: Conflict;
  candidates: Candidate[];
}

export interface GetTimetableQuery {
  version?: TimetableVersion;
}

export interface Meeting {
  id: string;
  /** 1 = Monday … 5 = Friday */
  dayOfWeek: number;
  /** 24h "HH:MM" */
  startTime: string;
  endTime: string;
  roomId: string;
  instructorId: string;
}

export interface TimetableSection {
  id: string;
  sectionCode: string;
  courseCode: string;
  courseName: string;
  departmentId: string;
  departmentName: string;
  instructorName: string;
  roomName: string;
  meetings: Meeting[];
  conflictCount: number;
}

export interface GetTimetableResponse {
  version: TimetableVersion;
  sections: TimetableSection[];
}

export interface GetCandidatesResponse {
  candidates: Candidate[];
}

export interface GetBlastRadiusQuery {
  limit?: number;
  offset?: number;
}

export interface GetBlastRadiusResponse {
  report: BlastRadiusReport;
  students: PaginatedResponse<AffectedStudent>;
}

export interface GetHeatmapResponse {
  heatmap: HeatmapData;
}

export interface GetConfigScoringResponse {
  config: ConfigScoring;
}

export interface PutConfigScoringRequest {
  config: Partial<ConfigScoring>;
}

export interface PutConfigScoringResponse {
  config: ConfigScoring;
}