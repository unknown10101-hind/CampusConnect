import React, { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import {
  BookOpen,
  Building2,
  Camera,
  GraduationCap,
  IdCard,
  Lock,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  User,
} from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../hooks/useAuth';
import { useAppData } from '../hooks/useAppData';
import { useToast } from '../hooks/useToast';
import { userService } from '../services/campusService';
import { getInitials } from '../utils/formatters';

export function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const { myReports, reports, claims } = useAppData();
  const { showToast } = useToast();

  const avatarInputRef = useRef(null);
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(user?.profileImage || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const sourceReports =
    myReports.length > 0
      ? myReports
      : reports.filter((r) => String(r.reporterId) === String(user?.id));
  const myReportsCount = sourceReports.length;
  const myClaimsCount = claims.filter((c) => String(c.claimantId) === String(user?.id)).length;

  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [changingPw, setChangingPw] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm({
    defaultValues: {
      name: user?.name || '',
      email: user?.email || '',
      studentId: user?.studentId || '',
      department: user?.department || '',
      course: user?.course || '',
      semester: user?.semester || '',
      phone: user?.phone || '',
      bio: user?.bio || '',
    },
  });

  const handleAvatarSelected = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showToast({
        title: 'Invalid image',
        message: 'Please select a JPG, PNG, or WebP picture.',
        type: 'error',
      });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast({
        title: 'File too large',
        message: 'Profile picture must be 5 MB or smaller.',
        type: 'error',
      });
      return;
    }
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const onSubmit = async (values) => {
    setSavingProfile(true);
    try {
      await updateProfile({
        ...values,
        profileImageFile: avatarFile || undefined,
      });
      setAvatarFile(null);
      showToast({
        title: 'Profile updated',
        message: 'Your campus profile changes have been saved.',
        type: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Update failed',
        message: err.message || 'Could not update profile.',
        type: 'error',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (!passwords.currentPassword || passwords.newPassword.length < 6) {
      showToast({
        title: 'Invalid password',
        message: 'New password must be at least 6 characters.',
        type: 'error',
      });
      return;
    }
    setChangingPw(true);
    try {
      await userService.changePassword(passwords);
      setPasswords({ currentPassword: '', newPassword: '' });
      showToast({
        title: 'Password updated',
        message: 'Your account password has been changed.',
        type: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Password update failed',
        message: err.message || 'Could not update password.',
        type: 'error',
      });
    } finally {
      setChangingPw(false);
    }
  };

  return (
    <AppLayout
      title="My Profile"
      subtitle="Manage your university identity, profile picture, and security settings"
      variant="user"
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="cc-card p-6 space-y-5 h-fit">
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              {avatarPreview || user?.profileImage ? (
                <img
                  src={avatarPreview || user.profileImage}
                  alt={user?.name}
                  className="h-16 w-16 rounded-2xl object-cover border border-[#E2E8F0]"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#EEF2FF] text-lg font-semibold text-[#4F46E5]">
                  {getInitials(user?.name)}
                </div>
              )}
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#4F46E5] shadow-sm hover:bg-indigo-50"
                title="Upload profile picture"
                aria-label="Upload profile picture"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleAvatarSelected}
              />
            </div>

            <div className="min-w-0">
              <h2 className="text-base font-semibold text-[#0F172A] truncate">{user?.name}</h2>
              <p className="text-xs text-[#64748B] truncate">{user?.email}</p>
              <div className="mt-1.5 flex items-center gap-1.5">
                <StatusBadge status={user?.role || 'student'} size="xs" />
                <StatusBadge status={user?.status || 'Active'} size="xs" />
              </div>
            </div>
          </div>

          {avatarFile && (
            <p className="rounded-xl bg-indigo-50 px-3 py-2 text-xs font-medium text-[#4F46E5]">
              New photo selected — click &quot;Save Profile&quot; to upload to Cloudinary.
            </p>
          )}

          <div className="grid grid-cols-2 gap-3 border-t border-[#E2E8F0] pt-4">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
                Reports
              </p>
              <p className="mt-1 text-xl font-semibold text-[#0F172A]">{myReportsCount}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
                Claims
              </p>
              <p className="mt-1 text-xl font-semibold text-[#0F172A]">{myClaimsCount}</p>
            </div>
          </div>

          <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-4 flex items-start gap-2.5">
            <ShieldCheck className="h-4 w-4 text-[#4F46E5] shrink-0 mt-0.5" />
            <p className="text-xs text-[#64748B] leading-relaxed">
              Verified campus member since{' '}
              <strong className="text-[#0F172A]">{user?.joinedAt || '2026-01-01'}</strong>.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="cc-card p-6 lg:col-span-2 space-y-5">
          <div className="border-b border-[#E2E8F0] pb-4">
            <h3 className="text-base font-semibold text-[#0F172A]">Account Information</h3>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Keep your academic details and contact number accurate for faster item handoffs.
            </p>
          </div>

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
                  className="cc-input pl-10"
                  {...register('name', { required: 'Name is required' })}
                />
              </div>
              {errors.name && (
                <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.name.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="email" className="cc-label">
                University Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  id="email"
                  type="email"
                  disabled
                  className="cc-input pl-10 bg-slate-50 text-[#64748B]"
                  {...register('email')}
                />
              </div>
            </div>

            <div>
              <label htmlFor="studentId" className="cc-label">
                Campus ID
              </label>
              <div className="relative">
                <IdCard className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  id="studentId"
                  type="text"
                  className="cc-input pl-10"
                  {...register('studentId', { required: 'Campus ID is required' })}
                />
              </div>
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
                  className="cc-input pl-10"
                  {...register('department', { required: 'Department is required' })}
                />
              </div>
            </div>

            <div>
              <label htmlFor="course" className="cc-label">
                Course / Program
              </label>
              <div className="relative">
                <GraduationCap className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  id="course"
                  type="text"
                  placeholder="e.g., B.Tech Computer Science"
                  className="cc-input pl-10"
                  {...register('course')}
                />
              </div>
            </div>

            <div>
              <label htmlFor="semester" className="cc-label">
                Semester / Year
              </label>
              <div className="relative">
                <BookOpen className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  id="semester"
                  type="text"
                  placeholder="e.g., Semester 6"
                  className="cc-input pl-10"
                  {...register('semester')}
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="phone" className="cc-label">
                Phone Number (Optional)
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input id="phone" type="text" className="cc-input pl-10" {...register('phone')} />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="bio" className="cc-label">
                Campus Bio / Usual Study Zones
              </label>
              <textarea
                id="bio"
                rows={3}
                className="cc-input resize-none"
                {...register('bio')}
              />
            </div>
          </div>

          <div className="flex justify-end border-t border-[#E2E8F0] pt-4">
            <button type="submit" disabled={savingProfile} className="cc-btn-primary">
              <Save className="h-4 w-4" />
              {savingProfile ? 'Saving...' : isDirty || avatarFile ? 'Save Changes' : 'Save Profile'}
            </button>
          </div>
        </form>
      </div>

      <form onSubmit={handlePasswordChange} className="cc-card p-6 max-w-2xl space-y-4">
        <div className="border-b border-[#E2E8F0] pb-3">
          <h3 className="text-base font-semibold text-[#0F172A]">Security &amp; Password</h3>
          <p className="mt-0.5 text-xs text-[#64748B]">Update your CampusConnect login password</p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="currentPassword" className="cc-label">
              Current Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                id="currentPassword"
                type="password"
                value={passwords.currentPassword}
                onChange={(e) => setPasswords((p) => ({ ...p, currentPassword: e.target.value }))}
                className="cc-input pl-10"
                placeholder="••••••••"
              />
            </div>
          </div>

          <div>
            <label htmlFor="newPassword" className="cc-label">
              New Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                id="newPassword"
                type="password"
                value={passwords.newPassword}
                onChange={(e) => setPasswords((p) => ({ ...p, newPassword: e.target.value }))}
                className="cc-input pl-10"
                placeholder="Min. 6 characters"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={changingPw} className="cc-btn-secondary">
            {changingPw ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>
    </AppLayout>
  );
}
