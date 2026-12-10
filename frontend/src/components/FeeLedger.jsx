import toast from 'react-hot-toast';
import { FileDown } from 'lucide-react';
import { Card, StatCard } from './ui/Card';
import DataTable from './ui/DataTable';
import { StatusBadge } from './ui/Badge';
import Button from './ui/Button';
import { download } from '../services/api';
import { fmtDate, fmtDateTime, fmtMoney } from '../utils/format';

const PARTS = [
  ['hostel_fee', 'Hostel fee'],
  ['mess_fee', 'Mess fee'],
  ['maintenance_fee', 'Maintenance'],
  ['security_deposit', 'Security deposit'],
  ['other_fee', 'Other'],
  ['admission_fee', 'Application / Admission (One Time)'],
  ['caution_deposit', 'Caution deposit (One Time)'],
  ['room_rent', 'Establishment / Room rent'],
  ['eb_water_charges', 'EB & Water charges'],
  ['mess_charges', 'Mess deposit / charges'],
  ['other_charges', 'Others'],
];

const TERM_LABEL = {
  annual: 'Annual (Term I + II)',
  term1: 'Odd Sem (Term I)',
  renewal_term1: 'Odd Sem (Term I · Renewal)',
  term2: 'Even Sem (Term II)',
};

/** Fee breakdown per structure, totals and payment history with PDF receipt download (student and parent views). */
export default function FeeLedger({ fees, payments, totals }) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Total billed" value={fmtMoney(totals.billed)} />
        <StatCard label="Paid" value={fmtMoney(totals.paid)} tone="green" />
        <StatCard label="Outstanding" value={fmtMoney(totals.due)} tone={fees.some((f) => f.status === 'overdue') ? 'red' : totals.due ? 'orange' : 'green'} />
      </div>
      {fees.length === 0 && <p className="text-sm text-slate-500">No fees assigned yet.</p>}
      <div className="grid gap-5 lg:grid-cols-2">
        {fees.map((f) => (
          <Card key={f.id} title={f.fee_name} subtitle={`Academic year ${f.academic_year}${f.billing_term ? ` · ${TERM_LABEL[f.billing_term] || f.billing_term}` : ''} · due ${fmtDate(f.due_date)}`} actions={<StatusBadge status={f.status} />}>
            <dl className="space-y-1.5 text-sm">
              {f.billing_term === 'term1' && Number(f.term1_total) > 0 ? (
                <>
                  {Number(f.admission_fee) > 0 && <div className="flex justify-between"><dt className="text-slate-600">Application (One Time)</dt><dd className="tabular-nums">{fmtMoney(f.admission_fee)}</dd></div>}
                  {Number(f.caution_deposit) > 0 && <div className="flex justify-between"><dt className="text-slate-600">Caution Deposit (One Time)</dt><dd className="tabular-nums">{fmtMoney(f.caution_deposit)}</dd></div>}
                  <div className="flex justify-between"><dt className="text-slate-600">Establishment (Term I)</dt><dd className="tabular-nums">{fmtMoney(f.term1_establishment)}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-600">EB &amp; Water Charges (Term I)</dt><dd className="tabular-nums">{fmtMoney(f.term1_eb_water)}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-600">Mess Deposit (Term I)</dt><dd className="tabular-nums">{fmtMoney(f.term1_mess_deposit)}</dd></div>
                  {Number(f.other_charges) > 0 && <div className="flex justify-between"><dt className="text-slate-600">Others</dt><dd className="tabular-nums">{fmtMoney(f.other_charges)}</dd></div>}
                </>
              ) : f.billing_term === 'term2' && Number(f.term2_total) > 0 ? (
                <>
                  <div className="flex justify-between"><dt className="text-slate-600">Establishment (Term II)</dt><dd className="tabular-nums">{fmtMoney(f.term2_establishment)}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-600">EB &amp; Water Charges (Term II)</dt><dd className="tabular-nums">{fmtMoney(f.term2_eb_water)}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-600">Mess Deposit (Term II)</dt><dd className="tabular-nums">{fmtMoney(f.term2_mess_deposit)}</dd></div>
                </>
              ) : (
                PARTS.filter(([k]) => Number(f[k])).map(([k, l]) => <div key={k} className="flex justify-between"><dt className="text-slate-600">{l}</dt><dd className="tabular-nums">{fmtMoney(f[k])}</dd></div>)
              )}
              {Number(f.discount) > 0 && <div className="flex justify-between text-emerald-700"><dt>Concession</dt><dd>− {fmtMoney(f.discount)}</dd></div>}
              <div className="flex justify-between border-t border-slate-100 pt-1.5 font-semibold"><dt>Total</dt><dd>{fmtMoney(f.total_amount - f.discount)}</dd></div>
              <div className="flex justify-between text-emerald-700"><dt>Paid</dt><dd>{fmtMoney(f.amount_paid)}</dd></div>
              <div className="flex justify-between font-semibold"><dt>Outstanding</dt><dd className={f.balance > 0 ? 'text-red-700' : ''}>{fmtMoney(f.waived || f.status === 'waived' ? 0 : f.balance)}</dd></div>
            </dl>
          </Card>
        ))}
      </div>
      <Card title="Payment history" bodyClassName="p-0">
        <DataTable rows={payments} rowKey="receipt_number" columns={[
          { key: 'receipt_number', header: 'Receipt', render: (p) => <span className="font-mono text-xs">{p.receipt_number}</span> },
          { key: 'paid_at', header: 'Date', render: (p) => fmtDateTime(p.paid_at) },
          { key: 'fee_name', header: 'Fee' },
          { key: 'payment_mode', header: 'Mode', render: (p) => p.payment_mode.toUpperCase() },
          { key: 'transaction_id', header: 'Transaction ID', hideOnMobile: true, render: (p) => <span className="font-mono text-xs">{p.transaction_id}</span> },
          { key: 'amount', header: 'Amount', render: (p) => <b>{fmtMoney(p.amount)}</b> },
          {
            key: 'act',
            header: '',
            render: (p) => p.id && (
              <Button size="xs" variant="ghost" icon={FileDown} onClick={() => download(`/payments/${p.id}/receipt`, {}, `receipt-${p.receipt_number}.pdf`).catch((e) => toast.error(e.message))}>
                Receipt
              </Button>
            ),
          },
        ]} />
      </Card>
    </div>
  );
}
