import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  LayoutGrid,
  Loader2,
  Lock,
  Shield,
} from 'lucide-react';
import { auth, firebaseProjectId, googleProvider } from '../firebase';
import { AccountType, VAULT_LIMITS } from '../types';

type AuthMode = 'signin' | 'signup' | 'reset';

interface AuthPageProps {
  onPendingProfile?: (
    info: {
      displayName: string;
      companyName: string;
      accountType: AccountType;
    } | null
  ) => void;
}

function getFriendlyAuthError(error: unknown): {
  title: string;
  detail: string;
  isProviderDisabled?: boolean;
} {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code: string }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        title: 'Invalid email or password',
        detail: 'Please check your credentials and try again, or reset your password below.',
      };
    case 'auth/email-already-in-use':
      return {
        title: 'Account already exists',
        detail: 'An account with this email is already registered. Try signing in instead.',
      };
    case 'auth/weak-password':
      return {
        title: 'Choose a stronger password',
        detail: 'Your password should be at least 6 characters long.',
      };
    case 'auth/invalid-email':
      return {
        title: 'Invalid email address',
        detail: 'Please enter a valid email address (for example, alex@studio.com).',
      };
    case 'auth/too-many-requests':
      return {
        title: 'Too many attempts',
        detail: 'Please wait a few moments before trying again.',
      };
    case 'auth/operation-not-allowed':
      return {
        title: 'Email & Password sign-in is not enabled yet',
        detail: `To enable Email & Password authentication in Firebase, open Firebase Console for project "${firebaseProjectId}", go to Authentication → Sign-in method, and enable "Email/Password". You can also use "Google Authentication" below right away.`,
        isProviderDisabled: true,
      };
    case 'auth/popup-closed-by-user':
      return {
        title: 'Sign-in cancelled',
        detail: 'The Google sign-in window was closed before finishing. Please try again.',
      };
    case 'auth/popup-blocked':
      return {
        title: 'Pop-up blocked by browser',
        detail: 'Please allow pop-ups for this site so you can sign in with Google.',
      };
    default:
      return {
        title: 'Unable to complete sign-in',
        detail:
          error instanceof Error
            ? error.message
            : 'Please check your connection and try again.',
      };
  }
}

