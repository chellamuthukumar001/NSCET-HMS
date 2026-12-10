import PageHeader from '../../components/ui/PageHeader';
import AttendanceCalendar from '../../components/AttendanceCalendar';
import { Card, StatCard } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import { Badge } from '../../components/ui/Badge';
import { useFetch } from '../../hooks/useFetch';
import { useAuth } from '../../context/AuthContext';
import { fmtDate, fmtPct } from '../../utils/format';

const SESSION_TONE = {
  Present: 'green',
  Absent: 'red',
  Leave: 'blue',
  'Medical Leave': 'teal',
  'On Duty': 'indigo',
};

export default function MyAttendancePage() {
  const { user } = useAuth();
  const sessions = useFetch(user?.studentId ? `/attendance/sessions/report/student/${user.studentId}` : null);
  const st = sessions.data?.stats;

  return (
    <div className="space-y-5">
      <PageHeader title="My Attendance" subtitle="2-session daily roll call (Morning & Evening), leave, medical leave, On Duty (OD) and monthly trend." />

      {st && st.total > 0 && (
        <Card title="2-Session Attendance Summary" subtitle="Used for monthly attendance percentage and attendance-based mess bill calculation">
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <StatCard label="Session %" value={fmtPct(st.percentage)} tone={st.percentage < 75 ? 'red' : 'green'} />
            <StatCard label="Present" value={st.present} tone="green" />
            <StatCard label="Absent" value={st.absent} tone="red" />
            <StatCard label="Leave" value={st.leave} tone="blue" />
            <StatCard label="Medical Leave" value={st.medicalLeave} tone="blue" />
            <StatCard label="On Duty (OD)" value={st.onDuty} tone="indigo" />
          </div>
          <DataTable
            dense
            rows={sessions.data?.records?.slice(0, 20) || []}
            columns={[
              { key: 'attendance_date', header: 'Date', render: (r) => fmtDate(r.attendance_date) },
              { key: 'session', header: 'Session', render: (r) => <Badge tone={r.session === 'Morning' ? 'orange' : 'indigo'}>{r.session}</Badge> },
              { key: 'status', header: 'Status', render: (r) => <Badge tone={SESSION_TONE[r.status] || 'slate'}>{r.status}</Badge> },
              { key: 'absent_reason', header: 'Reason / Remarks', render: (r) => r.absent_reason || r.remarks || '—' },
              { key: 'marked_by_name', header: 'Marked By', hideOnMobile: true, render: (r) => r.marked_by_name || '—' },
            ]}
          />
        </Card>
      )}

      <AttendanceCalendar url={`/attendance/student/${user.studentId}`} />
    </div>
  );
}
