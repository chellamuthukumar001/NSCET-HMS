import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Search, CheckCircle2, Circle, X } from 'lucide-react';
import { useDebounce } from '../../hooks/useFetch';
import { fmtDateTime } from '../../utils/format';

export function Tabs({ tabs, value, onChange, className }) {
  return (
    <div className={clsx('flex gap-1 overflow-x-auto border-b border-slate-200/80', className)} role="tablist">
      {tabs.map((t) => {
        const active = value === t.value;
        return (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.value)}
            className={clsx(
              '-mb-px flex cursor-pointer items-center gap-2 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm font-medium transition-all duration-150',
              active
                ? 'border-brand-600 text-brand-700'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800',
            )}
          >
            {t.label}
            {t.count !== undefined && (
              <span
                className={clsx(
                  'rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums transition-colors',
                  active ? 'bg-brand-100 text-brand-700' : 'bg-slate-100 text-slate-600',
                )}
              >
                {t.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Debounced search box: calls onSearch (or onChange) after the user stops typing. */
export function SearchInput({ value = '', onSearch, onChange, placeholder = 'Search…', className }) {
  const [text, setText] = useState(value);
  const debounced = useDebounce(text);
  const callback = onSearch || onChange;

  useEffect(() => {
    setText(value ?? '');
  }, [value]);

  useEffect(() => {
    if (debounced !== value) callback?.(debounced);
  }, [debounced]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={clsx('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={clsx('input pl-9', text && 'pr-8')}
      />
      {text && (
        <button
          type="button"
          onClick={() => {
            setText('');
            callback?.('');
          }}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-0.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
          aria-label="Clear search"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

/** Compact select for filter bars. */
export function FilterSelect({ value, onChange, options = [], placeholder, className, label }) {
  const hasEmptyOption = options.some((o) => typeof o === 'object' && o.value === '');
  return (
    <select
      aria-label={label || placeholder || 'Filter'}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
      className={clsx('input w-auto min-w-[8.5rem] py-1.5 pr-8 text-sm', className)}
    >
      {(placeholder !== undefined || !hasEmptyOption) && <option value="">{placeholder ?? 'All'}</option>}
      {options.map((o) => (typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
    </select>
  );
}

export function FilterBar({ children, className }) {
  return (
    <div className={clsx('flex flex-wrap items-center gap-2.5 border-b border-slate-100 bg-slate-50/40 p-3.5', className)}>
      {children}
    </div>
  );
}

/** Vertical lifecycle timeline. steps: [{ title, time, done, note, tone }] */
export function Timeline({ steps }) {
  return (
    <ol className="relative space-y-4">
      {steps.map((s, i) => (
        <li key={i} className="relative flex gap-3.5">
          {i < steps.length - 1 && (
            <span className={clsx('absolute left-[9px] top-6 h-[calc(100%-4px)] w-0.5 rounded-full', s.done ? 'bg-emerald-200' : 'bg-slate-200')} aria-hidden />
          )}
          {s.done ? (
            <CheckCircle2 className={clsx('relative h-5 w-5 shrink-0 rounded-full bg-white', s.tone === 'red' ? 'text-red-500' : 'text-emerald-500')} aria-hidden />
          ) : (
            <Circle className="relative h-5 w-5 shrink-0 rounded-full bg-white text-slate-300" aria-hidden />
          )}
          <div className="min-w-0 pb-1">
            <p className={clsx('text-sm font-medium', s.done ? 'text-slate-800' : 'text-slate-400')}>{s.title}</p>
            {s.time && <p className="text-xs text-slate-500">{fmtDateTime(s.time)}{s.by ? ` · ${s.by}` : ''}</p>}
            {s.note && <p className="mt-1 rounded-lg bg-slate-50 px-2.5 py-1.5 text-sm text-slate-600">{s.note}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

const AVATAR_SIZES = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-9 w-9 text-xs',
  lg: 'h-11 w-11 text-sm',
};

export function Avatar({ name, src, size = 'sm', className }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const initials = (name || '?').split(' ').filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?';
  const sizeCls = AVATAR_SIZES[size] || AVATAR_SIZES.sm;
  const resolvedSrc = src && src.startsWith('/uploads/') ? `/api${src}` : src;
  if (resolvedSrc && failedSrc !== resolvedSrc) {
    return (
      <img
        src={resolvedSrc}
        alt={name || 'Avatar'}
        onError={() => setFailedSrc(resolvedSrc)}
        className={clsx('inline-flex shrink-0 rounded-full border border-slate-200 object-cover shadow-2xs', sizeCls, className)}
      />
    );
  }
  return (
    <span
      className={clsx('inline-flex shrink-0 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-700 ring-1 ring-brand-200/60', sizeCls, className)}
      aria-hidden
    >
      {initials}
    </span>
  );
}
