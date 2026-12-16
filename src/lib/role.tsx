import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import type { Role } from '../api/types';

export const ROLES: Role[] = ['VIEWER', 'DEPARTMENT_ADMIN', 'REGISTRAR', 'SYSTEM_ADMIN'];

export const canEditConfig = (role: Role) => role === 'SYSTEM_ADMIN';
export const canApprove = (role: Role) => role !== 'VIEWER';

interface RoleContextValue {
  role: Role;
  /** Dev-only override used by the role switcher in the top bar. */
  setRole: (role: Role) => void;
  isLoading: boolean;
}

const RoleContext = createContext<RoleContextValue | null>(null);

/** Role comes from GET /me; the dev switcher can override it locally. */
export function RoleProvider({ children }: { children: ReactNode }) {
  const { data, isLoading } = useQuery({ queryKey: ['me'], queryFn: () => api.getMe(), staleTime: Infinity });
  // The override remembers which server role it was made against, so a fresh /me result discards it.
  const [override, setOverride] = useState<{ role: Role; base: Role } | null>(null);
  const serverRole = data?.user.role ?? 'VIEWER';
  const role = override && override.base === serverRole ? override.role : serverRole;

  const value = useMemo(
    () => ({ role, setRole: (r: Role) => setOverride({ role: r, base: serverRole }), isLoading }),
    [role, serverRole, isLoading],
  );
  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
}

export function useRole(): RoleContextValue {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error('useRole must be used inside <RoleProvider>');
  return ctx;
}
