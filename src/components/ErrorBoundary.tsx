import React from 'react';
import { signOut } from 'firebase/auth';
import { AlertCircle, LogOut, RefreshCw } from 'lucide-react';
import { auth } from '../firebase';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  signingOut: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '', signingOut: false };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    let friendly = 'Something unexpected happened while loading ClientVault.';
    if (error?.message) {
      try {
        const parsed = JSON.parse(error.message);
        if (parsed && typeof parsed.error === 'string') {
          if (parsed.error.toLowerCase().includes('permission')) {
            friendly =
              'Your session does not have permission to load this workspace. Try reloading or signing out and signing back in.';
          } else if (parsed.error.toLowerCase().includes('quota')) {
            friendly =
              'Daily database quota has been reached. Quota resets tomorrow, or you can upgrade your Firebase project plan.';
          } else {
            friendly = parsed.error;
          }
        } else {
          friendly = error.message;
        }
      } catch {
        friendly = error.message;
      }
    }
    return { hasError: true, message: friendly };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ClientVault ErrorBoundary caught:', error, info);
  }

  handleReload = () => {
    this.setState({ hasError: false, message: '', signingOut: false });
    window.location.reload();
  };

  handleSignOut = async () => {
    this.setState({ signingOut: true });
    try {
      await signOut(auth);
    } catch {
      // Ignore sign-out errors and reset boundary regardless
    } finally {
      this.setState({ hasError: false, message: '', signingOut: false });
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#111113] text-[#fcfaf7] flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-[#1c1c1f] border border-[#fcfaf7]/10 rounded-[4px] p-8 shadow-2xl">
            <div className="w-10 h-10 rounded-full border border-red-500/40 bg-red-500/10 text-red-400 flex items-center justify-center mb-5">
              <AlertCircle className="w-5 h-5" />
            </div>
            <h1 className="font-editorial italic font-semibold text-2xl text-[#fcfaf7] mb-2">
              Unable to load your workspace
            </h1>
            <p className="text-sm text-[#fcfaf7]/60 leading-relaxed mb-6">
              {this.state.message}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={this.handleReload}
                disabled={this.state.signingOut}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#000000] bg-[#d4ff3f] hover:bg-[#e1ff73] rounded-[4px] transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-4 h-4" />
                Reload ClientVault
              </button>
              <button
                type="button"
                onClick={() => void this.handleSignOut()}
                disabled={this.state.signingOut}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#fcfaf7] bg-transparent hover:bg-white/[0.06] border border-[#fcfaf7]/15 rounded-[4px] transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-4 h-4" />
                {this.state.signingOut ? 'Signing Out...' : 'Sign Out'}
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
