import clsx from 'clsx';
import { Link } from 'react-router-dom';

export function Card({ title, subtitle, actions, children, className, bodyClassName, icon: Icon }) {
  return (
    <section className={clsx('card min-w-0', className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-2 rounded-t-2xl border-b border-slate-200/50 bg-white/35 px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            {Icon && (
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/80 bg-white/75 text-slate-500 shadow-2xs">
                <Icon className="h-4 w-4" aria-hidden />
              </span>
            )}
            <div className="min-w-0">
              <h3 className="truncate text-sm font-semibold text-slate-900">{title}</h3>
              {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
            </div>
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={clsx('p-5', bodyClassName)}>{children}</div>
    </section>
  );
}

const TONES = {
  default: 'text-slate-900',
  red: 'text-red-600',
  orange: 'text-orange-600',
  yellow: 'text-amber-600',
  green: 'text-emerald-600',
  blue: 'text-blue-600',
};
const ICON_BG = {
  default: 'bg-slate-100 text-slate-600 ring-slate-200/70',
  red: 'bg-red-50 text-red-600 ring-red-100',
  orange: 'bg-orange-50 text-orange-600 ring-orange-100',
  yellow: 'bg-amber-50 text-amber-600 ring-amber-100',
  green: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
  blue: 'bg-blue-50 text-blue-600 ring-blue-100',
};

export function StatCard({ label, value, hint, icon: Icon, tone = 'default', to, className }) {
  const body = (
    <div
      className={clsx(
        'card flex h-full items-start justify-between gap-3 p-4 transition-all duration-200',
        to && 'hover:-translate-y-0.5 hover:border-blue-200/80 hover:bg-white/88 hover:shadow-[0_12px_30px_-8px_rgba(22,75,154,0.14)]',
        className,
      )}
    >
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</p>
        <p className={clsx('mt-1.5 text-2xl font-bold tracking-tight tabular-nums', TONES[tone])}>{value}</p>
        {hint && <p className="mt-1 truncate text-xs text-slate-500">{hint}</p>}
      </div>
      {Icon && (
        <div className={clsx('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset', ICON_BG[tone])}>
          <Icon className="h-5 w-5" aria-hidden />
        </div>
      )}
    </div>
  );
  return to ? <Link to={to} className="block h-full">{body}</Link> : body;
}

export function Meter({ value, tone, className }) {
  const v = Math.max(0, Math.min(100, Number(value) || 0));
  const color = tone || (v >= 85 ? 'bg-emerald-500' : v >= 70 ? 'bg-amber-500' : 'bg-red-500');
  return (
    <div className={clsx('h-2 w-full overflow-hidden rounded-full bg-slate-100', className)} role="meter" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
      <div className={clsx('h-full rounded-full transition-all duration-500 ease-out', color)} style={{ width: `${v}%` }} />
    </div>
  );
}

export function DefinitionList({ items, cols = 2 }) {
  return (
    <dl className={clsx('grid gap-x-6 gap-y-3.5', cols === 3 ? 'sm:grid-cols-3' : cols === 1 ? '' : 'sm:grid-cols-2')}>
      {items.filter(Boolean).map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-xs font-medium text-slate-500">{k}</dt>
          <dd className="mt-0.5 break-words text-sm font-medium text-slate-800">{v ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}
