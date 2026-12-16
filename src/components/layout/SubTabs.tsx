import { Link, Outlet, useLocation, useParams } from 'react-router-dom';
import { Activity, BarChart3, Users } from 'lucide-react';
import type { ElementType } from 'react';
import { cn } from '../ui/utils';

const SUB_TABS: Array<{ base: string; label: string; icon: ElementType }> = [
  { base: '/impact', label: 'Impact', icon: BarChart3 },
  { base: '/heatmap', label: 'Heatmap', icon: Activity },
  { base: '/students', label: 'Students', icon: Users },
];

export function SubTabs({ candidateId }: { candidateId: string }) {
  const { pathname } = useLocation();
  return (
    <nav aria-label="Candidate views" className="sticky top-16 z-30 flex w-full gap-6 overflow-x-auto border-b border-border bg-background/95 px-6 backdrop-blur">
      {SUB_TABS.map(({ base, label, icon: Icon }) => {
        const to = `${base}/${candidateId}`;
        const active = pathname.startsWith(to);
        return (
          <Link
            key={label}
            to={to}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex items-center gap-2 border-b-2 px-1 py-3 text-sm font-medium transition-colors',
              active ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground',
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Layout route for /impact|/heatmap|/students/:candidateId — adds the tab strip above the page. */
export function CandidateLayout() {
  const { candidateId = '' } = useParams();
  return (
    <>
      <SubTabs candidateId={candidateId} />
      <Outlet />
    </>
  );
}
