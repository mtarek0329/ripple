import { Link } from 'react-router-dom';
import { Check, GripVertical, AlertTriangle, X } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { cn } from '../ui/utils';
import { slotKey, slotLabel, slotOf, type Entry } from '../../lib/timetable';
import type { SlotSuggestion } from '../../lib/slotSuggestions';

const TOP_N = 5;

interface Props {
  entry: Entry;
  suggestions: SlotSuggestion[];
  canMove: boolean;
  hoverKey: string | null;
  incidentId?: string;
  onHover: (key: string | null) => void;
  onMove: (s: SlotSuggestion) => void;
  onClear: () => void;
}

export function SuggestionsPanel({ entry, suggestions, canMove, hoverKey, incidentId, onHover, onMove, onClear }: Props) {
  const { section, meeting, clash } = entry;
  const usable = suggestions.filter((s) => s.tier !== 'blocked');
  const blocked = suggestions.length - usable.length;
  const top = usable.slice(0, TOP_N);

  return (
    <Card role="region" aria-label="Suggested slots" className="xl:sticky xl:top-20">
      <CardHeader className="space-y-2 p-4 pb-2">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-base">
            {section.courseCode} {section.sectionCode}
          </CardTitle>
          <button onClick={onClear} className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Clear selection">
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          {slotLabel(slotOf(meeting))} · {section.instructorName} · {section.roomName}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {clash ? <Badge variant="error">In conflict</Badge> : <Badge variant="success">No conflict</Badge>}
          {entry.proposed && <Badge variant="violet">Proposed move</Badge>}
          {incidentId && (
            <Link to={`/incidents/${incidentId}`} className="text-xs text-primary hover:underline">
              View incident →
            </Link>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-3 p-4 pt-2">
        <h2 className="text-sm font-semibold">Best spots to move it</h2>
        {!canMove && (
          <p className="flex items-start gap-2 rounded-md bg-muted/60 p-2 text-xs text-muted-foreground">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Only admins can move meetings. You can still review the suggestions.
          </p>
        )}

        {top.length === 0 ? (
          <p className="text-sm text-muted-foreground">No free slot works for this meeting’s instructor and room.</p>
        ) : (
          <ol className="space-y-2">
            {top.map((s) => {
              const key = slotKey(s.day, s.startHour);
              return (
                <li
                  key={key}
                  onMouseEnter={() => onHover(key)}
                  onMouseLeave={() => onHover(null)}
                  onFocus={() => onHover(key)}
                  onBlur={() => onHover(null)}
                  className={cn('rounded-lg border p-3 transition-colors', hoverKey === key ? 'border-primary bg-primary/5' : 'border-border')}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={cn('flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold', s.tier === 'best' ? 'bg-success text-primary-foreground' : 'bg-muted text-foreground')}>
                        {s.rank}
                      </span>
                      <span className="text-sm font-medium">{slotLabel(s)}</span>
                    </div>
                    <Badge variant={s.tier === 'best' ? 'success' : s.tier === 'good' ? 'info' : 'warning'} aria-label={`Score ${s.score} out of 100`}>
                      {s.score}
                    </Badge>
                  </div>
                  <ul className="mt-2 space-y-1">
                    {s.notes.map((n) => (
                      <li key={n.text} className={cn('flex items-start gap-1.5 text-xs', n.tone === 'warn' ? 'text-warning' : 'text-muted-foreground')}>
                        {n.tone === 'warn' ? <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" /> : <Check className="mt-0.5 h-3 w-3 shrink-0 text-success" />}
                        {n.text}
                      </li>
                    ))}
                  </ul>
                  <Button size="sm" variant="outline" className="mt-2 w-full" disabled={!canMove} onClick={() => onMove(s)} aria-label={`Move to ${slotLabel(s)}`}>
                    Move here
                  </Button>
                </li>
              );
            })}
          </ol>
        )}

        {blocked > 0 && <p className="text-xs text-muted-foreground">{blocked} other slots are blocked by an instructor or room clash.</p>}
        {canMove && (
          <p className="flex items-center gap-1.5 border-t border-border pt-3 text-xs text-muted-foreground">
            <GripVertical className="h-3.5 w-3.5" /> Or drag the meeting onto a highlighted slot.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
