import { useMemo, useState, type DragEvent, type KeyboardEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { cn } from '../components/ui/utils';
import { SuggestionsPanel } from '../components/timetable/SuggestionsPanel';
import { api } from '../api/client';
import { canApprove, useRole } from '../lib/role';
import { evaluateSlots, type SlotSuggestion, type Tier } from '../lib/slotSuggestions';
import { DAYS, HOURS, applyMoves, buildGrid, coversHour, slotKey, slotLabel, slotOf, type Entry, type Move } from '../lib/timetable';

const VERSIONS = [{ value: 3, label: 'v3.1 (Current)' }, { value: 2, label: 'v3.0' }];

const DEPT_COLORS: Record<string, string> = {
  'dep-cs': 'border-blue-500 bg-blue-500/20 text-blue-700 dark:text-blue-300',
  'dep-math': 'border-violet-500 bg-violet-500/20 text-violet-700 dark:text-violet-300',
  'dep-phys': 'border-emerald-500 bg-emerald-500/20 text-emerald-700 dark:text-emerald-300',
  'dep-eng': 'border-amber-500 bg-amber-500/20 text-amber-700 dark:text-amber-300',
  'dep-bio': 'border-rose-500 bg-rose-500/20 text-rose-700 dark:text-rose-300',
};
const LEGEND = [
  ['dep-cs', 'Computer Science'], ['dep-math', 'Mathematics'], ['dep-phys', 'Physics'], ['dep-eng', 'Engineering'], ['dep-bio', 'Biology'],
] as const;

// How a candidate drop target is drawn while a conflicting meeting is selected.
const TIER_CELL: Record<Tier, string> = {
  best: 'bg-success/10 ring-2 ring-inset ring-success',
  good: 'bg-success/5 ring-1 ring-inset ring-success/50',
  poor: 'bg-warning/5 ring-1 ring-inset ring-warning/60',
  blocked: 'bg-muted/60 opacity-60',
};

export function TimetableBoardPage() {
  const { role } = useRole();
  const canMove = canApprove(role);

  const [version, setVersion] = useState(3);
  const [moves, setMoves] = useState<Move[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const timetable = useQuery({ queryKey: ['timetable', version], queryFn: () => api.getTimetable({ version }) });
  const conflicts = useQuery({ queryKey: ['conflicts', 'all-for-board'], queryFn: () => api.getConflicts({ limit: 200 }) });

  // Staged moves are layered over the server data, so the grid and clash markers update instantly.
  const sections = useMemo(() => applyMoves(timetable.data?.sections ?? [], moves), [timetable.data, moves]);
  const movedIds = useMemo(() => new Set(moves.map((m) => m.meetingId)), [moves]);
  const grid = useMemo(() => buildGrid(sections, movedIds), [sections, movedIds]);

  const selected: Entry | null = useMemo(() => {
    if (!selectedId) return null;
    for (const entries of grid.values()) {
      const hit = entries.find((e) => e.meeting.id === selectedId);
      if (hit) return hit;
    }
    return null;
  }, [grid, selectedId]);

  const suggestions = useMemo(() => (selectedId ? evaluateSlots(sections, selectedId) : []), [sections, selectedId]);
  const suggestionAt = useMemo(() => new Map(suggestions.map((s) => [slotKey(s.day, s.startHour), s] as const)), [suggestions]);
  const hovered = hoverKey ? suggestionAt.get(hoverKey) : undefined;

  const clashingMeetings = useMemo(() => {
    const ids = new Set<string>();
    grid.forEach((entries) => entries.forEach((e) => e.clash && ids.add(e.meeting.id)));
    return ids.size;
  }, [grid]);

  const incidentId = selected ? conflicts.data?.data.find((c) => c.involvedSections.includes(selected.section.id))?.id : undefined;

  const select = (id: string) => { setSelectedId(id); setNotice(null); };
  const clearSelection = () => { setSelectedId(null); setHoverKey(null); setDragging(false); };

  const stageMove = (s: SlotSuggestion) => {
    if (!selected || !canMove) return;
    const to = { day: s.day, startTime: s.startTime, endTime: s.endTime };
    setMoves((m) => [...m, { sectionId: selected.section.id, meetingId: selected.meeting.id, from: slotOf(selected.meeting), to }]);
    setNotice(`Previewing ${selected.section.courseCode} ${selected.section.sectionCode} at ${slotLabel(s)}.`);
    clearSelection();
  };

  const onDragStart = (e: DragEvent<HTMLDivElement>, entry: Entry) => {
    e.dataTransfer.setData('text/plain', entry.meeting.id);
    e.dataTransfer.effectAllowed = 'move';
    select(entry.meeting.id);
    setDragging(true);
  };

  const onDrop = (e: DragEvent<HTMLTableCellElement>, day: number, hour: number) => {
    e.preventDefault();
    setDragging(false);
    setHoverKey(null);
    const s = suggestionAt.get(slotKey(day, hour));
    if (!s) {
      setNotice('Can’t drop there: that is the meeting’s current slot, or it would run past 18:00.');
    } else if (s.tier === 'blocked') {
      setNotice(`Can’t move to ${slotLabel(s)}: ${s.notes.map((n) => n.text).join('; ')}.`);
    } else {
      stageMove(s);
    }
  };

  const onChipKey = (e: KeyboardEvent<HTMLDivElement>, id: string) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(id); }
    if (e.key === 'Escape') clearSelection();
  };

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h1 className="text-2xl font-bold">Timetable Board</h1>
        <p className="text-muted-foreground">
          {canMove ? 'Drag a conflicting meeting to see the best places to move it' : 'Weekly grid view with conflict markers'}
        </p>
      </div>
      <select aria-label="Timetable version" className="input w-auto" value={version} onChange={(e) => { setVersion(Number(e.target.value)); setMoves([]); clearSelection(); }}>
        {VERSIONS.map((v) => <option key={v.value} value={v.value}>{v.label}</option>)}
      </select>
    </div>
  );

  if (timetable.isLoading) {
    return (
      <div className="space-y-6 p-6">
        {header}
        <div className="grid h-[600px] grid-cols-5 gap-2">
          {DAYS.map((d) => (
            <div key={d} className="flex flex-col gap-2">
              <div className="rounded-lg bg-muted p-2 text-center font-bold">{d}</div>
              {HOURS.slice(0, 5).map((h) => <Skeleton key={h} className="h-24 rounded-lg" />)}
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (timetable.error) {
    return <div className="p-6"><EmptyState title="Unable to load timetable" description={timetable.error.message} action={<Button onClick={() => timetable.refetch()}>Retry</Button>} /></div>;
  }

  return (
    <div className="space-y-4 p-6">
      {header}

      {moves.length > 0 && (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-lg border border-primary/20 bg-primary/10 p-3 text-sm">
          <span className="font-medium">{moves.length} proposed move{moves.length === 1 ? '' : 's'}</span>
          <span className="text-muted-foreground">Preview only — nothing is saved.</span>
          <span>{clashingMeetings === 0 ? 'No meetings in conflict' : `${clashingMeetings} meeting${clashingMeetings === 1 ? '' : 's'} still in conflict`}</span>
          <span className="ml-auto flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setMoves((m) => m.slice(0, -1))}>Undo last</Button>
            <Button size="sm" variant="ghost" onClick={() => setMoves([])}>Reset all</Button>
          </span>
        </div>
      )}
      {notice && <p role="alert" className="rounded-lg border border-border bg-muted/60 p-3 text-sm">{notice}</p>}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="w-20 p-3 text-left font-semibold text-muted-foreground">Time</th>
                  {DAYS.map((day) => <th key={day} className="p-3 text-center font-semibold uppercase tracking-wider text-muted-foreground">{day}</th>)}
                </tr>
              </thead>
              <tbody>
                {HOURS.map((hour) => (
                  <tr key={hour} className="border-b border-border">
                    <td className="w-20 bg-muted/30 p-3 font-medium text-muted-foreground">{hour}:00</td>
                    {DAYS.map((day, di) => {
                      const key = slotKey(di + 1, hour);
                      const entries = grid.get(key) ?? [];
                      const suggestion = suggestionAt.get(key);
                      // Rows a hovered suggestion would occupy after its first row.
                      const inHoverSpan =
                        hovered && hovered.day === di + 1 && coversHour({ startTime: hovered.startTime, endTime: hovered.endTime }, hour) && hovered.startHour !== hour;
                      const isTarget = dragging && hoverKey === key;
                      return (
                        <td
                          key={day}
                          data-slot={key}
                          onDragOver={dragging ? (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; } : undefined}
                          onDragEnter={dragging ? () => setHoverKey(key) : undefined}
                          onDrop={dragging ? (e) => onDrop(e, di + 1, hour) : undefined}
                          className={cn(
                            'relative h-24 border-r border-border p-2 align-top transition-colors last:border-r-0',
                            suggestion && TIER_CELL[suggestion.tier],
                            inHoverSpan && 'bg-primary/10',
                            isTarget && 'outline outline-2 -outline-offset-2 outline-primary',
                          )}
                        >
                          {suggestion && suggestion.tier !== 'blocked' && (
                            <span className={cn('pointer-events-none absolute right-1 top-1 rounded-full px-1.5 text-[10px] font-bold', suggestion.tier === 'best' ? 'bg-success text-primary-foreground' : 'bg-muted text-muted-foreground')}>
                              {suggestion.rank && suggestion.rank <= 3 ? `#${suggestion.rank} · ` : ''}{suggestion.score}
                            </span>
                          )}
                          {entries.length === 0 ? (
                            <div className="flex h-full items-center justify-center text-[10px] text-muted-foreground">—</div>
                          ) : (
                            <div className="flex flex-col gap-1">
                              {entries.map((entry) => {
                                const { section, meeting, clash, proposed } = entry;
                                const interactive = clash || proposed;
                                const isSelected = selectedId === meeting.id;
                                return (
                                  <div
                                    key={`${section.id}-${meeting.id}`}
                                    title={`${section.courseCode} ${section.sectionCode} — ${section.instructorName}, ${section.roomName}`}
                                    {...(interactive && {
                                      role: 'button',
                                      tabIndex: 0,
                                      'aria-pressed': isSelected,
                                      'aria-label': `${section.courseCode} ${section.sectionCode}, ${DAYS[meeting.dayOfWeek - 1]} ${meeting.startTime}–${meeting.endTime}${clash ? ', in conflict' : ', proposed move'}. Press Enter to see suggested slots.`,
                                      onClick: () => select(meeting.id),
                                      onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => onChipKey(e, meeting.id),
                                    })}
                                    draggable={canMove && interactive}
                                    onDragStart={canMove && interactive ? (e) => onDragStart(e, entry) : undefined}
                                    onDragEnd={() => setDragging(false)}
                                    className={cn(
                                      'truncate rounded-md border p-1 text-xs font-medium',
                                      clash ? 'border-error bg-error/10 text-error' : (DEPT_COLORS[section.departmentId] ?? 'border-border bg-muted text-foreground'),
                                      proposed && 'border-dashed ring-1 ring-violet',
                                      interactive && 'cursor-pointer hover:brightness-95',
                                      interactive && canMove && 'active:cursor-grabbing',
                                      isSelected && 'ring-2 ring-primary',
                                    )}
                                  >
                                    <div className="flex items-center gap-1">
                                      <span className={clash ? 'font-bold' : undefined}>{section.courseCode}</span>
                                      <span className="text-[10px] opacity-80">{section.sectionCode}</span>
                                      {clash && <span className="text-[10px] font-bold" aria-label="Conflict">!</span>}
                                      {proposed && <span className="text-[10px] font-semibold text-violet">moved</span>}
                                    </div>
                                    <span className="text-[10px] opacity-80">{meeting.startTime}–{meeting.endTime}</span>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-4 border-t border-border bg-muted/50 p-4">
            <span className="flex items-center gap-2 text-xs text-muted-foreground"><span className="h-3 w-3 rounded border border-error bg-error/10" />Conflict (shared instructor or room)</span>
            <span className="flex items-center gap-2 text-xs text-muted-foreground"><span className="h-3 w-3 rounded ring-2 ring-success" />Best slot</span>
            <span className="flex items-center gap-2 text-xs text-muted-foreground"><span className="h-3 w-3 rounded ring-1 ring-warning/60" />Possible, with trade-offs</span>
            {LEGEND.map(([id, name]) => (
              <span key={id} className="flex items-center gap-2 text-xs text-muted-foreground"><span className={cn('h-3 w-3 rounded border', DEPT_COLORS[id])} />{name}</span>
            ))}
          </div>
        </div>

        <aside aria-label="Slot suggestions">
          {selected ? (
            <SuggestionsPanel entry={selected} suggestions={suggestions} canMove={canMove} hoverKey={hoverKey} incidentId={incidentId} onHover={setHoverKey} onMove={stageMove} onClear={clearSelection} />
          ) : (
            <div className="rounded-lg border border-dashed border-border bg-card p-4 text-sm text-muted-foreground xl:sticky xl:top-20">
              <p className="mb-1 font-medium text-foreground">Resolve a conflict</p>
              Select a meeting marked “!” {canMove ? '— or drag it —' : ''} to see ranked alternative slots. Scores come from instructor and room availability, overlapping sections, lunch, and how far the meeting moves.
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
