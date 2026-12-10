import { useEffect, useState } from 'react';
import clsx from 'clsx';
import toast from 'react-hot-toast';
import { Download, CheckCircle2, Send, Calculator, Users, Utensils, RefreshCw, Save, SlidersHorizontal, CheckCheck } from 'lucide-react';
import { Badge, StatusBadge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import DataTable from '../../components/ui/DataTable';
import { Checkbox, Input } from '../../components/ui/Field';
import { Tabs } from '../../components/ui/Misc';
import { EmptyState, ErrorState, PageLoader } from '../../components/ui/States';
import { useFetch } from '../../hooks/useFetch';
import api, { download } from '../../services/api';
import { fmtMoney, todayStr } from '../../utils/format';

export function StaffMessAttendancePanel() {
  const [date, setDate] = useState(todayStr());
  const [session, setSession] = useState('Morning');
  const { data, loading, error, reload } = useFetch('/mess/billing/staff-attendance', { date, session });
  const [marks, setMarks] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!data?.staff) return;
    const init = {};
    data.staff.forEach((s) => {
      init[s.userId] = { status: s.status || 'Present', remarks: s.remarks || '' };
    });
    setMarks(init);
  }, [data]);

  const setMark = (uid, patch) => setMarks((prev) => ({ ...prev, [uid]: { ...prev[uid], ...patch } }));

  const markAllPresent = () => {
    setMarks((prev) => {
      const next = { ...prev };
      (data?.staff || []).forEach((s) => { next[s.userId] = { ...next[s.userId], status: 'Present' }; });
      return next;
    });
  };

  const save = async () => {
    const list = data?.staff || [];
    if (!list.length) return;
    setSaving(true);
    try {
      const records = list.map((s) => ({
        userId: s.userId,
        status: marks[s.userId]?.status || 'Present',
        remarks: marks[s.userId]?.remarks || null,
      }));
      await api.post('/mess/billing/staff-attendance', { date, session, records });
      toast.success(`Saved staff ${session} attendance for ${records.length} member(s)`);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const list = data?.staff || [];
  const presentCount = list.filter((s) => (marks[s.userId]?.status || s.status) === 'Present').length;
  const absentCount = list.length - presentCount;

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm">
            <span className="label">Date</span>
            <input type="date" className="input w-auto font-medium" value={date} max={todayStr()} onChange={(e) => setDate(e.target.value)} />
          </label>
          <div>
            <span className="label block text-sm">Session (2-Session Staff Attendance)</span>
            <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button type="button" onClick={() => setSession('Morning')}
                className={clsx('rounded-md px-3 py-1 text-xs font-bold transition-all', session === 'Morning' ? 'bg-amber-500 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900')}>
                Morning Session
              </button>
              <button type="button" onClick={() => setSession('Evening')}
                className={clsx('rounded-md px-3 py-1 text-xs font-bold transition-all', session === 'Evening' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900')}>
                Evening Session
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2 pt-4 text-xs">
            <Badge tone="green">Present: {presentCount}</Badge>
            <Badge tone="red">Absent: {absentCount}</Badge>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" icon={CheckCheck} onClick={markAllPresent}>All Present</Button>
          <Button size="sm" icon={Save} loading={saving} onClick={save}>Save {session}</Button>
        </div>
      </div>

      {error && <ErrorState error={error} onRetry={reload} />}
      {loading && !data ? <PageLoader /> : (
        <div className="card overflow-hidden">
          {!list.length ? <EmptyState icon={Users} title="No hostel staff users found" /> : (
            <ul className="divide-y divide-slate-100">
              {list.map((st) => {
                const m = marks[st.userId] || { status: st.status, remarks: st.remarks };
                return (
                  <li key={st.userId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50/70">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900">{st.name}</p>
                      <p className="text-xs text-slate-500">{st.designation} · {st.email} {st.isMarked ? '· Saved' : '· Not yet marked'}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button type="button" onClick={() => setMark(st.userId, { status: 'Present' })}
                        className={clsx('rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors', m.status === 'Present' ? 'border-transparent bg-emerald-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50')}>
                        Present
                      </button>
                      <button type="button" onClick={() => setMark(st.userId, { status: 'Absent' })}
                        className={clsx('rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors', m.status === 'Absent' ? 'border-transparent bg-red-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50')}>
                        Absent
                      </button>
                    </div>
                    <input
                      aria-label="Remarks"
                      className="input w-48 py-1 text-xs"
                      placeholder="Optional remarks"
                      value={m.remarks || ''}
                      onChange={(e) => setMark(st.userId, { remarks: e.target.value })}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function MessRulesPanel({ month, onSaved }) {
  const { data, loading, error, reload } = useFetch('/mess/billing/rules', { monthYear: month });
  const [form, setForm] = useState({
    studentPerDayRate: 150,
    staffPerDayRate: 120,
    sessionWeight: 0.5,
    chargePresent: true,
    chargeAbsent: true,
    chargeLeave: false,
    chargeMedicalLeave: false,
    chargeOnDuty: false,
    otherCharges: 0,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!data) return;
    setForm({
      studentPerDayRate: Number(data.student_per_day_rate ?? 150),
      staffPerDayRate: Number(data.staff_per_day_rate ?? 120),
      sessionWeight: Number(data.session_weight ?? 0.5),
      chargePresent: Boolean(data.charge_present),
      chargeAbsent: Boolean(data.charge_absent),
      chargeLeave: Boolean(data.charge_leave),
      chargeMedicalLeave: Boolean(data.charge_medical_leave),
      chargeOnDuty: Boolean(data.charge_on_duty),
      otherCharges: Number(data.other_charges ?? 0),
    });
  }, [data]);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/mess/billing/rules', { monthYear: month, ...form });
      toast.success(`Saved mess billing rates for ${month}`);
      reload();
      onSaved?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading && !data) return <PageLoader />;

  return (
    <form onSubmit={submit} className="card space-y-4 p-5">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Mess Rate & Attendance Deduction Rules ({month})</h3>
          <p className="text-xs text-slate-500">Controls how 2-session attendance converts into student and staff mess bills.</p>
        </div>
        <Button type="submit" size="sm" icon={Save} loading={saving}>Save rules</Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-4">
        <Input label="Student rate (₹/day)" type="number" step="0.5" min={0} value={form.studentPerDayRate} onChange={(e) => setForm({ ...form, studentPerDayRate: Number(e.target.value) })} />
        <Input label="Staff rate (₹/day)" type="number" step="0.5" min={0} value={form.staffPerDayRate} onChange={(e) => setForm({ ...form, staffPerDayRate: Number(e.target.value) })} />
        <Input label="Session weight (0.5 = 2/day)" type="number" step="0.1" min={0.1} max={1} value={form.sessionWeight} onChange={(e) => setForm({ ...form, sessionWeight: Number(e.target.value) })} />
        <Input label="Fixed extra charges (₹)" type="number" step="1" min={0} value={form.otherCharges} onChange={(e) => setForm({ ...form, otherCharges: Number(e.target.value) })} />
      </div>
      <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-5 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
        <Checkbox label="Charge Present" checked={form.chargePresent} onChange={(e) => setForm({ ...form, chargePresent: e.target.checked })} />
        <Checkbox label="Charge Absent" checked={form.chargeAbsent} onChange={(e) => setForm({ ...form, chargeAbsent: e.target.checked })} />
        <Checkbox label="Charge Leave" checked={form.chargeLeave} onChange={(e) => setForm({ ...form, chargeLeave: e.target.checked })} />
        <Checkbox label="Charge Medical Leave" checked={form.chargeMedicalLeave} onChange={(e) => setForm({ ...form, chargeMedicalLeave: e.target.checked })} />
        <Checkbox label="Charge On Duty (OD)" checked={form.chargeOnDuty} onChange={(e) => setForm({ ...form, chargeOnDuty: e.target.checked })} />
      </div>
    </form>
  );
}

export default function MessBilling() {
  const currentMonth = todayStr().slice(0, 7);
  const [subTab, setSubTab] = useState('bills');
  const [month, setMonth] = useState(currentMonth);
  const [billType, setBillType] = useState('student');
  const [generating, setGenerating] = useState(false);
  const [acting, setActing] = useState(false);
  const [selectedBillId, setSelectedBillId] = useState(null);

  const billsList = useFetch('/mess/billing/bills');
  const activeBill = useFetch(selectedBillId ? `/mess/billing/bills/${selectedBillId}` : null);
  const rules = useFetch('/mess/billing/rules', { monthYear: month });

  const generatePreview = async () => {
    setGenerating(true);
    try {
      const { data } = await api.post('/mess/billing/preview', { monthYear: month, billType });
      toast.success(`Generated preview for ${data.data.totalMembers} ${billType}s (₹${data.data.totalAmount.toLocaleString('en-IN')})`);
      billsList.reload();
      setSelectedBillId(data.data.billId);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const confirmBill = async (id) => {
    setActing(true);
    try {
      await api.patch(`/mess/billing/${id}/confirm`);
      toast.success('Mess bill confirmed and ready to publish');
      billsList.reload();
      activeBill.reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActing(false);
    }
  };

  const publishBill = async (id) => {
    if (!window.confirm('Publishing will post individual student mess bills to student fee ledgers. Proceed?')) return;
    setActing(true);
    try {
      const { data } = await api.post(`/mess/billing/${id}/publish`);
      toast.success(`Published! Added to ${data.data.ledgerEntriesCount} student ledgers.`);
      billsList.reload();
      activeBill.reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActing(false);
    }
  };

  return (
    <div className="space-y-5">
      <Tabs
        value={subTab}
        onChange={setSubTab}
        tabs={[
          { value: 'bills', label: 'Generate & Publish Bills (Students & Staff)' },
          { value: 'staff-att', label: 'Staff 2-Session Mess Attendance' },
          { value: 'rules', label: 'Mess Rate & Rebate Rules' },
        ]}
      />

      {subTab === 'staff-att' && <StaffMessAttendancePanel />}

      {subTab === 'rules' && <MessRulesPanel month={month} onSaved={rules.reload} />}

      {subTab === 'bills' && (
        <div className="space-y-5">
          <div className="card p-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <div>
                  <span className="label block text-xs">Billing Month</span>
                  <input type="month" className="input w-auto font-medium" value={month} onChange={(e) => setMonth(e.target.value)} />
                </div>

                <div>
                  <span className="label block text-xs">Member Type</span>
                  <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                    <button type="button" onClick={() => setBillType('student')}
                      className={`rounded-md px-3 py-1.5 text-xs font-bold transition-all ${billType === 'student' ? 'bg-brand-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}>
                      Students Mess
                    </button>
                    <button type="button" onClick={() => setBillType('staff')}
                      className={`rounded-md px-3 py-1.5 text-xs font-bold transition-all ${billType === 'staff' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}>
                      Staff Mess
                    </button>
                  </div>
                </div>

                {rules.data && (
                  <div className="pl-2 text-xs text-slate-500">
                    Rate: <b>₹{billType === 'student' ? rules.data.student_per_day_rate : rules.data.staff_per_day_rate}/day</b> · Session = <b>{rules.data.session_weight || 0.5} day</b>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Button size="sm" variant="secondary" icon={SlidersHorizontal} onClick={() => setSubTab('rules')}>Rates</Button>
                <Button size="sm" icon={Calculator} loading={generating} onClick={generatePreview}>
                  Generate {billType === 'student' ? 'Student' : 'Staff'} Mess Bill
                </Button>
              </div>
            </div>
          </div>

          {selectedBillId && activeBill.data && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-blue-950">{activeBill.data.bill.bill_code}</h3>
                    <StatusBadge status={activeBill.data.bill.status} />
                    <Badge tone="blue">{activeBill.data.bill.bill_type.toUpperCase()}</Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-blue-800">
                    Month: <b>{activeBill.data.bill.month_year}</b> · Total: <b>{fmtMoney(activeBill.data.bill.total_amount)}</b> · Members: <b>{activeBill.data.bill.total_members}</b>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="secondary" icon={Download} onClick={() => download(`/mess/billing/${activeBill.data.bill.id}/pdf`, null, `${activeBill.data.bill.bill_code}.pdf`)}>
                    Download PDF Statement
                  </Button>
                  {activeBill.data.bill.status === 'preview' && (
                    <Button size="sm" variant="success" icon={CheckCircle2} loading={acting} onClick={() => confirmBill(activeBill.data.bill.id)}>
                      Confirm Bill
                    </Button>
                  )}
                  {activeBill.data.bill.status === 'confirmed' && (
                    <Button size="sm" icon={Send} loading={acting} onClick={() => publishBill(activeBill.data.bill.id)}>
                      Publish to Ledgers
                    </Button>
                  )}
                  {activeBill.data.bill.status === 'published' && (
                    <Badge tone="green">Published on {activeBill.data.bill.published_at?.slice(0, 10)}</Badge>
                  )}
                </div>
              </div>

              <div className="card">
                <div className="border-b border-slate-100 p-3">
                  <h4 className="text-sm font-semibold text-slate-800">Member Breakdown &amp; 2-Session Attendance Calculation</h4>
                </div>
                <DataTable rows={activeBill.data.items} dense columns={[
                  { key: 'member_name', header: 'Member', render: (r) => <span><b>{r.member_name}</b><span className="block text-xs text-slate-500">{r.register_number || r.email} {r.room_number ? `· Room ${r.room_number}` : ''}</span></span> },
                  { key: 'total_sessions', header: 'Total Sessions', render: (r) => r.total_sessions },
                  { key: 'present_sessions', header: 'Present', render: (r) => <span className="font-semibold text-emerald-700">{r.present_sessions}</span> },
                  { key: 'absent_sessions', header: 'Absent', render: (r) => <span className={r.absent_sessions > 0 ? 'font-semibold text-red-700' : ''}>{r.absent_sessions}</span> },
                  { key: 'leave_sessions', header: 'Leave / OD', render: (r) => <span className="text-blue-700">{r.leave_sessions}</span> },
                  { key: 'chargeable_days', header: 'Chargeable Days', render: (r) => <b>{r.chargeable_days}</b> },
                  { key: 'daily_rate', header: 'Daily Rate', render: (r) => `₹${Number(r.daily_rate).toFixed(0)}` },
                  { key: 'net_amount', header: 'Net Mess Fee', render: (r) => <span className="font-bold text-slate-900">{fmtMoney(r.net_amount)}</span> },
                  { key: 'ledger_status', header: 'Ledger', render: (r) => r.student_fee_id ? <Badge tone="green">Posted #{r.student_fee_id}</Badge> : <Badge tone="yellow">Pending</Badge> },
                ]} />
              </div>
            </div>
          )}

          <div className="card">
            <div className="flex items-center justify-between border-b border-slate-100 p-3">
              <h3 className="text-sm font-semibold text-slate-800">Mess Bills Register ({billsList.data?.length || 0})</h3>
              <Button size="xs" variant="ghost" icon={RefreshCw} onClick={billsList.reload}>Refresh</Button>
            </div>
            {billsList.data && (
              <DataTable rows={billsList.data} loading={billsList.loading} empty={<EmptyState icon={Utensils} title="No mess bills generated yet" message="Click 'Generate Mess Bill' above to calculate bills based on attendance." />}
                columns={[
                  { key: 'bill_code', header: 'Bill Code', render: (r) => <button type="button" onClick={() => setSelectedBillId(r.id)} className="font-mono text-xs font-bold text-brand-600 hover:underline">{r.bill_code}</button> },
                  { key: 'month_year', header: 'Month', render: (r) => <b>{r.month_year}</b> },
                  { key: 'bill_type', header: 'Type', render: (r) => <Badge tone={r.bill_type === 'student' ? 'blue' : 'purple'}>{r.bill_type.toUpperCase()}</Badge> },
                  { key: 'total_members', header: 'Members', render: (r) => r.total_members },
                  { key: 'total_amount', header: 'Total Amount', render: (r) => <span className="font-bold text-slate-900">{fmtMoney(r.total_amount)}</span> },
                  { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
                  { key: 'actions', header: '', render: (r) => (
                    <div className="flex gap-1.5">
                      <Button size="xs" variant="secondary" onClick={() => setSelectedBillId(r.id)}>View Details</Button>
                      <Button size="xs" variant="ghost" icon={Download} onClick={() => download(`/mess/billing/${r.id}/pdf`, null, `${r.bill_code}.pdf`)} />
                    </div>
                  ) },
                ]} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
