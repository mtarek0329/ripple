import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { FileText, Search } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { api } from '../api/client';
import type { AffectedStudent } from '../api/types';

const STATUS_OPTIONS = ['REMEDIABLE', 'STRANDED'];
const DEPTH_OPTIONS = [0, 1, 2, 3, 4, 5];
const PROGRAM_OPTIONS = ['Computer Science', 'Mathematics', 'Physics', 'Engineering', 'Biology'];
const YEAR_OPTIONS = [1, 2, 3, 4];
const PAGE_SIZE = 10;
// The whole affected set is fetched once; filtering and paging happen client-side so the
// page count always matches the filtered rows.
const FETCH_LIMIT = 500;

const csvCell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;

export function AffectedStudentsPage() {
  const { candidateId = '' } = useParams();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [depth, setDepth] = useState('');
  const [program, setProgram] = useState('');
  const [year, setYear] = useState('');
  const [page, setPage] = useState(0);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['students', candidateId],
    queryFn: () => api.getBlastRadius(candidateId, { limit: FETCH_LIMIT }),
    enabled: !!candidateId,
  });

  const all: AffectedStudent[] = useMemo(() => data?.students.data ?? [], [data]);
  const filtered = useMemo(
    () =>
      all.filter(
        (s) =>
          (!search || s.name.toLowerCase().includes(search.toLowerCase())) &&
          (!status || s.status === status) &&
          (!depth || String(s.depth) === depth) &&
          (!program || s.program === program) &&
          (!year || String(s.year) === year),
      ),
    [all, search, status, depth, program, year],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const rows = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  // Any filter change returns to page 1.
  const withReset = (set: (v: string) => void) => (e: { target: { value: string } }) => { set(e.target.value); setPage(0); };

  const exportCsv = () => {
    const header = ['Student ID', 'Name', 'Program', 'Year', 'Depth', 'Status', 'Severity', 'Clashes', 'Reasons'];
    const lines = filtered.map((s) => [s.studentId, s.name, s.program, s.year, s.depth, s.status, s.severity, s.clashes.length, s.reasons.join('; ')].map(csvCell).join(','));
    const url = URL.createObjectURL(new Blob([[header.map(csvCell).join(','), ...lines].join('\n')], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `affected-students-${candidateId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <h1 className="mb-4 text-2xl font-bold">Affected Students</h1>
        <div className="space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
      </div>
    );
  }
  if (error) {
    return <div className="p-6"><EmptyState title="Unable to load students" description={error.message} action={<Button onClick={() => refetch()}>Retry</Button>} /></div>;
  }
  if (all.length === 0) {
    return <div className="p-6"><EmptyState title="No affected students" description="No students are affected by this candidate" /></div>;
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Affected Students</h1>
          <p className="text-muted-foreground">{data?.students.total ?? all.length} students affected by this candidate</p>
        </div>
        <Button onClick={exportCsv}><FileText className="mr-2 h-4 w-4" /> Export CSV</Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <input type="text" aria-label="Search students" placeholder="Search students…" value={search} onChange={withReset(setSearch)} className="input pl-9" />
        </div>
        <select aria-label="Filter by status" value={status} onChange={withReset(setStatus)} className="input">
          <option value="">All statuses</option>
          {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select aria-label="Filter by depth" value={depth} onChange={withReset(setDepth)} className="input">
          <option value="">All depths</option>
          {DEPTH_OPTIONS.map((d) => <option key={d} value={String(d)}>Depth {d}</option>)}
        </select>
        <select aria-label="Filter by program" value={program} onChange={withReset(setProgram)} className="input">
          <option value="">All programs</option>
          {PROGRAM_OPTIONS.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <select aria-label="Filter by year" value={year} onChange={withReset(setYear)} className="input">
          <option value="">All years</option>
          {YEAR_OPTIONS.map((y) => <option key={y} value={String(y)}>Year {y}</option>)}
        </select>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                {['Name', 'ID', 'Program / Year', 'Depth', 'Status', 'Severity', 'Clashing Courses', 'Flags'].map((h, i) => (
                  <th key={h} className={`p-4 font-semibold text-muted-foreground ${i === 3 || i === 7 ? 'text-center' : i === 5 ? 'text-right' : 'text-left'}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={8} className="p-8 text-center text-muted-foreground">No students match these filters.</td></tr>
              ) : rows.map((s) => (
                <tr key={s.studentId} className="border-b border-border transition-colors hover:bg-muted/50">
                  <td className="p-4 font-medium">{s.name}</td>
                  <td className="p-4 text-muted-foreground">{s.studentId}</td>
                  <td className="p-4">{s.program} · Y{s.year}</td>
                  <td className="p-4 text-center">{s.depth}</td>
                  <td className="p-4"><Badge variant={s.status === 'STRANDED' ? 'error' : 'success'} className="capitalize">{s.status.toLowerCase()}</Badge></td>
                  <td className="p-4 text-right font-medium">{s.severity.toFixed(1)}</td>
                  <td className="p-4">
                    {s.clashes.map((c) => (
                      <div key={`${c.meetingA.courseCode}-${c.meetingB.courseCode}-${c.meetingA.day}-${c.meetingA.time}`} className="max-w-xs truncate text-xs text-muted-foreground">{c.meetingA.courseCode} ↔ {c.meetingB.courseCode}</div>
                    ))}
                  </td>
                  <td className="p-4 text-center">
                    {s.graduating && <Badge variant="error" className="px-2 py-0.5 text-[10px]" title="Graduating this term">Grad</Badge>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <p>{filtered.length} of {all.length} students · page {safePage + 1} of {totalPages}</p>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>Previous</Button>
          <Button variant="ghost" size="sm" disabled={safePage >= totalPages - 1} onClick={() => setPage(safePage + 1)}>Next</Button>
        </div>
      </div>
    </div>
  );
}
