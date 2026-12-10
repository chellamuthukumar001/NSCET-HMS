import MessBilling from './MessBilling';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { IndianRupee, Plus, Download, Users, Edit2, FileDown, Award, Check, X } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import { Card, StatCard } from '../../components/ui/Card';
import DataTable, { Pagination, toggleSort } from '../../components/ui/DataTable';
import { StatusBadge, Badge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Modal, ConfirmDialog } from '../../components/ui/Modal';
import { Input, Select, Checkbox, Textarea } from '../../components/ui/Field';
import { Tabs, SearchInput, FilterSelect, FilterBar } from '../../components/ui/Misc';
import { ErrorState, Skeleton } from '../../components/ui/States';
import StudentPicker from '../../components/StudentPicker';
import { useFetch, useListState } from '../../hooks/useFetch';
import { useHostels, useDepartments, hostelOptions } from '../../hooks/useLookups';
import { useAuth } from '../../context/AuthContext';
import api, { download } from '../../services/api';
import { paymentSchema } from '../../validations/schemas';
import { fmtDate, fmtDateTime, fmtMoney, label, todayStr } from '../../utils/format';

export function PaymentModal({ fee, onClose, onDone }) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(paymentSchema), defaultValues: { amount: fee.balance, paymentMode: 'upi', paidAt: '' },
  });
  const submit = async (v) => {
    try {
      const { data } = await api.post('/payments', { ...v, paidAt: v.paidAt ? v.paidAt.replace('T', ' ') : undefined, remarks: v.remarks || undefined });
      toast.success(`Receipt ${data.data.receiptNumber} · balance ${fmtMoney(data.data.balance)}`);
      download(`/payments/${data.data.id}/receipt`, {}, `receipt-${data.data.receiptNumber}.pdf`).catch(() => {});
      onDone();
    } catch (err) { toast.error(err.message); }
  };
  return (
    <Modal open onClose={onClose} title="Record payment" description={`${fee.student_name} (${fee.register_number}) · ${fee.fee_name} · outstanding ${fmtMoney(fee.balance)}`}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="pay-form" loading={isSubmitting} icon={IndianRupee}>Record payment &amp; receipt</Button></>}>
      <form id="pay-form" onSubmit={handleSubmit(submit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Input label="Amount (₹)" type="number" step="0.01" required error={errors.amount?.message} hint={`Max ${fmtMoney(fee.balance)} — overpayment is rejected`} {...register('amount')} />
        <Select label="Mode" options={[['upi', 'UPI'], ['netbanking', 'Net banking'], ['card', 'Card'], ['cash', 'Cash'], ['dd', 'Demand draft'], ['cheque', 'Cheque']].map(([value, l]) => ({ value, label: l }))} {...register('paymentMode')} />
        <Input label="Transaction / reference ID" required error={errors.transactionId?.message} hint="Must be unique" {...register('transactionId')} />
        <Input label="Paid on" type="datetime-local" max={`${todayStr()}T23:59`} hint="Defaults to now" {...register('paidAt')} />
        <Input label="Remarks" className="sm:col-span-2" {...register('remarks')} />
      </form>
    </Modal>
  );
}

function ConcessionModal({ fee, onClose, onDone }) {
  const { can } = useAuth();
  const canApproveDirect = can('fees.concession_approve');
  const [concessionType, setConcessionType] = useState('scholarship');
  const [waiveFee, setWaiveFee] = useState(Boolean(fee.waived));
  const [discount, setDiscount] = useState(Number(fee.discount || 0));
  const [reason, setReason] = useState('');
  const [applyDirect, setApplyDirect] = useState(false);
  const [pending, setPending] = useState(false);

  const maxDiscount = Math.max(0, Number(fee.total_amount) - Number(fee.amount_paid));

  const submit = async (e) => {
    e.preventDefault();
    if (reason.trim().length < 5) {
      toast.error('Please enter a reason (min 5 characters)');
      return;
    }
    setPending(true);
    try {
      if (applyDirect && canApproveDirect) {
        await api.post(`/fees/${fee.id}/adjust`, {
          discount: waiveFee ? Number(fee.discount) : Number(discount) || 0,
          waived: waiveFee,
          remarks: `${concessionType}: ${reason.trim()}`,
        });
        toast.success('Concession applied directly');
      } else {
        await api.post(`/fees/${fee.id}/concessions`, {
          concessionType,
          requestedDiscount: waiveFee ? 0 : Number(discount) || 0,
          waiveFee,
          reason: reason.trim(),
        });
        toast.success('Concession request submitted for institutional approval');
      }
      onDone();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPending(false);
    }
  };

  return (
    <Modal open onClose={onClose} title="Concession / Scholarship Adjustment"
      description={`${fee.student_name} (${fee.register_number}) · ${fee.fee_name} · Total ${fmtMoney(fee.total_amount)}`}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="conc-form" loading={pending} icon={Award}>{applyDirect && canApproveDirect ? 'Apply now' : 'Submit for approval'}</Button></>}>
      <form id="conc-form" onSubmit={submit} className="space-y-4">
        <Select label="Concession category" value={concessionType} onChange={(e) => setConcessionType(e.target.value)}
          options={[
            { value: 'scholarship', label: 'Scholarship adjustment' },
            { value: 'merit', label: 'Merit concession' },
            { value: 'financial_aid', label: 'Financial aid' },
            { value: 'waiver', label: 'Full fee waiver' },
            { value: 'other', label: 'Other institutional adjustment' },
          ]} />
        <Checkbox checked={waiveFee} onChange={(e) => setWaiveFee(e.target.checked)} label="Full fee waiver" hint="Waives the entire remaining balance for this student fee record." />
        {!waiveFee && (
          <Input label="Concession / discount amount (₹)" type="number" min={0} max={maxDiscount} step="0.01"
            value={discount} onChange={(e) => setDiscount(e.target.value)}
            hint={`Maximum allowable discount: ${fmtMoney(maxDiscount)}`} />
        )}
        <Textarea label="Justification / reference" required rows={3} value={reason} onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. State 7.5% scholarship or Principal approval ref #..." />
        {canApproveDirect && (
          <Checkbox checked={applyDirect} onChange={(e) => setApplyDirect(e.target.checked)}
            label="Apply immediately (direct institutional approval)"
            hint="Leave unchecked to route through the Concession Approvals queue." />
        )}
      </form>
    </Modal>
  );
}

