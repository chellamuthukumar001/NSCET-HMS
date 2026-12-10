import PageHeader from '../../components/ui/PageHeader';
import MessBilling from './MessBilling';

export default function MessBillingPage() {
  return (
    <div className="space-y-5">
      <PageHeader
        title="Mess Accounts & Billing"
        subtitle="Attendance-based student & staff mess bill calculation, staff 2-session attendance, and PDF statements"
        breadcrumbs={[{ label: 'Dashboard', to: '/' }, { label: 'Mess Accounts & Billing' }]}
      />
      <MessBilling />
    </div>
  );
}
