import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import {
  BedDouble, Snowflake, Wrench, Bath, LayoutGrid, List, RefreshCw, RotateCcw,
  ChevronDown, ChevronRight, Users, CheckCircle2, Ban, ArrowRightLeft,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import { StatCard, Meter } from '../../components/ui/Card';
import { Badge, StatusBadge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import DataTable from '../../components/ui/DataTable';
import { FilterSelect, SearchInput, Avatar } from '../../components/ui/Misc';
import { Checkbox } from '../../components/ui/Field';
import { ErrorState, PageLoader, EmptyState } from '../../components/ui/States';
import { useFetch, useListState } from '../../hooks/useFetch';
import { useHostels, hostelOptions } from '../../hooks/useLookups';
import { useAuth } from '../../context/AuthContext';
import { fmtDate, fmtPct, label } from '../../utils/format';
import RoomDrawer from './RoomDrawer';

// Status is never colour-alone: every bed shows a text label as well.
const BED = {
  available: { cls: 'border-emerald-200/90 bg-emerald-50/80 text-emerald-800', dot: 'bg-emerald-500', text: 'Available' },
  occupied: { cls: 'border-red-200/90 bg-red-50/75 text-red-800', dot: 'bg-red-500', text: 'Occupied' },
  reserved: { cls: 'border-blue-200/90 bg-blue-50/80 text-blue-800', dot: 'bg-blue-500', text: 'Reserved' },
  maintenance: { cls: 'border-amber-200/90 bg-amber-50/80 text-amber-800', dot: 'bg-amber-500', text: 'Maintenance' },
  blocked: { cls: 'border-slate-300/90 bg-slate-100/90 text-slate-600', dot: 'bg-slate-400', text: 'Blocked' },
};

const ROOM_CATEGORIES = [
  { value: 'AC Room', label: 'AC Room' },
  { value: 'Attached Toilet', label: 'Attached Toilet' },
  { value: 'Normal Room', label: 'Normal Room' },
];

export default function BedMapPage() {
  const { can } = useAuth();
  const [q, setQ] = useListState();
  const hostels = useHostels();
  const [view, setView] = useState('grid');
  const [collapsedHostels, setCollapsedHostels] = useState({});
  const [roomId, setRoomId] = useState(null);

  const params = {
    hostelId: q.hostelId,
    floor: q.floor,
    roomType: q.roomType,
    roomCategory: q.roomCategory,
    gender: q.gender,
    capacity: q.capacity,
    bedStatus: q.bedStatus,
    availableOnly: q.availableOnly,
    search: q.search,
  };
  const { data, loading, error, reload } = useFetch('/beds/map', params);

  const hasFilters = Boolean(
    q.hostelId || q.floor || q.roomType || q.roomCategory || q.gender || q.capacity || q.bedStatus || q.availableOnly || q.search,
  );

  const clearFilters = () => {
    setQ({
      hostelId: '',
      floor: '',
      roomType: '',
      roomCategory: '',
      gender: '',
      capacity: '',
      bedStatus: '',
      availableOnly: '',
      search: '',
    });
  };

  const toggleStatusFilter = (status) => {
    setQ({ bedStatus: q.bedStatus === status ? '' : status });
  };

  const toggleHostelCollapse = (id) => {
    setCollapsedHostels((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const flatBeds = useMemo(() => {
    if (!data?.hostels) return [];
    const needle = (q.search || '').trim().toLowerCase();
    const list = [];
    for (const h of data.hostels) {
      for (const f of h.floors) {
        for (const r of f.rooms) {
          for (const b of r.beds) {
            if (q.bedStatus && b.status !== q.bedStatus) continue;
            if (needle) {
              const hit = (
                b.code.toLowerCase().includes(needle)
                || String(r.number).toLowerCase().includes(needle)
                || (b.student?.name || '').toLowerCase().includes(needle)
                || (b.student?.registerNumber || '').toLowerCase().includes(needle)
              );
              if (!hit) continue;
            }
            list.push({
              ...b,
              roomId: r.id,
              roomNumber: r.number,
              roomType: r.type,
              roomCategory: r.category,
              roomStatus: r.status,
              isAc: r.isAc,
              attachedBath: r.attachedBath,
              floorLabel: f.label,
              hostelCode: h.code,
              hostelName: h.name,
            });
          }
        }
      }
    }
    return list;
  }, [data, q.bedStatus, q.search]);

  const summary = data?.summary;
  const unavailableCount = summary ? summary.reserved + summary.maintenance + summary.blocked : 0;
  const searchNeedle = (q.search || '').trim().toLowerCase();

  return (
    <div className="space-y-5">
      <PageHeader
        title="Live Bed Availability"
        subtitle="Hostel → Floor → Room → Bed capacity, real-time occupancy and instant bed operations"
        breadcrumbs={[{ label: 'Hostels', to: '/hostels' }, { label: 'Bed map' }]}
        actions={(
          <>
            {can('allocations.manage') && (
              <Button size="sm" variant="secondary" icon={ArrowRightLeft} to="/allocations">
                Allocation Desk
              </Button>
            )}
            <Button size="sm" variant="ghost" icon={RefreshCw} onClick={reload} loading={loading}>
              Refresh
            </Button>
          </>
        )}
      />

      {/* Top KPI Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <StatCard
            label="Total beds"
            value={summary.total}
            hint={`${fmtPct(data.occupancyPct ?? 0)} usable capacity occupied`}
            icon={BedDouble}
          />
          <StatCard
            label="Available now"
            value={summary.available}
            hint="Click a room card to assign"
            icon={CheckCircle2}
            tone="green"
          />
          <StatCard
            label="Occupied beds"
            value={summary.occupied}
            hint="Active resident allocations"
            icon={Users}
            tone="blue"
          />
          <StatCard
            label="Hold / Maint. / Blocked"
            value={unavailableCount}
            hint={`${summary.reserved} reserved · ${summary.maintenance} maint · ${summary.blocked} blocked`}
            icon={Ban}
            tone={unavailableCount > 0 ? 'orange' : 'default'}
          />
        </div>
      )}

      {/* Search & Filter Controls */}
      <div className="card space-y-3 p-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <SearchInput
            className="w-full sm:w-64"
            value={q.search || ''}
            onSearch={(search) => setQ({ search })}
            placeholder="Student, reg no, bed code, or room…"
          />
          <FilterSelect
            value={q.hostelId}
            onChange={(v) => setQ({ hostelId: v })}
            placeholder="All hostels"
            options={hostelOptions(hostels)}
          />
          <FilterSelect
            value={q.floor}
            onChange={(v) => setQ({ floor: v })}
            placeholder="All floors"
            options={[0, 1, 2, 3, 4, 5].map((f) => ({ value: f, label: f === 0 ? 'Ground Floor' : `Floor ${f}` }))}
          />
          <FilterSelect
            value={q.roomCategory}
            onChange={(v) => setQ({ roomCategory: v })}
            placeholder="All categories"
            options={ROOM_CATEGORIES}
          />
          <FilterSelect
            value={q.roomType}
            onChange={(v) => setQ({ roomType: v })}
            placeholder="All room types"
            options={['single', 'double', 'triple', 'quad', 'dormitory'].map((t) => ({ value: t, label: label(t) }))}
          />
          <FilterSelect
            value={q.capacity}
            onChange={(v) => setQ({ capacity: v })}
            placeholder="Any capacity"
            options={[1, 2, 3, 4, 6].map((c) => ({ value: c, label: `${c} bed${c > 1 ? 's' : ''}` }))}
          />
          <FilterSelect
            value={q.gender}
            onChange={(v) => setQ({ gender: v })}
            placeholder="Any gender"
            options={[{ value: 'male', label: 'Boys' }, { value: 'female', label: 'Girls' }, { value: 'co-ed', label: 'Co-ed' }]}
          />
          <Checkbox
            label="Only rooms with free beds"
            checked={q.availableOnly === 'true'}
            onChange={(e) => setQ({ availableOnly: e.target.checked ? 'true' : '' })}
          />
          {hasFilters && (
            <Button size="xs" variant="ghost" icon={RotateCcw} onClick={clearFilters}>
              Reset
            </Button>
          )}

          {/* Grid / Matrix View Switcher */}
          <div className="ml-auto inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setView('grid')}
              className={clsx(
                'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors',
                view === 'grid' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800',
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" /> Floor Grid
            </button>
            <button
              type="button"
              onClick={() => setView('table')}
              className={clsx(
                'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors',
                view === 'table' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800',
              )}
            >
              <List className="h-3.5 w-3.5" /> Bed Directory
            </button>
          </div>
        </div>

        {/* Clickable Bed Status Legend / Quick Filter Pills */}
        {summary && (
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5" aria-label="Bed status filters">
            <span className="text-xs font-medium text-slate-500">Filter by bed status:</span>
            {Object.entries(BED).map(([k, v]) => {
              const active = q.bedStatus === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => toggleStatusFilter(k)}
                  className={clsx(
                    'inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition-all',
                    v.cls,
                    active ? 'ring-2 ring-brand-500 ring-offset-1 shadow-xs' : 'opacity-90 hover:opacity-100',
                  )}
                >
                  <span className={clsx('h-2 w-2 rounded-full', v.dot)} aria-hidden />
                  {v.text}
                  <b className="tabular-nums font-bold">{summary[k]}</b>
                </button>
              );
            })}
            {q.bedStatus && (
              <button
                type="button"
                onClick={() => setQ({ bedStatus: '' })}
                className="text-xs font-semibold text-brand-600 hover:underline"
              >
                Show all statuses
              </button>
            )}
          </div>
        )}
      </div>

      {error && <ErrorState error={error} onRetry={reload} />}

      {loading && !data ? <PageLoader /> : view === 'table' ? (
        <div className="card">
          <DataTable
            rows={flatBeds}
            loading={loading}
            empty={<EmptyState icon={BedDouble} title="No beds match these filters" action={hasFilters && <Button size="sm" variant="secondary" onClick={clearFilters}>Reset filters</Button>} />}
            columns={[
              {
                key: 'code',
                header: 'Bed',
                render: (b) => (
                  <span>
                    <b className="font-mono text-xs text-slate-900">{b.code}</b>
                    <span className="block text-[11px] text-slate-500">Bed {b.number}</span>
                  </span>
                ),
              },
              {
                key: 'hostel',
                header: 'Hostel / Floor',
                render: (b) => (
                  <span>
                    <span className="font-medium text-slate-800">{b.hostelCode} · {b.hostelName}</span>
                    <span className="block text-xs text-slate-500">{b.floorLabel}</span>
                  </span>
                ),
              },
              {
                key: 'room',
                header: 'Room & Category',
                render: (b) => (
                  <div>
                    <span className="font-semibold text-slate-800">Room {b.roomNumber}</span>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-slate-500">
                      <Badge tone="indigo">{b.roomCategory}</Badge>
                      {b.isAc && <Snowflake className="h-3 w-3 text-sky-500" aria-label="AC" />}
                      {b.attachedBath && <Bath className="h-3 w-3 text-slate-500" aria-label="Attached Bath" />}
                    </div>
                  </div>
                ),
              },
              { key: 'status', header: 'Bed Status', render: (b) => <StatusBadge status={b.status} /> },
              {
                key: 'student',
                header: 'Occupant',
                render: (b) => b.student ? (
                  <Link to={`/students/${b.student.id}`} className="flex items-center gap-2 hover:text-brand-700">
                    <Avatar name={b.student.name} src={b.student.photoUrl} size="xs" />
                    <span>
                      <b className="block text-xs">{b.student.name}</b>
                      <span className="text-[11px] text-slate-500">{b.student.registerNumber} · {b.student.department} Y{b.student.year}</span>
                    </span>
                  </Link>
                ) : <span className="text-xs text-slate-400">—</span>,
              },
              {
                key: 'allocatedAt',
                header: 'Since',
                hideOnMobile: true,
                render: (b) => b.allocatedAt ? fmtDate(b.allocatedAt) : '—',
              },
              {
                key: 'act',
                header: '',
                render: (b) => (
                  <Button size="xs" variant="subtle" onClick={() => setRoomId(b.roomId)}>
                    {b.status === 'available' ? 'Assign / Manage' : 'Manage'}
                  </Button>
                ),
              },
            ]}
          />
        </div>
      ) : data?.hostels.length === 0 ? (
        <EmptyState
          icon={BedDouble}
          title="No rooms match these filters"
          action={hasFilters && <Button size="sm" variant="secondary" onClick={clearFilters}>Reset filters</Button>}
        />
      ) : (
        data?.hostels.map((h) => {
          const isCollapsed = !!collapsedHostels[h.id];
          return (
            <section key={h.id} className="card overflow-hidden">
              <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-5 py-3.5">
                <button
                  type="button"
                  onClick={() => toggleHostelCollapse(h.id)}
                  className="flex cursor-pointer items-center gap-2.5 text-left"
                >
                  {isCollapsed ? <ChevronRight className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-600 text-xs font-bold text-white shadow-2xs">
                    {h.code}
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-semibold text-slate-900">{h.name}</h2>
                      <Badge tone="slate">{h.gender === 'male' ? 'Boys' : h.gender === 'female' ? 'Girls' : 'Co-ed'}</Badge>
                    </div>
                  </div>
                </button>
                <div className="flex items-center gap-4">
                  <div className="hidden w-36 sm:block">
                    <div className="mb-1 flex justify-between text-[11px] font-medium text-slate-500">
                      <span>Occupancy</span>
                      <span className="tabular-nums text-slate-700">{fmtPct(h.occupancyPct)}</span>
                    </div>
                    <Meter value={h.occupancyPct} tone="bg-brand-500" />
                  </div>
                  <div className="flex items-center gap-1.5 text-xs">
                    <Badge tone="blue">{h.summary.occupied}/{h.summary.total} occupied</Badge>
                    <Badge tone="green">{h.summary.available} free</Badge>
                  </div>
                </div>
              </header>

              {!isCollapsed && (
                <div className="space-y-6 p-5">
                  {h.floors.map((f) => (
                    <div key={f.id}>
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">{f.label}</h3>
                        <span className="text-xs text-slate-500 tabular-nums">
                          {f.rooms.length} room(s) · <b>{f.summary.occupied}</b>/{f.summary.total} occupied ·{' '}
                          <span className="font-semibold text-emerald-700">{f.summary.available} free</span>
                        </span>
                      </div>

                      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                        {f.rooms.map((r) => {
                          const free = r.beds.filter((b) => b.status === 'available').length;
                          const occPct = r.capacity ? Math.round((r.occupancy / r.capacity) * 100) : 0;
                          return (
                            <button
                              type="button"
                              key={r.id}
                              onClick={() => setRoomId(r.id)}
                              className={clsx(
                                'group cursor-pointer rounded-2xl border p-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md',
                                r.status !== 'active' ? 'border-amber-200 bg-amber-50/40' : 'border-slate-200/90 bg-white',
                              )}
                            >
                              <div className="mb-2 flex items-start justify-between gap-2">
                                <div>
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-semibold text-slate-900">Room {r.number}</span>
                                    {r.isAc && <Snowflake className="h-3.5 w-3.5 text-sky-500" aria-label="AC" />}
                                    {r.attachedBath && <Bath className="h-3.5 w-3.5 text-slate-400" aria-label="Attached Bath" />}
                                  </div>
                                  <span className="text-[11px] font-medium text-brand-700">
                                    {r.category} · {label(r.type)}{r.annualFee ? ` · ₹${Number(r.annualFee).toLocaleString('en-IN')}` : ''}
                                  </span>
                                </div>
                                <div className="text-right">
                                  {r.status !== 'active' ? (
                                    <span className="inline-flex items-center gap-0.5 text-xs font-medium text-amber-700">
                                      <Wrench className="h-3.5 w-3.5" />{label(r.status)}
                                    </span>
                                  ) : (
                                    <span className={clsx('text-xs font-semibold tabular-nums', free > 0 ? 'text-emerald-700' : 'text-slate-500')}>
                                      {free > 0 ? `${free} free` : 'Full'}
                                    </span>
                                  )}
                                  <span className="block text-[11px] text-slate-400 tabular-nums">{r.occupancy}/{r.capacity} beds</span>
                                </div>
                              </div>

                              <Meter
                                value={occPct}
                                className="mb-2.5 h-1.5"
                                tone={r.status !== 'active' ? 'bg-amber-400' : free === 0 ? 'bg-red-400' : 'bg-emerald-500'}
                              />

                              <ul className="space-y-1.5">
                                {r.beds.map((b) => {
                                  const matchHit = searchNeedle && (
                                    b.code.toLowerCase().includes(searchNeedle)
                                    || (b.student?.name || '').toLowerCase().includes(searchNeedle)
                                    || (b.student?.registerNumber || '').toLowerCase().includes(searchNeedle)
                                  );
                                  const dimmed = q.bedStatus && b.status !== q.bedStatus;
                                  return (
                                    <li
                                      key={b.id}
                                      className={clsx(
                                        'flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-opacity',
                                        BED[b.status].cls,
                                        matchHit && 'ring-2 ring-brand-500',
                                        dimmed && 'opacity-45',
                                      )}
                                      title={b.code}
                                    >
                                      <span className={clsx('h-2 w-2 shrink-0 rounded-full', BED[b.status].dot)} aria-hidden />
                                      <span className="font-medium shrink-0">B{b.number}</span>
                                      <span className="ml-auto truncate">
                                        {b.student ? (
                                          <span className="inline-flex items-center gap-1.5">
                                            <Avatar name={b.student.name} src={b.student.photoUrl} className="h-4 w-4 text-[8px]" />
                                            <span className="truncate">{b.student.name.split(' ')[0]} · {b.student.department}</span>
                                          </span>
                                        ) : BED[b.status].text}
                                      </span>
                                    </li>
                                  );
                                })}
                              </ul>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })
      )}

      <RoomDrawer roomId={roomId} onClose={() => setRoomId(null)} onChanged={reload} />
    </div>
  );
}
