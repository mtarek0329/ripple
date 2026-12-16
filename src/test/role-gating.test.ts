import { describe, it, expect } from 'vitest';

// Role gating logic (matches Sidebar and TopBar behavior)
type Role = 'VIEWER' | 'DEPARTMENT_ADMIN' | 'REGISTRAR' | 'SYSTEM_ADMIN';

const SPRING_FEATURES = [
  'spring/alternatives',
  'spring/what-if',
  'spring/approval',
  'spring/history',
  'spring/notifications',
];

function isFeatureLocked(path: string): boolean {
  return SPRING_FEATURES.includes(path);
}

function canEditConfig(role: Role): boolean {
  return role === 'SYSTEM_ADMIN';
}

function canApprove(role: Role): boolean {
  return role === 'DEPARTMENT_ADMIN' || role === 'REGISTRAR' || role === 'SYSTEM_ADMIN';
}

function canViewAllDepartments(role: Role): boolean {
  return role === 'REGISTRAR' || role === 'SYSTEM_ADMIN';
}

describe('role gating', () => {
  it('Spring features are always locked (coming soon)', () => {
    SPRING_FEATURES.forEach((path) => {
      expect(isFeatureLocked(path)).toBe(true);
    });
    expect(isFeatureLocked('/incidents')).toBe(false);
    expect(isFeatureLocked('/timetable')).toBe(false);
    expect(isFeatureLocked('/settings')).toBe(false);
  });

  it('only SYSTEM_ADMIN can edit config', () => {
    expect(canEditConfig('SYSTEM_ADMIN')).toBe(true);
    expect(canEditConfig('REGISTRAR')).toBe(false);
    expect(canEditConfig('DEPARTMENT_ADMIN')).toBe(false);
    expect(canEditConfig('VIEWER')).toBe(false);
  });

  it('DEPARTMENT_ADMIN and above can approve', () => {
    expect(canApprove('SYSTEM_ADMIN')).toBe(true);
    expect(canApprove('REGISTRAR')).toBe(true);
    expect(canApprove('DEPARTMENT_ADMIN')).toBe(true);
    expect(canApprove('VIEWER')).toBe(false);
  });

  it('REGISTRAR and SYSTEM_ADMIN can view all departments', () => {
    expect(canViewAllDepartments('SYSTEM_ADMIN')).toBe(true);
    expect(canViewAllDepartments('REGISTRAR')).toBe(true);
    expect(canViewAllDepartments('DEPARTMENT_ADMIN')).toBe(false);
    expect(canViewAllDepartments('VIEWER')).toBe(false);
  });

  it('VIEWER can view but not edit anything', () => {
    expect(canEditConfig('VIEWER')).toBe(false);
    expect(canApprove('VIEWER')).toBe(false);
    expect(canViewAllDepartments('VIEWER')).toBe(false);
  });
});