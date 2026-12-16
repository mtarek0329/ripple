import * as React from 'react';
import { AlertTriangle, Inbox } from 'lucide-react';
import { cn } from './utils';

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactElement;
  className?: string;
}

export function EmptyState({ title, description, icon, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center text-center py-12', className)}>
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted p-3 mb-4">
        {icon || <Inbox className="h-6 w-6 text-muted-foreground" />}
      </div>
      <h3 className="text-lg font-semibold">{title}</h3>
      {description && <p className="text-muted-foreground mt-2">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function ErrorState({ title, description, onRetry }: { title: string; description?: string; onRetry?: () => void }) {
  return (
    <EmptyState
      title={title}
      description={description}
      icon={<AlertTriangle className="h-6 w-6 text-destructive" />}
      action={
        onRetry ? (
          <button onClick={onRetry} className="btn-primary">
            Try again
          </button>
        ) : undefined
      }
    />
  );
}