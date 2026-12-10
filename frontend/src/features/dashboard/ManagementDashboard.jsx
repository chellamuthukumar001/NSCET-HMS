import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users, BedDouble, DoorOpen, IndianRupee, CalendarCheck, MessageSquareWarning, Building2, FileBarChart, RefreshCw,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import { Card, StatCard } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import { Badge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { FilterSelect } from '../../components/ui/Misc';
import { ErrorState, SkeletonCards, Skeleton } from '../../components/ui/States';
import { OccupancyChart, AttendanceTrend, CategoryBars, moneyShort } from '../../components/charts/Charts';
import { HealthCard } from './widgets';
import { useFetch } from '../../hooks/useFetch';
import { useAuth } from '../../context/AuthContext';
import { hostelOptions } from '../../hooks/useLookups';
import { fmtMoney, fmtNum, fmtPct } from '../../utils/format';

export default function ManagementDashboard() {
  const { user } = useAuth();
  const [hostelId, setHostelId] = useState('');
  const { data, loading, error, reload } = useFetch('/dashboard/management', { hostelId: hostelId || undefined });

  if (error) return <ErrorState error={error} onRetry={reload} />;
  const s = data?.summary;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Consolidated Management Dashboard"
        subtitle={`Institutional hostel strength, block-wise occupancy, fee collections and operational health · ${user.name}`}
        actions={<>
          {data?.hostels?.length > 1 && (
            <FilterSelect value={hostelId} onChange={setHostelId} placeholder="All hostels" options={hostelOptions(data.hostels)} />
          )}
          <Button size="sm" variant="secondary" icon={FileBarChart} to="/reports">Reports & Exports</Button>
          <Button size="sm" variant="ghost" icon={RefreshCw} onClick={reload} loading={loading}>Refresh</Button>
        </>}
      />

      {!s ? <SkeletonCards count={4} /> : (
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <StatCard label="Hostel residents" value={fmtNum(s.students)} hint={`${fmtNum(s.totalStudents)} total students registered`} icon={Users} to="/students?hostelStatus=resident" />
          <StatCard label="Bed occupancy" value={fmtPct(s.occupancy)} hint={`${s.occupiedBeds} occupied · ${s.availableBeds} available`} icon={BedDouble} tone="blue" to="/bed-map" />
          <StatCard label="Fee collection" value={fmtMoney(s.feeCollected)} hint={`${fmtPct(s.feeCollectionRate)} of ${fmtMoney(s.feeBilled)} billed`} icon={IndianRupee} tone="green" to="/fees" />
          <StatCard label="Outstanding dues" value={fmtMoney(s.feeOutstanding)} hint={`${fmtMoney(s.feeOverdueAmount)} overdue · ${s.pendingConcessions} concession(s)`} icon={DoorOpen} tone={s.feeOverdue > 0 ? 'red' : 'orange'} to="/reports?type=fees" />
        </div>
      )}

      {!s ? <SkeletonCards count={4} /> : (
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <StatCard label="Attendance today" value={fmtPct(s.attendanceToday)} hint={`${s.presentToday} present · ${s.absentToday} absent · ${s.onLeave} on leave`} icon={CalendarCheck} tone="blue" to="/reports?type=attendance" />
          <StatCard label="Open complaints" value={s.openComplaints} hint={`${s.slaBreached} SLA breached · ${s.resolvedToday} resolved today`} icon={MessageSquareWarning} tone={s.slaBreached > 0 ? 'red' : 'default'} to="/reports?type=pending-complaints" />
          <StatCard label="Pending leave & exits" value={s.pendingLeaves + s.pendingExits} hint={`${s.pendingLeaves} leave · ${s.pendingExits} exit clearances`} icon={Building2} to="/reports?type=leaves" />
          <StatCard label="Visitors today" value={s.visitorsToday} hint={`${s.visitorsInside} currently inside`} icon={Users} to="/reports?type=visitors" />
        </div>
      )}

      {/* Block-wise occupancy table */}
      <Card
        title="Block-wise Hostel Occupancy & Bed Capacity"
        icon={Building2}
        actions={<Link to="/reports?type=occupancy" className="text-xs font-semibold text-brand-600 hover:text-brand-700">Full occupancy report</Link>}
        bodyClassName="p-0"
      >
        <DataTable
          rows={data?.blockOccupancy}
          loading={loading && !data}
          columns={[
            { key: 'name', header: 'Hostel / Block', render: (b) => <span><b>{b.name}</b> <Badge tone="slate">{b.code}</Badge></span> },
            { key: 'gender', header: 'Category', render: (b) => <span className="capitalize">{b.gender}</span> },
            { key: 'total_rooms', header: 'Rooms' },
            { key: 'total_beds', header: 'Total Beds' },
            { key: 'occupied_beds', header: 'Occupied', render: (b) => <b>{b.occupied_beds}</b> },
            { key: 'available_beds', header: 'Available', render: (b) => <span className="font-semibold text-emerald-700">{b.available_beds}</span> },
            { key: 'unavailable_beds', header: 'Maint./Blocked' },
            { key: 'occupancy_pct', header: 'Occupancy %', render: (b) => <Badge tone={b.occupancy_pct >= 85 ? 'green' : b.occupancy_pct >= 50 ? 'blue' : 'amber'}>{fmtPct(b.occupancy_pct)}</Badge> },
          ]}
        />
      </Card>

      {/* Visual analytics */}
      {data?.charts && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card title="Bed occupancy by block" icon={BedDouble}><OccupancyChart data={data.charts.occupancy} /></Card>
          <Card title="14-day attendance trend" icon={CalendarCheck}><AttendanceTrend data={data.charts.attendance} /></Card>
          <Card title="Monthly fee collections" icon={IndianRupee}>
            <CategoryBars
              nameKey="month"
              valueKey="collected"
              valueFormatter={moneyShort}
              data={data.monthlyCollections.map((m) => ({ ...m, color: '#10b981' }))}
            />
          </Card>
          <Card title="Fee position (current residents)" icon={IndianRupee}>
            <CategoryBars
              valueFormatter={moneyShort}
              data={data.charts.fees.map((f) => ({ ...f, color: f.name === 'Overdue' ? '#e34948' : f.name === 'Collected' ? '#10b981' : undefined }))}
            />
          </Card>
        </div>
      )}

      {/* Strength & semester summary */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Department-wise student strength" bodyClassName="p-0"
          actions={<Link to="/reports?type=departments" className="text-xs font-semibold text-brand-600 hover:text-brand-700">Export report</Link>}>
          <DataTable
            rows={data?.departmentStrength}
            loading={loading && !data}
            rowKey="department"
            dense
            columns={[
              { key: 'department', header: 'Department', render: (d) => <span><b>{d.department}</b> <span className="text-xs text-slate-500">({d.degree})</span></span> },
              { key: 'total_students', header: 'Registered' },
              { key: 'residents', header: 'Hostel Residents', render: (d) => <b>{d.residents}</b> },
            ]}
          />
        </Card>
        <Card title="Semester-wise fee collection summary" bodyClassName="p-0"
          actions={<Link to="/reports?type=semester-collections" className="text-xs font-semibold text-brand-600 hover:text-brand-700">Export report</Link>}>
          <DataTable
            rows={data?.semesterCollections}
            loading={loading && !data}
            rowKey="semester_label"
            dense
            columns={[
              { key: 'academic_year', header: 'Year' },
              { key: 'semester_label', header: 'Semester / Wing' },
              { key: 'billed', header: 'Billed', render: (r) => fmtMoney(r.billed) },
              { key: 'collected', header: 'Collected', render: (r) => <span className="text-emerald-700 font-medium">{fmtMoney(r.collected)}</span> },
              { key: 'outstanding', header: 'Due', render: (r) => <span className={r.outstanding > 0 ? 'text-red-600 font-medium' : ''}>{fmtMoney(r.outstanding)}</span> },
            ]}
          />
        </Card>
      </div>

      {/* Hostel health */}
      {data?.health?.length > 0 && (
        <section aria-labelledby="mgmt-health">
          <h2 id="mgmt-health" className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">Hostel Health Index</h2>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.health.map((h) => <HealthCard key={h.id} hostel={h} />)}
          </div>
        </section>
      )}
      {loading && !data && <Skeleton className="h-48" />}
    </div>
  );
}
