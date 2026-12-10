import { useState } from 'react';
import toast from 'react-hot-toast';
import { UserPlus, LogIn, LogOut, X, Check } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import DataTable, { Pagination } from '../../components/ui/DataTable';
import { StatusBadge, Badge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/Modal';
import { Tabs, SearchInput, FilterSelect, FilterBar } from '../../components/ui/Misc';
import { useFetch, useListState } from '../../hooks/useFetch';
import { useHostels, hostelOptions } from '../../hooks/useLookups';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { fmtDate, fmtDateTime, duration, todayStr } from '../../utils/format';
import VisitorForm from './VisitorForm';

export function useVisitorActions(reload) {
  const [confirm, setConfirm] = useState(null);
  const [pending, setPending] = useState(false);
  const run = async (remarks) => {
    const { type, row } = confirm;
    setPending(true);
    try {
      if (type === 'approve' || type === 'reject') {
        await api.patch(`/visitors/${row.id}/${type}`, { remarks: remarks || undefined });
        toast.success(`${row.visitor_name}: ${type === 'approve' ? 'approved' : 'rejected'}`);
      } else {
        const body = type === 'check-in' && remarks ? { override: true, remarks } : {};
        await api.post(`/visitors/${row.id}/${type}`, body);
        toast.success(`${row.visitor_name}: ${type.replace('-', ' ')}`);
      }
      setConfirm(null);
      reload();
    } catch (err) {
      if (err.code === 'OUTSIDE_VISITING_HOURS') setConfirm({ ...confirm, needsOverride: true });
      toast.error(err.message);
    } finally { setPending(false); }
  };
  const titles = {
    'check-in': 'Check in',
    'check-out': 'Check out',
    cancel: 'Cancel visit',
    approve: 'Approve time-basis visitor',
    reject: 'Reject visitor request',
  };
  const dialog = (
    <ConfirmDialog open={!!confirm} onClose={() => setConfirm(null)} loading={pending} onConfirm={run}
      title={confirm ? `${titles[confirm.type] || confirm.type} · ${confirm.row.visitor_name}` : ''}
      message={confirm ? `${confirm.row.pass_code} · visiting ${confirm.row.student_name} (${confirm.row.relationship})${confirm.row.visit_date ? ` · Slot: ${fmtDate(confirm.row.visit_date)} (${confirm.row.from_time?.slice(0, 5)}–${confirm.row.to_time?.slice(0, 5)})` : ''}. ${confirm.type === 'check-in' ? `Verify ${confirm.row.id_proof_type?.replace('_', ' ')} ${confirm.row.id_proof_number}.` : ''}` : ''}
      tone={confirm?.type === 'cancel' || confirm?.type === 'reject' ? 'danger' : confirm?.type === 'approve' ? 'success' : 'primary'}
      confirmLabel={confirm?.needsOverride ? 'Override & check in' : confirm?.type === 'approve' ? 'Approve pass' : confirm?.type === 'reject' ? 'Reject request' : 'Confirm'}
      reasonLabel={confirm?.needsOverride ? 'Override remarks (outside visiting hours)' : confirm?.type === 'reject' ? 'Rejection reason (required)' : confirm?.type === 'approve' ? 'Approval remarks (optional)' : undefined}
      reasonRequired={confirm?.type === 'reject' || confirm?.needsOverride} />
  );
  return { ask: (type, row) => setConfirm({ type, row }), dialog };
}

export default function VisitorsPage() {
  const { can } = useAuth();
  const hostels = useHostels();
  const [q, setQ] = useListState({ status: 'checked_in' });
  const { data, meta, loading, error, reload } = useFetch('/visitors', q);
  const [registering, setRegistering] = useState(false);
  const { ask, dialog } = useVisitorActions(reload);
  const manage = can('visitors.manage');
  const tab = q.approvalStatus === 'pending' ? 'pending_approval' : (q.from === todayStr() && !q.status ? 'today' : q.status || 'all');
  return (
    <div>
      <PageHeader title="Visitor Register" subtitle="Time-basis visitor requests, warden approvals, gate entry/exit and overstay tracking" breadcrumbs={[{ label: 'Dashboard', to: '/' }, { label: 'Visitors' }]}
        actions={manage && <Button size="sm" icon={UserPlus} onClick={() => setRegistering(true)}>Register visitor</Button>} />
      <Tabs className="mb-3" value={tab} onChange={(t) => setQ({
        status: ['checked_in', 'expected', 'checked_out', 'cancelled'].includes(t) ? t : (t === 'pending_approval' ? 'expected' : ''),
        approvalStatus: t === 'pending_approval' ? 'pending' : '',
        from: t === 'today' ? todayStr() : '',
        to: t === 'today' ? todayStr() : '',
      })}
        tabs={[{ value: 'checked_in', label: 'Inside now' }, { value: 'pending_approval', label: 'Pending Approval' }, { value: 'expected', label: 'Expected' }, { value: 'today', label: 'Today' }, { value: 'checked_out', label: 'Checked out' }, { value: 'all', label: 'All' }]} />
      <div className="card">
        <FilterBar>
          <SearchInput className="w-full sm:w-64" value={q.search || ''} onSearch={(search) => setQ({ search })} placeholder="Visitor, phone, pass, student" />
          <FilterSelect value={q.hostelId} onChange={(v) => setQ({ hostelId: v })} placeholder="All hostels" options={hostelOptions(hostels)} />
          <input type="date" aria-label="From" className="input w-auto py-1.5" value={q.from || ''} onChange={(e) => setQ({ from: e.target.value })} />
          <input type="date" aria-label="To" className="input w-auto py-1.5" value={q.to || ''} onChange={(e) => setQ({ to: e.target.value })} />
        </FilterBar>
        <DataTable rows={data} loading={loading} error={error} onRetry={reload} columns={[
          { key: 'pass_code', header: 'Pass', render: (r) => <span className="font-mono text-xs">{r.pass_code}</span> },
          { key: 'visitor', header: 'Visitor', render: (r) => <span><b>{r.visitor_name}</b><span className="block text-xs text-slate-500">{r.visitor_phone} · {r.relationship}</span></span> },
          { key: 'student', header: 'Visiting', render: (r) => <span>{r.student_name}<span className="block text-xs text-slate-500">{r.hostel_code}-{r.room_number || '—'}</span></span> },
          { key: 'purpose', header: 'Purpose', hideOnMobile: true },
          {
            key: 'times',
            header: 'Slot / Entry & exit',
            render: (r) => (
              <span className="text-xs">
                {r.entry_time ? (
                  <>
                    {fmtDateTime(r.entry_time)}
                    <span className="block">{r.exit_time ? `→ ${fmtDateTime(r.exit_time)}` : <Badge tone={r.is_overstay ? 'red' : 'green'}>Inside {duration(r.minutes_inside)}</Badge>}</span>
                  </>
                ) : (
                  <>
                    {r.visit_date && r.from_time ? (
                      <span className="font-medium text-brand-700">Slot: {fmtDate(r.visit_date)} ({r.from_time.slice(0, 5)}–{r.to_time ? r.to_time.slice(0, 5) : '—'})</span>
                    ) : (
                      <span>Expected {fmtDateTime(r.expected_at)}</span>
                    )}
                  </>
                )}
              </span>
            ),
          },
          { key: 'id', header: 'ID proof', hideOnMobile: true, render: (r) => <span className="text-xs">{r.id_proof_type?.replace('_', ' ')}<span className="block font-mono">{r.id_proof_number}</span></span> },
          {
            key: 'status',
            header: 'Status',
            render: (r) => (
              <div className="flex flex-col gap-1">
                <StatusBadge status={r.status} />
                {r.approval_status === 'pending' && <Badge tone="yellow">Pending Warden</Badge>}
                {r.approval_status === 'approved' && r.status === 'expected' && <Badge tone="green">Warden Approved</Badge>}
                {r.approval_status === 'rejected' && <Badge tone="red">Rejected</Badge>}
                {(r.is_overstay || r.overstay_flagged) && <Badge tone="red">Overstay</Badge>}
              </div>
            ),
          },
          {
            key: 'act',
            header: '',
            render: (r) => manage && (
              <div className="flex flex-wrap gap-1">
                {r.status === 'expected' && r.approval_status === 'pending' && (
                  <>
                    <Button size="xs" variant="success" icon={Check} onClick={() => ask('approve', r)}>Approve</Button>
                    <Button size="xs" variant="danger" icon={X} onClick={() => ask('reject', r)}>Reject</Button>
                  </>
                )}
                {r.status === 'expected' && r.approval_status !== 'pending' && (
                  <>
                    <Button size="xs" icon={LogIn} onClick={() => ask('check-in', r)}>Check in</Button>
                    <Button size="xs" variant="ghost" icon={X} onClick={() => ask('cancel', r)} aria-label="Cancel" />
                  </>
                )}
                {r.status === 'checked_in' && <Button size="xs" variant="secondary" icon={LogOut} onClick={() => ask('check-out', r)}>Check out</Button>}
              </div>
            ),
          },
        ]} />
        <Pagination meta={meta} onPage={(page) => setQ({ page })} />
      </div>
      {registering && <VisitorForm onClose={() => setRegistering(false)} onDone={() => { setRegistering(false); reload(); }} />}
      {dialog}
    </div>
  );
}