function Ledger() {
  const [params] = useSearchParams();
  const hostels = useHostels();
  const depts = useDepartments();
  const [q, setQ] = useListState({ status: params.get('status') || '' });
  const { data, meta, loading, error, reload } = useFetch('/fees', q);
  const [paying, setPaying] = useState(null);
  const [concessionFee, setConcessionFee] = useState(null);
  const { can } = useAuth();
  const t = meta?.totals;
  return (
    <div className="space-y-4">
      {t && <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Billed (filtered)" value={fmtMoney(t.billed)} /><StatCard label="Collected" value={fmtMoney(t.collected)} tone="green" />
        <StatCard label="Outstanding" value={fmtMoney(t.outstanding)} tone="orange" /><StatCard label="Overdue" value={fmtMoney(t.overdue_amount)} tone="red" />
      </div>}
      <div className="card">
        <FilterBar>
          <SearchInput className="w-full sm:w-56" value={q.search || ''} onSearch={(search) => setQ({ search })} placeholder="Student or register no" />
          <FilterSelect value={q.status} onChange={(v) => setQ({ status: v })} placeholder="Any status" options={['overdue', 'partial', 'pending', 'paid', 'waived'].map((s) => ({ value: s, label: label(s) }))} />
          <FilterSelect value={q.departmentId} onChange={(v) => setQ({ departmentId: v })} placeholder="All departments" options={depts.map((d) => ({ value: d.id, label: d.short_name }))} />
          <FilterSelect value={q.hostelId} onChange={(v) => setQ({ hostelId: v })} placeholder="All hostels" options={hostelOptions(hostels)} />
          <label className="flex items-center gap-1 text-xs text-slate-500">Due <input type="date" aria-label="Due from" className="input w-auto py-1.5" value={q.from || ''} onChange={(e) => setQ({ from: e.target.value })} /></label>
          <input type="date" aria-label="Due to" className="input w-auto py-1.5" value={q.to || ''} onChange={(e) => setQ({ to: e.target.value })} />
          <Button size="sm" variant="ghost" icon={Download} onClick={() => download('/reports/fees', { format: 'xlsx', status: q.status || undefined }, 'fees.xlsx').catch((e) => toast.error(e.message))}>Export</Button>
        </FilterBar>
        <DataTable rows={data} loading={loading} error={error} onRetry={reload} sort={q} onSort={(k) => setQ(toggleSort(q, k))} columns={[
          { key: 'student', header: 'Student', sortKey: 'student', render: (r) => <Link to={`/students/${r.student_id}`} className="hover:text-brand-700"><b>{r.student_name}</b><span className="block text-xs text-slate-500">{r.register_number} · {r.department} · {r.hostel_code ? `${r.hostel_code}-${r.room_number}` : 'no room'}</span></Link> },
          { key: 'fee_name', header: 'Fee', hideOnMobile: true },
          { key: 'net', header: 'Net Fee', render: (r) => <span>{fmtMoney(r.total_amount - r.discount)}{Number(r.discount) > 0 && <span className="block text-[11px] text-emerald-700">-{fmtMoney(r.discount)} conc.</span>}</span> },
          { key: 'amount_paid', header: 'Paid', sortKey: 'paid', render: (r) => fmtMoney(r.amount_paid) },
          { key: 'balance', header: 'Balance', sortKey: 'balance', render: (r) => <b className={r.balance > 0 ? 'text-slate-900' : 'text-slate-400'}>{fmtMoney(r.balance)}</b> },
          { key: 'due_date', header: 'Due', sortKey: 'due', render: (r) => <span>{fmtDate(r.due_date)}{r.status === 'overdue' && <span className="block text-xs text-red-600">{r.days_overdue} days overdue</span>}</span> },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          {
            key: 'act',
            header: '',
            render: (r) => (
              <div className="flex flex-wrap gap-1">
                {can('payments.record') && r.balance > 0 && !r.waived && <Button size="xs" variant="subtle" onClick={() => setPaying(r)}>Pay</Button>}
                {can('fees.manage') && r.balance > 0 && !r.waived && <Button size="xs" variant="ghost" onClick={() => setConcessionFee(r)}>Concession</Button>}
              </div>
            ),
          },
        ]} />
        <Pagination meta={meta} onPage={(page) => setQ({ page })} />
      </div>
      {paying && <PaymentModal fee={paying} onClose={() => setPaying(null)} onDone={() => { setPaying(null); reload(); }} />}
      {concessionFee && <ConcessionModal fee={concessionFee} onClose={() => setConcessionFee(null)} onDone={() => { setConcessionFee(null); reload(); }} />}
    </div>
  );
}

