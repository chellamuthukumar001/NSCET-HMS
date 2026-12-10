import clsx from 'clsx';
import { Inbox, AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import Button from './Button';

export function Skeleton({ className }) {
  return <div className={clsx('skeleton rounded-lg', className)} aria-hidden />;
}

export function SkeletonCards({ count = 4 }) {
  return (
    <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title = 'Nothing here yet', message, action, className }) {
  return (
    <div className={clsx('flex flex-col items-center justify-center px-4 py-12 text-center', className)}>
      <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 ring-1 ring-slate-200/70">
        <Icon className="h-6 w-6 text-slate-400" aria-hidden />
      </div>
      <p className="text-sm font-semibold text-slate-800">{title}</p>
      {message && <p className="mt-1 max-w-sm text-sm text-slate-500">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry, className }) {
  return (
    <div role="alert" className={clsx('flex flex-col items-center justify-center rounded-2xl border border-red-200/80 bg-red-50/60 px-4 py-8 text-center', className)}>
      <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl bg-red-100 text-red-600">
        <AlertCircle className="h-5 w-5" aria-hidden />
      </div>
      <p className="text-sm font-semibold text-red-900">{error?.status === 403 ? 'You do not have access to this information' : 'Could not load data'}</p>
      <p className="mt-1 text-sm text-red-700/90">{error?.message}</p>
      {onRetry && error?.status !== 403 && <Button variant="secondary" size="sm" icon={RefreshCw} className="mt-3.5" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

export function Spinner({ className }) {
  return <Loader2 className={clsx('h-5 w-5 animate-spin text-brand-600', className)} aria-label="Loading" />;
}

export function PageLoader() {
  return (
    <div className="flex h-64 flex-col items-center justify-center gap-2.5 text-slate-400">
      <Spinner className="h-7 w-7" />
      <span className="text-xs font-medium">Loading…</span>
    </div>
  );
}
