import React, { useState } from 'react';
import { Save, Sparkles } from 'lucide-react';
import { AppLayout } from '../../components/AppLayout';
import { useAppData } from '../../hooks/useAppData';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';

export function AdminSettingsPage() {
  const { settings, updateSettings } = useAppData();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [form, setForm] = useState({
    campusName: settings.campusName || 'Northbridge University',
    deskHours: settings.deskHours || 'Mon–Fri, 8:00 AM – 6:00 PM',
    aiMatchThreshold: settings.aiMatchThreshold ?? 75,
    autoFlagExternalLinks: settings.autoFlagExternalLinks ?? true,
    requireClaimVerificationCode: settings.requireClaimVerificationCode ?? true,
    emailNotificationsEnabled: settings.emailNotificationsEnabled ?? true,
  });

  const handleSave = (e) => {
    e.preventDefault();
    updateSettings(form, user?.name);
    showToast({
      title: 'Settings saved',
      message: 'Platform matching & moderation rules updated.',
      type: 'success',
    });
  };

  return (
    <AppLayout
      title="Platform Settings"
      subtitle="Configure AI matching thresholds, safety filters, and campus desk metadata"
      variant="admin"
    >
      <form onSubmit={handleSave} className="cc-card max-w-3xl p-6 space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="campusName" className="cc-label">
              Campus / Institution Name
            </label>
            <input
              id="campusName"
              type="text"
              value={form.campusName}
              onChange={(e) => setForm({ ...form, campusName: e.target.value })}
              className="cc-input"
            />
          </div>
          <div>
            <label htmlFor="deskHours" className="cc-label">
              Lost &amp; Found Desk Hours
            </label>
            <input
              id="deskHours"
              type="text"
              value={form.deskHours}
              onChange={(e) => setForm({ ...form, deskHours: e.target.value })}
              className="cc-input"
            />
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/70 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
              <Sparkles className="h-4 w-4 text-[#7C3AED]" />
              Minimum AI Match Confidence Threshold
            </div>
            <span className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-xs font-semibold text-[#4F46E5]">
              {form.aiMatchThreshold}%
            </span>
          </div>
          <input
            type="range"
            min={50}
            max={95}
            step={5}
            value={form.aiMatchThreshold}
            onChange={(e) => setForm({ ...form, aiMatchThreshold: Number(e.target.value) })}
            className="w-full accent-[#4F46E5]"
          />
          <p className="text-xs text-[#64748B]">
            Matches scoring above this threshold automatically trigger user notifications.
          </p>
        </div>

        <div className="space-y-3 border-t border-[#E2E8F0] pt-4">
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-[#0F172A]">Auto-flag external payment links</p>
              <p className="text-xs text-[#64748B]">
                Hold comments mentioning off-platform payment apps for moderator review
              </p>
            </div>
            <input
              type="checkbox"
              checked={form.autoFlagExternalLinks}
              onChange={(e) => setForm({ ...form, autoFlagExternalLinks: e.target.checked })}
              className="h-4 w-4 rounded accent-[#4F46E5]"
            />
          </label>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-[#0F172A]">
                Require verification code on pickup
              </p>
              <p className="text-xs text-[#64748B]">
                Generate unique CC-VRF codes for every approved ownership claim
              </p>
            </div>
            <input
              type="checkbox"
              checked={form.requireClaimVerificationCode}
              onChange={(e) =>
                setForm({ ...form, requireClaimVerificationCode: e.target.checked })
              }
              className="h-4 w-4 rounded accent-[#4F46E5]"
            />
          </label>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-[#0F172A]">Instant match email alerts</p>
              <p className="text-xs text-[#64748B]">
                Dispatch notification alerts when Express email worker is connected
              </p>
            </div>
            <input
              type="checkbox"
              checked={form.emailNotificationsEnabled}
              onChange={(e) => setForm({ ...form, emailNotificationsEnabled: e.target.checked })}
              className="h-4 w-4 rounded accent-[#4F46E5]"
            />
          </label>
        </div>

        <div className="flex justify-end border-t border-[#E2E8F0] pt-4">
          <button type="submit" className="cc-btn-primary">
            <Save className="h-4 w-4" />
            Save Configuration
          </button>
        </div>
      </form>
    </AppLayout>
  );
}
