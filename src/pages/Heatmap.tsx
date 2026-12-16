import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BarChart3, Users } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { api } from '../api/client';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17];

type Mode = 'students' | 'severity';

export function HeatmapPage({ byCourse = false }: { byCourse?: boolean }) {
  const { candidateId = '' } = useParams();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>('students');

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['heatmap', candidateId],
    queryFn: () => api.getHeatmap(candidateId),
    enabled: !!candidateId,
  });

  if (isLoading) {
    return (
      <div className="p-6">
        <h1 className="mb-4 text-2xl font-bold">Heatmap</h1>
        <div className="grid h-[500px] grid-cols-5 gap-1">
          {DAYS.map((d) => (
            <div key={d} className="flex flex-col gap-1">
              <div className="rounded bg-muted p-1 text-center text-xs font-bold">{d}</div>
              {HOURS.slice(0, 5).map((h) => <Skeleton key={h} className="h-20 rounded-sm" />)}
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (error) {
    return <div className="p-6"><EmptyState title="Unable to load heatmap" description={error.message} action={<Button onClick={() => refetch()}>Retry</Button>} /></div>;
  }
  const heatmap = data?.heatmap;
  if (!heatmap) {
    return <div className="p-6"><EmptyState title="No heatmap data available" description="Select a candidate to view its heatmap" /></div>;
  }

  const cellAt = (day: number, hour: number) => heatmap.cells.find((c) => c.day === day && c.hour === hour);
  const valueOf = (c?: { studentsWithNewClashes: number; totalSeverity: number }) =>
    !c ? 0 : mode === 'students' ? c.studentsWithNewClashes : c.totalSeverity;
  const max = mode === 'students' ? heatmap.maxStudents : heatmap.maxSeverity;

  // Per-cell intensity 0–1; drives the fill so the legend and cells always agree.
  const intensity = (c?: Parameters<typeof valueOf>[0]) => Math.min(1, valueOf(c) / Math.max(max, 1));

  const peak = [...heatmap.cells].sort((a, b) => valueOf(b) - valueOf(a))[0];

  // By-course view: aggregate course pairs across all slots.
  const pairs = new Map<string, { a: string; b: string; count: number; slots: string[] }>();
  heatmap.cells.forEach((cell) =>
    cell.coursePairs.forEach((p) => {
      const key = `${p.courseA}|${p.courseB}`;
      const cur = pairs.get(key) ?? { a: p.courseA, b: p.courseB, count: 0, slots: [] };
      pairs.set(key, { ...cur, count: cur.count + p.count, slots: [...cur.slots, `${DAYS[cell.day - 1]} ${cell.hour}:00`] });
    }),
  );

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Heatmap</h1>
          <p className="text-muted-foreground">Mon–Fri × 08:00–18:00, shaded by {mode === 'students' ? 'students with new clashes' : 'total severity'} per slot</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant={mode === 'students' ? 'default' : 'outline'} size="sm" onClick={() => setMode('students')} aria-pressed={mode === 'students'}>
            <Users className="mr-2 h-4 w-4" /> Students
          </Button>
          <Button variant={mode === 'severity' ? 'default' : 'outline'} size="sm" onClick={() => setMode('severity')} aria-pressed={mode === 'severity'}>
            <BarChart3 className="mr-2 h-4 w-4" /> Severity
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link to={byCourse ? `/heatmap/${candidateId}` : `/heatmap/${candidateId}/by-course`}>{byCourse ? 'All slots view' : 'By course view'}</Link>
          </Button>
        </div>
      </div>

      {byCourse ? (
        <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-muted-foreground">
              <tr><th className="p-4">Course pair</th><th className="p-4">Slots</th><th className="p-4 text-right">Students with new clashes</th></tr>
            </thead>
            <tbody>
              {[...pairs.values()].sort((x, y) => y.count - x.count).map((p) => (
                <tr key={`${p.a}|${p.b}`} className="border-t border-border">
                  <td className="p-4 font-medium">{p.a} ↔ {p.b}</td>
                  <td className="p-4 text-muted-foreground">{p.slots.join(', ')}</td>
                  <td className="p-4 text-right font-medium">{p.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="w-20 p-3 text-left font-semibold text-muted-foreground">Time</th>
                  {DAYS.map((d) => <th key={d} className="p-3 text-center font-semibold uppercase tracking-wider text-muted-foreground">{d}</th>)}
                </tr>
              </thead>
              <tbody>
                {HOURS.map((hour) => (
                  <tr key={hour} className="border-b border-border">
                    <td className="w-20 bg-muted/30 p-3 font-medium text-muted-foreground">{hour}:00</td>
                    {DAYS.map((day, di) => {
                      const cell = cellAt(di + 1, hour);
                      const students = cell?.studentsWithNewClashes ?? 0;
                      const t = intensity(cell);
                      return (
                        <td key={day} className="h-16 border-r border-border p-1 last:border-r-0">
                          <button
                            type="button"
                            disabled={students === 0}
                            onClick={() => navigate(`/students/${candidateId}`)}
                            aria-label={`${day} ${hour}:00 — ${students} students with new clashes, severity ${(cell?.totalSeverity ?? 0).toFixed(1)}`}
                            className="flex h-full w-full items-center justify-center rounded-md text-xs font-bold transition-opacity enabled:hover:opacity-80 disabled:cursor-default"
                            style={{
                              backgroundColor: `color-mix(in srgb, var(--color-accent-violet) ${Math.round(t * 100)}%, var(--color-surface-hover))`,
                              color: t > 0.5 ? '#fff' : 'var(--color-text-muted)',
                            }}
                          >
                            {students > 0 ? (mode === 'students' ? students : (cell?.totalSeverity ?? 0).toFixed(1)) : '—'}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center gap-3 border-t border-border bg-muted/50 p-4 text-xs text-muted-foreground">
            <span>Low</span>
            <div className="h-2 w-32 rounded" style={{ background: 'linear-gradient(to right, var(--color-surface-hover), var(--color-accent-violet))' }} />
            <span>High</span>
            <span className="ml-auto">Max: {heatmap.maxStudents} students · {heatmap.maxSeverity.toFixed(1)} severity</span>
          </div>
        </div>
      )}

      {peak && valueOf(peak) > 0 && (
        <p className="rounded-lg bg-muted p-4 text-xs text-muted-foreground">
          Highest impact: {DAYS[peak.day - 1]} {peak.hour}:00 with {peak.studentsWithNewClashes} students and {peak.totalSeverity.toFixed(1)} severity. Select a shaded slot to see the affected students.
        </p>
      )}
    </div>
  );
}
