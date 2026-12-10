import { Link } from 'react-router-dom';
import { BedDouble, CalendarCheck, IndianRupee, MessageSquareWarning, CalendarDays, Megaphone, Trophy, Building2, Phone, ClipboardList, AlertTriangle, Utensils, Coffee, Users, Camera } from 'lucide-react';
import { useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import PageHeader from '../../components/ui/PageHeader';
import { Card, StatCard, DefinitionList, Meter } from '../../components/ui/Card';
import { StatusBadge, SlaBadge, Badge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Misc';
import { ErrorState, SkeletonCards, EmptyState } from '../../components/ui/States';
import { useFetch } from '../../hooks/useFetch';
import { fmtDate, fmtDateTime, fmtMoney, fmtPct, label, yearLabel } from '../../utils/format';

export default function StudentDashboard() {
  const { data, loading, error, reload } = useFetch('/dashboard/student');
  const { data: menuData, error: menuError, reload: reloadMenu } = useFetch('/mess/menu/today');
  const { data: weeklyMenu } = useFetch('/mess/menu/weekly');
  const { data: myVisitors } = useFetch('/visitors', { limit: 5 });
  const [showWeeklyMenu, setShowWeeklyMenu] = useState(false);
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading && !data) return <SkeletonCards count={5} />;
  const { student: s, allocation: a, application, fees, attendance, leaves, complaints, counts, announcements, activities } = data;
  const overdueLeave = leaves.find((l) => l.overdue);
  const todayDayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Hello, ${s.name.split(' ')[0]}`}
        subtitle={`${s.register_number} · ${s.department_name} · ${yearLabel(s.year_of_study)}, Sem ${s.semester}`}
        actions={(
          <Link to="/profile" className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-white px-3 py-1.5 shadow-2xs transition-colors hover:border-brand-200 hover:bg-brand-50/40">
            <Avatar name={s.name} src={s.photo_url} size="sm" />
            <span className="text-left">
              <span className="block text-xs font-semibold text-slate-800">{s.photo_url ? 'My Profile' : 'Add Profile Photo'}</span>
              <span className="flex items-center gap-1 text-[11px] text-slate-500"><Camera className="h-3 w-3" />{s.photo_url ? 'Change photo' : 'Upload JPG/PNG'}</span>
            </span>
          </Link>
        )}
      />

      {overdueLeave && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50/90 p-4 text-sm text-red-800 shadow-2xs">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <span>You were expected back from leave {overdueLeave.leave_code} by {fmtDateTime(overdueLeave.expected_return_at)}. Please contact your warden.</span>
        </div>
      )}
      {fees.overdue && (
        <div className="flex items-start gap-3 rounded-2xl border border-orange-200 bg-orange-50/90 p-4 text-sm text-orange-800 shadow-2xs">
          <IndianRupee className="mt-0.5 h-5 w-5 shrink-0 text-orange-600" />
          <span>You have an overdue hostel fee. <Link to="/my/fees" className="font-semibold underline hover:text-orange-950">View fee ledger</Link></span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-5">
        <StatCard label="Room" value={a ? `${a.hostel_code}-${a.room_number}` : '—'} hint={a ? a.bed_code : label(s.hostel_status)} icon={BedDouble} tone="blue" />
        <StatCard label="Attendance" value={fmtPct(attendance.percentage)} hint="This month" icon={CalendarCheck} tone={attendance.percentage < 75 && attendance.marked ? 'red' : 'green'} to="/my/attendance" />
        <StatCard label="Fee due" value={fmtMoney(fees.due)} hint={`${fmtMoney(fees.paid)} paid`} icon={IndianRupee} tone={fees.overdue ? 'red' : fees.due > 0 ? 'orange' : 'green'} to="/my/fees" />
        <StatCard label="Open complaints" value={counts.openComplaints} icon={MessageSquareWarning} to="/complaints" />
        <StatCard label="Leave requests" value={`${counts.pendingLeaves} pending`} icon={CalendarDays} to="/my/leaves" />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="My Hostel" icon={Building2} className="lg:col-span-2">
          {a ? (
            <div className="space-y-4">
              <DefinitionList cols={3} items={[
                ['Hostel', a.hostel_name], ['Room', `${a.room_number} (${label(a.room_type)})`], ['Bed', a.bed_code],
                ['Floor', a.floor_label], ['Amenities', [a.is_ac ? 'AC' : 'Non-AC', a.attached_bath ? 'Attached bath' : 'Common bath'].join(' · ')], ['Allocated on', fmtDate(a.allocated_at)],
                ['Roommates', a.roommates || 'None currently'], ['Warden', a.warden_name], ['Admission', <StatusBadge key="a" status={application?.status} />],
              ]} />
              {a.room_status !== 'active' && <Badge tone="yellow">Your room is currently under {a.room_status}</Badge>}
              {a.warden_phone && (
                <a href={`tel:${a.warden_phone}`} className="inline-flex items-center gap-1.5 rounded-xl bg-brand-50 px-3 py-1.5 text-sm font-medium text-brand-700 transition-colors hover:bg-brand-100">
                  <Phone className="h-4 w-4" />Call warden ({a.warden_phone})
                </a>
              )}
            </div>
          ) : (
            <EmptyState icon={ClipboardList} title={application ? `Application ${label(application.status)}` : 'No hostel allocation'}
              message={application ? `${application.application_code} for ${application.academic_year}. You will be notified at each step.` : 'Apply for hostel accommodation to get a room.'}
              action={<Button to="/my/application">{application ? 'Track application' : 'Apply for hostel'}</Button>} />
          )}
        </Card>

        <Card title="Fees" icon={IndianRupee} actions={<Link to="/my/fees" className="rounded-lg px-2 py-1 text-xs font-semibold text-brand-600 hover:bg-brand-50">Ledger</Link>}>
          {fees.items.length === 0 ? <p className="text-sm text-slate-500">No fees assigned.</p> : (
            <div className="space-y-3">
              <div className="flex justify-between text-sm"><span className="text-slate-600">Total</span><b className="tabular-nums">{fmtMoney(fees.total)}</b></div>
              <div className="flex justify-between text-sm"><span className="text-slate-600">Paid</span><b className="tabular-nums text-emerald-700">{fmtMoney(fees.paid)}</b></div>
              <div className="flex justify-between text-sm"><span className="text-slate-600">Outstanding</span><b className={fees.due > 0 ? 'tabular-nums text-red-700' : 'tabular-nums'}>{fmtMoney(fees.due)}</b></div>
              <Meter value={fees.total ? (fees.paid / fees.total) * 100 : 100} tone="bg-emerald-500" />
              <ul className="space-y-2 pt-1">
                {fees.items.slice(0, 3).map((f) => (
                  <li key={f.id} className="flex items-center justify-between gap-2 text-xs"><span className="truncate text-slate-600">{f.fee_name} · due {fmtDate(f.due_date)}</span><StatusBadge status={f.status} /></li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        <Card title="My complaints" icon={MessageSquareWarning} actions={<Button size="xs" variant="subtle" to="/complaints?new=1">Raise complaint</Button>}>
          {complaints.length === 0 ? <p className="text-sm text-slate-500">No complaints raised.</p> : (
            <ul className="divide-y divide-slate-100">
              {complaints.slice(0, 5).map((c) => (
                <li key={c.id}>
                  <Link to={`/complaints/${c.id}`} className="-mx-2 flex items-center justify-between gap-2 rounded-xl px-2 py-2.5 transition-colors hover:bg-slate-50 hover:text-brand-700">
                    <span className="min-w-0"><span className="block truncate text-sm font-medium">{c.title}</span><span className="text-xs text-slate-500">{c.complaint_code} · {fmtDate(c.created_at)}</span></span>
                    <span className="flex shrink-0 flex-col items-end gap-1"><StatusBadge status={c.status} /><SlaBadge breached={c.sla_breached} status={c.status} /></span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title="Leave & On Duty (OD)"
          icon={CalendarDays}
          actions={(
            <div className="flex items-center gap-1.5">
              <Button size="xs" variant="subtle" to="/my/leaves?new=1&type=home">Request Leave</Button>
              <Button size="xs" variant="secondary" to="/my/leaves?new=1&type=on_duty">On Duty (OD)</Button>
            </div>
          )}
        >
          {leaves.length === 0 ? <p className="text-sm text-slate-500">No leave or On Duty requests.</p> : (
            <ul className="divide-y divide-slate-100">
              {leaves.slice(0, 5).map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-2 py-2.5">
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 text-sm font-medium">
                      {fmtDate(l.from_date)} → {fmtDate(l.to_date)}
                      <Badge tone={l.leave_type === 'on_duty' ? 'indigo' : l.leave_type === 'medical' ? 'teal' : 'slate'}>
                        {l.leave_type === 'on_duty' ? 'On Duty' : label(l.leave_type)}
                      </Badge>
                    </span>
                    <span className="text-xs text-slate-500">{l.leave_code} · {l.destination}</span>
                  </span>
                  <StatusBadge status={l.overdue ? 'overdue' : l.status}>{l.overdue ? 'Return overdue' : undefined}</StatusBadge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Today's Mess Menu Card */}
        <Card
          title="Today's Mess Menu"
          subtitle={menuData ? `${menuData.dayOfWeek} · ${fmtDate(menuData.date)}` : 'Published by Hostel Administration'}
          icon={Utensils}
          actions={
            <button type="button" onClick={() => setShowWeeklyMenu(true)} className="cursor-pointer rounded-lg px-2 py-1 text-xs font-semibold text-brand-600 transition-colors hover:bg-brand-50">
              Weekly Menu →
            </button>
          }
        >
          {menuError ? (
            <ErrorState error={menuError} onRetry={reloadMenu} />
          ) : menuData && menuData.meals ? (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {menuData.meals.map((m) => (
                <div key={m.mealType} className="rounded-xl border border-slate-200/75 bg-white/70 p-3 shadow-2xs transition-colors hover:bg-white">
                  <div className="flex items-center justify-between gap-2 pb-1">
                    <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-700">
                      <Coffee className="h-3.5 w-3.5 text-[#164b9a]" />
                      {m.mealType}
                    </span>
                    {m.isOverride && <Badge tone="orange">Today&apos;s Special</Badge>}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700">{m.items}</p>
                  {(m.reason || m.createdByName) && (
                    <p className="mt-1.5 text-[11px] font-medium text-amber-700">
                      {m.reason ? `★ ${m.reason}` : ''}{m.createdByName ? `${m.reason ? ' · ' : ''}Updated by ${m.createdByName}` : ''}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">Loading today&apos;s menu...</p>
          )}
        </Card>

        {/* Visitor Time-Basis Requests Card */}
        <Card
          title="Visitor Time-Basis Requests"
          icon={Users}
          actions={(
            <div className="flex items-center gap-1.5">
              <Button size="xs" variant="subtle" to="/my/visitors?new=1">Request pass</Button>
              <Link to="/my/visitors" className="rounded-lg px-2 py-1 text-xs font-semibold text-brand-600 hover:bg-brand-50">All</Link>
            </div>
          )}
        >
          {!Array.isArray(myVisitors) || myVisitors.length === 0 ? (
            <p className="text-sm text-slate-500">No time-basis visitor requests recorded.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {myVisitors.slice(0, 4).map((v) => (
                <li key={v.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <span className="font-semibold text-slate-800">{v.visitor_name}</span>
                    <span className="block text-[11px] text-slate-500">{v.relationship} · {v.pass_code}</span>
                    {v.visit_date && <span className="block text-[11px] font-medium text-brand-600">{fmtDate(v.visit_date)} ({v.from_time?.slice(0, 5)}–{v.to_time?.slice(0, 5)})</span>}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <StatusBadge status={v.status} />
                    {v.approval_status === 'pending' && <Badge tone="yellow">Pending Warden</Badge>}
                    {v.approval_status === 'approved' && <Badge tone="green">Approved</Badge>}
                    {v.approval_status === 'rejected' && <Badge tone="red">Rejected</Badge>}
                    {(v.is_overstay || v.overstay_flagged) && <Badge tone="red">Overstay</Badge>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Announcements" icon={Megaphone} actions={<Link to="/announcements" className="rounded-lg px-2 py-1 text-xs font-semibold text-brand-600 hover:bg-brand-50">All</Link>}>
          {announcements.length === 0 ? <p className="text-sm text-slate-500">No announcements.</p> : (
            <ul className="space-y-3">
              {announcements.map((n) => (
                <li key={n.id} className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                  <div className="flex items-center gap-2"><p className="text-sm font-medium text-slate-800">{n.title}</p>{n.priority !== 'normal' && <StatusBadge status={n.priority} />}</div>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600">{n.body}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Upcoming activities" icon={Trophy} className="lg:col-span-3" actions={<Link to="/activities" className="rounded-lg px-2 py-1 text-xs font-semibold text-brand-600 hover:bg-brand-50">All activities</Link>}>
          {activities.length === 0 ? <p className="text-sm text-slate-500">No upcoming activities.</p> : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {activities.map((act) => (
                <li key={act.id} className="rounded-xl border border-slate-200/80 bg-white p-3.5 transition-all hover:border-brand-200 hover:shadow-sm">
                  <p className="text-sm font-semibold text-slate-800">{act.title}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{fmtDateTime(act.start_at)} · {act.venue}</p>
                  {act.registered ? <Badge tone="green" className="mt-2.5">Registered</Badge> : <Badge className="mt-2.5">{label(act.category)}</Badge>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Weekly Menu Modal */}
      <Modal
        open={showWeeklyMenu}
        onClose={() => setShowWeeklyMenu(false)}
        size="xl"
        title="NSCET Hostel Weekly Mess Menu"
        description="Standard menu served across NSCET hostels (Monday to Sunday)"
        footer={<Button variant="secondary" onClick={() => setShowWeeklyMenu(false)}>Close</Button>}
      >
        <div className="py-1">
          {weeklyMenu ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => {
                const dayMeals = weeklyMenu.filter((m) => m.day_of_week === day);
                const isToday = day === todayDayName;
                return (
                  <div key={day} className={`rounded-2xl border p-3.5 shadow-2xs ${isToday ? 'border-brand-300 bg-brand-50/35 ring-1 ring-brand-200' : 'border-slate-200/80 bg-white'}`}>
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-brand-700">{day}</h4>
                      {isToday && <Badge tone="indigo">Today</Badge>}
                    </div>
                    <div className="mt-2.5 space-y-2 text-xs">
                      {dayMeals.map((dm) => (
                        <div key={dm.meal_type}>
                          <span className="font-semibold text-slate-700">{dm.meal_type}:</span>
                          <p className="text-[11px] leading-snug text-slate-600">{dm.items}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-slate-500">Loading weekly menu...</p>
          )}
        </div>
      </Modal>
    </div>
  );
}