function Concessions() {
  const { can } = useAuth();
  const [status, setStatus] = useState('');
  const { data, loading, error, reload } = useFetch('/fees/concessions', { status: status || undefined });
  const [decision, setDecision] = useState(null);
  const [pending, setPending] = useState(false);

  const act = async (remarks) => {
    setPending(true);
    try {
      const { type, item } = decision;
      await api.patch(`/fees/concessions/${item.id}/${type}`, { reviewRemarks: remarks || undefined });
      toast.success(type === 'approve' ? 'Concession approved and applied' : 'Concession request rejected');
      setDecision(null);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="card">
      <FilterBar>
        <FilterSelect value={status} onChange={setStatus} placeholder="All statuses" options={['pending', 'approved', 'rejected'].map((s) => ({ value: s, label: label(s) }))} />
      </FilterBar>
      <DataTable rows={data} loading={loading} error={error} onRetry={reload} columns={[
        { key: 'student_name', header: 'Student', render: (r) => <Link to={`/students/${r.student_id}`} className="hover:text-brand-700"><b>{r.student_name}</b><span className="block text-xs text-slate-500">{r.register_number} · {r.department}</span></Link> },
        { key: 'fee_name', header: 'Fee', render: (r) => <span>{r.fee_name}<span className="block text-xs text-slate-500">Total {fmtMoney(r.total_amount)}</span></span> },
        { key: 'concession_type', header: 'Type', render: (r) => label(r.concession_type) },
        { key: 'requested_discount', header: 'Requested', render: (r) => r.waive_fee ? <Badge tone="amber">Full Waiver</Badge> : <b>{fmtMoney(r.requested_discount)}</b> },
        { key: 'reason', header: 'Reason', render: (r) => <span className="block max-w-xs text-xs text-slate-600">{r.reason}</span> },
        { key: 'requested_by_name', header: 'Requested by', hideOnMobile: true },
        { key: 'status', header: 'Status', render: (r) => <div><StatusBadge status={r.status} />{r.review_remarks && <span className="mt-0.5 block text-[11px] text-slate-500">{r.reviewed_by_name}: {r.review_remarks}</span>}</div> },
        {
          key: 'act',
          header: '',
          render: (r) => can('fees.concession_approve') && r.status === 'pending' && (
            <div className="flex gap-1">
              <Button size="xs" variant="subtle" icon={Check} onClick={() => setDecision({ type: 'approve', item: r })}>Approve</Button>
              <Button size="xs" variant="ghost" icon={X} onClick={() => setDecision({ type: 'reject', item: r })}>Reject</Button>
            </div>
          ),
        },
      ]} />
      <ConfirmDialog
        open={Boolean(decision)}
        onClose={() => setDecision(null)}
        loading={pending}
        tone={decision?.type === 'reject' ? 'danger' : 'primary'}
        title={`${decision?.type === 'approve' ? 'Approve' : 'Reject'} concession for ${decision?.item?.student_name}?`}
        message={decision?.type === 'approve'
          ? `Applies ${decision?.item?.waive_fee ? 'a full fee waiver' : fmtMoney(decision?.item?.requested_discount)} to ${decision?.item?.fee_name}.`
          : 'The student fee balance will remain unchanged.'}
        reasonLabel="Approval / rejection remarks"
        reasonRequired={decision?.type === 'reject'}
        confirmLabel={decision?.type === 'approve' ? 'Approve concession' : 'Reject'}
        onConfirm={act}
      />
    </div>
  );
}

function AlertList({ rows, empty, extra }) {
  return rows.length === 0 ? <p className="text-sm text-slate-500">{empty}</p> : (
    <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
      {rows.map((r) => (
        <li key={r.id || r.student_id} className="flex items-center justify-between gap-2 py-2 text-sm">
          <Link to={`/students/${r.student_id}`} className="min-w-0 hover:text-brand-700"><b className="block truncate">{r.student_name}</b><span className="text-xs text-slate-500">{r.register_number}{r.hostel_code ? ` · ${r.hostel_code}-${r.room_number}` : ''}</span></Link>
          <span className="shrink-0 text-right text-xs">{extra(r)}</span>
        </li>
      ))}
    </ul>
  );
}

function Alerts() {
  const { data, loading, error, reload } = useFetch('/fees/alerts');
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading && !data) return <Skeleton className="h-64" />;
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">Alerts only — students are never blocked automatically unless an administrator enables the fee policy.</p>
      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
        <Card title={<span className="text-red-700">Overdue ({data.overdue.length})</span>}><AlertList rows={data.overdue} empty="No overdue fees." extra={(r) => <><b>{fmtMoney(r.balance)}</b><span className="block text-red-600">{-r.days_to_due} days late</span></>} /></Card>
        <Card title={<span className="text-orange-700">Due within {data.dueSoonDays} days ({data.dueSoon.length})</span>}><AlertList rows={data.dueSoon} empty="Nothing due soon." extra={(r) => <><b>{fmtMoney(r.balance)}</b><span className="block">{fmtDate(r.due_date)}</span></>} /></Card>
        <Card title={<span className="text-amber-700">Partial payments ({data.partial.length})</span>}><AlertList rows={data.partial} empty="No partial payments." extra={(r) => <><b>{fmtMoney(r.balance)}</b> left<span className="block">{fmtMoney(r.amount_paid)} paid</span></>} /></Card>
        <Card title={`Repeat defaulters (${data.repeatDefaulters.length})`}><AlertList rows={data.repeatDefaulters} empty="None." extra={(r) => <Badge tone="red">{r.overdue_records} late records</Badge>} /></Card>
      </div>
    </div>
  );
}

