import { describe, it, expect } from 'vitest';
import type { HeatmapCell } from '../api/types';

// Heatmap data transform - matches logic used in Heatmap page
function transformHeatmap(cells: HeatmapCell[], mode: 'students' | 'severity'): { max: number; data: Array<{ day: number; hour: number; value: number; color: string }> } {
  const max = Math.max(...cells.map((c) => mode === 'students' ? c.studentsWithNewClashes : c.totalSeverity), 1);
  const data = cells.map((c) => {
    const value = mode === 'students' ? c.studentsWithNewClashes : c.totalSeverity;
    const intensity = Math.floor((value / max) * 100);
    const color = `bg-violet-${intensity > 80 ? 900 : intensity > 60 ? 700 : intensity > 40 ? 500 : intensity > 20 ? 300 : 100}`;
    return { day: c.day, hour: c.hour, value, color };
  });
  return { max, data };
}

const MOCK_CELLS: HeatmapCell[] = [
  { day: 1, hour: 10, studentsWithNewClashes: 120, totalSeverity: 214.5, coursePairs: [{ courseA: 'CS201', courseB: 'MATH210', count: 120 }] },
  { day: 2, hour: 14, studentsWithNewClashes: 22, totalSeverity: 214.5, coursePairs: [{ courseA: 'CS201', courseB: 'MATH210', count: 18 }] },
  { day: 3, hour: 9, studentsWithNewClashes: 5, totalSeverity: 17.5, coursePairs: [] },
  { day: 4, hour: 11, studentsWithNewClashes: 0, totalSeverity: 0, coursePairs: [] },
];

describe('heatmap data transform', () => {
  it('computes correct max for students mode', () => {
    const result = transformHeatmap(MOCK_CELLS, 'students');
    expect(result.max).toBe(120);
  });

  it('computes correct max for severity mode', () => {
    const result = transformHeatmap(MOCK_CELLS, 'severity');
    expect(result.max).toBe(214.5);
  });

  it('transforms cells with correct values and colors', () => {
    const result = transformHeatmap(MOCK_CELLS, 'students');
    const mon10 = result.data.find((d) => d.day === 1 && d.hour === 10);
    expect(mon10?.value).toBe(120);
    expect(mon10?.color).toContain('bg-violet-900');

    const thu11 = result.data.find((d) => d.day === 4 && d.hour === 11);
    expect(thu11?.value).toBe(0);
    expect(thu11?.color).toContain('bg-violet-100');
  });

  it('returns at least max of 1 to avoid division by zero', () => {
    const empty: HeatmapCell[] = [];
    const result = transformHeatmap(empty, 'students');
    expect(result.max).toBe(1);
  });

  it('handles all zero cells gracefully', () => {
    const zeros: HeatmapCell[] = [{ day: 1, hour: 8, studentsWithNewClashes: 0, totalSeverity: 0, coursePairs: [] }];
    const result = transformHeatmap(zeros, 'students');
    expect(result.max).toBe(1);
    expect(result.data[0].value).toBe(0);
  });
});