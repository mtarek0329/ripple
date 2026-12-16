import * as React from 'react';
import { cn } from './utils';

const badgeVariants = (variant: string) => {
  const base = 'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors';
  const variants: Record<string, string> = {
    default: 'border-transparent bg-primary text-primary-foreground hover:bg-primary/80',
    secondary: 'border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80',
    destructive: 'border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80',
    outline: 'border-border text-foreground',
    success: 'border-transparent bg-success/10 text-success border-success/20',
    warning: 'border-transparent bg-warning/10 text-warning border-warning/20',
    error: 'border-transparent bg-error/10 text-error border-error/20',
    info: 'border-transparent bg-info/10 text-info border-info/20',
    low: 'border-transparent bg-severity-low/10 text-severity-low border-severity-low/20',
    medium: 'border-transparent bg-severity-medium/10 text-severity-medium border-severity-medium/20',
    high: 'border-transparent bg-severity-high/10 text-severity-high border-severity-high/20',
    critical: 'border-transparent bg-error text-error-foreground',
    violet: 'border-transparent bg-violet-light text-violet',
    locked: 'border-transparent bg-[#F5E6D0] text-[#92400E] border-[#D97706]',
  };
  return cn(base, variants[variant]);
};

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning' | 'error' | 'info' | 'low' | 'medium' | 'high' | 'critical' | 'locked' | 'violet';
}

const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(({ className, variant = 'default', ...props }, ref) => (
  <span ref={ref} className={cn(badgeVariants(variant), className)} {...props} />
));
Badge.displayName = 'Badge';

export { Badge, badgeVariants };