import React, { useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { formatFileSize, formatUploadDate } from '../lib/vaultService';
import { AccountType, UserProfile, VAULT_LIMITS } from '../types';

interface AccountSettingsViewProps {
  profile: UserProfile;
  totalFilesCount: number;
  totalUsedBytes: number;
  onUpdateProfile: (updates: {
    displayName: string;
    companyName: string;
    accountType: AccountType;
  }) => Promise<void>;
}

export function AccountSettingsView({
  profile,
  totalFilesCount,
  totalUsedBytes,
  onUpdateProfile,
}: AccountSettingsViewProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [companyName, setCompanyName] = useState(profile.companyName);
  const [accountType, setAccountType] = useState<AccountType>(profile.accountType);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(false);

    if (!displayName.trim()) {
      setError('Display name is required.');
      return;
    }

    setSaving(true);
    try {
      await onUpdateProfile({
        displayName: displayName.trim(),
        companyName: companyName.trim(),
        accountType,
      });
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save account settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <section className="bg-[#1c1c1f] border border-[#fcfaf7]/10 rounded-[4px] overflow-hidden">
        <div className="px-6 py-5 border-b border-[#fcfaf7]/10 bg-[#161619]">
          <h2 className="font-editorial italic font-semibold text-2xl text-[#fcfaf7] leading-none">
            Profile Information
          </h2>
          <p className="mt-2 text-xs text-[#fcfaf7]/50">
            Update how your name and organization appear inside ClientVault.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="rounded-[4px] border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-200">
              {error}
            </div>
          )}

          {saved && (
            <div className="rounded-[4px] border border-[#d4ff3f]/30 bg-[#d4ff3f]/10 px-4 py-3 text-xs text-[#fcfaf7] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#d4ff3f] shrink-0" />
              Account settings saved successfully.
            </div>
          )}

          <div>
            <label
              htmlFor="settings-email"
              className="block font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#fcfaf7]/50 mb-2"
            >
              Email Address
            </label>
            <input
              id="settings-email"
              type="email"
              value={profile.email}
              disabled
              className="w-full px-4 py-3 text-sm text-[#fcfaf7]/45 bg-white/[0.02] border border-[#fcfaf7]/10 rounded-[4px] cursor-not-allowed"
            />
          </div>

          <div>
            <label
              htmlFor="settings-name"
              className="block font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#fcfaf7]/50 mb-2"
            >
              Full Name
            </label>
            <input
              id="settings-name"
              type="text"
              required
              maxLength={VAULT_LIMITS.MAX_DISPLAY_NAME_LENGTH}
              value={displayName}
              onChange={(e) => {
                setDisplayName(e.target.value);
                setSaved(false);
              }}
              className="w-full px-4 py-3 text-sm text-[#fcfaf7] bg-white/[0.03] border border-[#fcfaf7]/10 rounded-[4px] focus:outline-none focus:border-[#d4ff3f] focus:bg-white/[0.05] transition-colors"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="settings-company"
                className="block font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#fcfaf7]/50 mb-2"
              >
                Studio or Company
              </label>
              <input
                id="settings-company"
                type="text"
                maxLength={VAULT_LIMITS.MAX_COMPANY_NAME_LENGTH}
                value={companyName}
                onChange={(e) => {
                  setCompanyName(e.target.value);
                  setSaved(false);
                }}
                placeholder="Northline Studio"
                className="w-full px-4 py-3 text-sm text-[#fcfaf7] bg-white/[0.03] border border-[#fcfaf7]/10 rounded-[4px] placeholder:text-[#fcfaf7]/30 focus:outline-none focus:border-[#d4ff3f] focus:bg-white/[0.05] transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="settings-type"
                className="block font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#fcfaf7]/50 mb-2"
              >
                Account Role
              </label>
              <select
                id="settings-type"
                value={accountType}
                onChange={(e) => {
                  setAccountType(e.target.value === 'client' ? 'client' : 'freelancer');
                  setSaved(false);
                }}
                className="w-full px-4 py-3 text-sm text-[#fcfaf7] bg-[#18181b] border border-[#fcfaf7]/10 rounded-[4px] focus:outline-none focus:border-[#d4ff3f] transition-colors"
              >
                <option value="freelancer">Freelancer / Designer</option>
                <option value="client">Client</option>
              </select>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#000000] bg-[#d4ff3f] hover:bg-[#e1ff73] rounded-[4px] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Save Changes
            </button>
          </div>
        </form>
      </section>

      <section className="bg-[#1c1c1f] border border-[#fcfaf7]/10 rounded-[4px] p-6">
        <h3 className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#fcfaf7]/45 mb-5">
          Vault Summary
        </h3>
        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-5 text-sm">
          <div>
            <dt className="text-xs text-[#fcfaf7]/50">Stored Files</dt>
            <dd className="mt-1.5 font-mono text-lg font-medium text-[#fcfaf7] tabular-nums">
              {totalFilesCount}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#fcfaf7]/50">Storage Used</dt>
            <dd className="mt-1.5 font-mono text-lg font-medium text-[#fcfaf7] tabular-nums">
              {formatFileSize(totalUsedBytes)} / 100 MB
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#fcfaf7]/50">Member Since</dt>
            <dd className="mt-1.5 font-mono text-sm font-medium text-[#fcfaf7] tabular-nums leading-7">
              {formatUploadDate(profile.createdAt)}
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
