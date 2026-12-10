import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import toast from 'react-hot-toast';
import {
  Wrench, Ban, CheckCircle2, UserPlus, ArrowRightLeft, Bookmark, History, Snowflake, Bath, BedDouble,
} from 'lucide-react';
import { Drawer, Modal, ConfirmDialog } from '../../components/ui/Modal';
import { Input, Select, Textarea, Checkbox } from '../../components/ui/Field';
import { StatusBadge, Badge } from '../../components/ui/Badge';
import { DefinitionList, Meter } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Misc';
import { PageLoader, ErrorState, Spinner } from '../../components/ui/States';
import { useFetch } from '../../hooks/useFetch';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { fmtDate, fmtDateTime, label } from '../../utils/format';

function RoomStatusModal({ room, onClose, onDone }) {
  const [status, setStatus] = useState(room.status === 'active' ? 'maintenance' : 'active');
  const [reason, setReason] = useState('');
  const [createTask, setCreateTask] = useState(true);
  const [category, setCategory] = useState('other');
  const [pending, setPending] = useState(false);
  const submit = async () => {
    setPending(true);
    try {
      const { data } = await api.patch(`/rooms/${room.id}/status`, { status, reason, createMaintenanceTask: createTask, category });
      toast.success(`Room ${room.room_number} is now ${status}${data.data.maintenanceId ? ' · maintenance task created' : ''}`);
      onDone();
    } catch (err) { toast.error(err.message); } finally { setPending(false); }
  };
  return (
    <Modal open onClose={onClose} size="sm" title={`Change status · Room ${room.room_number}`}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit} loading={pending} disabled={reason.trim().length < 3}>Update</Button></>}>
      <div className="space-y-4">
        <Select label="New status" value={status} onChange={(e) => setStatus(e.target.value)} options={['active', 'maintenance', 'blocked', 'inactive'].filter((s) => s !== room.status).map((s) => ({ value: s, label: label(s) }))} />
        <Textarea label="Reason" required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Ceiling seepage – waterproofing" />
        {status === 'maintenance' && (<>
          <Checkbox label="Create a maintenance task" hint="Free beds are blocked from allocation; occupants are notified." checked={createTask} onChange={(e) => setCreateTask(e.target.checked)} />
          {createTask && <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)} options={['electrical', 'plumbing', 'cleaning', 'furniture', 'structural', 'internet', 'pest_control', 'other'].map((c) => ({ value: c, label: label(c) }))} />}
        </>)}
        {status === 'inactive' && room.current_occupancy > 0 && <p className="text-sm text-red-600">Vacate or transfer all occupants first.</p>}
      </div>
    </Modal>
  );
}

