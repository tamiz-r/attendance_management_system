import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Eye,
  EyeOff,
  BookOpen,
  UserCheck,
  ArrowLeft,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { db, requireFirebase } from '../../firebase/config';
import { collection, getDocs } from 'firebase/firestore';
import { createUser } from '../../firebase/auth';
import { sendPasswordResetEmail, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import type { UserRole } from '../../types';
import logoImg from '../../assets/logo.jpg';
import Tilt3D from '../../components/common/Tilt3D';

const schema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  name: z.string().optional(),
});
type FormData = z.infer<typeof schema>;

const ROLE_OPTIONS: {
  role: UserRole;
  label: string;
  subtitle: string;
  icon: React.ElementType;
  gradient: string;
  shadow: string;
  ring: string;
}[] = [
  {
    role: 'teacher',
    label: 'Teacher',
    subtitle: '',
    icon: UserCheck,
    gradient: 'from-emerald-600 to-teal-600',
    shadow: 'shadow-emerald-500/25',
    ring: 'ring-emerald-500/50',
  },
  {
    role: 'student',
    label: 'Student',
    subtitle: '',
    icon: BookOpen,
    gradient: 'from-amber-500 to-orange-500',
    shadow: 'shadow-amber-500/25',
    ring: 'ring-amber-500/50',
  },
];

