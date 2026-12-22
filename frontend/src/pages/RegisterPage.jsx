import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Building2, IdCard, Lock, Mail, User } from 'lucide-react';
import { BrandLogo } from '../assets/logo';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';

export function RegisterPage() {
  const { register: registerAccount, authLoading } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({
    defaultValues: {
      name: '',
      email: '',
      studentId: '',
      department: '',
      password: '',
      confirmPassword: '',
    },
  });

  const passwordValue = watch('password');

  const onSubmit = async (values) => {
    setServerError('');
    try {
      await registerAccount(values);
      showToast({
        title: 'Account created',
        message: 'Welcome to CampusConnect AI.',
        type: 'success',
      });
      navigate('/dashboard');
    } catch (err) {
      setServerError(err.message || 'Registration failed');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-lg">
        <div className="flex flex-col items-center text-center">
          <BrandLogo className="h-11 w-11" />
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-[#0F172A]">
            Create your CampusConnect account
          </h1>
          <p className="mt-1.5 text-sm text-[#64748B]">
            Verify your campus identity to report, match, and claim items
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
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="name" className="cc-label">
                  Full Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                  <input
                    id="name"
                    type="text"
                    placeholder="Jordan Taylor"
                    className={`cc-input pl-10 ${errors.name ? 'border-[#DC2626]' : ''}`}
                    {...register('name', {
                      required: 'Full name is required',
                      minLength: { value: 2, message: 'Enter your full name' },
                    })}
                  />
                </div>
                {errors.name && (
                  <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.name.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="studentId" className="cc-label">
                  Student / Staff ID
                </label>
                <div className="relative">
                  <IdCard className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                  <input
                    id="studentId"
                    type="text"
                    placeholder="CC-2026-4812"
                    className={`cc-input pl-10 ${errors.studentId ? 'border-[#DC2626]' : ''}`}
                    {...register('studentId', { required: 'Campus ID is required' })}
                  />
                </div>
                {errors.studentId && (
                  <p className="mt-1 text-xs font-medium text-[#DC2626]">
                    {errors.studentId.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="email" className="cc-label">
                  University Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                  <input
                    id="email"
                    type="email"
                    placeholder="name@campus.edu"
                    className={`cc-input pl-10 ${errors.email ? 'border-[#DC2626]' : ''}`}
                    {...register('email', {
                      required: 'University email is required',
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
                <label htmlFor="department" className="cc-label">
                  Department
                </label>
                <div className="relative">
                  <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                  <input
                    id="department"
                    type="text"
                    placeholder="Computer Science"
                    className={`cc-input pl-10 ${errors.department ? 'border-[#DC2626]' : ''}`}
                    {...register('department', { required: 'Department is required' })}
                  />
                </div>
                {errors.department && (
                  <p className="mt-1 text-xs font-medium text-[#DC2626]">
                    {errors.department.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="password" className="cc-label">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                  <input
                    id="password"
                    type="password"
                    placeholder="Min. 6 characters"
                    className={`cc-input pl-10 ${errors.password ? 'border-[#DC2626]' : ''}`}
                    {...register('password', {
                      required: 'Password is required',
                      minLength: { value: 6, message: 'At least 6 characters' },
                    })}
                  />
                </div>
                {errors.password && (
                  <p className="mt-1 text-xs font-medium text-[#DC2626]">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="confirmPassword" className="cc-label">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                  <input
                    id="confirmPassword"
                    type="password"
                    placeholder="Re-enter password"
                    className={`cc-input pl-10 ${errors.confirmPassword ? 'border-[#DC2626]' : ''}`}
                    {...register('confirmPassword', {
                      required: 'Please confirm your password',
                      validate: (val) => val === passwordValue || 'Passwords do not match',
                    })}
                  />
                </div>
                {errors.confirmPassword && (
                  <p className="mt-1 text-xs font-medium text-[#DC2626]">
                    {errors.confirmPassword.message}
                  </p>
                )}
              </div>
            </div>

            <button type="submit" disabled={authLoading} className="cc-btn-primary w-full py-2.5 mt-2">
              {authLoading ? 'Creating Account...' : 'Create Account'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-sm text-[#64748B]">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#4F46E5] hover:text-[#4338CA]">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