function Payments() {
  const [q, setQ] = useListState();
  const { data, meta, loading, error, reload } = useFetch('/payments', q);
  return (
    <div className="card">
      <FilterBar>
        <SearchInput className="w-full sm:w-64" value={q.search || ''} onSearch={(search) => setQ({ search })} placeholder="Student, receipt or transaction ID" />
        <FilterSelect value={q.mode} onChange={(v) => setQ({ mode: v })} placeholder="Any mode" options={['upi', 'netbanking', 'card', 'cash', 'dd', 'cheque'].map((m) => ({ value: m, label: m.toUpperCase() }))} />
        <input type="date" aria-label="From" className="input w-auto py-1.5" value={q.from || ''} onChange={(e) => setQ({ from: e.target.value })} />
        <input type="date" aria-label="To" className="input w-auto py-1.5" value={q.to || ''} onChange={(e) => setQ({ to: e.target.value })} />
      </FilterBar>
      <DataTable rows={data} loading={loading} error={error} onRetry={reload} columns={[
        { key: 'receipt_number', header: 'Receipt', render: (r) => <span className="font-mono text-xs">{r.receipt_number}</span> },
        { key: 'paid_at', header: 'Date', render: (r) => fmtDateTime(r.paid_at) },
        { key: 'student', header: 'Student', render: (r) => <span>{r.student_name}<span className="block text-xs text-slate-500">{r.register_number}</span></span> },
        { key: 'fee_name', header: 'Fee', hideOnMobile: true },
        { key: 'payment_mode', header: 'Mode', render: (r) => r.payment_mode.toUpperCase() },
        { key: 'transaction_id', header: 'Txn ID', hideOnMobile: true, render: (r) => <span className="font-mono text-xs">{r.transaction_id}</span> },
        { key: 'amount', header: 'Amount', render: (r) => <b>{fmtMoney(r.amount)}</b> },
        { key: 'recorded_by', header: 'By', hideOnMobile: true },
        {
          key: 'act',
          header: '',
          render: (r) => (
            <Button size="xs" variant="ghost" icon={FileDown} onClick={() => download(`/payments/${r.id}/receipt`, {}, `receipt-${r.receipt_number}.pdf`).catch((e) => toast.error(e.message))}>
              Receipt
            </Button>
          ),
        },
      ]} />
      <Pagination meta={meta} onPage={(page) => setQ({ page })} />
    </div>
  );
}

function StructureForm({ onClose, onDone }) {
  const hostels = useHostels();
  const y = new Date().getMonth() >= 5 ? new Date().getFullYear() : new Date().getFullYear() - 1;
  const { register, handleSubmit, watch, formState: { isSubmitting } } = useForm({ defaultValues: { academicYear: `${y}-${String((y + 1) % 100).padStart(2, '0')}`, hostelFee: 0, messFee: 0, maintenanceFee: 0, securityDeposit: 0, otherFee: 0 } });
  const total = ['hostelFee', 'messFee', 'maintenanceFee', 'securityDeposit', 'otherFee'].reduce((s, k) => s + (Number(watch(k)) || 0), 0);
  const submit = async (v) => {
    try {
      await api.post('/fees/structures', { ...v, hostelId: v.hostelId ? Number(v.hostelId) : null, roomType: v.roomType || null });
      toast.success('Fee structure created'); onDone();
    } catch (err) { toast.error(err.message); }
  };
  return (
    <Modal open onClose={onClose} size="lg" title="New fee structure (Legacy)" footer={<><span className="mr-auto text-sm">Total <b>{fmtMoney(total)}</b></span><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="fs-form" loading={isSubmitting}>Create</Button></>}>
      <form id="fs-form" onSubmit={handleSubmit(submit)} className="grid gap-4 sm:grid-cols-2">
        <Input label="Name" required className="sm:col-span-2" placeholder="Hostel Fee 2026-27 · Term III" {...register('name', { required: true })} />
        <Input label="Academic year" required {...register('academicYear', { required: true })} />
        <Input label="Due date" type="date" required {...register('dueDate', { required: true })} />
        <Select label="Applies to hostel" placeholder="All hostels" options={hostelOptions(hostels)} {...register('hostelId')} />
        <Select label="Room type" placeholder="All room types" options={['single', 'double', 'triple', 'quad'].map((t) => ({ value: t, label: label(t) }))} {...register('roomType')} />
        {[['hostelFee', 'Hostel fee'], ['messFee', 'Mess fee'], ['maintenanceFee', 'Maintenance'], ['securityDeposit', 'Security deposit'], ['otherFee', 'Other']].map(([k, l]) => <Input key={k} label={`${l} (₹)`} type="number" min={0} {...register(k)} />)}
      </form>
    </Modal>
  );
}

function termAmount(s, term) {
  const t1 = Number(s.term1_total) || (Number(s.admission_fee || 0) + Number(s.caution_deposit || 0) + Number(s.term1_establishment || 0) + Number(s.term1_eb_water || 0) + Number(s.term1_mess_deposit || 0) + Number(s.other_charges || 0));
  const t2 = Number(s.term2_total) || (Number(s.term2_establishment || 0) + Number(s.term2_eb_water || 0) + Number(s.term2_mess_deposit || 0));
  if (term === 'term1') return t1 || Number(s.total_amount || 0);
  if (term === 'renewal_term1') return Math.max(0, t1 - Number(s.admission_fee || 0) - Number(s.caution_deposit || 0));
  if (term === 'term2') return t2 || Number(s.total_amount || 0);
  return Number(s.total_amount || (t1 + t2));
}

