import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Filter, Search } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { api } from '../api/client';
import { bandVariant } from '../lib/severity';
import type { ConflictStatus, ConflictType } from '../api/types';

const DEPARTMENTS = ['Computer Science', 'Mathematics', 'Physics', 'Engineering', 'Biology'];
const STATUS_OPTIONS: ConflictStatus[] = ['DETECTED', 'ANALYSING', 'PROPOSALS_READY', 'APPROVED', 'APPLIED', 'DISMISSED', 'STALE'];
const TYPE_OPTIONS: ConflictType[] = ['ROOM_DOUBLE_BOOKING', 'INSTRUCTOR_DOUBLE_BOOKING', 'STUDENT_TIMETABLE_CLASH', 'ROOM_CAPACITY_VIOLATION', 'ROOM_TYPE_MISMATCH', 'EXAM_CLASH'];

const label = (s: string) => s.replace(/_/g, ' ');

export function DisruptionIncidentPage() {
  const { id } = useParams();
  return id ? <ConflictDetail id={id} /> : <ConflictList />;
}

function ConflictList() {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['conflicts', search, typeFilter, statusFilter, deptFilter],
    queryFn: () =>
      api.getConflicts({
        type: (typeFilter || undefined) as ConflictType | undefined,
        status: (statusFilter || undefined) as ConflictStatus | undefined,
        department: deptFilter || undefined,
        search: search || undefined,
      }),
    // Keep the previous rows while refetching so the filter inputs never unmount mid-typing.
    placeholderData: keepPreviousData,
  });

  const conflicts = data?.data ?? [];

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Disruption Incidents</h1>
          <p className="text-muted-foreground">Review and manage timetable conflicts</p>
        </div>
        <Button asChild>
          <Link to="/timetable">Open Timetable Board →</Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <input type="text" aria-label="Search conflicts" placeholder="Search conflicts…" value={search} onChange={(e) => setSearch(e.target.value)} className="input pl-9" />
        </div>
        <div className="relative">
          <Filter className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <select aria-label="Filter by type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="input pl-9">
            <option value="">All types</option>
            {TYPE_OPTIONS.map((t) => <option key={t} value={t}>{label(t)}</option>)}
          </select>
        </div>
        <select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input">
          <option value="">All statuses</option>
          {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </select>
        <select aria-label="Filter by department" value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="input">
          <option value="">All departments</option>
          {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
      </div>

      {isLoading ? (
        <div className="space-y-3">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
      ) : error ? (
        <EmptyState title="Unable to load incidents" description={error.message} action={<Button onClick={() => refetch()}>Retry</Button>} />
      ) : conflicts.length === 0 ? (
        <EmptyState title="No incidents found" description="Try adjusting your filters or search term" />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50 text-left text-xs font-semibold uppercase text-muted-foreground">
                <th className="p-4">Conflict</th>
                <th className="p-4">Department</th>
                <th className="p-4">Type</th>
                <th className="p-4">Status</th>
                <th className="p-4">Severity</th>
                <th className="p-4 text-right">Candidates</th>
                <th className="p-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {conflicts.map((c) => (
                <tr key={c.id} className="border-b border-border transition-colors hover:bg-muted/50">
                  <td className="p-4">
                    <div className="font-medium">{c.description}</div>
                    <div className="text-xs text-muted-foreground">Detected: {new Date(c.detectedAt).toLocaleDateString()}</div>
                  </td>
                  <td className="p-4">{c.departmentName}</td>
                  <td className="p-4"><Badge variant="outline">{label(c.type)}</Badge></td>
                  <td className="p-4">
                    <Badge variant={c.status === 'PROPOSALS_READY' ? 'default' : c.status === 'DISMISSED' ? 'secondary' : 'outline'} className="capitalize">
                      {label(c.status).toLowerCase()}
                    </Badge>
                  </td>
                  <td className="p-4"><Badge variant={bandVariant(c.severityClass)}>{c.severityClass}</Badge></td>
                  <td className="p-4 text-right font-medium">{c.candidateCount}</td>
                  <td className="p-4 text-right">
                    <Button size="sm" asChild><Link to={`/incidents/${c.id}`}>View →</Link></Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-sm text-muted-foreground">{data?.total ?? 0} incidents</p>
    </div>
  );
}

function ConflictDetail({ id }: { id: string }) {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['conflict', id], queryFn: () => api.getConflict(id) });

  const back = (
    <Link to="/incidents" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="h-4 w-4" /> All incidents
    </Link>
  );

  if (isLoading) {
    return <div className="space-y-4 p-6">{back}<Skeleton className="h-24 w-full" /><Skeleton className="h-40 w-full" /></div>;
  }
  if (error || !data) {
    return (
      <div className="p-6">
        {back}
        <EmptyState title="Unable to load incident" description={error?.message} action={<Button onClick={() => refetch()}>Retry</Button>} />
      </div>
    );
  }

  const { conflict, candidates } = data;
  return (
    <div className="space-y-6 p-6">
      {back}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{label(conflict.type)}</Badge>
          <Badge variant={bandVariant(conflict.severityClass)}>{conflict.severityClass}</Badge>
          <Badge variant="secondary" className="capitalize">{label(conflict.status).toLowerCase()}</Badge>
        </div>
        <h1 className="text-2xl font-bold">{conflict.description}</h1>
        <p className="text-sm text-muted-foreground">
          {conflict.departmentName} · timetable v{conflict.timetableVersion} · detected {new Date(conflict.detectedAt).toLocaleDateString()}
        </p>
      </div>

      <h2 className="text-lg font-semibold">Candidate resolutions</h2>
      {candidates.length === 0 ? (
        <EmptyState title="No candidates yet" description="Resolution candidates appear here once analysis finishes." />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {candidates.map((c) => (
            <Card key={c.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <Badge variant="violet">Rank {c.rank}</Badge>
                  <Badge variant={bandVariant(c.severityBand)}>{c.severityBand}</Badge>
                </div>
                <CardTitle className="text-base leading-snug">{c.description}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">{c.rationale}</p>
                <dl className="grid grid-cols-3 gap-2 text-center text-sm">
                  <div><dt className="text-xs text-muted-foreground">Affected</dt><dd className="font-semibold">{c.affectedCount}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Stranded</dt><dd className="font-semibold text-error">{c.strandedCount}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Severity</dt><dd className="font-semibold">{c.totalSeverity.toFixed(1)}</dd></div>
                </dl>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" asChild><Link to={`/impact/${c.id}`}>Impact</Link></Button>
                  <Button size="sm" variant="outline" asChild><Link to={`/heatmap/${c.id}`}>Heatmap</Link></Button>
                  <Button size="sm" variant="outline" asChild><Link to={`/students/${c.id}`}>Students</Link></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
