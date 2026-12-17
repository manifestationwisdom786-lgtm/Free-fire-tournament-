import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, type User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  Timestamp,
  where,
} from 'firebase/firestore';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  KeyRound,
  Lock,
  Plus,
  Shield,
  Trophy,
  UserCheck,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  adminCreateTournament,
  adminPublishResult,
  adminReviewRegistration,
  adminReviewTransaction,
  adminSavePaymentAccounts,
  adminUpdateRoomCredentials,
  adminUpdateTournamentStatus,
} from '../services/tournamentService';
import type {
  PaymentAccounts,
  Registration,
  Tournament,
  TournamentMode,
  TournamentStatus,
  TransactionRequest,
} from '../types/tournament';
import {
  formatPktDateTime,
  formatPktInputDefault,
  parsePktDateTimeInput,
  toDate,
} from '../utils/pktTime';

interface Props {
  onBackToPlayerApp: () => void;
}

export const AdminPanel: React.FC<Props> = ({ onBackToPlayerApp }) => {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [statusMode, setStatusMode] = useState<'loading' | 'unclaimed' | 'ready'>(
    'loading'
  );
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Firebase Auth state for Firestore Admin RBAC
  const [fbUser, setFbUser] = useState<User | null>(auth.currentUser);
  const [activeTab, setActiveTab] = useState<
    'tournaments' | 'registrations' | 'wallet' | 'results'
  >('tournaments');

  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [pendingRegs, setPendingRegs] = useState<Registration[]>([]);
  const [pendingTxs, setPendingTxs] = useState<TransactionRequest[]>([]);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [busy, setBusy] = useState(false);
  const [proofLightbox, setProofLightbox] = useState<TransactionRequest | null>(
    null
  );

  // Create tournament form (exact PKT date/time pickers)
  const [title, setTitle] = useState('');
  const [mode, setMode] = useState<TournamentMode>('squad');
  const [mapName, setMapName] = useState('Bermuda');
  const [entryFee, setEntryFee] = useState('200');
  const [prizePool, setPrizePool] = useState('5000');
  const [totalSlots, setTotalSlots] = useState('48');
  const [matchAtInput, setMatchAtInput] = useState(() =>
    formatPktInputDefault(120)
  );
  const [regCloseInput, setRegCloseInput] = useState(() =>
    formatPktInputDefault(90)
  );
  const [roomReleaseInput, setRoomReleaseInput] = useState(() =>
    formatPktInputDefault(105)
  );
  const [roomId, setRoomId] = useState('');
  const [roomPassword, setRoomPassword] = useState('');

  // Room editor
  const [editingRoomTid, setEditingRoomTid] = useState<string | null>(null);
  const [editRoomId, setEditRoomId] = useState('');
  const [editRoomPw, setEditRoomPw] = useState('');

  // Payment receiving accounts form
  const [easypaisaNumber, setEasypaisaNumber] = useState('');
  const [easypaisaTitle, setEasypaisaTitle] = useState('');
  const [jazzcashNumber, setJazzcashNumber] = useState('');
  const [jazzcashTitle, setJazzcashTitle] = useState('');
  const [sadapayNumber, setSadapayNumber] = useState('');
  const [sadapayTitle, setSadapayTitle] = useState('');
  const [accountsSaved, setAccountsSaved] = useState(false);

  // Result publisher form
  const [resTournamentId, setResTournamentId] = useState('');
  const [resUserId, setResUserId] = useState('');
  const [resUsername, setResUsername] = useState('');
  const [resTeamName, setResTeamName] = useState('');
  const [resPlacement, setResPlacement] = useState('1');
  const [resKills, setResKills] = useState('10');
  const [resPoints, setResPoints] = useState('22');
  const [resPrize, setResPrize] = useState('2500');

  useEffect(() => {
    fetch('/api/admin/status')
      .then((res) => res.json())
      .then((data: { configured?: boolean }) => {
        setStatusMode(data.configured ? 'ready' : 'unclaimed');
      })
      .catch(() => setStatusMode('ready'));
  }, []);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => setFbUser(u));
  }, []);

  const isFirebaseAdmin = Boolean(
    fbUser && fbUser.email === ADMIN_EMAIL && fbUser.emailVerified
  );

  // Real-time Firestore listeners when Admin is authenticated
  useEffect(() => {
    if (!adminToken || !isFirebaseAdmin) return;
    const epochThreshold = Timestamp.fromMillis(1577836800000);

    const unsubTours = onSnapshot(
      query(
        collection(db, 'tournaments'),
        where('matchAt', '>', epochThreshold),
        orderBy('matchAt'),
        limit(50)
      ),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Tournament);
        setTournaments(list);
        if (!resTournamentId && list.length > 0) {
          setResTournamentId(list[0].tournamentId);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'tournaments')
    );

    const unsubRegs = onSnapshot(
      query(
        collection(db, 'registrations'),
        where('status', '==', 'pending'),
        limit(50)
      ),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Registration);
        list.sort(
          (a, b) => toDate(b.createdAt).getTime() - toDate(a.createdAt).getTime()
        );
        setPendingRegs(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'registrations')
    );

    const unsubTxs = onSnapshot(
      query(
        collection(db, 'transactionRequests'),
        where('status', '==', 'pending'),
        limit(50)
      ),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as TransactionRequest);
        list.sort(
          (a, b) => toDate(b.createdAt).getTime() - toDate(a.createdAt).getTime()
        );
        setPendingTxs(list);
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, 'transactionRequests')
    );

    const unsubAccounts = onSnapshot(
      doc(db, 'appSettings', 'paymentAccounts'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as PaymentAccounts;
          setEasypaisaNumber(data.easypaisaNumber || '');
          setEasypaisaTitle(data.easypaisaTitle || '');
          setJazzcashNumber(data.jazzcashNumber || '');
          setJazzcashTitle(data.jazzcashTitle || '');
          setSadapayNumber(data.sadapayNumber || '');
          setSadapayTitle(data.sadapayTitle || '');
          setAccountsSaved(
            Boolean(
              data.easypaisaNumber || data.jazzcashNumber || data.sadapayNumber
            )
          );
        }
      },
      (err) =>
        handleFirestoreError(err, OperationType.GET, 'appSettings/paymentAccounts')
    );

    return () => {
      unsubTours();
      unsubRegs();
      unsubTxs();
      unsubAccounts();
    };
  }, [adminToken, isFirebaseAdmin, resTournamentId]);

  const tournamentById = useMemo(() => {
    const map = new Map<string, Tournament>();
    tournaments.forEach((t) => map.set(t.tournamentId, t));
    return map;
  }, [tournaments]);

  const handlePasscodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (statusMode === 'unclaimed' && password !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthBusy(true);
    try {
      const endpoint =
        statusMode === 'unclaimed' ? '/api/admin/claim' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Authentication failed.');
        return;
      }
      setAdminToken(data.token);
      setStatusMode('ready');
      setPassword('');
      setConfirmPassword('');
    } catch {
      setAuthError('Unable to verify password with server.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleAdminAuth = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    }
  };

  const handleTxDecision = async (
    tx: TransactionRequest,
    decision: 'approved' | 'rejected'
  ) => {
    setBusy(true);
    setNotice(null);
    try {
      await adminReviewTransaction({
        requestId: tx.requestId,
        userId: tx.userId,
        type: tx.type,
        method: tx.method,
        amount: tx.amount,
        decision,
      });
      setProofLightbox(null);
      setNotice({
        type: 'ok',
        text: `${tx.type.toUpperCase()} of PKR ${tx.amount.toLocaleString()} (${tx.method.toUpperCase()}) ${decision}.`,
      });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to review transaction.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRegDecision = async (
    reg: Registration,
    decision: 'approved' | 'rejected'
  ) => {
    setBusy(true);
    setNotice(null);
    try {
      await adminReviewRegistration({
        registration: reg,
        decision,
      });
      setNotice({
        type: 'ok',
        text:
          decision === 'approved'
            ? `Approved ${reg.playerUsername} (PKR ${reg.entryFeePaid.toLocaleString()} deducted from wallet).`
            : `Rejected registration for ${reg.playerUsername}.`,
      });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to review registration.',
      });
    } finally {
      setBusy(false);
    }
  };

  if (!adminToken) {
    return (
      <div className="min-h-screen bg-[#090B0E] text-[#F1F5F9] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-[#11151C] border border-[#232A36] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center">
                <Shield className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <h1 className="font-display text-2xl font-bold text-white">
                  FF Tournament Pro Admin
                </h1>
                <p className="text-xs text-slate-400">
                  {statusMode === 'unclaimed'
                    ? 'First-Run Admin Password Setup'
                    : 'Protected Operations Console'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onBackToPlayerApp}
              className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Arena
            </button>
          </div>

          {statusMode === 'loading' ? (
            <div className="py-10 flex justify-center">
              <div className="w-7 h-7 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
            </div>
          ) : (
            <form onSubmit={handlePasscodeSubmit} className="space-y-4">
              {statusMode === 'unclaimed' && (
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 leading-relaxed">
                  Set your admin panel password now to lock this console (or
                  configure <code className="font-mono">ADMIN_PANEL_PASSWORD</code>{' '}
                  in Settings → Secrets).
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Admin Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter admin password"
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#090B0E] border border-[#232A36] text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {statusMode === 'unclaimed' && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Confirm Admin Password
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter admin password"
                      className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#090B0E] border border-[#232A36] text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              )}

              {authError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full h-12 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400 transition-colors disabled:opacity-60"
              >
                {authBusy
                  ? 'Verifying...'
                  : statusMode === 'unclaimed'
                  ? 'Claim & Unlock Admin Panel'
                  : 'Unlock Admin Panel'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#090B0E] text-[#F1F5F9]">
      <header className="sticky top-0 z-30 bg-[#090B0E]/90 backdrop-blur-md border-b border-[#1E2430] px-6 lg:px-10 h-16 flex items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <Shield className="w-5 h-5 text-emerald-400" />
          <span className="font-display text-2xl font-bold text-white whitespace-nowrap">
            FF Tournament Pro — Admin
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToPlayerApp}
            className="h-9 px-3.5 rounded-lg bg-[#11151C] border border-[#232A36] text-xs font-semibold text-slate-200 hover:text-white flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Player App
          </button>
          <button
            type="button"
            onClick={() => setAdminToken(null)}
            className="h-9 px-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs font-semibold text-red-300"
          >
            Lock Admin
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-8 space-y-6">
        {!isFirebaseAdmin ? (
          <div className="bg-[#11151C] border border-amber-500/40 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-bold text-white">
                Verify Admin Google Account for Live Operations
              </h2>
              <p className="text-xs text-slate-300">
                Sign in with <strong className="text-white">{ADMIN_EMAIL}</strong>{' '}
                so Firestore security rules authorize tournament creation, payment
                approvals, and live room credential delivery.
              </p>
              {fbUser && fbUser.email !== ADMIN_EMAIL && (
                <p className="text-xs text-red-400">
                  Currently signed in as {fbUser.email}. Please switch to{' '}
                  {ADMIN_EMAIL}.
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={handleGoogleAdminAuth}
              className="h-11 px-5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm shrink-0"
            >
              Sign In as Admin ({ADMIN_EMAIL})
            </button>
          </div>
        ) : (
          <>
            {/* KPI Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[#11151C] border border-[#232A36] rounded-2xl p-5">
                <p className="text-xs text-slate-400">Live Tournaments</p>
                <p className="font-display text-3xl font-bold tabular-nums text-white mt-1">
                  {tournaments.length}
                </p>
              </div>
              <div className="bg-[#11151C] border border-[#232A36] rounded-2xl p-5">
                <p className="text-xs text-slate-400">Pending Registrations</p>
                <p className="font-display text-3xl font-bold tabular-nums text-emerald-400 mt-1">
                  {pendingRegs.length}
                </p>
              </div>
              <div className="bg-[#11151C] border border-[#232A36] rounded-2xl p-5">
                <p className="text-xs text-slate-400">Pending Payment Proofs</p>
                <p className="font-display text-3xl font-bold tabular-nums text-amber-400 mt-1">
                  {pendingTxs.length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('wallet')}
                className="text-left bg-[#11151C] border border-[#232A36] hover:border-emerald-500/40 rounded-2xl p-5 transition-colors"
              >
                <p className="text-xs text-slate-400">Receiving Accounts</p>
                <p
                  className={`font-display text-2xl font-bold mt-1 ${
                    accountsSaved ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {accountsSaved ? 'Active' : 'Configure Numbers'}
                </p>
              </button>
            </div>

            {notice && (
              <div
                className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
                  notice.type === 'err'
                    ? 'bg-red-500/10 border-red-500/30 text-red-300'
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                }`}
              >
                <span>{notice.text}</span>
                <button
                  type="button"
                  onClick={() => setNotice(null)}
                  className="text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Admin Navigation Tabs */}
            <div className="inline-grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-[#11151C] border border-[#232A36] rounded-xl">
              {(
                [
                  ['tournaments', 'Tournaments & Rooms', Trophy],
                  ['registrations', `Registrations (${pendingRegs.length})`, UserCheck],
                  ['wallet', `Wallet & Proofs (${pendingTxs.length})`, Wallet],
                  ['results', 'Publish Results', CheckCircle2],
                ] as const
              ).map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTab(key)}
                  className={`px-4 py-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
                    activeTab === key
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {/* TAB 1: TOURNAMENTS & ROOM CREDENTIALS */}
            {activeTab === 'tournaments' && (
              <div className="grid lg:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setNotice(null);

                    const matchDate = parsePktDateTimeInput(matchAtInput);
                    const regCloseDate = parsePktDateTimeInput(regCloseInput);
                    const roomRelDate = parsePktDateTimeInput(roomReleaseInput);

                    if (
                      Number.isNaN(matchDate.getTime()) ||
                      Number.isNaN(regCloseDate.getTime()) ||
                      Number.isNaN(roomRelDate.getTime())
                    ) {
                      setNotice({
                        type: 'err',
                        text: 'Please select valid PKT dates and times.',
                      });
                      return;
                    }
                    if (regCloseDate.getTime() > matchDate.getTime()) {
                      setNotice({
                        type: 'err',
                        text: 'Registration closing time must be before match start time.',
                      });
                      return;
                    }
                    if (roomRelDate.getTime() > matchDate.getTime()) {
                      setNotice({
                        type: 'err',
                        text: 'Room release time must be on or before match start time.',
                      });
                      return;
                    }
                    if ((roomId.trim() && !roomPassword.trim()) || (!roomId.trim() && roomPassword.trim())) {
                      setNotice({
                        type: 'err',
                        text: 'Enter both Room ID and Password, or leave both empty to publish at match time.',
                      });
                      return;
                    }

                    setBusy(true);
                    try {
                      await adminCreateTournament({
                        title,
                        mode,
                        mapName,
                        entryFee: Number(entryFee) || 0,
                        prizePool: Number(prizePool) || 0,
                        totalSlots: Number(totalSlots) || 48,
                        matchAtDate: matchDate,
                        registrationCloseAtDate: regCloseDate,
                        roomReleaseAtDate: roomRelDate,
                        roomId: roomId.trim() || undefined,
                        roomPassword: roomPassword.trim() || undefined,
                      });
                      setTitle('');
                      setRoomId('');
                      setRoomPassword('');
                      setNotice({
                        type: 'ok',
                        text: 'Tournament published live for players with your PKT schedule.',
                      });
                    } catch (err) {
                      setNotice({
                        type: 'err',
                        text:
                          err instanceof Error ? err.message : 'Creation failed.',
                      });
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="lg:col-span-5 bg-[#11151C] border border-[#232A36] rounded-2xl p-6 space-y-4"
                >
                  <h3 className="font-display text-2xl font-bold text-white flex items-center gap-2">
                    <Plus className="w-5 h-5 text-emerald-400" />
                    Create Live Tournament
                  </h3>

                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      Tournament Title
                    </label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Nightly Bermuda Squad Clash"
                      className="w-full h-10 px-3 rounded-xl bg-[#090B0E] border border-[#232A36] text-xs text-white"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">
                        Mode
                      </label>
                      <select
                        value={mode}
                        onChange={(e) => setMode(e.target.value as TournamentMode)}
                        className="w-full h-10 px-3 rounded-xl bg-[#090B0E] border border-[#232A36] text-xs text-white"
                      >
                        <option value="solo">Solo</option>
                        <option value="duo">Duo</option>
                        <option value="squad">Squad</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">
                        Map
                      </label>
                      <input
                        type="text"
                        required
                        value={mapName}
                        onChange={(e) => setMapName(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl bg-[#090B0E] border border-[#232A36] text-xs text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">
                        Entry (PKR)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={entryFee}
                        onChange={(e) => setEntryFee(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl bg-[#090B0E] border border-[#232A36] text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">
                        Prize (PKR)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={prizePool}
                        onChange={(e) => setPrizePool(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl bg-[#090B0E] border border-[#232A36] text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">
                        Slots
                      </label>
                      <input
                        type="number"
                        min={2}
                        max={200}
                        value={totalSlots}
                        onChange={(e) => setTotalSlots(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl bg-[#090B0E] border border-[#232A36] text-xs text-white"
                      />
                    </div>
                  </div>

                  <div className="space-y-3 pt-1">
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">
                        Match Date &amp; Time (PKT · Asia/Karachi)
                      </label>
                      <input
                        type="datetime-local"
                        required
                        value={matchAtInput}
                        onChange={(e) => setMatchAtInput(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl bg-[#090B0E] border border-[#232A36] text-xs font-mono text-white"
                      />
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-slate-300 mb-1">
                          Reg Closing Time (PKT)
                        </label>
                        <input
                          type="datetime-local"
                          required
                          value={regCloseInput}
                          onChange={(e) => setRegCloseInput(e.target.value)}
                          className="w-full h-10 px-3 rounded-xl bg-[#090B0E] border border-[#232A36] text-xs font-mono text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-300 mb-1">
                          Room Release Time (PKT)
                        </label>
                        <input
                          type="datetime-local"
                          required
                          value={roomReleaseInput}
                          onChange={(e) => setRoomReleaseInput(e.target.value)}
                          className="w-full h-10 px-3 rounded-xl bg-[#090B0E] border border-[#232A36] text-xs font-mono text-white"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">
                        Room ID (Optional now)
                      </label>
                      <input
                        type="text"
                        value={roomId}
                        onChange={(e) => setRoomId(e.target.value)}
                        placeholder="Add now or at match time"
                        className="w-full h-10 px-3 rounded-xl bg-[#090B0E] border border-[#232A36] text-xs font-mono text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">
                        Room Password (Optional)
                      </label>
                      <input
                        type="text"
                        value={roomPassword}
                        onChange={(e) => setRoomPassword(e.target.value)}
                        placeholder="Add now or at match time"
                        className="w-full h-10 px-3 rounded-xl bg-[#090B0E] border border-[#232A36] text-xs font-mono text-white"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full h-11 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400 transition-colors disabled:opacity-60"
                  >
                    {busy ? 'Publishing...' : 'Publish Tournament'}
                  </button>
                </form>

                <div className="lg:col-span-7 bg-[#11151C] border border-[#232A36] rounded-2xl p-6 space-y-4">
                  <h3 className="font-display text-2xl font-bold text-white">
                    Scheduled &amp; Live Tournaments
                  </h3>
                  {tournaments.length === 0 ? (
                    <p className="text-sm text-slate-400 py-8 text-center">
                      No tournaments created yet. Publish your first real match on
                      the left to make it visible to players.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {tournaments.map((t) => (
                        <div
                          key={t.tournamentId}
                          className="p-4 rounded-xl bg-[#090B0E] border border-[#232A36] space-y-3"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                            <div className="space-y-1">
                              <p className="text-sm font-bold text-white">
                                {t.title}
                              </p>
                              <p className="text-xs text-slate-400">
                                {t.mode.toUpperCase()} · {t.mapName} · Entry PKR{' '}
                                {t.entryFee.toLocaleString()} · Prize PKR{' '}
                                {t.prizePool.toLocaleString()} · Slots{' '}
                                {t.availableSlots}/{t.totalSlots}
                              </p>
                              <p className="text-[11px] text-emerald-400 font-mono">
                                Match: {formatPktDateTime(t.matchAt)} · Release:{' '}
                                {formatPktDateTime(t.roomReleaseAt)}
                              </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <select
                                value={t.status}
                                onChange={async (e) => {
                                  await adminUpdateTournamentStatus(
                                    t.tournamentId,
                                    e.target.value as TournamentStatus
                                  );
                                  setNotice({
                                    type: 'ok',
                                    text: `Updated status for ${t.title}.`,
                                  });
                                }}
                                className="h-9 px-2.5 rounded-lg bg-[#171C26] border border-[#2A3342] text-xs text-white"
                              >
                                <option value="upcoming">upcoming</option>
                                <option value="live">live</option>
                                <option value="completed">completed</option>
                                <option value="cancelled">cancelled</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingRoomTid(
                                    editingRoomTid === t.tournamentId
                                      ? null
                                      : t.tournamentId
                                  );
                                }}
                                className="h-9 px-3 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-xs font-semibold text-emerald-400"
                              >
                                Send Room ID
                              </button>
                            </div>
                          </div>

                          {editingRoomTid === t.tournamentId && (
                            <div className="pt-3 border-t border-[#1D2330] space-y-2">
                              <p className="text-[11px] text-slate-400">
                                Saving Room ID &amp; Password unlocks it live and
                                notifies all approved paid players for this match.
                              </p>
                              <div className="flex flex-wrap gap-2">
                                <input
                                  type="text"
                                  value={editRoomId}
                                  onChange={(e) => setEditRoomId(e.target.value)}
                                  placeholder="Room ID"
                                  className="flex-1 min-w-[140px] h-9 px-3 rounded-lg bg-[#11151C] border border-[#232A36] text-xs font-mono text-white"
                                />
                                <input
                                  type="text"
                                  value={editRoomPw}
                                  onChange={(e) => setEditRoomPw(e.target.value)}
                                  placeholder="Room Password"
                                  className="flex-1 min-w-[140px] h-9 px-3 rounded-lg bg-[#11151C] border border-[#232A36] text-xs font-mono text-white"
                                />
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={async () => {
                                    if (!editRoomId.trim() || !editRoomPw.trim()) {
                                      setNotice({
                                        type: 'err',
                                        text: 'Enter both Room ID and Room Password.',
                                      });
                                      return;
                                    }
                                    setBusy(true);
                                    try {
                                      const notified =
                                        await adminUpdateRoomCredentials({
                                          tournamentId: t.tournamentId,
                                          tournamentTitle: t.title,
                                          roomId: editRoomId,
                                          roomPassword: editRoomPw,
                                        });
                                      setEditingRoomTid(null);
                                      setEditRoomId('');
                                      setEditRoomPw('');
                                      setNotice({
                                        type: 'ok',
                                        text: `Room ID & Password saved for ${t.title}. Sent live notification to ${notified} approved player(s).`,
                                      });
                                    } catch (err) {
                                      setNotice({
                                        type: 'err',
                                        text:
                                          err instanceof Error
                                            ? err.message
                                            : 'Failed to update room credentials.',
                                      });
                                    } finally {
                                      setBusy(false);
                                    }
                                  }}
                                  className="h-9 px-4 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs disabled:opacity-60"
                                >
                                  Save &amp; Send Room
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: REGISTRATIONS */}
            {activeTab === 'registrations' && (
              <div className="bg-[#11151C] border border-[#232A36] rounded-2xl p-6 space-y-4">
                <div>
                  <h3 className="font-display text-2xl font-bold text-white">
                    Pending Player Registrations
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Approving deducts the tournament entry fee from the player&apos;s
                    verified wallet balance and unlocks Room ID access at PKT
                    release time.
                  </p>
                </div>
                {pendingRegs.length === 0 ? (
                  <p className="text-sm text-slate-400 py-6">
                    No pending tournament registrations right now.
                  </p>
                ) : (
                  <div className="divide-y divide-[#1D2330]">
                    {pendingRegs.map((reg) => {
                      const tour = tournamentById.get(reg.tournamentId);
                      return (
                        <div
                          key={reg.registrationId}
                          className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <p className="text-sm font-bold text-white">
                              {reg.playerUsername} · FF UID: {reg.freeFireUid}
                            </p>
                            <p className="text-xs text-slate-400">
                              Match: {tour?.title || reg.tournamentId} ·{' '}
                              {reg.mode.toUpperCase()}
                              {reg.teamName ? ` · Team: ${reg.teamName}` : ''} ·
                              Entry Fee:{' '}
                              <span className="text-amber-400 font-semibold">
                                PKR {reg.entryFeePaid.toLocaleString()}
                              </span>
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Requested: {formatPktDateTime(reg.createdAt)}
                            </p>
                          </div>
                          <div className="flex gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleRegDecision(reg, 'approved')}
                              className="h-9 px-4 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleRegDecision(reg, 'rejected')}
                              className="h-9 px-4 rounded-lg bg-red-500/15 border border-red-500/30 text-red-300 font-semibold text-xs flex items-center gap-1.5 disabled:opacity-50"
                            >
                              <XCircle className="w-4 h-4" />
                              Reject
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: WALLET REQUESTS, SCREENSHOTS & RECEIVING ACCOUNTS */}
            {activeTab === 'wallet' && (
              <div className="space-y-6">
                {/* Pending Deposit / Withdrawal Queue with Inline Screenshot Thumbnails */}
                <div className="bg-[#11151C] border border-[#232A36] rounded-2xl p-6 space-y-4">
                  <h3 className="font-display text-2xl font-bold text-white">
                    Pending Payment Proofs &amp; Withdrawals
                  </h3>
                  {pendingTxs.length === 0 ? (
                    <p className="text-sm text-slate-400 py-4">
                      No pending deposit or withdrawal requests right now.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#1D2330]">
                      {pendingTxs.map((tx) => (
                        <div
                          key={tx.requestId}
                          className="py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                            {tx.proofUrl ? (
                              <button
                                type="button"
                                onClick={() => setProofLightbox(tx)}
                                className="group relative w-32 h-24 rounded-xl overflow-hidden border border-[#2A3342] bg-[#090B0E] shrink-0"
                                title="Click to inspect payment proof screenshot"
                              >
                                <img
                                  src={tx.proofUrl}
                                  alt={`Payment proof ${tx.referenceNumber}`}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                                <span className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1 text-[11px] font-semibold text-white">
                                  <Eye className="w-3.5 h-3.5" />
                                  Zoom
                                </span>
                              </button>
                            ) : (
                              <div className="w-32 h-24 rounded-xl border border-[#232A36] bg-[#090B0E] flex items-center justify-center text-[11px] text-slate-500 shrink-0">
                                No Screenshot
                              </div>
                            )}

                            <div className="space-y-1">
                              <p className="text-sm font-bold text-white">
                                {tx.type.toUpperCase()} ·{' '}
                                <span className="text-amber-400">
                                  PKR {tx.amount.toLocaleString()}
                                </span>{' '}
                                · {tx.method.toUpperCase()}
                              </p>
                              <p className="text-xs text-slate-300">
                                {tx.accountTitle} ({tx.accountNumber})
                              </p>
                              <p className="text-xs text-slate-400">
                                TID / Ref:{' '}
                                <span className="font-mono text-emerald-400">
                                  {tx.referenceNumber}
                                </span>{' '}
                                · {formatPktDateTime(tx.createdAt)}
                              </p>
                              {tx.proofUrl && (
                                <button
                                  type="button"
                                  onClick={() => setProofLightbox(tx)}
                                  className="text-xs text-emerald-400 font-semibold hover:underline flex items-center gap-1 pt-0.5"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  Inspect Full Screenshot
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="flex gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleTxDecision(tx, 'approved')}
                              className="h-10 px-4 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleTxDecision(tx, 'rejected')}
                              className="h-10 px-4 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 font-semibold text-xs flex items-center gap-1.5 disabled:opacity-50"
                            >
                              <XCircle className="w-4 h-4" />
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Admin Receiving Payment Accounts */}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setBusy(true);
                    setNotice(null);
                    try {
                      await adminSavePaymentAccounts({
                        easypaisaNumber,
                        easypaisaTitle,
                        jazzcashNumber,
                        jazzcashTitle,
                        sadapayNumber,
                        sadapayTitle,
                      });
                      setAccountsSaved(true);
                      setNotice({
                        type: 'ok',
                        text: 'Receiving Easypaisa / JazzCash / SadaPay accounts updated live for players.',
                      });
                    } catch (err) {
                      setNotice({
                        type: 'err',
                        text:
                          err instanceof Error
                            ? err.message
                            : 'Failed to save receiving accounts.',
                      });
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="bg-[#11151C] border border-[#232A36] rounded-2xl p-6 space-y-4"
                >
                  <div>
                    <h3 className="font-display text-2xl font-bold text-white">
                      Receiving Wallet Accounts (Shown to Players on Deposit)
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Enter your real Easypaisa, JazzCash, and SadaPay numbers so
                      players send entry fees directly to you and upload their
                      screenshot.
                    </p>
                  </div>

                  <div className="grid md:grid-cols-3 gap-4">
                    <div className="p-4 rounded-xl bg-[#090B0E] border border-[#232A36] space-y-2.5">
                      <p className="text-xs font-bold text-emerald-400 uppercase">
                        Easypaisa
                      </p>
                      <input
                        type="text"
                        value={easypaisaNumber}
                        onChange={(e) => setEasypaisaNumber(e.target.value)}
                        placeholder="03XX-XXXXXXX"
                        className="w-full h-10 px-3 rounded-lg bg-[#11151C] border border-[#232A36] text-xs font-mono text-white"
                      />
                      <input
                        type="text"
                        value={easypaisaTitle}
                        onChange={(e) => setEasypaisaTitle(e.target.value)}
                        placeholder="Account Title"
                        className="w-full h-10 px-3 rounded-lg bg-[#11151C] border border-[#232A36] text-xs text-white"
                      />
                    </div>

                    <div className="p-4 rounded-xl bg-[#090B0E] border border-[#232A36] space-y-2.5">
                      <p className="text-xs font-bold text-amber-400 uppercase">
                        JazzCash
                      </p>
                      <input
                        type="text"
                        value={jazzcashNumber}
                        onChange={(e) => setJazzcashNumber(e.target.value)}
                        placeholder="03XX-XXXXXXX"
                        className="w-full h-10 px-3 rounded-lg bg-[#11151C] border border-[#232A36] text-xs font-mono text-white"
                      />
                      <input
                        type="text"
                        value={jazzcashTitle}
                        onChange={(e) => setJazzcashTitle(e.target.value)}
                        placeholder="Account Title"
                        className="w-full h-10 px-3 rounded-lg bg-[#11151C] border border-[#232A36] text-xs text-white"
                      />
                    </div>

                    <div className="p-4 rounded-xl bg-[#090B0E] border border-[#232A36] space-y-2.5">
                      <p className="text-xs font-bold text-sky-400 uppercase">
                        SadaPay
                      </p>
                      <input
                        type="text"
                        value={sadapayNumber}
                        onChange={(e) => setSadapayNumber(e.target.value)}
                        placeholder="03XX-XXXXXXX or IBAN"
                        className="w-full h-10 px-3 rounded-lg bg-[#11151C] border border-[#232A36] text-xs font-mono text-white"
                      />
                      <input
                        type="text"
                        value={sadapayTitle}
                        onChange={(e) => setSadapayTitle(e.target.value)}
                        placeholder="Account Title"
                        className="w-full h-10 px-3 rounded-lg bg-[#11151C] border border-[#232A36] text-xs text-white"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="h-11 px-6 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400 transition-colors disabled:opacity-60"
                  >
                    Save Receiving Accounts
                  </button>
                </form>
              </div>
            )}

            {/* TAB 4: PUBLISH RESULTS */}
            {activeTab === 'results' && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const tour = tournaments.find(
                    (t) => t.tournamentId === resTournamentId
                  );
                  if (!tour) return;
                  setBusy(true);
                  setNotice(null);
                  try {
                    await adminPublishResult({
                      tournamentId: tour.tournamentId,
                      tournamentTitle: tour.title,
                      userId: resUserId.trim(),
                      playerUsername: resUsername,
                      teamName: resTeamName,
                      placement: Number(resPlacement) || 1,
                      kills: Number(resKills) || 0,
                      points: Number(resPoints) || 0,
                      prizeWon: Number(resPrize) || 0,
                    });
                    setNotice({
                      type: 'ok',
                      text: 'Match result published and notification sent.',
                    });
                  } catch (err) {
                    setNotice({
                      type: 'err',
                      text:
                        err instanceof Error
                          ? err.message
                          : 'Failed to publish result.',
                    });
                  } finally {
                    setBusy(false);
                  }
                }}
                className="max-w-xl bg-[#11151C] border border-[#232A36] rounded-2xl p-6 space-y-4"
              >
                <h3 className="font-display text-2xl font-bold text-white">
                  Publish Official Match Result
                </h3>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    Tournament
                  </label>
                  <select
                    value={resTournamentId}
                    onChange={(e) => setResTournamentId(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#090B0E] border border-[#232A36] text-xs text-white"
                  >
                    {tournaments.map((t) => (
                      <option key={t.tournamentId} value={t.tournamentId}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      Player Firebase UID
                    </label>
                    <input
                      type="text"
                      required
                      value={resUserId}
                      onChange={(e) => setResUserId(e.target.value)}
                      placeholder={fbUser?.uid || 'UID'}
                      className="w-full h-10 px-3 rounded-xl bg-[#090B0E] border border-[#232A36] text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      Player Username
                    </label>
                    <input
                      type="text"
                      required
                      value={resUsername}
                      onChange={(e) => setResUsername(e.target.value)}
                      placeholder="Player username"
                      className="w-full h-10 px-3 rounded-xl bg-[#090B0E] border border-[#232A36] text-xs text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    Team Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={resTeamName}
                    onChange={(e) => setResTeamName(e.target.value)}
                    placeholder="Team name"
                    className="w-full h-10 px-3 rounded-xl bg-[#090B0E] border border-[#232A36] text-xs text-white"
                  />
                </div>
                <div className="grid grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      Rank #
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={resPlacement}
                      onChange={(e) => setResPlacement(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-[#090B0E] border border-[#232A36] text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      Kills
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={resKills}
                      onChange={(e) => setResKills(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-[#090B0E] border border-[#232A36] text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      Points
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={resPoints}
                      onChange={(e) => setResPoints(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-[#090B0E] border border-[#232A36] text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      Prize PKR
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={resPrize}
                      onChange={(e) => setResPrize(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-[#090B0E] border border-[#232A36] text-xs text-white"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full h-11 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm"
                >
                  Publish Result
                </button>
              </form>
            )}
          </>
        )}
      </main>

      {/* Fullscreen Payment Proof Screenshot Lightbox */}
      {proofLightbox && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-[#11151C] border border-[#232A36] rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#232A36] flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold text-white">
                  {proofLightbox.method.toUpperCase()} · PKR{' '}
                  {proofLightbox.amount.toLocaleString()}
                </p>
                <p className="text-xs text-slate-400">
                  {proofLightbox.accountTitle} ({proofLightbox.accountNumber}) ·
                  TID: {proofLightbox.referenceNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProofLightbox(null)}
                className="w-9 h-9 rounded-lg bg-[#171C26] text-slate-300 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-[#090B0E] flex items-center justify-center max-h-[70vh] overflow-auto">
              <img
                src={proofLightbox.proofUrl}
                alt={`Payment proof ${proofLightbox.referenceNumber}`}
                referrerPolicy="no-referrer"
                className="max-h-[64vh] w-auto rounded-lg object-contain"
              />
            </div>
            <div className="px-5 py-3.5 border-t border-[#232A36] flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleTxDecision(proofLightbox, 'rejected')}
                className="h-10 px-4 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 font-semibold text-xs flex items-center gap-1.5"
              >
                <XCircle className="w-4 h-4" />
                Reject
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleTxDecision(proofLightbox, 'approved')}
                className="h-10 px-5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                Approve Deposit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