const LoginPage: React.FC = () => {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSetupMode, setIsSetupMode] = useState(false);
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  // Check if any users exist in the system on mount
  useEffect(() => {
    const checkUsers = async () => {
      try {
        const snap = await getDocs(collection(db, 'users'));
        if (snap.empty) {
          setIsSetupMode(true);
          setSelectedRole('admin'); // Jump straight to admin setup
        }
      } catch (err) {
        console.warn('Could not read users collection; assuming setup is not needed.', err);
      }
    };
    checkUsers();
  }, []);

  // Redirect if already logged in
  useEffect(() => {
    if (user) {
      const redirects = { admin: '/admin', teacher: '/teacher', student: '/student' };
      navigate(redirects[user.role], { replace: true });
    }
  }, [user, navigate]);

  const handleRoleSelect = (role: UserRole) => {
    // Store the selected role so AuthContext can use it
    localStorage.setItem('kalam_selected_role', role);
    setSelectedRole(role);
  };

  const goBackToRoleSelect = () => {
    setSelectedRole(null);
    localStorage.removeItem('kalam_selected_role');
  };

  const onSubmit = async (data: FormData) => {
    setIsLoading(true);
    try {
      if (isSetupMode) {
        if (!data.name?.trim()) {
          toast.error('Please enter your full name to set up the admin account');
          setIsLoading(false);
          return;
        }
        await createUser(data.email, data.password, data.name, 'admin');
        toast.success('Admin account created successfully!');
      } else {
        await login(data.email, data.password);

        // Wait briefly for AuthContext to process and check for role mismatch
        await new Promise((resolve) => setTimeout(resolve, 500));
        const loginError = localStorage.getItem('kalam_login_error');
        if (loginError === 'role_mismatch') {
          localStorage.removeItem('kalam_login_error');
          toast.error('Wrong entry');
          setSelectedRole(null);
          return;
        }

        toast.success('Welcome back!');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Action failed';
      if (msg.includes('invalid-credential') || msg.includes('user-not-found') || msg.includes('wrong-password')) {
        toast.error('Invalid email or password');
      } else {
        toast.error(msg);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    const email = getValues('email');
    if (!email || !email.includes('@')) {
      toast.error('Please enter a valid email address in the email field first.');
      return;
    }

    setIsLoading(true);
    try {
      await sendPasswordResetEmail(requireFirebase().auth, email);
      toast.success('Password reset email sent! Please check your inbox.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Reset failed';
      if (msg.includes('user-not-found')) {
        toast.error('No account found with this email address.');
      } else {
        toast.error(msg);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      
      await signInWithPopup(requireFirebase().auth, provider);

      // Wait briefly for AuthContext to process and check for role mismatch
      await new Promise((resolve) => setTimeout(resolve, 500));
      const loginError = localStorage.getItem('kalam_login_error');
      if (loginError === 'role_mismatch') {
        localStorage.removeItem('kalam_login_error');
        toast.error('Wrong entry');
        setSelectedRole(null);
        return;
      }

      toast.success('Welcome back!');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google login failed';
      if (msg.includes('auth/popup-closed-by-user')) {
        toast.error('Sign in flow cancelled.');
      } else {
        toast.error(msg);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const activeRoleOption = ROLE_OPTIONS.find((r) => r.role === selectedRole);

  return (
    <div className="relative min-h-screen bg-gradient-to-br from-gray-950 via-indigo-950 to-violet-950 flex items-center justify-center p-4 overflow-hidden">
      {/* Background orbs */}
      <div className="bg-blob top-1/4 left-1/4 h-64 w-64 bg-indigo-600/20 animate-blob-float-slow" />
      <div className="bg-blob bottom-1/4 right-1/4 h-64 w-64 bg-violet-600/20 animate-blob-float-slower" />
      <div className="bg-blob top-1/2 right-1/3 h-40 w-40 bg-cyan-500/10 animate-blob-float hidden sm:block" />

      <div className="relative w-full max-w-md perspective-1200">
      <Tilt3D max={4} scale={1.01} className="preserve-3d">
        <div className="rounded-3xl bg-white/10 backdrop-blur-2xl border border-white/20 shadow-2xl p-8">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="inline-flex h-20 w-20 items-center justify-center rounded-2xl bg-white shadow-lg overflow-hidden mb-4 p-1">
              <img src={logoImg} alt="Kalam tuition centre" className="h-full w-full object-contain rounded-xl" />
            </div>
            <h1 className="text-2xl font-bold text-white">Kalam Tuition Centre</h1>
            <p className="text-sm text-gray-400 mt-1">
              {isSetupMode
                ? 'First-Time Admin Setup'
                : selectedRole
                  ? 'Sign in to your account'
                  : 'Who are you?'}
            </p>
          </div>

          {/* ─── STEP 1: Role Selection ─── */}
          {!selectedRole && !isSetupMode && (
            <div className="space-y-3">
              {ROLE_OPTIONS.map((opt) => {
                return (
                  <button
                    key={opt.role}
                    onClick={() => handleRoleSelect(opt.role)}
                    className={clsx(
                      'group w-full flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-4 text-left transition-all duration-300',
                      'hover:bg-white/10 hover:border-white/25 hover:scale-[1.02] hover:shadow-lg',
                      `hover:${opt.shadow}`
                    )}
                  >
                    <div
                      className={clsx(
                        'flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br shadow-lg transition-transform duration-300 group-hover:scale-110',
                        opt.gradient,
                        opt.shadow
                      )}
                    >
                      <opt.icon size={22} className="text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-white group-hover:text-white/90 transition-colors">
                        {opt.label}
                      </p>
                      {opt.subtitle && (
                        <p className="text-xs text-gray-400 group-hover:text-gray-300 transition-colors mt-0.5">
                          {opt.subtitle}
                        </p>
                      )}
                    </div>
                    <div className="text-gray-500 group-hover:text-white/60 transition-colors">
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                        <path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* ─── STEP 2: Login Form ─── */}
          {selectedRole && (
            <>
              {/* Role badge + back button */}
              {!isSetupMode && (
                <div className="flex items-center gap-3 mb-6">
                  <button
                    onClick={goBackToRoleSelect}
                    className="flex items-center justify-center h-8 w-8 rounded-lg bg-white/10 border border-white/15 text-gray-400 hover:text-white hover:bg-white/15 transition-all"
                    title="Change role"
                  >
                    <ArrowLeft size={14} />
                  </button>
                  {activeRoleOption && (
                    <div className="flex items-center gap-2.5">
                      <div
                        className={clsx(
                          'flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br',
                          activeRoleOption.gradient
                        )}
                      >
                        <activeRoleOption.icon size={14} className="text-white" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-white leading-tight">
                          Signing in as
                        </p>
                        <p className="text-[11px] text-gray-400 leading-tight">
                          {activeRoleOption.label}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                {isSetupMode && (
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1.5">Full Name</label>
                    <input
                      {...register('name')}
                      type="text"
                      placeholder="Principal Name"
                      className={clsx(
                        'w-full rounded-xl bg-white/10 border px-4 py-3 text-sm text-white placeholder-gray-500 outline-none transition',
                        'focus:ring-2 focus:ring-indigo-500 focus:border-transparent',
                        errors.name ? 'border-rose-500' : 'border-white/20'
                      )}
                    />
                    {errors.name && (
                      <p className="mt-1 text-xs text-rose-400">{errors.name.message}</p>
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">Email</label>
                  <input
                    {...register('email')}
                    type="email"
                    autoComplete="email"
                    placeholder="you@school.edu"
                    className={clsx(
                      'w-full rounded-xl bg-white/10 border px-4 py-3 text-sm text-white placeholder-gray-500 outline-none transition',
                      'focus:ring-2 focus:ring-indigo-500 focus:border-transparent',
                      errors.email ? 'border-rose-500' : 'border-white/20'
                    )}
                  />
                  {errors.email && (
                    <p className="mt-1 text-xs text-rose-400">{errors.email.message}</p>
                  )}
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="block text-sm font-medium text-gray-300">Password</label>
                    {!isSetupMode && (
                      <button
                        type="button"
                        onClick={handleForgotPassword}
                        className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 transition-colors"
                      >
                        Forgot Password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      {...register('password')}
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="••••••••"
                      className={clsx(
                        'w-full rounded-xl bg-white/10 border px-4 py-3 pr-11 text-sm text-white placeholder-gray-500 outline-none transition',
                        'focus:ring-2 focus:ring-indigo-500 focus:border-transparent',
                        errors.password ? 'border-rose-500' : 'border-white/20'
                      )}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="mt-1 text-xs text-rose-400">{errors.password.message}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className={clsx(
                    'w-full flex items-center justify-center gap-2 rounded-xl py-3 px-4 text-sm font-semibold text-white transition-all',
                    'bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500',
                    'shadow-lg shadow-indigo-500/30 hover:shadow-indigo-500/50',
                    'disabled:opacity-60 disabled:cursor-not-allowed'
                  )}
                >
                  {isLoading ? 'Processing...' : isSetupMode ? 'Create Admin Account' : 'Sign In'}
                </button>

                {!isSetupMode && (
                  <>
                    <div className="relative flex py-2 items-center">
                      <div className="flex-grow border-t border-white/10"></div>
                      <span className="flex-shrink mx-4 text-gray-500 text-xs font-semibold uppercase">Or</span>
                      <div className="flex-grow border-t border-white/10"></div>
                    </div>

                    <button
                      type="button"
                      onClick={handleGoogleLogin}
                      disabled={isLoading}
                      className={clsx(
                        'w-full flex items-center justify-center gap-3 rounded-xl py-3 px-4 text-sm font-semibold text-white border border-white/10 bg-white/5 hover:bg-white/10 transition-all',
                        'disabled:opacity-60 disabled:cursor-not-allowed'
                      )}
                    >
                      <svg className="h-5 w-5 flex-shrink-0" viewBox="0 0 24 24">
                        <path
                          fill="#4285F4"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22c-.87-2.6-2.9-4.53-5.76-4.53z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                        />
                      </svg>
                      Sign in with Google
                    </button>
                  </>
                )}
              </form>
            </>
          )}

          <p className="mt-6 text-center text-xs text-gray-500">
            © 2026 Kalam Tuition Centre — All rights reserved
          </p>
        </div>
      </Tilt3D>
      </div>
    </div>
  );
};

export default LoginPage;
