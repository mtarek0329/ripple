import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Menu, Moon, Sun, ChevronDown } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Drawer, DrawerBody, DrawerContent, DrawerHeader, DrawerTitle } from '../ui/Drawer';
import { cn } from '../ui/utils';
import { ROLES, useRole } from '../../lib/role';

const SEMESTERS = ['Fall 2026', 'Spring 2027', 'Summer 2027'];
const VERSION_LABEL = 'v3.1 (Current)';

const titleCase = (seg: string) => seg.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export function TopBar({ onToggleSidebar }: { onToggleSidebar: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const { role, setRole } = useRole();
  const { pathname } = useLocation();

  const segments = pathname.split('/').filter(Boolean);
  const crumbs = segments.map((seg, i) => ({ label: titleCase(seg), path: `/${segments.slice(0, i + 1).join('/')}` }));

  const toggleTheme = () => {
    const next = !dark;
    document.documentElement.classList.toggle('dark', next);
    setDark(next);
  };

  return (
    <header className="sticky top-0 z-40 flex h-16 items-center gap-4 border-b border-border bg-background/95 px-4 backdrop-blur">
      <button onClick={onToggleSidebar} className="inline-flex items-center justify-center rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground lg:hidden" aria-label="Toggle sidebar">
        <Menu className="h-5 w-5" />
      </button>

      <nav aria-label="Breadcrumb" className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto text-sm">
        <Link to="/incidents" className={cn('shrink-0', crumbs.length === 0 ? 'text-primary' : 'text-muted-foreground hover:text-foreground')}>
          Dashboard
        </Link>
        {crumbs.map((c) => (
          <span key={c.path} className="flex shrink-0 items-center gap-1 text-muted-foreground">
            <ChevronRight className="h-3 w-3" />
            <Link to={c.path} className="hover:text-foreground">{c.label}</Link>
          </span>
        ))}
      </nav>

      <div className="flex items-center gap-3">
        <label className="hidden items-center gap-2 text-xs font-medium text-muted-foreground md:flex">
          Semester
          <select defaultValue={SEMESTERS[0]} className="cursor-pointer rounded border border-border bg-card px-2 py-1 text-sm text-foreground">
            {SEMESTERS.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <Badge variant="outline" className="hidden px-2 py-0.5 md:inline-flex">{VERSION_LABEL}</Badge>
        <div className="h-6 w-px bg-border" />
        <button onClick={toggleTheme} className="inline-flex items-center justify-center rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Toggle theme">
          {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
        <button onClick={() => setMenuOpen(true)} className="inline-flex items-center gap-1 rounded-md p-1 text-muted-foreground hover:bg-muted" aria-label="User menu">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{role.charAt(0)}</span>
          <ChevronDown className="h-4 w-4" />
        </button>
      </div>

      <Drawer open={menuOpen} onOpenChange={setMenuOpen}>
        <DrawerContent>
          <DrawerHeader><DrawerTitle>User Account</DrawerTitle></DrawerHeader>
          <DrawerBody className="space-y-4">
            <div className="flex items-center gap-3 rounded-lg bg-muted/50 p-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground">{role.charAt(0)}</span>
              <div>
                <div className="text-sm font-medium">Staff User</div>
                <div className="text-xs text-muted-foreground">staff@university.edu</div>
              </div>
            </div>
            <div className="border-t border-border pt-3">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Dev role switcher</div>
              <div className="space-y-1">
                {ROLES.map((r) => (
                  <button
                    key={r}
                    onClick={() => { setRole(r); setMenuOpen(false); }}
                    className={cn('flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors', role === r ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}
                  >
                    <span>{r.replace(/_/g, ' ')}</span>
                    {role === r && <span className="text-xs font-bold">Active</span>}
                  </button>
                ))}
              </div>
            </div>
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </header>
  );
}
