import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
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
  Bell,
  ChevronRight,
  Flame,
  Gamepad2,
  Home,
  Trophy,
  User as UserIcon,
  Wallet,
  X,
} from 'lucide-react';
import { AdminPanel } from './components/AdminPanel';
import { AuthGate } from './components/AuthGate';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LeaderboardView } from './components/LeaderboardView';
import { ProfileView } from './components/ProfileView';
import { TournamentCard } from './components/TournamentCard';
import { TournamentDetailModal } from './components/TournamentDetailModal';
import { WalletView } from './components/WalletView';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  ensureUserDocuments,
  markNotificationRead,
} from './services/tournamentService';
import type {
  NotificationItem,
  PlayerProfile,
  Registration,
  Team,
  Tournament,
  TournamentMode,
  TournamentResult,
  TournamentStatus,
  TransactionRequest,
  UserAccount,
} from './types/tournament';
import { formatCountdown, formatPktDateTime, toDate } from './utils/pktTime';

type PlayerTab =
  | 'home'
  | 'tournaments'
  | 'matches'
  | 'wallet'
  | 'profile'
  | 'leaderboard';

function PlayerArena() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<PlayerTab>('home');
  const [modeFilter, setModeFilter] = useState<'all' | TournamentMode>('all');
  const [statusFilter, setStatusFilter] = useState<TournamentStatus>('upcoming');
  const [selectedTournament, setSelectedTournament] = useState<Tournament | null>(
    null
  );
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [playerProfile, setPlayerProfile] = useState<PlayerProfile | null>(null);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [transactions, setTransactions] = useState<TransactionRequest[]>([]);
  const [leaderboardPlayers, setLeaderboardPlayers] = useState<PlayerProfile[]>([]);
  const [leaderboardTeams, setLeaderboardTeams] = useState<Team[]>([]);
  const [results, setResults] = useState<TournamentResult[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        void ensureUserDocuments({
          uid: user.uid,
          email: user.email || 'player@fftournament.pro',
          username:
            (user.displayName || 'FFPlayer')
              .replace(/[^a-zA-Z0-9_ ]/g, '')
              .slice(0, 24) || 'FFPlayer',
          freeFireUid: '10000000',
          photoUrl: user.photoURL || undefined,
        });
      }
    });
    return unsub;
  }, []);

  const uid = firebaseUser?.uid;

  useEffect(() => {
    if (!authReady || !uid) return;

    const epochThreshold = Timestamp.fromMillis(1577836800000);

    const unsubUser = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) setUserAccount(snap.data() as UserAccount);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
    );

    const unsubProfile = onSnapshot(
      doc(db, 'playerProfiles', uid),
      (snap) => {
        if (snap.exists()) setPlayerProfile(snap.data() as PlayerProfile);
      },
      (err) =>
        handleFirestoreError(err, OperationType.GET, `playerProfiles/${uid}`)
    );

    const unsubTournaments = onSnapshot(
      query(
        collection(db, 'tournaments'),
        where('matchAt', '>', epochThreshold),
        orderBy('matchAt'),
        limit(50)
      ),
      (snap) => {
        setTournaments(snap.docs.map((d) => d.data() as Tournament));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'tournaments')
    );

    const unsubRegs = onSnapshot(
      query(
        collection(db, 'registrations'),
        where('userId', '==', uid),
        limit(50)
      ),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Registration);
        list.sort(
          (a, b) => toDate(b.createdAt).getTime() - toDate(a.createdAt).getTime()
        );
        setRegistrations(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'registrations')
    );

    const unsubTx = onSnapshot(
      query(
        collection(db, 'transactionRequests'),
        where('userId', '==', uid),
        limit(50)
      ),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as TransactionRequest);
        list.sort(
          (a, b) => toDate(b.createdAt).getTime() - toDate(a.createdAt).getTime()
        );
        setTransactions(list);
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, 'transactionRequests')
    );

    const unsubPlayers = onSnapshot(
      query(
        collection(db, 'playerProfiles'),
        where('totalPoints', '>=', 0),
        orderBy('totalPoints', 'desc'),
        limit(30)
      ),
      (snap) => {
        setLeaderboardPlayers(snap.docs.map((d) => d.data() as PlayerProfile));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'playerProfiles')
    );

    const unsubTeams = onSnapshot(
      query(
        collection(db, 'teams'),
        where('totalPoints', '>=', 0),
        orderBy('totalPoints', 'desc'),
        limit(30)
      ),
      (snap) => {
        setLeaderboardTeams(snap.docs.map((d) => d.data() as Team));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'teams')
    );

    const unsubResults = onSnapshot(
      query(
        collection(db, 'tournamentResults'),
        where('verifiedAt', '>', epochThreshold),
        orderBy('verifiedAt', 'desc'),
        limit(30)
      ),
      (snap) => {
        setResults(snap.docs.map((d) => d.data() as TournamentResult));
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, 'tournamentResults')
    );

    const unsubNotifs = onSnapshot(
      query(
        collection(db, 'notifications'),
        where('userId', '==', uid),
        limit(40)
      ),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as NotificationItem);
        list.sort(
          (a, b) => toDate(b.createdAt).getTime() - toDate(a.createdAt).getTime()
        );
        setNotifications(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
    );

    return () => {
      unsubUser();
      unsubProfile();
      unsubTournaments();
      unsubRegs();
      unsubTx();
      unsubPlayers();
      unsubTeams();
      unsubResults();
      unsubNotifs();
    };
  }, [authReady, uid]);

  const regByTournament = useMemo(() => {
    const map = new Map<string, Registration>();
    registrations.forEach((r) => map.set(r.tournamentId, r));
    return map;
  }, [registrations]);

  const tournamentById = useMemo(() => {
    const map = new Map<string, Tournament>();
    tournaments.forEach((t) => map.set(t.tournamentId, t));
    return map;
  }, [tournaments]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#090B0E] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!firebaseUser) {
    return <AuthGate />;
  }

  const effectiveAccount: UserAccount = userAccount || {
    uid: firebaseUser.uid,
    email: firebaseUser.email || '',
    username: firebaseUser.displayName || 'Player',
    freeFireUid: '10000000',
    photoUrl: firebaseUser.photoURL || undefined,
    walletBalance: 0,
    role: 'player',
  };

  const modeFiltered =
    modeFilter === 'all'
      ? tournaments
      : tournaments.filter((t) => t.mode === modeFilter);
  const featured = modeFiltered.filter((t) => t.featured);
  const liveList = modeFiltered.filter((t) => t.status === 'live');
  const upcomingList = modeFiltered.filter((t) => t.status === 'upcoming');
  const completedList = modeFiltered.filter((t) => t.status === 'completed');
  const spotlightMatch = featured[0] || upcomingList[0] || liveList[0] || null;

  return (
    <div className="min-h-screen bg-[#090B0E] text-[#F1F5F9] pb-24 md:pb-12">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="hidden md:flex sticky top-0 z-30 bg-[#090B0E]/90 backdrop-blur-md border-b border-[#1E2430] px-6 lg:px-10 h-16 items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className="font-display text-2xl font-bold tracking-wide text-white whitespace-nowrap shrink-0 flex items-center gap-2.5"
        >
          <img
            src="/src/assets/images/app_icon_ff_pro_1797535494680.jpg"
            alt="FF Tournament Pro"
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-lg object-cover border border-emerald-500/40"
          />
          <span>FF Tournament Pro</span>
        </button>

        <nav className="flex items-center gap-6 text-sm font-medium text-slate-300">
          {(
            [
              ['home', 'Home'],
              ['tournaments', 'Tournaments'],
              ['matches', 'My Matches'],
              ['wallet', 'Wallet'],
              ['leaderboard', 'Leaderboard'],
            ] as Array<[PlayerTab, string]>
          ).map(([tabKey, label]) => (
            <button
              key={tabKey}
              type="button"
              onClick={() => setActiveTab(tabKey)}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
                activeTab === tabKey
                  ? 'text-emerald-400 border-b-2 border-emerald-400'
                  : 'hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className="h-10 px-4 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0"
          >
            {effectiveAccount.username}
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-5 sm:pt-8 space-y-8">
        {/* Player Quick Bar: PKT Clock, Wallet Balance, Leaderboard (mobile), Notifications */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#1A202B]">
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
            <span className="font-semibold text-white">
              {formatPktDateTime(new Date(nowMs))}
            </span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setActiveTab('wallet')}
              className="hover:text-white transition-colors"
            >
              Balance:{' '}
              <strong className="text-amber-400 tabular-nums">
                PKR {effectiveAccount.walletBalance.toLocaleString()}
              </strong>
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="hover:text-white transition-colors"
            >
              FF UID:{' '}
              <strong className="font-mono text-white tabular-nums">
                {effectiveAccount.freeFireUid}
              </strong>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('leaderboard')}
              className={`md:hidden h-9 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
                activeTab === 'leaderboard'
                  ? 'bg-emerald-500/15 border-emerald-500 text-emerald-400'
                  : 'bg-[#11151C] border-[#232A36] text-slate-200'
              }`}
            >
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              Rankings
            </button>
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              aria-label="Open Notification Center"
              className="h-9 px-3.5 rounded-lg bg-[#11151C] border border-[#232A36] text-xs font-semibold text-slate-200 hover:border-emerald-500/40 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Bell className="w-3.5 h-3.5 text-emerald-400" />
              <span>Notifications ({unreadCount})</span>
            </button>
          </div>
        </div>

        {/* HOME */}
        {activeTab === 'home' && (
          <div className="space-y-8">
            {/* Hero Arena Spotlight */}
            <section className="relative rounded-2xl overflow-hidden border border-[#232A36] bg-[#11151C] grid lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5" />
                    Official Free Fire Esports Arena · PKT Schedule
                  </p>
                  <h1 className="font-display text-4xl sm:text-5xl font-bold text-white leading-none">
                    Compete for Gold Prize Pools Every Night
                  </h1>
                  <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
                    Join Solo, Duo, and Squad custom rooms, track live PKT
                    countdowns, unlock verified Room IDs automatically, and climb
                    the seasonal leaderboard.
                  </p>
                </div>

                {spotlightMatch ? (
                  <div className="p-4 rounded-xl bg-[#090B0E]/90 border border-[#232A36] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <p className="text-xs text-amber-400 font-semibold">
                        Next Featured Match · PKR{' '}
                        {spotlightMatch.prizePool.toLocaleString()} Prize
                      </p>
                      <p className="text-base font-bold text-white mt-0.5">
                        {spotlightMatch.title}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                        Starts in {formatCountdown(spotlightMatch.matchAt, nowMs)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedTournament(spotlightMatch)}
                      className="h-10 px-4 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1"
                    >
                      <span>Open Lobby</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveTab('tournaments')}
                      className="h-11 px-5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400 transition-colors whitespace-nowrap"
                    >
                      Explore Tournaments
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('wallet')}
                      className="h-11 px-5 rounded-xl bg-[#171C26] border border-[#2A3342] text-white font-semibold text-sm hover:border-emerald-500/40 transition-colors whitespace-nowrap"
                    >
                      Open Wallet
                    </button>
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 relative min-h-[240px] bg-[#090B0E]">
                <img
                  src="/src/assets/images/hero_ff_arena_1797535494281.jpg"
                  alt="FF Tournament Pro Championship Stage"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#11151C] via-transparent to-transparent hidden lg:block" />
              </div>
            </section>

            {/* Quick Player KPI Strip */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <button
                type="button"
                onClick={() => setActiveTab('matches')}
                className="text-left bg-[#11151C] border border-[#232A36] hover:border-emerald-500/40 rounded-2xl p-5 transition-colors"
              >
                <p className="text-xs text-slate-400">My Active Entries</p>
                <p className="font-display text-3xl font-bold tabular-nums text-emerald-400 mt-1">
                  {registrations.length}
                </p>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('wallet')}
                className="text-left bg-[#11151C] border border-[#232A36] hover:border-amber-500/40 rounded-2xl p-5 transition-colors"
              >
                <p className="text-xs text-slate-400">Wallet Balance</p>
                <p className="font-display text-3xl font-bold tabular-nums text-amber-400 mt-1">
                  PKR {effectiveAccount.walletBalance.toLocaleString()}
                </p>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('leaderboard')}
                className="text-left bg-[#11151C] border border-[#232A36] hover:border-emerald-500/40 rounded-2xl p-5 transition-colors"
              >
                <p className="text-xs text-slate-400">Career Eliminations</p>
                <p className="font-display text-3xl font-bold tabular-nums text-white mt-1">
                  {playerProfile?.totalKills ?? 0}
                </p>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className="text-left bg-[#11151C] border border-[#232A36] hover:border-emerald-500/40 rounded-2xl p-5 transition-colors"
              >
                <p className="text-xs text-slate-400">Booyah Wins</p>
                <p className="font-display text-3xl font-bold tabular-nums text-white mt-1">
                  {playerProfile?.wins ?? 0}
                </p>
              </button>
            </section>

            {/* Category Mode Filter */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                Tournament Brackets
              </h2>
              <div className="inline-grid grid-cols-4 gap-1 p-1 bg-[#11151C] border border-[#232A36] rounded-xl">
                {(['all', 'solo', 'duo', 'squad'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setModeFilter(m)}
                    className={`px-3.5 py-2 text-xs font-bold uppercase rounded-lg transition-colors whitespace-nowrap ${
                      modeFilter === m
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {tournaments.length === 0 ? (
              <div className="bg-[#11151C] border border-[#232A36] rounded-2xl p-10 text-center space-y-2">
                <p className="text-base font-semibold text-white">
                  Upcoming tournaments will appear here shortly
                </p>
                <p className="text-sm text-slate-400">
                  Check back soon for today&apos;s Solo, Duo, and Squad Free Fire
                  lobbies.
                </p>
              </div>
            ) : (
              <div className="space-y-8">
                {featured.length > 0 && (
                  <section className="space-y-4">
                    <h3 className="font-display text-2xl font-bold text-white">
                      Featured Tournaments
                    </h3>
                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {featured.map((t) => (
                        <TournamentCard
                          key={t.tournamentId}
                          tournament={t}
                          registration={regByTournament.get(t.tournamentId)}
                          nowMs={nowMs}
                          onSelect={setSelectedTournament}
                        />
                      ))}
                    </div>
                  </section>
                )}

                {liveList.length > 0 && (
                  <section className="space-y-4">
                    <h3 className="font-display text-2xl font-bold text-emerald-400">
                      Live Matches
                    </h3>
                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {liveList.map((t) => (
                        <TournamentCard
                          key={t.tournamentId}
                          tournament={t}
                          registration={regByTournament.get(t.tournamentId)}
                          nowMs={nowMs}
                          onSelect={setSelectedTournament}
                        />
                      ))}
                    </div>
                  </section>
                )}

                <section className="space-y-4">
                  <h3 className="font-display text-2xl font-bold text-white">
                    Upcoming Tournaments
                  </h3>
                  {upcomingList.length === 0 ? (
                    <p className="text-sm text-slate-400">
                      No upcoming matches in this bracket right now.
                    </p>
                  ) : (
                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {upcomingList.map((t) => (
                        <TournamentCard
                          key={t.tournamentId}
                          tournament={t}
                          registration={regByTournament.get(t.tournamentId)}
                          nowMs={nowMs}
                          onSelect={setSelectedTournament}
                        />
                      ))}
                    </div>
                  )}
                </section>

                {completedList.length > 0 && (
                  <section className="space-y-4">
                    <h3 className="font-display text-2xl font-bold text-slate-300">
                      Completed Tournaments
                    </h3>
                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {completedList.map((t) => (
                        <TournamentCard
                          key={t.tournamentId}
                          tournament={t}
                          registration={regByTournament.get(t.tournamentId)}
                          nowMs={nowMs}
                          onSelect={setSelectedTournament}
                        />
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}
          </div>
        )}

        {/* TOURNAMENTS */}
        {activeTab === 'tournaments' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <h2 className="font-display text-3xl font-bold text-white">
                All Tournaments
              </h2>
              <div className="flex flex-wrap gap-2">
                <div className="inline-grid grid-cols-3 gap-1 p-1 bg-[#11151C] border border-[#232A36] rounded-xl">
                  {(['upcoming', 'live', 'completed'] as TournamentStatus[]).map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={`px-3.5 py-2 text-xs font-semibold capitalize rounded-lg ${
                          statusFilter === st
                            ? 'bg-emerald-500 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {st}
                      </button>
                    )
                  )}
                </div>
                <div className="inline-grid grid-cols-4 gap-1 p-1 bg-[#11151C] border border-[#232A36] rounded-xl">
                  {(['all', 'solo', 'duo', 'squad'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setModeFilter(m)}
                      className={`px-3 py-2 text-xs font-semibold uppercase rounded-lg ${
                        modeFilter === m
                          ? 'bg-[#1F2735] text-emerald-400'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {(() => {
              const filtered = modeFiltered.filter(
                (t) => t.status === statusFilter
              );
              if (filtered.length === 0) {
                return (
                  <div className="bg-[#11151C] border border-[#232A36] rounded-2xl p-10 text-center text-sm text-slate-400">
                    No {statusFilter} tournaments found for this bracket filter.
                  </div>
                );
              }
              return (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filtered.map((t) => (
                    <TournamentCard
                      key={t.tournamentId}
                      tournament={t}
                      registration={regByTournament.get(t.tournamentId)}
                      nowMs={nowMs}
                      onSelect={setSelectedTournament}
                    />
                  ))}
                </div>
              );
            })()}
          </div>
        )}

        {/* MY MATCHES */}
        {activeTab === 'matches' && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-3xl font-bold text-white">
                My Joined Matches
              </h2>
              <p className="text-sm text-slate-400">
                Track registration approval status and unlock Room ID &
                Password when PKT release time arrives.
              </p>
            </div>

            {registrations.length === 0 ? (
              <div className="bg-[#11151C] border border-[#232A36] rounded-2xl p-10 text-center space-y-3">
                <p className="text-sm text-slate-400">
                  You have not registered for any tournaments yet.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('tournaments')}
                  className="h-11 px-5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm"
                >
                  Find a Tournament
                </button>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {registrations.map((reg) => {
                  const tour = tournamentById.get(reg.tournamentId);
                  const statusTone =
                    reg.status === 'approved'
                      ? 'text-emerald-400'
                      : reg.status === 'rejected'
                      ? 'text-red-400'
                      : 'text-amber-400';
                  return (
                    <div
                      key={reg.registrationId}
                      className="bg-[#11151C] border border-[#232A36] rounded-2xl p-5 flex items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0">
                        <p className="text-xs text-slate-400">
                          {reg.mode.toUpperCase()} · UID {reg.freeFireUid}
                          {reg.teamName ? ` · ${reg.teamName}` : ''}
                        </p>
                        <h3 className="text-base font-bold text-white truncate">
                          {tour?.title || reg.tournamentId}
                        </h3>
                        <p className={`text-xs font-semibold ${statusTone}`}>
                          Status: {reg.status.toUpperCase()}
                        </p>
                      </div>
                      {tour && (
                        <button
                          type="button"
                          onClick={() => setSelectedTournament(tour)}
                          className="h-10 px-4 rounded-xl bg-[#171C26] border border-[#2A3342] text-xs font-semibold text-white hover:border-emerald-500/40 shrink-0"
                        >
                          Open Lobby
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* WALLET */}
        {activeTab === 'wallet' && (
          <WalletView user={effectiveAccount} transactions={transactions} />
        )}

        {/* LEADERBOARD */}
        {activeTab === 'leaderboard' && (
          <LeaderboardView
            players={leaderboardPlayers}
            teams={leaderboardTeams}
            results={results}
          />
        )}

        {/* PROFILE */}
        {activeTab === 'profile' && (
          <ProfileView
            user={effectiveAccount}
            profile={playerProfile}
            results={results}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#11151C]/95 backdrop-blur-md border-t border-[#232A36] grid grid-cols-5 items-center">
        {(
          [
            ['home', 'Home', Home],
            ['tournaments', 'Tournaments', Trophy],
            ['matches', 'My Matches', Gamepad2],
            ['wallet', 'Wallet', Wallet],
            ['profile', 'Profile', UserIcon],
          ] as Array<[PlayerTab, string, React.ComponentType<{ className?: string }>]>
        ).map(([tabKey, label, Icon]) => {
          const active = activeTab === tabKey;
          return (
            <button
              key={tabKey}
              type="button"
              onClick={() => setActiveTab(tabKey)}
              className={`h-full flex flex-col items-center justify-center gap-1 transition-colors ${
                active ? 'text-emerald-400' : 'text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-semibold tracking-tight">
                {label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Tournament Lobby Modal */}
      {selectedTournament && (
        <TournamentDetailModal
          tournament={selectedTournament}
          user={effectiveAccount}
          registration={regByTournament.get(selectedTournament.tournamentId)}
          nowMs={nowMs}
          onClose={() => setSelectedTournament(null)}
          onOpenWallet={() => {
            setSelectedTournament(null);
            setActiveTab('wallet');
          }}
        />
      )}

      {/* Notification Center Drawer */}
      {notificationsOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-md bg-[#11151C] border-l border-[#232A36] h-full flex flex-col">
            <div className="px-6 py-4 border-b border-[#232A36] flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-white">
                Notification Center
              </h2>
              <button
                type="button"
                onClick={() => setNotificationsOpen(false)}
                className="w-10 h-10 rounded-xl bg-[#171C26] flex items-center justify-center text-slate-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {notifications.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-10">
                  No notifications yet. Registration updates, room IDs, and
                  wallet alerts appear here.
                </p>
              ) : (
                notifications.map((n) => (
                  <button
                    key={n.notificationId}
                    type="button"
                    onClick={() => {
                      if (!n.read) void markNotificationRead(n.notificationId);
                    }}
                    className={`w-full text-left p-4 rounded-xl border transition-colors ${
                      n.read
                        ? 'bg-[#090B0E] border-[#1D2330] text-slate-400'
                        : 'bg-[#171C26] border-emerald-500/40 text-white'
                    }`}
                  >
                    <p className="text-sm font-bold">{n.title}</p>
                    <p className="text-xs text-slate-300 mt-1">{n.body}</p>
                    <p className="text-[11px] text-slate-500 mt-2">
                      {formatPktDateTime(n.createdAt)}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function RootRouter() {
  const [isAdminRoute, setIsAdminRoute] = useState(() =>
    window.location.pathname.startsWith('/admin')
  );

  useEffect(() => {
    const onPop = () => {
      setIsAdminRoute(window.location.pathname.startsWith('/admin'));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  if (isAdminRoute) {
    return (
      <AdminPanel
        onBackToPlayerApp={() => {
          window.history.pushState({}, '', '/');
          setIsAdminRoute(false);
        }}
      />
    );
  }

  return <PlayerArena />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <RootRouter />
    </ErrorBoundary>
  );
}