function AssignModal({ structure, isV2 = false, onClose, onDone }) {
  const [allResidents, setAll] = useState(true);
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [billingTerm, setBillingTerm] = useState('annual');
  const [discount, setDiscount] = useState(0);
  const [dueDate, setDueDate] = useState(structure.due_date ? String(structure.due_date).slice(0, 10) : '');
  const [pending, setPending] = useState(false);

  const computedGross = isV2 ? termAmount(structure, billingTerm) : Number(structure.total_amount || 0);
  const netPayable = Math.max(0, computedGross - (Number(discount) || 0));

  const addStudent = (s) => {
    if (!s || selectedStudents.some((x) => x.id === s.id)) return;
    setSelectedStudents([...selectedStudents, s]);
  };

  const submit = async () => {
    if (!allResidents && !selectedStudents.length) {
      toast.error('Select at least one student or choose all matching residents');
      return;
    }
    setPending(true);
    try {
      const payload = {
        ...(isV2 ? { feeStructureV2Id: structure.id, billingTerm } : { feeStructureId: structure.id }),
        allResidents,
        studentIds: allResidents ? undefined : selectedStudents.map((s) => s.id),
        discount: Number(discount) || 0,
        dueDate: dueDate || undefined,
      };
      const { data } = await api.post('/fees/assign', payload);
      toast.success(`Assigned ${fmtMoney(data.data.assignedAmount ?? computedGross)} to ${data.data.assigned} student(s)${data.data.skipped ? ` · ${data.data.skipped} already had it` : ''}`);
      onDone();
    } catch (err) { toast.error(err.message); } finally { setPending(false); }
  };
  return (
    <Modal open onClose={onClose} size="md" title={`Assign ${structure.name}`} description={`${fmtMoney(computedGross)} calculated payable${structure.due_date ? ` · due ${fmtDate(structure.due_date)}` : ''}`}
      footer={<><span className="mr-auto text-sm">Net Payable: <b className="text-brand-700">{fmtMoney(netPayable)}</b></span><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit} loading={pending} icon={Users}>Assign fee</Button></>}>
      <div className="space-y-4">
        {isV2 && (
          <Select
            label="Billing term / calculation basis"
            value={billingTerm}
            onChange={(e) => setBillingTerm(e.target.value)}
            hint="Application fee (₹300) is remitted at the time of admission only."
            options={[
              { value: 'annual', label: `Annual Grand Total (Term I + II) — ${fmtMoney(termAmount(structure, 'annual'))}` },
              { value: 'term1', label: `Odd Semester (Term I · New Admission) — ${fmtMoney(termAmount(structure, 'term1'))}` },
              { value: 'renewal_term1', label: `Odd Semester (Term I · Renewal, excl. one-time) — ${fmtMoney(termAmount(structure, 'renewal_term1'))}` },
              { value: 'term2', label: `Even Semester (Term II) — ${fmtMoney(termAmount(structure, 'term2'))}` },
            ]}
          />
        )}
        <Checkbox checked={allResidents} onChange={(e) => setAll(e.target.checked)}
          label={isV2 ? `All ${structure.student_type} residents in ${structure.room_category}` : `All current residents${structure.hostel_name ? ` of ${structure.hostel_name}` : ''}${structure.room_type ? ` in ${structure.room_type} rooms` : ''}`}
          hint="Students who already have this fee term are skipped. Approved applicants move to 'fee assigned'." />
        {!allResidents && (
          <div className="space-y-2">
            <StudentPicker label="Add student(s)" value={null} onChange={addStudent} />
            {selectedStudents.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selectedStudents.map((s) => (
                  <span key={s.id} className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700">
                    {s.name} ({s.register_number})
                    <button type="button" onClick={() => setSelectedStudents(selectedStudents.filter((x) => x.id !== s.id))} aria-label="Remove"><X className="h-3 w-3" /></button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Discount per student (₹)" type="number" min={0} value={discount} onChange={(e) => setDiscount(e.target.value)} />
          <Input label="Due date override" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </div>
      </div>
    </Modal>
  );
}

function Structures() {
  const { can } = useAuth();
  const { data, loading, error, reload } = useFetch('/fees/structures');
  const [modal, setModal] = useState(null);
  return (
    <div className="card">
      {can('fees.manage') && <div className="flex justify-end border-b border-slate-100 p-3"><Button size="sm" icon={Plus} onClick={() => setModal({ type: 'new' })}>New structure</Button></div>}
      <DataTable rows={data} loading={loading} error={error} onRetry={reload} columns={[
        { key: 'name', header: 'Structure', render: (r) => <span className="font-medium">{r.name}<span className="block text-xs font-normal text-slate-500">{r.hostel_name || 'All hostels'}{r.room_type ? ` · ${label(r.room_type)}` : ''}</span></span> },
        { key: 'breakdown', header: 'Breakdown', hideOnMobile: true, render: (r) => <span className="text-xs text-slate-600">Hostel {fmtMoney(r.hostel_fee)} · Mess {fmtMoney(r.mess_fee)} · Maint. {fmtMoney(r.maintenance_fee)}{Number(r.security_deposit) ? ` · Deposit ${fmtMoney(r.security_deposit)}` : ''}</span> },
        { key: 'total_amount', header: 'Total', render: (r) => <b>{fmtMoney(r.total_amount)}</b> },
        { key: 'due_date', header: 'Due', render: (r) => fmtDate(r.due_date) },
        { key: 'assigned_count', header: 'Assigned', render: (r) => <span>{r.assigned_count}<span className="block text-xs text-slate-500">{fmtMoney(r.collected)} collected</span></span> },
        { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status === 'archived' ? 'closed' : 'active'}>{label(r.status)}</StatusBadge> },
        { key: 'act', header: '', render: (r) => can('fees.manage') && r.status === 'active' && <Button size="xs" variant="subtle" onClick={() => setModal({ type: 'assign', s: r })}>Assign</Button> },
      ]} />
      {modal?.type === 'new' && <StructureForm onClose={() => setModal(null)} onDone={() => { setModal(null); reload(); }} />}
      {modal?.type === 'assign' && <AssignModal structure={modal.s} onClose={() => setModal(null)} onDone={() => { setModal(null); reload(); }} />}
    </div>
  );
}

// ==================== FEE STRUCTURES V2 COMPONENT ====================

function StructureV2Modal({ item, onClose, onDone }) {
  const isEdit = !!item?.id;
  const { register, handleSubmit, watch, formState: { isSubmitting } } = useForm({
    defaultValues: item ? {
      name: item.name,
      studentType: item.student_type,
      roomCategory: item.room_category,
      categoryTier: item.category_tier || '',
      sharingCapacity: Number(item.sharing_capacity) || 3,
      academicYear: item.academic_year,
      admissionFee: Number(item.admission_fee) || 0,
      cautionDeposit: Number(item.caution_deposit) || 0,
      term1Establishment: Number(item.term1_establishment ?? (Number(item.room_rent || 0) / 2)) || 0,
      term1EbWater: Number(item.term1_eb_water ?? (Number(item.eb_water_charges || 0) / 2)) || 0,
      term1MessDeposit: Number(item.term1_mess_deposit ?? (Number(item.mess_charges || 0) / 2)) || 0,
      otherCharges: Number(item.other_charges) || 0,
      term2Establishment: Number(item.term2_establishment ?? (Number(item.room_rent || 0) / 2)) || 0,
      term2EbWater: Number(item.term2_eb_water ?? (Number(item.eb_water_charges || 0) / 2)) || 0,
      term2MessDeposit: Number(item.term2_mess_deposit ?? (Number(item.mess_charges || 0) / 2)) || 0,
      perDayMessRate: Number(item.per_day_mess_rate) || 0,
      dueDate: item.due_date ? item.due_date.slice(0, 10) : '',
      status: item.status || 'active',
      remarks: item.remarks || '',
    } : {
      name: '',
      studentType: 'NSCET',
      roomCategory: 'Normal Room',
      categoryTier: 'Budget Category',
      sharingCapacity: 3,
      academicYear: '2026-27',
      admissionFee: 300,
      cautionDeposit: 2500,
      term1Establishment: 7000,
      term1EbWater: 1000,
      term1MessDeposit: 25000,
      otherCharges: 1000,
      term2Establishment: 7000,
      term2EbWater: 1000,
      term2MessDeposit: 25000,
      perDayMessRate: 150,
      dueDate: '2026-08-31',
      status: 'active',
      remarks: 'Application Fee remitted at the time of admission only',
    },
  });

  const admission = Number(watch('admissionFee')) || 0;
  const caution = Number(watch('cautionDeposit')) || 0;
  const t1Est = Number(watch('term1Establishment')) || 0;
  const t1Eb = Number(watch('term1EbWater')) || 0;
  const t1Mess = Number(watch('term1MessDeposit')) || 0;
  const other = Number(watch('otherCharges')) || 0;
  const t2Est = Number(watch('term2Establishment')) || 0;
  const t2Eb = Number(watch('term2EbWater')) || 0;
  const t2Mess = Number(watch('term2MessDeposit')) || 0;

  const term1Total = admission + caution + t1Est + t1Eb + t1Mess + other;
  const term2Total = t2Est + t2Eb + t2Mess;
  const grandTotal = term1Total + term2Total;

  const submit = async (values) => {
    try {
      const payload = {
        ...values,
        roomRent: t1Est + t2Est,
        ebWaterCharges: t1Eb + t2Eb,
        messCharges: t1Mess + t2Mess,
      };
      if (isEdit) {
        await api.put(`/fees/structures-v2/${item.id}`, payload);
        toast.success('Fee structure updated');
      } else {
        await api.post('/fees/structures-v2', payload);
        toast.success('Fee structure created');
      }
      onDone();
    } catch (err) {
      toast.error(err.message || 'Operation failed');
    }
  };

  return (
    <Modal open onClose={onClose} size="lg" title={isEdit ? `Edit: ${item.name}` : 'New Hostel Fee Structure (Term I & II)'}
      description="NSCET Odd Semester (Term I) and Even Semester (Term II) fee structure calculator."
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div className="text-xs sm:text-sm space-x-3">
            <span>Term I: <b>{fmtMoney(term1Total)}</b></span>
            <span>Term II: <b>{fmtMoney(term2Total)}</b></span>
            <span>Grand Total: <b className="text-base font-bold text-brand-700">{fmtMoney(grandTotal)}</b></span>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" form="fs-v2-form" loading={isSubmitting}>{isEdit ? 'Save changes' : 'Create structure'}</Button>
          </div>
        </div>
      }>
      <form id="fs-v2-form" onSubmit={handleSubmit(submit)} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Structure Name" required className="sm:col-span-2" placeholder="e.g. Budget Category - 3 Sharing Ordinary Room (2026-27)" {...register('name', { required: true })} />
          <Select label="Student Type" required options={[{ value: 'NSCET', label: 'NSCET (College)' }, { value: 'NS-CBSE', label: 'NS-CBSE (School)' }]} {...register('studentType', { required: true })} />
          <Select label="Room Category" required options={[{ value: 'Normal Room', label: 'Normal Room (Ordinary)' }, { value: 'Attached Toilet', label: 'Attached Toilet (Non-AC)' }, { value: 'AC Room', label: 'AC Room (Attached Toilet)' }]} {...register('roomCategory', { required: true })} />
          <Input label="Category Tier" placeholder="Budget / Elite / Premium Category" {...register('categoryTier')} />
          <Input label="Sharing Capacity" type="number" min={1} max={12} {...register('sharingCapacity')} />
          <Input label="Academic Year" required placeholder="2026-27" {...register('academicYear', { required: true })} />
          <Input label="Due Date" type="date" {...register('dueDate')} />
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-brand-700">Odd Semester (Term – I)</h4>
            <span className="text-xs font-bold text-slate-800">Term I Total: {fmtMoney(term1Total)}</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Input label="1. Application (One Time) (₹)" type="number" min={0} {...register('admissionFee')} />
            <Input label="2. Caution Deposit (One Time) (₹)" type="number" min={0} {...register('cautionDeposit')} />
            <Input label="3. Establishment (₹)" type="number" min={0} {...register('term1Establishment')} />
            <Input label="4. EB & Water Charges (₹)" type="number" min={0} {...register('term1EbWater')} />
            <Input label="5. Mess Deposit (₹)" type="number" min={0} {...register('term1MessDeposit')} />
            <Input label="6. Others (₹)" type="number" min={0} {...register('otherCharges')} />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-700">Even Semester (Term – II)</h4>
            <span className="text-xs font-bold text-slate-800">Term II Total: {fmtMoney(term2Total)}</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Input label="1. Establishment (₹)" type="number" min={0} {...register('term2Establishment')} />
            <Input label="2. EB & Water Charges (₹)" type="number" min={0} {...register('term2EbWater')} />
            <Input label="3. Mess Deposit (₹)" type="number" min={0} {...register('term2MessDeposit')} />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Input label="Per-Day Mess Rate (₹)" type="number" step="0.5" min={0} {...register('perDayMessRate')} />
          <Select label="Status" options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }, { value: 'archived', label: 'Archived' }]} {...register('status')} />
          <Input label="Remarks" placeholder="Application fee remitted at admission only" {...register('remarks')} />
        </div>
      </form>
    </Modal>
  );
}

