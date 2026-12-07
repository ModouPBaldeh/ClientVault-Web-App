/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { Loader2, Lock, LogOut, ShieldOff } from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthPage } from './components/AuthPage';
import { Dashboard } from './components/Dashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { auth } from './firebase';
import {
  checkUserRevocation,
  ensureUserProfile,
  formatUploadDate,
} from './lib/vaultService';
import { AccountType, isAdminUid, RevokedUserInfo, UserProfile } from './types';

function ClientVaultApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [revokedInfo, setRevokedInfo] = useState<RevokedUserInfo | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [bootstrapError, setBootstrapError] = useState<Error | null>(null);
  const [adminViewMode, setAdminViewMode] = useState<'admin' | 'vault'>('admin');

  const pendingProfileRef = useRef<{
    displayName: string;
    companyName: string;
    accountType: AccountType;
  } | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setBootstrapError(null);
      setRevokedInfo(null);
      setUser((prevUser) => {
        if (prevUser?.uid !== firebaseUser?.uid) {
          setProfile(null);
          setAdminViewMode('admin');
        }
        return firebaseUser;
      });
      if (!firebaseUser) {
        pendingProfileRef.current = null;
        setProfile(null);
        setProfileLoading(false);
        setAdminViewMode('admin');
      } else {
        setProfileLoading(true);
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const loadUserProfile = useCallback(async (firebaseUser: User, isCancelled: () => boolean) => {
    setProfileLoading(true);
    setBootstrapError(null);
    setRevokedInfo(null);
    try {
      if (!isAdminUid(firebaseUser.uid)) {
        const revocation = await checkUserRevocation(firebaseUser.uid);
        if (isCancelled()) return;
        if (revocation) {
          pendingProfileRef.current = null;
          setRevokedInfo(revocation);
          setProfile(null);
          return;
        }
      }

      const pendingDefaults = pendingProfileRef.current || undefined;
      const userProfile = await ensureUserProfile(firebaseUser, pendingDefaults);
      if (isCancelled()) return;
      pendingProfileRef.current = null;
      setProfile(userProfile);
    } catch (err) {
      if (isCancelled()) return;
      setBootstrapError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      if (!isCancelled()) {
        setProfileLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    let cancelled = false;
    void loadUserProfile(user, () => cancelled);
    return () => {
      cancelled = true;
    };
  }, [authReady, user?.uid, loadUserProfile]);

  if (bootstrapError) {
    throw bootstrapError;
  }

  if (!authReady || (user && profileLoading)) {
    return (
      <div className="min-h-screen bg-[#111113] text-[#fcfaf7] flex flex-col items-center justify-center p-6">
        <div className="w-11 h-11 rounded-full border-[1.5px] border-[#d4ff3f] text-[#d4ff3f] flex items-center justify-center mb-4">
          <Lock className="w-4 h-4" strokeWidth={2.25} />
        </div>
        <div className="flex items-center gap-2.5 font-mono text-xs tracking-[0.06em] uppercase text-[#fcfaf7]/60">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#d4ff3f]" />
          <span>Opening ClientVault...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthPage
        onPendingProfile={(info) => {
          pendingProfileRef.current = info;
        }}
      />
    );
  }

  if (revokedInfo) {
    return (
      <div className="min-h-screen bg-[#111113] text-[#fcfaf7] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-[#1c1c1f] border border-[#fcfaf7]/10 rounded-[4px] p-8 shadow-2xl">
          <div className="w-10 h-10 rounded-full border border-red-500/40 bg-red-500/10 text-red-400 flex items-center justify-center mb-5">
            <ShieldOff className="w-5 h-5" />
          </div>
          <h1 className="font-editorial italic font-semibold text-2xl text-[#fcfaf7] mb-2">
            Account removed
          </h1>
          <p className="text-sm text-[#fcfaf7]/60 leading-relaxed">
            This ClientVault account and its uploaded files were removed by an administrator
            {revokedInfo.revokedAt ? ` on ${formatUploadDate(revokedInfo.revokedAt)}` : ''}.
          </p>
          {revokedInfo.reason && (
            <div className="mt-4 p-3.5 bg-[#161619] border border-[#fcfaf7]/10 rounded-[4px] text-xs text-[#fcfaf7]/75 leading-relaxed">
              <span className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#fcfaf7]/45 mb-1">
                Reason
              </span>
              {revokedInfo.reason}
            </div>
          )}
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="mt-6 inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#000000] bg-[#d4ff3f] hover:bg-[#e1ff73] rounded-[4px] transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (!profile) {
    return null;
  }

  const userIsAdmin = isAdminUid(user.uid);

  if (userIsAdmin && adminViewMode === 'admin') {
    return (
      <AdminDashboard
        user={user}
        profile={profile}
        onOpenMyVault={() => setAdminViewMode('vault')}
      />
    );
  }

  return (
    <Dashboard
      user={user}
      profile={profile}
      onProfileChange={(nextProfile) => setProfile(nextProfile)}
      isAdmin={userIsAdmin}
      onOpenAdminView={userIsAdmin ? () => setAdminViewMode('admin') : undefined}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ClientVaultApp />
    </ErrorBoundary>
  );
}