function QuickAllocateModal({ bed, room, onClose, onDone }) {
  const { data: waiting, loading, error, reload } = useFetch('/allocations/pending');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [remarks, setRemarks] = useState('');
  const [pending, setPending] = useState(false);

  const eligible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (waiting || [])
      .filter((s) => !room.hostel_gender || room.hostel_gender === 'co-ed' || s.gender === room.hostel_gender)
      .filter((s) => !q || s.name.toLowerCase().includes(q) || s.register_number.toLowerCase().includes(q) || s.application_code.toLowerCase().includes(q));
  }, [waiting, room.hostel_gender, search]);

  const submit = async () => {
    if (!selected) return;
    setPending(true);
    try {
      await api.post('/allocations', {
        studentId: selected.student_id,
        bedId: bed.id,
        remarks: remarks.trim() || undefined,
      });
      toast.success(`${selected.name} allocated to ${bed.bed_code}`);
      onDone();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPending(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title={`Assign student · ${bed.bed_code}`}
      description={`Room ${room.room_number} · ${room.hostel_name} · ${room.room_category || label(room.room_type)}`}
      footer={(
        <>
          <Link to="/allocations" className="mr-auto text-xs font-medium text-brand-600 hover:underline">
            Open full allocation desk →
          </Link>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button icon={CheckCircle2} disabled={!selected} loading={pending} onClick={submit}>
            Confirm allocation
          </Button>
        </>
      )}
    >
      <div className="space-y-4">
        <Input
          label="Search approved students awaiting bed"
          placeholder="Name, register number, or APP code…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {error && <ErrorState error={error} onRetry={reload} />}
        {loading ? <Spinner /> : eligible.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center text-sm text-slate-500">
            No approved students matching gender ({label(room.hostel_gender || 'any')}) are waiting for allocation.
          </div>
        ) : (
          <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
            {eligible.map((s) => {
              const isSelected = selected?.student_id === s.student_id;
              const catMatch = s.preferred_room_category && s.preferred_room_category === room.room_category;
              return (
                <li key={s.student_id}>
                  <button
                    type="button"
                    onClick={() => setSelected(s)}
                    className={clsx(
                      'flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors',
                      isSelected ? 'bg-brand-50/90 ring-1 ring-inset ring-brand-300' : 'hover:bg-slate-50',
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{s.name}</p>
                      <p className="text-xs text-slate-500">
                        {s.register_number} · {s.department} Y{s.year_of_study} · {s.application_code}
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        <StatusBadge status={s.status} />
                        {catMatch && <Badge tone="green">Matches {room.room_category}</Badge>}
                        {s.preferred_room_category && !catMatch && <Badge tone="slate">Prefers {s.preferred_room_category}</Badge>}
                      </div>
                    </div>
                    <span className={clsx('h-4 w-4 shrink-0 rounded-full border', isSelected ? 'border-4 border-brand-600 bg-white' : 'border-slate-300')} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <Input
          label="Allocation remarks (optional)"
          placeholder="e.g. Ground floor preference / Batch grouping"
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
        />
      </div>
    </Modal>
  );
}

function BedHistoryModal({ bed, onClose }) {
  const { data, loading, error, reload } = useFetch(bed ? `/beds/${bed.id}/history` : null);
  return (
    <Modal open onClose={onClose} size="md" title={`Bed history · ${bed.bed_code}`} description="Current and past student allocations for this bed">
      {error && <ErrorState error={error} onRetry={reload} />}
      {loading && !data ? <Spinner /> : (
        data?.history?.length ? (
          <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
            {data.history.map((h) => (
              <li key={h.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <Link to={`/students/${h.student_id}`} className="font-semibold text-brand-700 hover:underline">
                    {h.student_name}
                  </Link>
                  <p className="text-xs text-slate-500">
                    {h.register_number} · {h.department} Y{h.year_of_study} · AY {h.academic_year || '—'}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {fmtDateTime(h.allocated_at)} → {h.ended_at ? fmtDateTime(h.ended_at) : 'Present'}
                    {h.end_reason ? ` · ${h.end_reason}` : ''}
                  </p>
                </div>
                <StatusBadge status={h.status} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">No allocation history recorded for this bed yet.</p>
        )
      )}
    </Modal>
  );
}

export default function RoomDrawer({ roomId, onClose, onChanged }) {
  const { can } = useAuth();
  const { data: room, loading, error, reload } = useFetch(roomId ? `/rooms/${roomId}` : null);
  const [statusOpen, setStatusOpen] = useState(false);
  const [bedAction, setBedAction] = useState(null);
  const [allocBed, setAllocBed] = useState(null);
  const [historyBed, setHistoryBed] = useState(null);
  const [bedPending, setBedPending] = useState(false);
  const refresh = () => { reload(); onChanged?.(); };

  const changeBed = async (reason) => {
    setBedPending(true);
    try {
      await api.patch(`/beds/${bedAction.bed.id}/status`, { status: bedAction.status, reason });
      toast.success(`Bed ${bedAction.bed.bed_code} marked ${bedAction.status}`);
      setBedAction(null);
      refresh();
    } catch (err) { toast.error(err.message); } finally { setBedPending(false); }
  };

  const occPct = room?.capacity ? Math.round((room.current_occupancy / room.capacity) * 100) : 0;

  return (
    <Drawer
      open={!!roomId}
      onClose={onClose}
      title={room ? `Room ${room.room_number} · ${room.hostel_name}` : 'Room'}
      description={room ? `${room.floor_label} · ${room.room_category || label(room.room_type)} · ${room.current_occupancy}/${room.capacity} occupied` : ''}
      footer={room && can('hostels.manage', 'maintenance.manage') && (
        <Button variant="secondary" icon={Wrench} onClick={() => setStatusOpen(true)}>Change room status</Button>
      )}
    >
      {error && <ErrorState error={error} onRetry={reload} />}
      {loading && !room ? <PageLoader /> : room && (
        <div className="space-y-6">
          {/* Utilization summary bar */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone="indigo">{room.room_category || label(room.room_type)}</Badge>
                {room.is_ac ? <Badge tone="blue"><Snowflake className="h-3 w-3" /> AC</Badge> : null}
                {room.attached_bath ? <Badge tone="slate"><Bath className="h-3 w-3" /> Attached Bath</Badge> : null}
              </div>
              <span className="font-semibold text-slate-700 tabular-nums">{occPct}% occupied</span>
            </div>
            <Meter value={occPct} tone={occPct >= 100 ? 'bg-red-500' : occPct > 0 ? 'bg-brand-500' : 'bg-emerald-500'} />
          </div>

          <DefinitionList cols={3} items={[
            ['Room type', label(room.room_type)],
            ['Annual fee', room.annual_fee ? `₹${Number(room.annual_fee).toLocaleString('en-IN')}` : 'Per fee matrix'],
            ['Capacity', `${room.current_occupancy}/${room.capacity} beds`],
            ['Status', <StatusBadge key="s" status={room.status} />],
            room.status_reason && ['Status reason', room.status_reason],
          ]} />

          <section>
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-700">
                <BedDouble className="h-4 w-4 text-slate-400" /> Beds ({room.beds.length})
              </h3>
              <span className="text-xs text-slate-500">
                {room.beds.filter((b) => b.status === 'available').length} available
              </span>
            </div>
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
              {room.beds.map((b) => (
                <li key={b.id} className="space-y-2 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      {b.student_id ? (
                        <Avatar name={b.student_name} src={b.photo_url} size="sm" />
                      ) : (
                        <span className={clsx(
                          'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-bold',
                          b.status === 'available' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' :
                          b.status === 'reserved' ? 'border-blue-200 bg-blue-50 text-blue-700' :
                          b.status === 'maintenance' ? 'border-amber-200 bg-amber-50 text-amber-700' :
                          'border-slate-200 bg-slate-100 text-slate-600',
                        )}>
                          B{b.bed_number}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-800">{b.bed_code}</p>
                        {b.student_id ? (
                          <div className="text-xs">
                            <Link to={`/students/${b.student_id}`} className="font-medium text-brand-600 hover:underline">
                              {b.student_name}
                            </Link>
                            <span className="block text-slate-500">
                              {b.register_number} · {b.department} Y{b.year_of_study}
                              {b.allocated_at ? ` · since ${fmtDate(b.allocated_at)}` : ''}
                            </span>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500">
                            {b.status === 'available' ? 'Ready for allocation' : `Currently ${label(b.status).toLowerCase()}`}
                          </p>
                        )}
                      </div>
                    </div>
                    <StatusBadge status={b.status} />
                  </div>

                  {/* Quick bed action strip */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {b.status === 'occupied' && can('allocations.manage') && b.allocation_id && (
                      <Button size="xs" variant="secondary" icon={ArrowRightLeft} to={`/allocations?transfer=${b.allocation_id}`}>
                        Transfer bed
                      </Button>
                    )}
                    {b.status === 'available' && room.status === 'active' && can('allocations.manage') && (
                      <Button size="xs" variant="subtle" icon={UserPlus} onClick={() => setAllocBed(b)}>
                        Assign student
                      </Button>
                    )}
                    {can('hostels.manage') && b.status !== 'occupied' && (
                      b.status === 'available' ? (
                        <>
                          <Button size="xs" variant="ghost" icon={Bookmark} onClick={() => setBedAction({ bed: b, status: 'reserved' })}>
                            Reserve
                          </Button>
                          <Button size="xs" variant="ghost" icon={Wrench} onClick={() => setBedAction({ bed: b, status: 'maintenance' })}>
                            Maintenance
                          </Button>
                          <Button size="xs" variant="ghost" icon={Ban} onClick={() => setBedAction({ bed: b, status: 'blocked' })}>
                            Block
                          </Button>
                        </>
                      ) : (
                        room.status === 'active' && (
                          <Button size="xs" variant="subtle" icon={CheckCircle2} onClick={() => setBedAction({ bed: b, status: 'available' })}>
                            Release to available
                          </Button>
                        )
                      )
                    )}
                    <Button size="xs" variant="ghost" icon={History} className="ml-auto" onClick={() => setHistoryBed(b)}>
                      History
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {room.maintenance.length > 0 && (
            <section>
              <h3 className="mb-2 text-sm font-semibold text-slate-700">Maintenance history</h3>
              <ul className="space-y-1.5">{room.maintenance.map((m) => (
                <li key={m.id} className="flex justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-sm">
                  <span>{m.request_code} · {m.title}</span><StatusBadge status={m.status} />
                </li>
              ))}</ul>
            </section>
          )}

          <section>
            <h3 className="mb-2 text-sm font-semibold text-slate-700">Recent room allocations</h3>
            {room.history.length === 0 ? <p className="text-sm text-slate-500">No allocations yet.</p> : (
              <ul className="space-y-2">{room.history.map((h) => (
                <li key={h.id} className="flex justify-between gap-2 text-sm">
                  <span className="min-w-0"><span className="font-medium">{h.student_name}</span> <span className="text-slate-500">({h.register_number}) · {h.bed_code}</span>
                    <span className="block text-xs text-slate-500">{fmtDate(h.allocated_at)} → {h.ended_at ? fmtDate(h.ended_at) : 'present'}{h.end_reason ? ` · ${h.end_reason}` : ''}</span></span>
                  <StatusBadge status={h.status} />
                </li>))}
              </ul>
            )}
          </section>
        </div>
      )}

      {statusOpen && room && <RoomStatusModal room={room} onClose={() => setStatusOpen(false)} onDone={() => { setStatusOpen(false); refresh(); }} />}
      {allocBed && room && <QuickAllocateModal bed={allocBed} room={room} onClose={() => setAllocBed(null)} onDone={() => { setAllocBed(null); refresh(); }} />}
      {historyBed && <BedHistoryModal bed={historyBed} onClose={() => setHistoryBed(null)} />}
      <ConfirmDialog
        open={!!bedAction}
        onClose={() => setBedAction(null)}
        loading={bedPending}
        onConfirm={changeBed}
        title={bedAction ? `${label(bedAction.status)} · ${bedAction.bed.bed_code}` : ''}
        message={
          bedAction?.status === 'available'
            ? 'This bed will become available for immediate student allocation.'
            : `Marks bed ${bedAction?.bed.bed_code} as ${bedAction?.status}. It will not appear in available bed assignments until released.`
        }
        reasonLabel="Reason"
        confirmLabel="Confirm"
      />
    </Drawer>
  );
}
