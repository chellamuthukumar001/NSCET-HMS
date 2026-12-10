import { useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import {
  Users, BedDouble, UserCheck, CalendarDays, DoorOpen, AlertTriangle, Clock, MessageSquareWarning, IndianRupee, ClipboardX, Hammer, RefreshCw, FileText, Siren, Check, X,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import { Card, StatCard } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { FilterSelect } from '../../components/ui/Misc';
import { ErrorState, SkeletonCards, Skeleton } from '../../components/ui/States';
import { OccupancyChart, AttendanceTrend, CategoryBars, moneyShort } from '../../components/charts/Charts';
import { useFetch } from '../../hooks/useFetch';
import { useAction } from '../../hooks/useAction';
import { useVisitorActions } from '../visitors/VisitorsPage';
import api from '../../services/api';
import { fmtDate, fmtMoney, fmtNum, fmtPct, label, timeAgo } from '../../utils/format';
import { useAuth } from '../../context/AuthContext';
import { ActionList, HealthCard } from './widgets';

function ExceptionTile({ count, label: text, icon: Icon, to, tone }) {
  const active = count > 0;
  const tones = {
    red: 'border-red-200/80 bg-red-50/65 text-red-800 hover:border-red-300/90 hover:bg-red-50/85',
    orange: 'border-orange-200/80 bg-orange-50/65 text-orange-800 hover:border-orange-300/90 hover:bg-orange-50/85',
    yellow: 'border-amber-200/80 bg-amber-50/65 text-amber-900 hover:border-amber-300/90 hover:bg-amber-50/85',
  };
  const iconBg = {
    red: 'bg-red-100/85 text-red-600',
    orange: 'bg-orange-100/85 text-orange-600',
    yellow: 'bg-amber-100/85 text-amber-700',
  };
  return (
    <Link
      to={to}
      className={clsx(
        'group flex items-center gap-3 rounded-2xl border p-3.5 backdrop-blur-xl shadow-[0_6px_24px_-6px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.75)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md',
        active ? tones[tone] : 'border-white/75 bg-white/68 text-slate-500 hover:border-white hover:bg-white/85',
      )}
    >
      <span className={clsx('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105', active ? iconBg[tone] : 'bg-slate-100 text-slate-400')}>
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-xl font-bold tracking-tight tabular-nums leading-none">{count}</p>
        <p className="mt-1 text-xs font-medium leading-tight">{text}</p>
      </div>
    </Link>
  );
}

export default function CommandCenterPage() {
  const { user, can } = useAuth();
  const [hostelId, setHostelId] = useState('');
  const { data, loading, error, reload } = useFetch('/dashboard/command', { hostelId: hostelId || undefined });
  const runJobs = useAction(() => api.post('/settings/run-jobs'), { success: 'Automation run complete', onSuccess: reload });
  const visitorActions = useVisitorActions(reload);

  const k = data?.kpis;
  return (
    <div className="space-y-6">
      <PageHeader
        title="Hostel Command Center"
        subtitle={`Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}, ${user.name.split(' ').slice(-2).join(' ')}. Exceptions that need action are shown first.`}
        actions={<>
          {data?.hostels?.length > 1 || hostelId ? (
            <FilterSelect label="Hostel" value={hostelId} onChange={setHostelId} placeholder="All hostels" options={(data?.hostels || []).map((h) => ({ value: h.id, label: h.name }))} />
          ) : null}
          {can('reports.view') && <Button variant="secondary" size="sm" icon={FileText} to="/reports?type=daily-status">Daily status</Button>}
          <Button variant="secondary" size="sm" icon={RefreshCw} loading={runJobs.pending} onClick={() => runJobs.run()} title="Run SLA escalation, overdue detection and alerts now">Refresh alerts</Button>
        </>}
      />

      {error && <ErrorState error={error} onRetry={reload} />}

      {/* 1. Exceptions requiring action */}
      <section aria-labelledby="exc-h">
        <h2 id="exc-h" className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <AlertTriangle className="h-4 w-4 text-red-500" />Exceptions requiring attention
        </h2>
        {!k ? <SkeletonCards count={6} /> : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            <ExceptionTile count={k.absentToday} label="Absent today" icon={ClipboardX} tone="red" to="/attendance/exceptions" />
            <ExceptionTile count={k.overdueReturns} label="Overdue leave returns" icon={Clock} tone="red" to="/leaves?overdue=true" />
            <ExceptionTile count={k.slaBreached} label="SLA-breached complaints" icon={MessageSquareWarning} tone="red" to="/complaints?sla=breached" />
            <ExceptionTile count={k.feeOverdue} label="Overdue fee records" icon={IndianRupee} tone="orange" to="/fees?status=overdue" />
            <ExceptionTile count={k.notMarked} label="Attendance not marked" icon={AlertTriangle} tone="yellow" to="/attendance" />
            <ExceptionTile count={k.staleMaintenance} label="Maintenance > 3 days" icon={Hammer} tone="yellow" to="/maintenance?open=true" />
          </div>
        )}
      </section>

      <div className="grid gap-5 xl:grid-cols-3">
        {/* 2. Action Center */}
        <Card title="Action Center" subtitle="Highest priority first" icon={Siren} className="xl:col-span-2"
          actions={<Link to="/action-center" className="rounded-lg px-2 py-1 text-xs font-semibold text-brand-600 transition-colors hover:bg-brand-50 hover:text-brand-700">View all ({data?.actions?.length ?? 0})</Link>}>
          {loading && !data ? <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-11" />)}</div> : <ActionList items={data?.actions?.slice(0, 8)} compact />}
        </Card>

        {/* 3. Today at a glance */}
        <Card title="Today at a glance" subtitle="Live daily operational summary" icon={CalendarDays}>
          {!k ? <Skeleton className="h-56" /> : (
            <dl className="divide-y divide-slate-100 text-sm">
              {[
                ['Present / late', `${k.presentToday}`, `${fmtPct(k.attendanceToday)} of marked`],
                ['On leave', k.onLeave, `${k.pendingLeaves} awaiting approval`],
                ['Visitors inside', k.visitorsInside, `${k.visitorsToday} today · ${k.pendingVisitors || 0} awaiting approval`],
                ['Complaints open', k.openComplaints, `${k.resolvedToday} resolved today · ${k.unassignedComplaints} unassigned`],
                ['Admissions', k.pendingApplications, `${k.awaitingAllocation} awaiting a bed`],
                ['Exit requests', k.pendingExits, 'awaiting inspection / clearance'],
              ].map(([t, v, hint]) => (
                <div key={t} className="flex items-center justify-between gap-3 py-2.5">
                  <dt><span className="font-medium text-slate-700">{t}</span><span className="block text-xs text-slate-500">{hint}</span></dt>
                  <dd className="rounded-lg bg-slate-50 px-2.5 py-1 text-base font-bold tabular-nums text-slate-900">{v}</dd>
                </div>
              ))}
            </dl>
          )}
        </Card>
      </div>

      {/* Visitor Time-Basis Requests awaiting Warden Approval */}
      {data && (
        <Card
          title={`Visitor Time-Basis Requests (${data.pendingVisitors?.length || 0})`}
          subtitle="Pre-registered student visitor time slots awaiting warden approval"
          icon={UserCheck}
          actions={<Link to="/visitors" className="rounded-lg px-2 py-1 text-xs font-semibold text-brand-600 hover:bg-brand-50">Visitor Register →</Link>}
        >
          {!data.pendingVisitors?.length ? (
            <p className="text-sm text-slate-500">No pending time-basis visitor requests.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.pendingVisitors.slice(0, 6).map((v) => (
                <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">{v.visitor_name}</span>
                      <Badge tone="indigo">{v.relationship}</Badge>
                      <span className="font-mono text-xs text-slate-500">{v.pass_code}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Visiting <b>{v.student_name}</b> ({v.hostel_code}-{v.room_number || '—'}) · Purpose: {v.purpose}
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-brand-700">
                      {v.visit_date
                        ? `Requested Slot: ${fmtDate(v.visit_date)} · ${v.from_time?.slice(0, 5) || '—'} – ${v.to_time?.slice(0, 5) || '—'}`
                        : `Expected: ${v.expected_at || 'Scheduled'}`}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button size="xs" variant="success" icon={Check} onClick={() => visitorActions.ask('approve', v)}>Approve</Button>
                    <Button size="xs" variant="danger" icon={X} onClick={() => visitorActions.ask('reject', v)}>Reject</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
      {visitorActions.dialog}

      {/* 4. Core statistics */}
      {!k ? <SkeletonCards count={4} /> : (
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <StatCard label="Residents" value={fmtNum(k.students)} hint={`${k.totalRooms} rooms · ${k.totalBeds} beds`} icon={Users} to="/students?hostelStatus=resident" />
          <StatCard label="Occupancy" value={fmtPct(k.occupancy)} hint={`${k.occupiedBeds} occupied`} icon={BedDouble} tone="blue" to="/bed-map" />
          <StatCard label="Available beds" value={k.availableBeds} hint={`${k.maintenanceRooms} room(s) under maintenance`} icon={DoorOpen} tone="green" to="/bed-map?availableOnly=true" />
          <StatCard label="Fee collection" value={fmtPct(k.feeCollectionRate)} hint={`${fmtMoney(k.feeOutstanding)} outstanding`} icon={IndianRupee} to="/fees" />
        </div>
      )}

      {/* 5. Hostel health */}
      {data?.health?.length > 0 && (
        <section aria-labelledby="health-h">
          <h2 id="health-h" className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">Hostel Health Score</h2>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{data.health.map((h) => <HealthCard key={h.id} hostel={h} />)}</div>
        </section>
      )}

      {/* 6. Analytics */}
      {data && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card title="Bed occupancy by hostel" icon={BedDouble}><OccupancyChart data={data.charts.occupancy} /></Card>
          <Card title="Daily attendance — last 14 days" icon={UserCheck}><AttendanceTrend data={data.charts.attendance} /></Card>
          <Card title="Complaints by status" icon={MessageSquareWarning}>
            <CategoryBars data={data.charts.complaints.map((c) => ({ ...c, color: c.name === 'SLA breached' ? '#e34948' : undefined }))} />
          </Card>
          <Card title="Fee position (current residents)" icon={IndianRupee}>
            <CategoryBars valueFormatter={moneyShort} data={data.charts.fees.map((f) => ({ ...f, color: f.name === 'Overdue' ? '#e34948' : f.name === 'Collected' ? '#10b981' : undefined }))} />
          </Card>
          {data.health.length > 1 && (
            <Card title="Hostel comparison — health score" className="lg:col-span-2">
              <CategoryBars height={60 + data.health.length * 36} valueFormatter={(v) => `${v}%`} data={data.health.map((h) => ({ name: h.name.replace(/ Hostel.*$/, ''), value: h.score }))} />
            </Card>
          )}
          {data.charts.complaintCategories.length > 0 && (
            <Card title="Complaint categories — last 30 days" className="lg:col-span-2">
              <CategoryBars height={40 + data.charts.complaintCategories.length * 30} data={data.charts.complaintCategories.map((c) => ({ name: label(c.category), value: c.count }))} />
            </Card>
          )}
        </div>
      )}
      {data && <p className="text-right text-xs text-slate-400">Updated {timeAgo(new Date(data.generatedAt))} · data refreshes when you reload</p>}
    </div>
  );
}
