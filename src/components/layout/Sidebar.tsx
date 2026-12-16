import { Link, useLocation } from 'react-router-dom';
import { Activity, Bell, Calendar, Clock, LayoutDashboard, Settings as SettingsIcon, ShieldAlert, X } from 'lucide-react';
import type { ElementType } from 'react';
import { Badge } from '../ui/Badge';
import { cn } from '../ui/utils';
import { useRole } from '../../lib/role';

interface NavItem {
  path: string;
  label: string;
  icon: ElementType;
  locked?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { path: '/incidents', label: 'Disruption Incidents', icon: LayoutDashboard },
  { path: '/timetable', label: 'Timetable Board', icon: Calendar },
  { path: '/spring/alternatives', label: 'Alternatives A/B/C', icon: Activity, locked: true },
  { path: '/spring/what-if', label: 'What-If Sandbox', icon: ShieldAlert, locked: true },
  { path: '/spring/approval', label: 'Approval Workflow', icon: Clock, locked: true },
  { path: '/spring/history', label: 'History & Undo', icon: Activity, locked: true },
  { path: '/spring/notifications', label: 'Notifications', icon: Bell, locked: true },
  { path: '/settings', label: 'Settings', icon: SettingsIcon },
];

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const { pathname } = useLocation();
  const { role } = useRole();
  const roleLabel = role.replace(/_/g, ' ');

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-border bg-card transition-transform duration-300 ease-out',
        'lg:static lg:translate-x-0',
        isOpen ? 'translate-x-0' : '-translate-x-full',
      )}
    >
      <div className="flex items-center justify-between border-b border-border p-6">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
            <span className="text-sm font-bold text-primary-foreground">S</span>
          </div>
          <span className="text-xl font-bold tracking-tight">
            Schedule<span className="text-primary">Resolver</span>
          </span>
        </div>
        <button onClick={onClose} className="p-2 text-muted-foreground hover:text-foreground lg:hidden" aria-label="Close sidebar">
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-4" aria-label="Main">
        {NAV_ITEMS.map(({ path, label, icon: Icon, locked }) => {
          const active = pathname === path || pathname.startsWith(`${path}/`);
          const base = 'flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors';

          if (locked) {
            return (
              <div key={path} className={cn(base, 'cursor-not-allowed border border-tan bg-tan/10 opacity-60')} title="Coming in Spring" aria-disabled="true">
                <Icon className="h-5 w-5 shrink-0" />
                <span className="truncate">{label}</span>
                <Badge variant="locked" className="ml-auto px-2 py-0.5 text-[10px]">Soon</Badge>
              </div>
            );
          }
          return (
            <Link
              key={path}
              to={path}
              onClick={onClose}
              aria-current={active ? 'page' : undefined}
              className={cn(base, active ? 'border border-primary/20 bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}
            >
              <Icon className="h-5 w-5 shrink-0" />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border p-4">
        <div className="flex items-center gap-3 rounded-lg bg-muted/50 p-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-sm font-medium text-primary">
            {role.charAt(0)}
          </div>
          <div className="flex flex-col items-start gap-1">
            <div className="text-sm font-medium">Staff User</div>
            <Badge variant={role === 'SYSTEM_ADMIN' ? 'default' : 'secondary'} className="px-2 py-0.5 text-[10px]">{roleLabel}</Badge>
          </div>
        </div>
      </div>
    </aside>
  );
}
