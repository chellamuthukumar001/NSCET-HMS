import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { IndianRupee, Receipt, AlertTriangle, CheckCircle2, FileDown, RefreshCw, FileBarChart } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import { Card, StatCard } from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import { Badge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { ErrorState, SkeletonCards } from '../../components/ui/States';
import { CategoryBars, moneyShort } from '../../components/charts/Charts';
import { useFetch } from '../../hooks/useFetch';
import { download } from '../../services/api';
import { fmtDate, fmtDateTime, fmtMoney, fmtPct, label } from '../../utils/format';

export default function AccountsDashboard() {
  const { data, loading, error, reload } = useFetch('/dashboard/accounts');
  if (error) return <ErrorState error={error} onRetry={reload} />;
  const s = data?.summary;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Accounts & Fee Collection Desk"
        subtitle="Fee structures, payment receipts, concession tracking, overdue accounts and collection reports"
        actions={<>
          <Button size="sm" icon={IndianRupee} to="/fees">Fee Ledger & Payments</Button>
          <Button size="sm" variant="secondary" icon={FileBarChart} to="/reports?type=monthly-collections">Collection Reports</Button>
          <Button size="sm" variant="ghost" icon={RefreshCw} onClick={reload} loading={loading}>Refresh</Button>
        </>}
      />

      {!s ? <SkeletonCards count={4} /> : (
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <StatCard label="Total billed" value={fmtMoney(s.feeBilled)} hint={`Collection rate ${fmtPct(s.feeCollectionRate)}`} icon={IndianRupee} />
          <StatCard label="Total collected" value={fmtMoney(s.feeCollected)} hint="Verified receipts" icon={CheckCircle2} tone="green" to="/fees?tab=payments" />
          <StatCard label="Outstanding balance" value={fmtMoney(s.feeOutstanding)} hint={`${s.feePartial} partial · ${s.feeDueSoon} due soon`} icon={Receipt} tone="orange" to="/fees?status=pending" />
          <StatCard label="Overdue dues" value={fmtMoney(s.feeOverdueAmount)} hint={`${s.feeOverdue} overdue account(s)`} icon={AlertTriangle} tone={s.feeOverdue > 0 ? 'red' : 'green'} to="/fees?status=overdue" />
        </div>
      )}

      {data && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card title="Monthly fee collections" icon={IndianRupee}>
            <CategoryBars
              nameKey="month"
              valueKey="collected"
              valueFormatter={moneyShort}
              data={data.monthlyCollections.map((m) => ({ ...m, color: '#10b981' }))}
            />
          </Card>
          <Card title="Collections by payment mode" icon={Receipt}>
            <CategoryBars valueFormatter={moneyShort} data={data.paymentModes} />
          </Card>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card
          title="Recent payment receipts"
          bodyClassName="p-0"
          actions={<Link to="/fees?tab=payments" className="text-xs font-semibold text-brand-600 hover:text-brand-700">View all</Link>}
        >
          <DataTable
            rows={data?.recentPayments}
            loading={loading && !data}
            dense
            columns={[
              { key: 'receipt_number', header: 'Receipt', render: (r) => <span className="font-mono text-xs">{r.receipt_number}</span> },
              { key: 'student_name', header: 'Student', render: (r) => <span><b>{r.student_name}</b><span className="block text-xs text-slate-500">{r.register_number}</span></span> },
              { key: 'amount', header: 'Amount', render: (r) => <b>{fmtMoney(r.amount)}</b> },
              { key: 'paid_at', header: 'Date', hideOnMobile: true, render: (r) => fmtDateTime(r.paid_at) },
              {
                key: 'act',
                header: '',
                render: (r) => (
                  <Button
                    size="xs"
                    variant="ghost"
                    icon={FileDown}
                    onClick={() => download(`/payments/${r.id}/receipt`, {}, `receipt-${r.receipt_number}.pdf`).catch((e) => toast.error(e.message))}
                  >
                    PDF
                  </Button>
                ),
              },
            ]}
          />
        </Card>

        <Card
          title="Top overdue accounts"
          bodyClassName="p-0"
          actions={<Link to="/fees?status=overdue" className="text-xs font-semibold text-brand-600 hover:text-brand-700">Open ledger</Link>}
        >
          <DataTable
            rows={data?.overdueTop}
            loading={loading && !data}
            dense
            columns={[
              { key: 'student_name', header: 'Student', render: (r) => <Link to={`/students/${r.student_id}`} className="hover:text-brand-700"><b>{r.student_name}</b><span className="block text-xs text-slate-500">{r.register_number} · {r.department}</span></Link> },
              { key: 'fee_name', header: 'Fee', hideOnMobile: true },
              { key: 'balance', header: 'Balance', render: (r) => <b className="text-red-700">{fmtMoney(r.balance)}</b> },
              { key: 'days_overdue', header: 'Overdue', render: (r) => <Badge tone="red">{r.days_overdue}d · {fmtDate(r.due_date)}</Badge> },
            ]}
          />
        </Card>
      </div>

      {data?.pendingConcessions?.length > 0 && (
        <Card
          title={`Pending concession / scholarship approvals (${data.pendingConcessions.length})`}
          bodyClassName="p-0"
          actions={<Link to="/fees?tab=concessions" className="text-xs font-semibold text-brand-600 hover:text-brand-700">Manage concessions</Link>}
        >
          <DataTable
            rows={data.pendingConcessions}
            dense
            columns={[
              { key: 'student_name', header: 'Student', render: (r) => <span><b>{r.student_name}</b> ({r.register_number})</span> },
              { key: 'fee_name', header: 'Fee' },
              { key: 'concession_type', header: 'Type', render: (r) => label(r.concession_type) },
              { key: 'requested_discount', header: 'Concession', render: (r) => (r.waive_fee ? <Badge tone="amber">Full Waiver</Badge> : fmtMoney(r.requested_discount)) },
              { key: 'reason', header: 'Reason' },
              { key: 'requested_by_name', header: 'Requested by' },
            ]}
          />
        </Card>
      )}
    </div>
  );
}
