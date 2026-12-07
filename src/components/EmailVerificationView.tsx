import React, { useState } from 'react';
import { sendEmailVerification, signOut, User } from 'firebase/auth';
import { CheckCircle2, Loader2, Lock, LogOut, Mail, RefreshCw } from 'lucide-react';
import { auth } from '../firebase';

interface EmailVerificationViewProps {
  user: User;
  onVerified: () => void;
}

export function EmailVerificationView({ user, onVerified }: EmailVerificationViewProps) {
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleCheckStatus = async () => {
    setChecking(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await user.reload();
      await user.getIdToken(true);
      if (auth.currentUser?.emailVerified) {
        onVerified();
      } else {
        setStatusMessage(
          'Your email is not verified yet. Please click the verification link in your inbox, then try again.'
        );
      }
    } catch {
      setErrorMessage('Could not check verification status. Please try again.');
    } finally {
      setChecking(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await sendEmailVerification(user);
      setStatusMessage(`A fresh verification link has been sent to ${user.email}.`);
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err ? String((err as { code: string }).code) : '';
      if (code === 'auth/too-many-requests') {
        setErrorMessage('We recently sent an email. Please wait a minute before requesting another.');
      } else {
        setErrorMessage('Could not resend the verification email. Please try again shortly.');
      }
    } finally {
      setResending(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  return (
    <div className="min-h-screen bg-[#111113] text-[#fcfaf7] flex flex-col">
      <header className="bg-[#161619] border-b border-[#fcfaf7]/10 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full border-[1.5px] border-[#d4ff3f] flex items-center justify-center text-[#d4ff3f]">
            <Lock className="w-3.5 h-3.5" strokeWidth={2.25} />
          </div>
          <span className="font-mono text-sm tracking-[-0.02em] text-[#fcfaf7]">CLIENTVAULT</span>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#fcfaf7]/70 hover:text-[#fcfaf7] hover:bg-white/5 border border-[#fcfaf7]/10 rounded-[4px] transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-[#1c1c1f] border border-[#fcfaf7]/10 rounded-[4px] p-8 shadow-2xl">
          <div className="w-11 h-11 rounded-full border border-[#d4ff3f]/40 bg-[#d4ff3f]/10 text-[#d4ff3f] flex items-center justify-center mb-6">
            <Mail className="w-5 h-5" />
          </div>
          <h1 className="font-editorial italic font-semibold text-3xl text-[#fcfaf7] leading-tight">
            Verify your email address
          </h1>
          <p className="mt-3 text-sm text-[#fcfaf7]/60 leading-relaxed">
            To keep your archive private, ClientVault requires a verified email before opening your
            vault. We sent a confirmation link to{' '}
            <span className="font-medium text-[#fcfaf7]">{user.email}</span>.
          </p>

          {statusMessage && (
            <div className="mt-5 rounded-[4px] border border-[#d4ff3f]/25 bg-[#d4ff3f]/10 p-3.5 text-xs text-[#fcfaf7] flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#d4ff3f] mt-0.5 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="mt-5 rounded-[4px] border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-200">
              {errorMessage}
            </div>
          )}

          <div className="mt-7 space-y-3">
            <button
              type="button"
              onClick={handleCheckStatus}
              disabled={checking}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-[#000000] bg-[#d4ff3f] hover:bg-[#e1ff73] rounded-[4px] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {checking ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              I&apos;ve Verified My Email
            </button>

            <button
              type="button"
              onClick={handleResend}
              disabled={resending}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-[#fcfaf7] bg-transparent border border-[#fcfaf7]/15 hover:bg-white/5 rounded-[4px] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {resending && <Loader2 className="w-4 h-4 animate-spin" />}
              Resend Verification Email
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
