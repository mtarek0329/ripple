import type * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Users } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { api } from '../api/client';
import { bandVariant } from '../lib/severity';

export function ImpactPanelPage() {
  const { candidateId = '' } = useParams();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['blast-radius', candidateId],
    // Only the summary report is needed here; the student table has its own page.
    queryFn: () => api.getBlastRadius(candidateId, { limit: 1 }),
    enabled: !!candidateId,
  });

  if (isLoading) {
    return (
      <div className="p-6">
        <h1 className="mb-4 text-2xl font-bold">Impact Panel</h1>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-32 rounded-lg" />)}</div>
      </div>
    );
  }
  if (error) {
    return <div className="p-6"><EmptyState title="Unable to load impact report" description={error.message} action={<Button onClick={() => refetch()}>Retry</Button>} /></div>;
  }
  const report = data?.report;
  if (!report) {
    return <div className="p-6"><EmptyState title="No impact data available" description="Select a candidate to view its blast radius report" /></div>;
  }

  const stat = (title: string, value: string | number, extra?: React.ReactNode, valueClass?: string) => (
    <Card>
      <CardHeader><CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle></CardHeader>
      <CardContent>
        <div className="flex items-baseline gap-2">
          <span className={`text-3xl font-bold ${valueClass ?? ''}`}>{value}</span>
          {extra}
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Impact Panel</h1>
          <p className="text-muted-foreground">Blast radius of candidate <span className="font-mono text-xs">{candidateId}</span> (timetable v{report.timetableVersion})</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" asChild><Link to={`/heatmap/${candidateId}`}><ArrowRight className="mr-2 h-4 w-4" /> Open in Heatmap</Link></Button>
          <Button variant="outline" size="sm" asChild><Link to={`/students/${candidateId}`}><Users className="mr-2 h-4 w-4" /> Affected Students</Link></Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stat('Total Severity', report.totalSeverity.toFixed(1), <Badge variant={bandVariant(report.severityBand)}>{report.severityBand}</Badge>)}
        {stat('Affected Students', report.affectedCount)}
        {stat('Stranded', report.strandedCount, undefined, 'text-error')}
        {stat('Remediable', report.remediableCount, undefined, 'text-success')}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-lg">Cascade Breakdown by Depth</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {report.byDepth.map((d) => (
              <div key={d.depth} className="flex items-center gap-3">
                <span className="w-16 shrink-0 text-sm text-muted-foreground">Depth {d.depth}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <div className="h-full bg-primary" style={{ width: `${Math.max(4, (d.affectedCount / Math.max(report.affectedCount, 1)) * 100)}%` }} />
                </div>
                <div className="w-24 text-right text-sm"><span className="font-medium">{d.affectedCount}</span> <span className="text-xs text-muted-foreground">students</span></div>
                <div className="w-20 text-right text-xs text-muted-foreground">{d.severitySum.toFixed(1)} pts</div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-lg">Top Affected Courses</CardTitle></CardHeader>
          <CardContent>
            {report.topAffectedCourses.map((c) => (
              <div key={c.courseCode} className="flex items-center justify-between border-b border-border py-2 last:border-0">
                <div>
                  <div className="text-sm font-medium">{c.courseCode}</div>
                  <div className="text-xs text-muted-foreground">{c.courseName}</div>
                </div>
                <div className="text-right">
                  <div className="font-medium">{c.affectedCount}</div>
                  <div className="text-xs text-muted-foreground">{c.totalSeverity.toFixed(1)} severity</div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-lg">Severity Factor Breakdown</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {report.severityFactorBreakdown.map((f) => (
              <div key={f.factor} className="rounded-lg bg-muted/50 p-3">
                <div className="mb-1 text-xs uppercase tracking-wider text-muted-foreground">{f.factor}</div>
                <div className="text-lg font-bold">× {f.weight}</div>
                <div className="text-xs text-muted-foreground">{f.contribution.toFixed(1)} pts</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {report.truncated && (
        <div className="flex items-start gap-3 rounded-lg border border-warning/20 bg-warning/10 p-4 text-warning" role="alert">
          <AlertTriangle className="mt-0.5 h-5 w-5" />
          <div>
            <h3 className="font-medium">Cascade truncated</h3>
            <p className="text-sm">The cascade stopped at the configured max depth, so the true impact may be larger than reported.</p>
          </div>
        </div>
      )}
    </div>
  );
}