export function AuthPage({ onPendingProfile }: AuthPageProps) {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('freelancer');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorBox, setErrorBox] = useState<{
    title: string;
    detail: string;
    isProviderDisabled?: boolean;
  } | null>(null);
  const [resetSent, setResetSent] = useState(false);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorBox(null);
    setResetSent(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBox(null);
    setResetSent(false);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorBox({
        title: 'Email required',
        detail: 'Please enter your email address to continue.',
      });
      return;
    }

    if (mode === 'reset') {
      setSubmitting(true);
      try {
        await sendPasswordResetEmail(auth, trimmedEmail);
        setResetSent(true);
      } catch (err) {
        setErrorBox(getFriendlyAuthError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (password.length < 6) {
      setErrorBox({
        title: 'Password too short',
        detail: 'Please enter a password with at least 6 characters.',
      });
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signin') {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
      } else {
        const emailPrefix = trimmedEmail.split('@')[0] || 'ClientVault User';
        const formattedFallback =
          emailPrefix.charAt(0).toUpperCase() + emailPrefix.slice(1);
        const cleanName = (displayName.trim() || formattedFallback).slice(
          0,
          VAULT_LIMITS.MAX_DISPLAY_NAME_LENGTH
        );
        const cleanCompany = companyName.trim().slice(0, VAULT_LIMITS.MAX_COMPANY_NAME_LENGTH);
        onPendingProfile?.({
          displayName: cleanName,
          companyName: cleanCompany,
          accountType,
        });
        const credential = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        await updateProfile(credential.user, { displayName: cleanName }).catch(() => {});
        // Send verification email in the background without blocking dashboard entry
        void sendEmailVerification(credential.user).catch(() => {});
      }
    } catch (err) {
      onPendingProfile?.(null);
      setErrorBox(getFriendlyAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorBox(null);
    setGoogleLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setErrorBox(getFriendlyAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#111113] text-[#fcfaf7] flex items-center justify-center p-0 sm:p-6 lg:p-10">
      <div className="w-full max-w-[1400px] min-h-screen sm:min-h-[780px] bg-[#1c1c1f] border-0 sm:border border-[#fcfaf7]/10 grid grid-cols-1 lg:grid-cols-[1fr_1.2fr] overflow-hidden shadow-[0_40px_100px_rgba(0,0,0,0.5)]">
        {/* LEFT COLUMN — Editorial Archive Info Pane */}
        <aside className="p-8 sm:p-12 lg:p-16 border-b lg:border-b-0 lg:border-r border-[#fcfaf7]/10 flex flex-col justify-between bg-[#1c1c1f]">
          <div>
            {/* Brand Lockup */}
            <div className="flex items-center gap-3 mb-12 lg:mb-20">
              <div className="w-8 h-8 rounded-full border-[1.5px] border-[#d4ff3f] flex items-center justify-center text-[#d4ff3f] shrink-0">
                <Lock className="w-3.5 h-3.5" strokeWidth={2.25} />
              </div>
              <span className="font-mono text-base tracking-[-0.02em] text-[#fcfaf7]">
                CLIENTVAULT
              </span>
            </div>

            <h1 className="font-editorial italic font-semibold text-4xl sm:text-5xl xl:text-[4rem] leading-[1.05] tracking-[-0.01em] text-[#fcfaf7] mb-7 [text-wrap:balance]">
              The private archive for your creative deliverables.
            </h1>

            <p className="text-base sm:text-[1.08rem] text-[#fcfaf7]/55 leading-[1.6] max-w-md mb-12 lg:mb-16">
              A private, organized portal where designers and clients exchange brand assets,
              contracts, and project files seamlessly.
            </p>
          </div>

          <div className="mt-auto">
            <div className="flex gap-5 pt-6 border-t border-[#fcfaf7]/10 mb-6">
              <div className="text-[#d4ff3f] shrink-0 mt-0.5">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#fcfaf7] mb-1.5">
                  Account Isolation
                </h2>
                <p className="text-[13.5px] text-[#fcfaf7]/55 leading-relaxed">
                  Identity verified on every request so only you can manage your files.
                </p>
              </div>
            </div>

            <div className="flex gap-5 pt-6 border-t border-[#fcfaf7]/10 mb-8">
              <div className="text-[#d4ff3f] shrink-0 mt-0.5">
                <LayoutGrid className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#fcfaf7] mb-1.5">
                  Instant Previews
                </h2>
                <p className="text-[13.5px] text-[#fcfaf7]/55 leading-relaxed">
                  Live search and one-click downloads for every project folder.
                </p>
              </div>
            </div>

            <p className="font-mono text-[10.5px] tracking-[0.08em] text-[#fcfaf7]/40 uppercase">
              CLIENTVAULT · PRIVATE PORTAL
            </p>
          </div>
        </aside>

        {/* RIGHT COLUMN — Auth Pane */}
        <main className="p-8 sm:p-12 lg:px-20 xl:px-24 lg:py-16 flex flex-col justify-center bg-gradient-to-br from-[#1c1c1f] to-[#111113]">
          <div className="w-full max-w-[460px] mx-auto">
            {mode !== 'reset' ? (
              <>
                <div className="mb-10">
                  <h2 className="text-3xl font-normal tracking-tight text-[#fcfaf7] mb-2">
                    {mode === 'signin' ? 'Welcome back' : 'Create your account'}
                  </h2>
                  <p className="text-sm text-[#fcfaf7]/55">
                    {mode === 'signin'
                      ? 'Sign in to access your project files.'
                      : 'Set up your private portal to securely upload and manage files.'}
                  </p>
                </div>

                {/* Underline Auth Toggle */}
                <div
                  className="flex gap-8 mb-9 border-b border-[#fcfaf7]/10"
                  role="tablist"
                  aria-label="Authentication mode"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'signin'}
                    onClick={() => switchMode('signin')}
                    className={`pb-4 text-[13px] font-semibold tracking-[0.04em] uppercase transition-colors relative cursor-pointer whitespace-nowrap ${
                      mode === 'signin'
                        ? 'text-[#fcfaf7]'
                        : 'text-[#fcfaf7]/45 hover:text-[#fcfaf7]/80'
                    }`}
                  >
                    SIGN IN
                    {mode === 'signin' && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-[-1px] left-0 w-full h-[1px] bg-[#d4ff3f]"
                      />
                    )}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'signup'}
                    onClick={() => switchMode('signup')}
                    className={`pb-4 text-[13px] font-semibold tracking-[0.04em] uppercase transition-colors relative cursor-pointer whitespace-nowrap ${
                      mode === 'signup'
                        ? 'text-[#fcfaf7]'
                        : 'text-[#fcfaf7]/45 hover:text-[#fcfaf7]/80'
                    }`}
                  >
                    CREATE ACCOUNT
                    {mode === 'signup' && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-[-1px] left-0 w-full h-[1px] bg-[#d4ff3f]"
                      />
                    )}
                  </button>
                </div>
              </>
            ) : (
              <div className="mb-9">
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.08em] text-[#fcfaf7]/60 hover:text-[#d4ff3f] mb-6 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to Sign In
                </button>
                <h2 className="text-3xl font-normal tracking-tight text-[#fcfaf7] mb-2">
                  Reset password
                </h2>
                <p className="text-sm text-[#fcfaf7]/55 leading-relaxed">
                  Enter the email address linked to your vault and we will send a reset link.
                </p>
              </div>
            )}

            {errorBox && (
              <div
                role="alert"
                className="mb-6 rounded-[4px] border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200"
              >
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-semibold text-red-100">{errorBox.title}</p>
                    <p className="mt-1 text-red-200/85 text-xs leading-relaxed">
                      {errorBox.detail}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {resetSent && (
              <div
                role="status"
                className="mb-6 rounded-[4px] border border-[#d4ff3f]/30 bg-[#d4ff3f]/10 p-4 text-sm text-[#fcfaf7]"
              >
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-4 h-4 text-[#d4ff3f] mt-0.5 shrink-0" />
                  <div>
                    <p className="font-semibold">Reset link sent</p>
                    <p className="mt-1 text-xs text-[#fcfaf7]/75 leading-relaxed">
                      Check your inbox at <span className="text-[#fcfaf7] font-medium">{email.trim()}</span>{' '}
                      for instructions to set a new password.
                    </p>
                  </div>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              {mode === 'signup' && (
                <>
                  <div>
                    <label
                      htmlFor="auth-name"
                      className="block font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#fcfaf7]/55 mb-2"
                    >
                      Full Name (Optional)
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      autoComplete="name"
                      maxLength={VAULT_LIMITS.MAX_DISPLAY_NAME_LENGTH}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Jordan Rivera"
                      className="w-full px-4 py-3.5 text-[15px] text-[#fcfaf7] bg-white/[0.03] border border-[#fcfaf7]/10 rounded-[4px] placeholder:text-[#fcfaf7]/30 focus:outline-none focus:border-[#d4ff3f] focus:bg-white/[0.05] transition-colors"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="auth-company"
                        className="block font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#fcfaf7]/55 mb-2"
                      >
                        Studio / Company
                      </label>
                      <input
                        id="auth-company"
                        type="text"
                        autoComplete="organization"
                        maxLength={VAULT_LIMITS.MAX_COMPANY_NAME_LENGTH}
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="Optional"
                        className="w-full px-4 py-3.5 text-[15px] text-[#fcfaf7] bg-white/[0.03] border border-[#fcfaf7]/10 rounded-[4px] placeholder:text-[#fcfaf7]/30 focus:outline-none focus:border-[#d4ff3f] focus:bg-white/[0.05] transition-colors"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="auth-account-type"
                        className="block font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#fcfaf7]/55 mb-2"
                      >
                        Role
                      </label>
                      <select
                        id="auth-account-type"
                        value={accountType}
                        onChange={(e) =>
                          setAccountType(e.target.value === 'client' ? 'client' : 'freelancer')
                        }
                        className="w-full px-4 py-3.5 text-[15px] text-[#fcfaf7] bg-[#18181b] border border-[#fcfaf7]/10 rounded-[4px] focus:outline-none focus:border-[#d4ff3f] transition-colors"
                      >
                        <option value="freelancer">Freelancer / Designer</option>
                        <option value="client">Client</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#fcfaf7]/55 mb-2"
                >
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@studio.com"
                  className="w-full px-4 py-3.5 text-[15px] text-[#fcfaf7] bg-white/[0.03] border border-[#fcfaf7]/10 rounded-[4px] placeholder:text-[#fcfaf7]/30 focus:outline-none focus:border-[#d4ff3f] focus:bg-white/[0.05] transition-colors"
                />
              </div>

              {mode !== 'reset' && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label
                      htmlFor="auth-password"
                      className="block font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#fcfaf7]/55"
                    >
                      Password
                    </label>
                    {mode === 'signin' && (
                      <button
                        type="button"
                        onClick={() => switchMode('reset')}
                        className="text-xs text-[#d4ff3f] hover:underline underline-offset-4 cursor-pointer"
                      >
                        Forgot?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'signup' ? 'Min. 6 characters' : '••••••••'}
                      className="w-full pl-4 pr-11 py-3.5 text-[15px] text-[#fcfaf7] bg-white/[0.03] border border-[#fcfaf7]/10 rounded-[4px] placeholder:text-[#fcfaf7]/30 focus:outline-none focus:border-[#d4ff3f] focus:bg-white/[0.05] transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-[#fcfaf7]/45 hover:text-[#fcfaf7] rounded cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || googleLoading}
                className="w-full mt-3 inline-flex items-center justify-center gap-2 px-5 py-4 text-[15px] font-semibold tracking-[0.03em] text-[#000000] bg-[#d4ff3f] hover:bg-[#e1ff73] active:scale-[0.985] rounded-[4px] disabled:opacity-60 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {mode === 'signin'
                  ? 'SIGN IN'
                  : mode === 'signup'
                    ? 'CREATE ACCOUNT'
                    : 'SEND RESET LINK'}
              </button>
            </form>

            {mode !== 'reset' && (
              <>
                <div className="flex items-center gap-5 my-8 text-[#fcfaf7]/30 font-mono text-[10px] tracking-[0.12em] uppercase">
                  <span className="flex-1 h-px bg-[#fcfaf7]/10" aria-hidden="true" />
                  <span>SECURE THIRD PARTY</span>
                  <span className="flex-1 h-px bg-[#fcfaf7]/10" aria-hidden="true" />
                </div>

                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={submitting || googleLoading}
                  className="w-full inline-flex items-center justify-center gap-3 px-4 py-3.5 text-sm font-normal text-[#fcfaf7] bg-transparent border border-[#fcfaf7]/15 hover:bg-[#fcfaf7]/10 hover:border-[#fcfaf7]/25 rounded-[4px] disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  {googleLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#fcfaf7]/70" />
                  ) : (
                    <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="currentColor"
                        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                      />
                      <path
                        fill="currentColor"
                        opacity="0.8"
                        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                      />
                      <path
                        fill="currentColor"
                        opacity="0.6"
                        d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
                      />
                      <path
                        fill="currentColor"
                        opacity="0.4"
                        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                      />
                    </svg>
                  )}
                  Google Authentication
                </button>
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
