import { Link } from 'react-router-dom';
import { MessageSquareWarning, Hammer, CalendarCheck, Utensils, Calculator } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import { Card, Meter } from '../../components/ui/Card';
import { StatusBadge, SlaBadge, Badge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { ErrorState, SkeletonCards, EmptyState } from '../../components/ui/States';
import { useFetch } from '../../hooks/useFetch';
import { useAuth } from '../../context/AuthContext';
import { fmtDateTime, fmtMoney, timeAgo } from '../../utils/format';

export default function StaffDashboard() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch('/dashboard/staff');
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading && !data) return <SkeletonCards />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff Operations Desk"
        subtitle={`${user.designation || user.roleLabel} · Attendance, Student Queries, Mess Accounts & Menu Management`}
        actions={(
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" icon={CalendarCheck} to="/attendance">2-Session Attendance</Button>
            <Button size="sm" variant="secondary" icon={Utensils} to="/mess-menu">Update Mess Menu</Button>
            <Button size="sm" icon={Calculator} to="/mess-billing">Mess Accounts &amp; Bills</Button>
          </div>
        )}
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title={`Student Queries & Complaints (${data.complaints.length})`} icon={MessageSquareWarning} actions={<Link to="/complaints" className="rounded-lg px-2 py-1 text-xs font-semibold text-brand-600 hover:bg-brand-50">View all</Link>}>
          {data.complaints.length === 0 ? <EmptyState title="No open student queries or complaints" /> : (
            <ul className="divide-y divide-slate-100">
              {data.complaints.map((c) => (
                <li key={c.id}>
                  <Link to={`/complaints/${c.id}`} className="-mx-2 flex items-center justify-between gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-slate-50 hover:text-brand-700">
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 truncate text-sm font-medium">
                        {c.title}
                        {c.is_mine ? <Badge tone="indigo">Assigned</Badge> : null}
                      </span>
                      <span className="text-xs text-slate-500">{c.complaint_code} · Hostel {c.hostel_code}{c.room_number ? `, Room ${c.room_number}` : ''} · SLA {fmtDateTime(c.sla_due_at)}</span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1"><StatusBadge status={c.priority} /><SlaBadge breached={c.sla_breached} status={c.status} /></span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title={`Maintenance Tasks (${data.maintenance.length})`} icon={Hammer} actions={<Link to="/maintenance" className="rounded-lg px-2 py-1 text-xs font-semibold text-brand-600 hover:bg-brand-50">Open</Link>}>
          {data.maintenance.length === 0 ? <EmptyState title="No open maintenance" /> : (
            <ul className="divide-y divide-slate-100">
              {data.maintenance.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-slate-800">{m.title}</span>
                    <span className="text-xs text-slate-500">{m.request_code} · Hostel {m.hostel_code}{m.room_number ? `, Room ${m.room_number}` : ''} · {timeAgo(m.created_at)}</span>
                  </span>
                  <span className="flex shrink-0 gap-1"><StatusBadge status={m.priority} /><StatusBadge status={m.status} /></span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Today's 2-Session Roll Call" icon={CalendarCheck} actions={<Button size="xs" variant="subtle" to="/attendance">Mark Attendance</Button>}>
          <div className="space-y-3">
            {data.attendance.map((h) => (
              <div key={h.id} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
                <div className="flex justify-between text-sm">
                  <span className="font-medium text-slate-700">{h.name}</span>
                  <span className="text-xs font-semibold tabular-nums text-slate-800">
                    Morning: {h.morning_marked ?? h.marked}/{h.residents} · Evening: {h.evening_marked ?? 0}/{h.residents}
                  </span>
                </div>
                <Meter className="mt-2" value={h.residents ? ((h.morning_marked || h.marked) / h.residents) * 100 : 100} />
              </div>
            ))}
            {data.staffMessToday && (
              <p className="text-xs text-slate-600 pt-1">
                Staff Mess Attendance today — Morning Present: <b>{data.staffMessToday.morning_present || 0}</b> · Evening Present: <b>{data.staffMessToday.evening_present || 0}</b>
              </p>
            )}
          </div>
        </Card>

        <Card title="Mess Billing & Accounts" icon={Calculator} actions={<Button size="xs" variant="subtle" to="/mess-billing">Generate Mess Bill</Button>}>
          {!data.messBills?.length ? (
            <EmptyState icon={Utensils} title="No mess bills yet" message="Open Mess Accounts & Billing to calculate attendance-based bills for students and staff." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.messBills.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                  <div>
                    <span className="font-mono font-semibold text-brand-700">{b.bill_code}</span>
                    <span className="block text-slate-500">{b.month_year} · {b.bill_type.toUpperCase()} ({b.total_members} members)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">{fmtMoney(b.total_amount)}</span>
                    <StatusBadge status={b.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
