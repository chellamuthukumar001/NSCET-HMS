import clsx from 'clsx';
import { ChevronLeft, ChevronRight, ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react';
import { Skeleton, EmptyState, ErrorState } from './States';

/**
 * columns: [{ key, header, render?(row) | cell?(row), sortKey?, className?, hideOnMobile? }]
 * sort: { sort, order } and onSort(sortKey) for server-side sorting.
 */
export default function DataTable({ columns, rows, loading, error, onRetry, empty, onRowClick, sort, onSort, rowKey = 'id', rowClassName, dense }) {
  if (error) return <ErrorState error={error} onRetry={onRetry} className="m-4" />;
  const showSkeleton = loading && !rows?.length;
  return (
    <div className="relative overflow-x-auto">
      {loading && rows?.length > 0 && <div className="absolute inset-x-0 top-0 z-10 h-0.5 animate-pulse bg-brand-500" aria-hidden />}
      <table className="min-w-full divide-y divide-slate-100">
        <thead className="bg-slate-50/80">
          <tr>
            {columns.map((c, idx) => (
              <th key={c.key || c.header || idx} scope="col" className={clsx('table-head', c.hideOnMobile && 'hidden md:table-cell', c.headClassName)}>
                {c.sortKey && onSort ? (
                  <button type="button" className="inline-flex cursor-pointer items-center gap-1 uppercase transition-colors hover:text-slate-900" onClick={() => onSort(c.sortKey)}>
                    {c.header}
                    {sort?.sort === c.sortKey ? (sort.order === 'asc' ? <ChevronUp className="h-3.5 w-3.5 text-brand-600" /> : <ChevronDown className="h-3.5 w-3.5 text-brand-600" />) : <ChevronsUpDown className="h-3.5 w-3.5 opacity-40" />}
                  </button>
                ) : c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {showSkeleton && Array.from({ length: 6 }).map((_, i) => (
            <tr key={`s${i}`}>
              {columns.map((c, idx) => (
                <td key={c.key || c.header || idx} className={clsx('table-cell', c.hideOnMobile && 'hidden md:table-cell')}>
                  <Skeleton className="h-4 w-full max-w-[160px]" />
                </td>
              ))}
            </tr>
          ))}
          {!showSkeleton && rows?.map((row, i) => (
            <tr
              key={row[rowKey] ?? i}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={clsx(
                'transition-colors duration-150',
                onRowClick ? 'cursor-pointer hover:bg-brand-50/35' : 'hover:bg-slate-50/60',
                rowClassName?.(row),
              )}
            >
              {columns.map((c, idx) => {
                const renderer = c.render || c.cell;
                return (
                  <td key={c.key || c.header || idx} className={clsx('table-cell', dense && 'py-2', c.hideOnMobile && 'hidden md:table-cell', c.className)}>
                    {renderer ? renderer(row) : row[c.key] ?? '—'}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {!loading && !rows?.length && (empty || <EmptyState title="No records found" message="Try changing the filters or search." />)}
    </div>
  );
}

export function Pagination({ meta, onPage, onChange }) {
  const handlePage = onPage || onChange;
  if (!meta || meta.total === 0) return null;
  const { page, limit, total, pages } = meta;
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/40 px-4 py-3 text-xs text-slate-600 sm:text-sm">
      <span>Showing <b className="font-semibold text-slate-800">{from}</b>–<b className="font-semibold text-slate-800">{to}</b> of <b className="font-semibold text-slate-800">{total}</b></span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          className="cursor-pointer rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          disabled={page <= 1}
          onClick={() => handlePage?.(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200/80">
          Page {page} of {pages}
        </span>
        <button
          type="button"
          className="cursor-pointer rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          disabled={page >= pages}
          onClick={() => handlePage?.(page + 1)}
          aria-label="Next page"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

// Helper so pages can toggle server-side sort with one call.
export const toggleSort = (query, key) => ({ sort: key, order: query.sort === key && query.order === 'asc' ? 'desc' : 'asc' });
