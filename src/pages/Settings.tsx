import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, RotateCw, Save, User } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { api } from '../api/client';
import { canEditConfig, useRole } from '../lib/role';
import type { ConfigScoring } from '../api/types';

type Weights = ConfigScoring['severityWeights'];
type Bands = ConfigScoring['severityBands'];

export function SettingsPage() {
  const queryClient = useQueryClient();
  const { role } = useRole();
  const isAdmin = canEditConfig(role);
  // `draft` holds unsaved edits; null means "show what the server has".
  const [draft, setDraft] = useState<ConfigScoring | null>(null);

  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['config-scoring'], queryFn: () => api.getConfigScoring() });

  const mutation = useMutation({
    mutationFn: (config: ConfigScoring) => api.putConfigScoring({ config }),
    onSuccess: () => {
      setDraft(null);
      return queryClient.invalidateQueries({ queryKey: ['config-scoring'] });
    },
  });

  if (isLoading) {
    return (
      <div className="p-6">
        <h1 className="mb-4 text-2xl font-bold">Settings</h1>
        <div className="space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
      </div>
    );
  }
  if (error) {
    return <div className="p-6"><EmptyState title="Unable to load settings" description={error.message} action={<Button onClick={() => refetch()}>Retry</Button>} /></div>;
  }
  if (!data?.config) {
    return <div className="p-6"><EmptyState title="No configuration available" /></div>;
  }

  const config = draft ?? data.config;
  const unsaved = draft !== null;

  const update = (patch: Partial<ConfigScoring>) => setDraft({ ...config, ...patch });
  const setWeight = (key: keyof Weights, raw: string) => {
    const v = Number(raw);
    if (!Number.isNaN(v)) update({ severityWeights: { ...config.severityWeights, [key]: v } });
  };
  const setBand = (key: 'low' | 'medium' | 'high', raw: string) => {
    const v = Number(raw);
    if (Number.isNaN(v)) return;
    const next: Bands = { ...config.severityBands, [key]: v };
    update({ severityBands: { ...next, critical: next.high } }); // CRITICAL starts where HIGH ends
  };
  const setNumber = (key: 'maxCascadeDepth' | 'slotGranularityMinutes', raw: string) => {
    const v = Number(raw);
    if (!Number.isNaN(v)) update({ [key]: v });
  };

  const slider = (labelText: string, key: keyof Weights, min: number, max: number, step: number) => (
    <div className="rounded-lg border border-border bg-muted/50 p-3">
      <label className="mb-2 flex justify-between text-sm" htmlFor={`w-${key}`}>
        <span>{labelText}</span>
        <span className="font-mono">{config.severityWeights[key]}</span>
      </label>
      <input id={`w-${key}`} type="range" min={min} max={max} step={step} value={config.severityWeights[key]} disabled={!isAdmin} onChange={(e) => setWeight(key, e.target.value)} className="w-full" />
    </div>
  );
  const numberField = (id: string, labelText: string, value: number, onChange: (v: string) => void, extra: { min?: number; max?: number; step?: number; readOnly?: boolean } = {}) => (
    <div className="rounded-lg border border-border bg-muted/50 p-3">
      <label className="mb-2 block text-sm" htmlFor={id}>{labelText}</label>
      <input id={id} type="number" value={value} disabled={!isAdmin} readOnly={extra.readOnly} min={extra.min} max={extra.max} step={extra.step} onChange={(e) => onChange(e.target.value)} className="input w-full" />
    </div>
  );

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Settings</h1>
          <p className="text-muted-foreground">Severity weights, band thresholds, and cascade configuration</p>
        </div>
        <div className="flex items-center gap-2">
          {!isAdmin && <Badge variant="secondary" className="px-2 py-1">{role.replace(/_/g, ' ')} — read only</Badge>}
          <Button disabled={!unsaved || !isAdmin || mutation.isPending} onClick={() => mutation.mutate(config)}>
            <Save className="mr-2 h-4 w-4" /> {mutation.isPending ? 'Saving…' : 'Save'}
          </Button>
          <Button variant="outline" disabled={!unsaved} onClick={() => setDraft(null)}>
            <RotateCw className="mr-2 h-4 w-4" /> Reset
          </Button>
        </div>
      </div>

      {mutation.isError && (
        <div role="alert" className="flex items-center gap-3 rounded-lg border border-error/20 bg-error/10 p-3 text-sm text-error">
          <AlertTriangle className="h-4 w-4" /> Couldn’t save settings: {mutation.error.message}
        </div>
      )}
      {unsaved && isAdmin && (
        <div className="flex items-center gap-3 rounded-lg border border-warning/20 bg-warning/10 p-3 text-sm text-warning">
          <AlertTriangle className="h-4 w-4" /> You have unsaved changes. Save to apply them.
        </div>
      )}
      {!isAdmin && (
        <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/50 p-3 text-sm text-muted-foreground">
          <User className="h-4 w-4" /> Configuration editing is restricted to System Admins.
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-lg">Severity Weights</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {slider('Stranded multiplier', 'statusStranded', 1, 5, 0.1)}
            {slider('Required course weight', 'requirementRequired', 1, 3, 0.1)}
            {slider('Graduating student weight', 'graduationNear', 1, 3, 0.1)}
            {slider('Depth penalty increment', 'depthIncrement', 0, 1, 0.05)}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-lg">Severity Band Thresholds</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {numberField('band-low', 'LOW below', config.severityBands.low, (v) => setBand('low', v))}
            {numberField('band-medium', 'MEDIUM below', config.severityBands.medium, (v) => setBand('medium', v))}
            {numberField('band-high', 'HIGH below', config.severityBands.high, (v) => setBand('high', v))}
            {numberField('band-critical', 'CRITICAL at or above (follows HIGH)', config.severityBands.critical, () => undefined, { readOnly: true })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-lg">Cascade Configuration</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {numberField('cascade-depth', 'Max cascade depth', config.maxCascadeDepth, (v) => setNumber('maxCascadeDepth', v), { min: 1, max: 10 })}
            {numberField('slot-granularity', 'Slot granularity (minutes)', config.slotGranularityMinutes, (v) => setNumber('slotGranularityMinutes', v), { min: 5, max: 60, step: 5 })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-lg">Role-Based Access</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {[
              ['Configuration editing', 'System Admin only', 'SYSTEM_ADMIN', 'secondary'],
              ['Approve resolutions', 'Department Admin and above', 'DEPT_ADMIN+', 'secondary'],
              ['View reports', 'All roles', 'All', 'default'],
            ].map(([title, desc, badge, variant]) => (
              <div key={title} className="flex items-center justify-between rounded-lg bg-muted/50 p-3">
                <div>
                  <div className="text-sm font-medium">{title}</div>
                  <div className="text-xs text-muted-foreground">{desc}</div>
                </div>
                <Badge variant={variant as 'secondary' | 'default'}>{badge}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