function StructuresV2() {
  const { can } = useAuth();
  const [filterType, setFilterType] = useState('');
  const [filterCat, setFilterCat] = useState('');
  const [modal, setModal] = useState(null);
  const { data, loading, error, reload } = useFetch('/fees/structures-v2', {
    studentType: filterType || undefined,
    roomCategory: filterCat || undefined,
  });

  return (
    <div className="space-y-4">
      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect value={filterType} onChange={setFilterType} placeholder="All Student Types" options={[{ value: 'NSCET', label: 'NSCET (College)' }, { value: 'NS-CBSE', label: 'NS-CBSE (School)' }]} />
            <FilterSelect value={filterCat} onChange={setFilterCat} placeholder="All Room Categories" options={[{ value: 'AC Room', label: 'AC Room' }, { value: 'Attached Toilet', label: 'Attached Toilet' }, { value: 'Normal Room', label: 'Normal Room' }]} />
          </div>
          {can('fees.manage') && (
            <Button size="sm" icon={Plus} onClick={() => setModal({ type: 'new' })}>New rate structure</Button>
          )}
        </div>
        <DataTable rows={data} loading={loading} error={error} onRetry={reload} columns={[
          {
            key: 'name',
            header: 'Category & Sharing',
            render: (r) => (
              <div>
                <p className="font-semibold text-slate-800">{r.name}</p>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                  <span className={`inline-block px-1.5 py-0.2 rounded font-semibold ${r.student_type === 'NS-CBSE' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-brand-700'}`}>{r.student_type}</span>
                  {r.category_tier && <Badge tone="indigo">{r.category_tier}</Badge>}
                  <span>· {r.sharing_capacity || 3} sharing · {r.room_category}</span>
                  <span>· {r.academic_year}</span>
                </div>
              </div>
            ),
          },
          {
            key: 'term1',
            header: 'Odd Sem (Term I)',
            render: (r) => (
              <div className="text-xs text-slate-600 space-y-0.5">
                <div className="font-semibold text-slate-900">{fmtMoney(r.term1_total || r.total_amount)}</div>
                <div>App {fmtMoney(r.admission_fee)} · Caution {fmtMoney(r.caution_deposit)}</div>
                <div>Est {fmtMoney(r.term1_establishment)} · EB {fmtMoney(r.term1_eb_water)} · Mess {fmtMoney(r.term1_mess_deposit)}</div>
              </div>
            ),
          },
          {
            key: 'term2',
            header: 'Even Sem (Term II)',
            render: (r) => (
              <div className="text-xs text-slate-600 space-y-0.5">
                <div className="font-semibold text-slate-900">{fmtMoney(r.term2_total || 0)}</div>
                <div>Est {fmtMoney(r.term2_establishment)} · EB {fmtMoney(r.term2_eb_water)}</div>
                <div>Mess {fmtMoney(r.term2_mess_deposit)}</div>
              </div>
            ),
          },
          {
            key: 'total_amount',
            header: 'Grand Total',
            render: (r) => <b className="text-base text-brand-700">{fmtMoney(r.total_amount)}</b>,
          },
          {
            key: 'status',
            header: 'Status',
            render: (r) => <StatusBadge status={r.status === 'archived' ? 'closed' : r.status}>{label(r.status)}</StatusBadge>,
          },
          {
            key: 'act',
            header: '',
            render: (r) => can('fees.manage') && (
              <div className="flex gap-1">
                {r.status === 'active' && <Button size="xs" variant="subtle" onClick={() => setModal({ type: 'assign', item: r })}>Assign</Button>}
                <Button size="xs" variant="ghost" icon={Edit2} onClick={() => setModal({ type: 'edit', item: r })}>Edit</Button>
              </div>
            ),
          },
        ]} />
      </div>

      {(modal?.type === 'new' || modal?.type === 'edit') && (
        <StructureV2Modal
          item={modal.type === 'edit' ? modal.item : null}
          onClose={() => setModal(null)}
          onDone={() => { setModal(null); reload(); }}
        />
      )}
      {modal?.type === 'assign' && (
        <AssignModal
          structure={modal.item}
          isV2
          onClose={() => setModal(null)}
          onDone={() => { setModal(null); reload(); }}
        />
      )}
    </div>
  );
}

