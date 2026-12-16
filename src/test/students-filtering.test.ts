import { describe, it, expect } from 'vitest';
import type { AffectedStudent } from '../api/types';

// Students table filtering logic (matches AffectedStudents page)
function filterStudents(
  students: AffectedStudent[],
  filters: { search: string; status: string; depth: string; program: string; year: string },
): AffectedStudent[] {
  return students.filter((s) => {
    if (filters.search && !s.name.toLowerCase().includes(filters.search.toLowerCase())) return false;
    if (filters.status && s.status !== filters.status) return false;
    if (filters.depth && String(s.depth) !== filters.depth) return false;
    if (filters.program && s.program !== filters.program) return false;
    if (filters.year && String(s.year) !== filters.year) return false;
    return true;
  });
}

const MOCK_STUDENTS: AffectedStudent[] = [
  { studentId: 'st-001', name: 'Sarah Chen', program: 'Computer Science', year: 3, graduating: true, depth: 0, status: 'STRANDED', severity: 27.0, clashes: [], reasons: [] },
  { studentId: 'st-002', name: 'Marcus Johnson', program: 'Computer Science', year: 3, graduating: false, depth: 0, status: 'REMEDIABLE', severity: 9.0, clashes: [], reasons: [] },
  { studentId: 'st-003', name: 'Emily Rodriguez', program: 'Computer Science', year: 2, graduating: false, depth: 0, status: 'REMEDIABLE', severity: 6.0, clashes: [], reasons: [] },
  { studentId: 'st-004', name: 'James Wilson', program: 'Mathematics', year: 3, graduating: true, depth: 1, status: 'STRANDED', severity: 15.0, clashes: [], reasons: [] },
  { studentId: 'st-005', name: 'Olivia Smith', program: 'Computer Science', year: 4, graduating: true, depth: 0, status: 'STRANDED', severity: 30.0, clashes: [], reasons: [] },
];

describe('students table filtering', () => {
  it('returns all students when no filters applied', () => {
    const result = filterStudents(MOCK_STUDENTS, { search: '', status: '', depth: '', program: '', year: '' });
    expect(result).toHaveLength(5);
  });

  it('filters by search term (case insensitive)', () => {
    const result = filterStudents(MOCK_STUDENTS, { search: 'sarah', status: '', depth: '', program: '', year: '' });
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('Sarah Chen');

    const result2 = filterStudents(MOCK_STUDENTS, { search: 'CHEN', status: '', depth: '', program: '', year: '' });
    expect(result2).toHaveLength(1);
  });

  it('filters by status', () => {
    const result = filterStudents(MOCK_STUDENTS, { search: '', status: 'STRANDED', depth: '', program: '', year: '' });
    expect(result).toHaveLength(3);
    expect(result.every((s) => s.status === 'STRANDED')).toBe(true);
  });

  it('filters by depth', () => {
    const result = filterStudents(MOCK_STUDENTS, { search: '', status: '', depth: '1', program: '', year: '' });
    expect(result).toHaveLength(1);
    expect(result[0].depth).toBe(1);
  });

  it('filters by program', () => {
    const result = filterStudents(MOCK_STUDENTS, { search: '', status: '', depth: '', program: 'Mathematics', year: '' });
    expect(result).toHaveLength(1);
    expect(result[0].program).toBe('Mathematics');
  });

  it('filters by year', () => {
    const result = filterStudents(MOCK_STUDENTS, { search: '', status: '', depth: '', program: '', year: '4' });
    expect(result).toHaveLength(1);
    expect(result[0].year).toBe(4);
  });

  it('combines multiple filters', () => {
    const result = filterStudents(MOCK_STUDENTS, { search: '', status: 'STRANDED', depth: '', program: 'Computer Science', year: '' });
    expect(result).toHaveLength(2);
    expect(result.every((s) => s.status === 'STRANDED' && s.program === 'Computer Science')).toBe(true);
  });

  it('returns empty array when no matches', () => {
    const result = filterStudents(MOCK_STUDENTS, { search: 'Nonexistent', status: '', depth: '', program: '', year: '' });
    expect(result).toHaveLength(0);
  });
});