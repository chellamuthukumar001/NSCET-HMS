import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, Mail, Sparkles } from 'lucide-react';
import AuthLayout from '../../layouts/AuthLayout';
import { useAuth } from '../../context/AuthContext';
import { loginSchema } from '../../validations/schemas';

// Development convenience only: these accounts exist when the demo seed is loaded.
const DEMO = import.meta.env.DEV ? [
  ['Super Admin', 'admin@demo.college.edu', 'Admin@123'],
  ['Hostel Admin', 'hostel.admin@demo.college.edu', 'HostelAdmin@123'],
  ['Warden', 'warden.boys@demo.college.edu', 'Warden@123'],
  ['Accounts', 'accounts@demo.college.edu', 'Accounts@123'],
  ['Staff', 'electrician@demo.college.edu', 'Staff@123'],
  ['Security', 'security.boys@demo.college.edu', 'Security@123'],
  ['Management', 'management@demo.college.edu', 'Management@123'],
  ['Student', 'arun.104001@demo.college.edu', 'Student@123'],
  ['Parent', 'parent.711123104001@demo.college.edu', 'Parent@123'],
] : [];

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [selectedRole, setSelectedRole] = useState(null);
  const [showDemo, setShowDemo] = useState(false);
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(loginSchema) });

  if (user) return <Navigate to={location.state?.from || '/'} replace />;

  const onSubmit = async (values) => {
    setError(null);
    try {
      await login(values.email, values.password);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AuthLayout
      title="Welcome back,"
      accentTitle="Sign in to your hostel portal."
      subtitle="Log in to manage admissions, room allocation, attendance, and hostel services."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5" noValidate>
        {error && (
          <div role="alert" className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              aria-label="Email address"
              type="email"
              autoComplete="email"
              placeholder="Email address"
              className="w-full rounded-full border border-slate-200/90 bg-slate-50/50 py-3.5 pl-11 pr-4 text-sm text-slate-800 placeholder:text-slate-400 shadow-2xs transition focus:border-[#1d5ec4] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#1d5ec4]/15"
              {...register('email')}
            />
          </div>
          {errors.email?.message && <p className="mt-1 pl-4 text-xs text-red-600">{errors.email.message}</p>}
        </div>

        <div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              aria-label="Password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Password"
              className="w-full rounded-full border border-slate-200/90 bg-slate-50/50 py-3.5 pl-11 pr-11 text-sm text-slate-800 placeholder:text-slate-400 shadow-2xs transition focus:border-[#1d5ec4] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#1d5ec4]/15"
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password?.message && <p className="mt-1 pl-4 text-xs text-red-600">{errors.password.message}</p>}
        </div>

        <div className="flex items-center justify-between px-1 pt-0.5 text-xs">
          <label className="inline-flex cursor-pointer items-center gap-2 text-slate-600 select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#164b9a] focus:ring-[#1d5ec4]/30"
            />
            Remember me
          </label>
          <Link to="/forgot-password" className="font-medium text-slate-700 underline underline-offset-2 transition-colors hover:text-[#164b9a]">
            Forgot password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#164b9a] px-5 py-3.5 text-sm font-semibold text-white shadow-md transition hover:bg-[#113b7c] focus:outline-none focus:ring-4 focus:ring-[#1d5ec4]/30 disabled:cursor-not-allowed disabled:opacity-65"
        >
          <span>{isSubmitting ? 'Signing in...' : 'Log in'}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>

      {DEMO.length > 0 && (
        <div className="mt-6">
          <div className="relative flex items-center justify-center">
            <div className="w-full border-t border-slate-200/90" />
            <button
              type="button"
              onClick={() => setShowDemo((v) => !v)}
              className="relative inline-flex cursor-pointer items-center gap-1.5 bg-white px-3 text-[11px] font-medium text-slate-500 transition hover:text-[#164b9a]"
            >
              <Sparkles className="h-3 w-3 text-[#1d5ec4]" />
              {showDemo ? 'hide quick role accounts' : 'or quick sign in with role'}
            </button>
          </div>

          {showDemo && (
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {DEMO.map(([role, email, pwd]) => (
                <button
                  key={role}
                  type="button"
                  className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-medium transition-all ${
                    selectedRole === role
                      ? 'border-[#164b9a] bg-[#164b9a] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-[#1d5ec4] hover:text-[#164b9a]'
                  }`}
                  onClick={() => {
                    setValue('email', email, { shouldValidate: true });
                    setValue('password', pwd, { shouldValidate: true });
                    setSelectedRole(role);
                  }}
                >
                  {role}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </AuthLayout>
  );
}
