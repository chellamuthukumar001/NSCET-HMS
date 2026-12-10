import clsx from 'clsx';
import { Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';

const VARIANTS = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700 shadow-xs hover:shadow-sm disabled:bg-brand-600/60',
  secondary: 'bg-white text-slate-700 border border-slate-200 hover:border-slate-300 hover:bg-slate-50 shadow-2xs',
  danger: 'bg-red-600 text-white hover:bg-red-700 shadow-xs hover:shadow-sm disabled:bg-red-600/60',
  success: 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs hover:shadow-sm disabled:bg-emerald-600/60',
  ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
  subtle: 'bg-brand-50 text-brand-700 hover:bg-brand-100/90',
};
const SIZES = {
  xs: 'px-2.5 py-1 text-xs gap-1 rounded-lg',
  sm: 'px-3 py-1.5 text-sm gap-1.5 rounded-xl',
  md: 'px-4 py-2 text-sm gap-2 rounded-xl',
  icon: 'p-2 rounded-xl',
};

export default function Button({ variant = 'primary', size = 'md', loading, icon: Icon, children, className, to, type = 'button', disabled, ...props }) {
  const cls = clsx(
    'inline-flex cursor-pointer items-center justify-center font-medium transition-all duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-65 disabled:active:scale-100 whitespace-nowrap select-none',
    VARIANTS[variant], SIZES[size], className,
  );
  const content = (
    <>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : Icon ? <Icon className="h-4 w-4 shrink-0" aria-hidden /> : null}
      {children}
    </>
  );
  if (to) return <Link to={to} className={cls} {...props}>{content}</Link>;
  return <button type={type} className={cls} disabled={disabled || loading} {...props}>{content}</button>;
}
