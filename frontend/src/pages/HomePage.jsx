import { lazy } from 'react';
import { useAuth } from '../context/AuthContext';

const CommandCenter = lazy(() => import('../features/dashboard/CommandCenterPage'));
const ManagementDashboard = lazy(() => import('../features/dashboard/ManagementDashboard'));
const AccountsDashboard = lazy(() => import('../features/dashboard/AccountsDashboard'));
const StudentDashboard = lazy(() => import('../features/dashboard/StudentDashboard'));
const SecurityDashboard = lazy(() => import('../features/visitors/SecurityDashboard'));
const StaffDashboard = lazy(() => import('../features/dashboard/StaffDashboard'));
const ParentDashboard = lazy(() => import('../features/parent/ParentDashboard'));

// The landing page depends on the role: each role sees its primary workspace first.
export default function HomePage() {
  const { user, can } = useAuth();
  if (user.role === 'student') return <StudentDashboard />;
  if (user.role === 'parent') return <ParentDashboard />;
  if (user.role === 'management') return <ManagementDashboard />;
  if (user.role === 'accounts') return <AccountsDashboard />;
  if (can('dashboard.command')) return <CommandCenter />;
  if (user.role === 'security') return <SecurityDashboard />;
  return <StaffDashboard />;
}
