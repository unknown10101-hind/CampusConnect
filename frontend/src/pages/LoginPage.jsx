import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Lock, Mail, Shield, UserCheck } from 'lucide-react';
import { BrandLogo } from '../assets/logo';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { USE_MOCK_DATA } from '../services/campusService';

export function LoginPage() {
  const { login, loginAsDemo, authLoading } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({
    defaultValues: {
      email: USE_MOCK_DATA ? 'aarav.mehta@campus.edu' : '',
      password: USE_MOCK_DATA ? 'password123' : '',
    },
  });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const signedIn = await login(values);
      showToast({
        title: `Welcome back, ${signedIn.name.split(' ')[0]}`,
        message: 'Signed in to CampusConnect AI.',
        type: 'success',
      });
      navigate(signedIn.role === 'admin' ? '/admin/dashboard' : '/dashboard');
    } catch (err) {
      setServerError(err.message || 'Invalid credentials');
    }
  };

  const handleDemoLogin = (role) => {
    const demo = loginAsDemo(role);
    setValue('email', demo.email);
    showToast({
      title: `Signed in as ${role === 'admin' ? 'Admin' : 'Student'}`,
      message: `Active preview account: ${demo.name}`,
      type: 'info',
    });
    navigate(role === 'admin' ? '/admin/dashboard' : '/dashboard');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md">
        <div className="flex flex-col items-center text-center">
          <BrandLogo className="h-11 w-11" />
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-[#0F172A]">
            Sign in to CampusConnect AI
          </h1>
          <p className="mt-1.5 text-sm text-[#64748B]">
            Smart Campus Lost &amp; Found recovery workspace
          </p>
        </div>

        <div className="cc-card mt-7 p-7">
          {serverError && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-medium text-[#DC2626]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label htmlFor="email" className="cc-label">
                Campus Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  id="email"
                  type="email"
                  placeholder="you@campus.edu"
                  className={`cc-input pl-10 ${errors.email ? 'border-[#DC2626]' : ''}`}
                  {...register('email', {
                    required: 'Campus email is required',
                    pattern: {
                      value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                      message: 'Enter a valid email address',
                    },
                  })}
                />
              </div>
              {errors.email && (
                <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="password" className="cc-label">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  className={`cc-input pl-10 ${errors.password ? 'border-[#DC2626]' : ''}`}
                  {...register('password', {
                    required: 'Password is required',
                    minLength: { value: 6, message: 'Minimum 6 characters required' },
                  })}
                />
              </div>
              {errors.password && (
                <p className="mt-1 text-xs font-medium text-[#DC2626]">
                  {errors.password.message}
                </p>
              )}
            </div>

            <button type="submit" disabled={authLoading} className="cc-btn-primary w-full py-2.5">
              {authLoading ? 'Signing in...' : 'Sign In'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {USE_MOCK_DATA && (
            <div className="mt-6 border-t border-[#E2E8F0] pt-5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] text-center">
                Quick Development Preview Access
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleDemoLogin('student')}
                  className="cc-btn-secondary py-2 text-xs"
                >
                  <UserCheck className="h-3.5 w-3.5 text-[#4F46E5]" />
                  Student Demo
                </button>
                <button
                  type="button"
                  onClick={() => handleDemoLogin('admin')}
                  className="cc-btn-secondary py-2 text-xs"
                >
                  <Shield className="h-3.5 w-3.5 text-[#7C3AED]" />
                  Admin Demo
                </button>
              </div>
            </div>
          )}
        </div>

        <p className="mt-6 text-center text-sm text-[#64748B]">
          New to CampusConnect?{' '}
          <Link to="/register" className="font-semibold text-[#4F46E5] hover:text-[#4338CA]">
            Create a student account
          </Link>
        </p>
      </div>
    </div>
  );
}