function FoodPriceList() {
  const { can } = useAuth();
  const { data, loading, error, reload } = useFetch('/mess/price-list');
  const [editing, setEditing] = useState(null);
  const [price, setPrice] = useState('');
  const [saving, setSaving] = useState(false);

  const saveRate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put(`/mess/price-list/${editing.id}`, { revisedPrice: Number(price) });
      toast.success(`Updated ${editing.item_name} to ${fmtMoney(price)}`);
      setEditing(null);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading && !data) return <Skeleton className="h-64" />;

  const sections = [...new Set((data || []).map((r) => r.section))];

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-2">
        {sections.map((sec) => (
          <Card key={sec} title={sec} subtitle="Effective 11.07.2026 · NSCET Boys Hostel" bodyClassName="p-0">
            <DataTable
              rows={(data || []).filter((r) => r.section === sec)}
              dense
              columns={[
                { key: 'sort_order', header: 'S.No' },
                { key: 'item_name', header: 'Particulars', render: (r) => <b>{r.item_name}</b> },
                { key: 'existing_price', header: 'Existing Price', render: (r) => <span className="text-slate-500">{fmtMoney(r.existing_price)}</span> },
                { key: 'revised_price', header: 'Revised Price', render: (r) => <b className="text-brand-700">{fmtMoney(r.revised_price)} <span className="text-[11px] font-normal text-slate-500">/ {r.unit_label.replace('per ', '')}</span></b> },
                {
                  key: 'act',
                  header: '',
                  render: (r) => can('fees.manage') && (
                    <Button size="xs" variant="ghost" icon={Edit2} onClick={() => { setEditing(r); setPrice(String(r.revised_price)); }}>Edit</Button>
                  ),
                },
              ]}
            />
          </Card>
        ))}
      </div>

      {editing && (
        <Modal open onClose={() => setEditing(null)} size="sm" title={`Update Rate: ${editing.item_name}`}
          footer={<><Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button><Button type="submit" form="rate-form" loading={saving}>Save rate</Button></>}>
          <form id="rate-form" onSubmit={saveRate} className="space-y-3">
            <p className="text-xs text-slate-500">{editing.section} · Existing price: {fmtMoney(editing.existing_price)}</p>
            <Input label={`Revised price (₹ ${editing.unit_label})`} type="number" step="0.5" min={0} required value={price} onChange={(e) => setPrice(e.target.value)} />
          </form>
        </Modal>
      )}
    </div>
  );
}

