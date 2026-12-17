import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { Shield, Lock, Mail, User, Gamepad2, ArrowRight } from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import { ensureUserDocuments } from '../services/tournamentService';

export const AuthGate: React.FC = () => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [freeFireUid, setFreeFireUid] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const u = cred.user;
      await ensureUserDocuments({
        uid: u.uid,
        email: u.email || 'player@fftournament.pro',
        username: (u.displayName || 'FFPlayer').replace(/[^a-zA-Z0-9_ ]/g, '').slice(0, 24) || 'FFPlayer',
        freeFireUid: '10000000',
        photoUrl: u.photoURL || undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (mode === 'signup') {
      if (username.trim().length < 3) {
        setError('Username must be at least 3 characters.');
        return;
      }
      if (!/^[0-9]{6,16}$/.test(freeFireUid.trim())) {
        setError('Free Fire UID must be 6 to 16 digits.');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        const cred = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
        await ensureUserDocuments({
          uid: cred.user.uid,
          email: email.trim(),
          username: username.trim(),
          freeFireUid: freeFireUid.trim(),
        });
        await sendEmailVerification(cred.user);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setError(
          'Email/Password sign-in is disabled in Firebase Console. Use Google Sign-In below or enable Email/Password under Authentication → Sign-in method.'
        );
      } else {
        setError(err instanceof Error ? err.message : 'Authentication failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      setError('Enter your email address first to receive a password reset link.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setNotice('Password reset link sent to your email address.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reset email.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090B0E] text-[#F1F5F9] grid lg:grid-cols-2">
      {/* Left: Atmospheric Esports Visual Showcase */}
      <div className="relative hidden lg:flex flex-col justify-between p-12 overflow-hidden border-r border-[#1E2430]">
        <img
          src="/src/assets/images/hero_ff_arena_1797535494281.jpg"
          alt="FF Tournament Pro Esports Arena"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090B0E] via-[#090B0E]/65 to-[#090B0E]/40" />

        <div className="relative z-10 flex items-center gap-3">
          <img
            src="/src/assets/images/app_icon_ff_pro_1797535494680.jpg"
            alt="FF Tournament Pro Crest"
            referrerPolicy="no-referrer"
            className="w-11 h-11 rounded-xl object-cover border border-emerald-500/40"
          />
          <span className="font-display text-2xl font-bold tracking-wide text-white">
            FF Tournament Pro
          </span>
        </div>

        <div className="relative z-10 max-w-xl space-y-5">
          <p className="text-xs font-medium tracking-wide text-emerald-400">
            Pakistan Standard Time (PKT) · Android Flutter & Firebase
          </p>
          <h1 className="font-display text-5xl font-bold leading-tight text-white">
            Competitive Free Fire Tournaments Built for Precision Play
          </h1>
          <p className="text-base text-slate-300 leading-relaxed">
            Register Solo, Duo, or Squad rosters with verified Free Fire UIDs, track
            live PKT countdowns, unlock encrypted room credentials at release time,
            and manage Easypaisa, JazzCash, or SadaPay requests.
          </p>
          <div className="grid grid-cols-3 gap-6 pt-4 border-t border-white/10">
            <div>
              <p className="text-2xl font-bold tabular-nums text-amber-400">PKT</p>
              <p className="text-xs text-slate-400">Asia/Karachi Sync</p>
            </div>
            <div>
              <p className="text-2xl font-bold tabular-nums text-emerald-400">Zero-Trust</p>
              <p className="text-xs text-slate-400">Gated Room Access</p>
            </div>
            <div>
              <p className="text-2xl font-bold tabular-nums text-white">Android</p>
              <p className="text-xs text-slate-400">Release APK Kit</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right: Auth Card */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center gap-3 lg:hidden">
            <img
              src="/src/assets/images/app_icon_ff_pro_1797535494680.jpg"
              alt="FF Tournament Pro Crest"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-xl object-cover border border-emerald-500/40"
            />
            <div>
              <h1 className="font-display text-2xl font-bold text-white">
                FF Tournament Pro
              </h1>
              <p className="text-xs text-slate-400">
                Esports Tournament Portal & Android APK Kit
              </p>
            </div>
          </div>

          <div className="bg-[#11151C] border border-[#232A36] rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-3xl font-bold text-white">
                  {mode === 'login' ? 'Player Sign In' : 'Create Account'}
                </h2>
                <p className="text-sm text-slate-400 mt-1">
                  Access live tournaments, wallet, and room credentials.
                </p>
              </div>
              <Shield className="w-6 h-6 text-emerald-400 shrink-0" />
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 bg-[#090B0E] rounded-xl border border-[#232A36]">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`py-2.5 text-sm font-semibold rounded-lg transition-colors ${
                  mode === 'login'
                    ? 'bg-[#171C26] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                }}
                className={`py-2.5 text-sm font-semibold rounded-lg transition-colors ${
                  mode === 'signup'
                    ? 'bg-[#171C26] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Sign Up
              </button>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleLogin}
              className="w-full h-12 rounded-xl bg-white text-slate-950 font-semibold text-sm flex items-center justify-center gap-2.5 hover:bg-slate-100 transition-colors disabled:opacity-60"
            >
              <span>Continue with Google</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="relative flex items-center">
              <div className="flex-grow border-t border-[#232A36]" />
              <span className="px-3 text-xs text-slate-500">or email credentials</span>
              <div className="flex-grow border-t border-[#232A36]" />
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-4">
              {mode === 'signup' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Player Username
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="AlphaShadow"
                        className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#090B0E] border border-[#232A36] text-sm text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Free Fire UID
                    </label>
                    <div className="relative">
                      <Gamepad2 className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                      <input
                        type="text"
                        required
                        inputMode="numeric"
                        value={freeFireUid}
                        onChange={(e) => setFreeFireUid(e.target.value)}
                        placeholder="2048194812"
                        className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#090B0E] border border-[#232A36] text-sm font-mono tabular-nums text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="player@arena.gg"
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#090B0E] border border-[#232A36] text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-300">
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      className="text-xs text-emerald-400 hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#090B0E] border border-[#232A36] text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                  {error}
                </div>
              )}

              {notice && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
                  {notice}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400 transition-colors disabled:opacity-60"
              >
                {loading
                  ? 'Authenticating...'
                  : mode === 'login'
                  ? 'Sign In'
                  : 'Create Player Account'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
