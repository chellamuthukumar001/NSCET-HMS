import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { CheckCheck, Bell, MessageSquare } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Button from '../../components/ui/Button';
import DataTable from '../../components/ui/DataTable';
import { Badge } from '../../components/ui/Badge';
import { Tabs } from '../../components/ui/Misc';
import { ErrorState, PageLoader, EmptyState } from '../../components/ui/States';
import { useFetch, useListState } from '../../hooks/useFetch';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { fmtDateTime, timeAgo, label } from '../../utils/format';

function ParentCommsLog() {
  const { data, loading, error, reload } = useFetch('/notifications/parent-communications');
  return (
    <div className="card">
      <DataTable
        rows={data}
        loading={loading}
        error={error}
        onRetry={reload}
        empty={<EmptyState icon={MessageSquare} title="No parent communications logged yet" />}
        columns={[
          { key: 'created_at', header: 'Sent', render: (r) => fmtDateTime(r.created_at) },
          { key: 'parent_name', header: 'Parent / Guardian', render: (r) => <span><b>{r.parent_name}</b><span className="block text-xs text-slate-500">{r.parent_phone || r.parent_email}</span></span> },
          { key: 'student_name', header: 'Student', render: (r) => r.student_name ? <span>{r.student_name}<span className="block text-xs text-slate-500">{r.register_number}</span></span> : '—' },
          { key: 'channel', header: 'Channel', render: (r) => <Badge tone="blue">{String(r.channel).toUpperCase()}</Badge> },
          { key: 'title', header: 'Alert', render: (r) => <span><b>{r.title}</b><span className="block text-xs text-slate-500">{r.message}</span></span> },
          { key: 'status', header: 'Status', render: (r) => <Badge tone={r.status === 'delivered' ? 'green' : 'amber'}>{label(r.status)}</Badge> },
        ]}
      />
    </div>
  );
}

export default function NotificationsPage() {
  const navigate = useNavigate();
  const { can } = useAuth();
  const [q, setQ] = useListState();
  const [tab, setTab] = useState(q.unread === 'true' ? 'unread' : 'all');
  const { data, loading, error, reload } = useFetch('/notifications', { limit: 100, unread: tab === 'unread' ? 'true' : undefined });
  const canViewParentComms = can('parents.manage') || can('reports.view') || can('dashboard.command');

  const open = async (n) => {
    if (!n.is_read) await api.patch(`/notifications/${n.id}/read`).catch(() => {});
    window.dispatchEvent(new Event('notifications:refresh'));
    if (n.link) navigate(n.link); else reload();
  };
  const readAll = async () => { await api.patch('/notifications/read-all'); window.dispatchEvent(new Event('notifications:refresh')); reload(); };

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading && !data) return <PageLoader />;

  const tabs = [
    { value: 'all', label: 'All' },
    { value: 'unread', label: 'Unread', count: data.unread },
    ...(canViewParentComms ? [{ value: 'parent_comms', label: 'Parent Channel Log' }] : []),
  ];

  return (
    <div>
      <PageHeader title="Notifications & Communication" subtitle={`${data.unread} unread`} actions={data.unread > 0 && <Button size="sm" variant="secondary" icon={CheckCheck} onClick={readAll}>Mark all read</Button>} />
      <Tabs className="mb-3" value={tab} onChange={(t) => { setTab(t); if (t !== 'parent_comms') setQ({ unread: t === 'unread' ? 'true' : '' }); }} tabs={tabs} />
      {tab === 'parent_comms' ? <ParentCommsLog /> : (
        <div className="card divide-y divide-slate-100">
          {data.items.length === 0 && <EmptyState icon={Bell} title="No notifications" />}
          {data.items.map((n) => (
            <button key={n.id} type="button" onClick={() => open(n)} className={clsx('flex w-full gap-3 px-4 py-3 text-left hover:bg-slate-50', !n.is_read && 'bg-brand-50/40')}>
              <span className={clsx('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.is_read ? 'bg-slate-200' : 'bg-brand-500')} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2"><span className="text-sm font-medium text-slate-800">{n.title}</span><span className="text-[11px] uppercase tracking-wide text-slate-400">{label(n.type)}</span></span>
                <span className="block text-sm text-slate-600">{n.message}</span>
                <span className="block text-xs text-slate-400" title={fmtDateTime(n.created_at)}>{timeAgo(n.created_at)}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