export default function FeesPage() {
  const [params] = useSearchParams();
  const [tab, setTab] = useState(params.get('tab') || 'ledger');
  return (
    <div>
      <PageHeader title="Fees & Payments" subtitle="NSCET Term I & II fee structures, food tariff, ledger, concessions, risk alerts and receipts" breadcrumbs={[{ label: 'Dashboard', to: '/' }, { label: 'Fees' }]} />
      <Tabs className="mb-4" value={tab} onChange={setTab} tabs={[
        { value: 'ledger', label: 'Fee ledger' },
        { value: 'structures-v2', label: 'Hostel Fee Matrix (Term I & II)' },
        { value: 'food-rates', label: 'Food & Daily Tariff' },
        { value: 'concessions', label: 'Concessions & Waivers' },
        { value: 'mess-billing', label: 'Mess Bills (Students & Staff)' },
        { value: 'alerts', label: 'Fee risk alerts' },
        { value: 'payments', label: 'Payment register' },
        { value: 'structures', label: 'Legacy structures' },
      ]} />
      {tab === 'ledger' && <Ledger />}
      {tab === 'structures-v2' && <StructuresV2 />}
      {tab === 'food-rates' && <FoodPriceList />}
      {tab === 'concessions' && <Concessions />}
      {tab === 'mess-billing' && <MessBilling />}
      {tab === 'alerts' && <Alerts />}
      {tab === 'payments' && <Payments />}
      {tab === 'structures' && <Structures />}
    </div>
  );
}
