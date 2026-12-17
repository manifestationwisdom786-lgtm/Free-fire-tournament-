import React, { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { Copy, Check, Lock, Unlock, X, ShieldCheck, Wallet } from 'lucide-react';
import { db } from '../firebase';
import type {
  Registration,
  RoomCredential,
  Tournament,
  UserAccount,
} from '../types/tournament';
import { registerForTournament } from '../services/tournamentService';
import {
  formatCountdown,
  formatPktDate,
  formatPktDateTime,
  formatPktTime,
  toDate,
} from '../utils/pktTime';

interface Props {
  tournament: Tournament;
  user: UserAccount;
  registration?: Registration;
  nowMs: number;
  onClose: () => void;
  onOpenWallet?: () => void;
}

export const TournamentDetailModal: React.FC<Props> = ({
  tournament,
  user,
  registration,
  nowMs,
  onClose,
  onOpenWallet,
}) => {
  const [ffUid, setFfUid] = useState(user.freeFireUid);
  const [teamName, setTeamName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [roomCred, setRoomCred] = useState<RoomCredential | null>(null);
  const [loadingRoom, setLoadingRoom] = useState(false);
  const [retryTick, setRetryTick] = useState(0);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const releaseMs = toDate(tournament.roomReleaseAt).getTime();
  const regCloseMs = toDate(tournament.registrationCloseAt).getTime();
  const releaseReached = nowMs >= releaseMs;
  const regClosed = nowMs > regCloseMs;
  const isApproved = registration?.status === 'approved';
  const hasEnoughBalance = user.walletBalance >= tournament.entryFee;

  useEffect(() => {
    if (!isApproved || !releaseReached) {
      setRoomCred(null);
      setLoadingRoom(false);
      return;
    }

    setLoadingRoom(true);
    let retryTimer: number | undefined;
    const credRef = doc(
      db,
      'tournaments',
      tournament.tournamentId,
      'privateCredentials',
      'room'
    );

    const unsub = onSnapshot(
      credRef,
      (snap) => {
        setRoomCred(snap.exists() ? (snap.data() as RoomCredential) : null);
        setLoadingRoom(false);
      },
      () => {
        // Server request.time may lag a couple seconds behind client clock at release boundary
        setRoomCred(null);
        setLoadingRoom(false);
        retryTimer = window.setTimeout(() => {
          setRetryTick((n) => n + 1);
        }, 3000);
      }
    );

    return () => {
      unsub();
      if (retryTimer) window.clearTimeout(retryTimer);
    };
  }, [isApproved, releaseReached, tournament.tournamentId, retryTick]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!hasEnoughBalance) {
      setError(
        `Insufficient wallet balance. Deposit at least PKR ${tournament.entryFee.toLocaleString()} first.`
      );
      return;
    }
    if (!/^[0-9]{6,16}$/.test(ffUid.trim())) {
      setError('Enter a valid 6–16 digit Free Fire UID.');
      return;
    }
    if (tournament.mode !== 'solo' && teamName.trim().length < 2) {
      setError(`Enter a ${tournament.mode.toUpperCase()} team name.`);
      return;
    }
    setSubmitting(true);
    try {
      await registerForTournament({
        tournament,
        user,
        freeFireUid: ffUid,
        teamName,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const copyValue = (label: string, val: string) => {
    navigator.clipboard.writeText(val);
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 1500);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-xl bg-[#11151C] border border-[#232A36] rounded-t-3xl sm:rounded-2xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-[#11151C]/95 backdrop-blur-md px-6 py-4 border-b border-[#232A36] flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-emerald-400">
              {tournament.mode.toUpperCase()} <span aria-hidden="true">·</span>{' '}
              {tournament.mapName} <span aria-hidden="true">·</span>{' '}
              {tournament.status.toUpperCase()}
            </p>
            <h2 className="font-display text-2xl font-bold text-white">
              {tournament.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close match lobby"
            className="w-10 h-10 rounded-xl bg-[#171C26] text-slate-300 hover:text-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Metrics */}
          <div className="grid grid-cols-3 gap-4 p-4 rounded-xl bg-[#090B0E] border border-[#232A36]">
            <div>
              <p className="text-xs text-slate-400">Prize Pool</p>
              <p className="text-lg font-bold tabular-nums text-amber-400">
                PKR {tournament.prizePool.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Entry Fee</p>
              <p className="text-lg font-bold tabular-nums text-white">
                {tournament.entryFee <= 0
                  ? 'FREE'
                  : `PKR ${tournament.entryFee.toLocaleString()}`}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Available</p>
              <p className="text-lg font-bold tabular-nums text-emerald-400">
                {tournament.availableSlots}/{tournament.totalSlots}
              </p>
            </div>
          </div>

          {/* PKT Schedule */}
          <div className="p-4 rounded-xl bg-[#090B0E] border border-[#232A36] space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-400">Match Schedule</span>
              <span className="text-white font-medium">
                {formatPktDate(tournament.matchAt)} · {formatPktTime(tournament.matchAt)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Registration Closes</span>
              <span className="text-slate-200">
                {formatPktDateTime(tournament.registrationCloseAt)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Room Release Time</span>
              <span className="text-slate-200">
                {formatPktDateTime(tournament.roomReleaseAt)}
              </span>
            </div>
            <div className="pt-2 border-t border-[#1D2330] flex justify-between items-center">
              <span className="text-xs text-slate-400">
                {releaseReached ? 'Match starts in' : 'Credentials release in'}
              </span>
              <span className="font-mono text-sm font-semibold tabular-nums text-emerald-400">
                {formatCountdown(
                  releaseReached ? tournament.matchAt : tournament.roomReleaseAt,
                  nowMs
                )}
              </span>
            </div>
          </div>

          {/* Gated Room Access */}
          <div className="p-4 rounded-xl bg-[#090B0E] border border-[#232A36] space-y-3">
            <div className="flex items-center gap-2">
              {isApproved && releaseReached && roomCred ? (
                <Unlock className="w-4 h-4 text-emerald-400" />
              ) : (
                <Lock className="w-4 h-4 text-amber-400" />
              )}
              <h3 className="text-sm font-bold text-white">
                Room Access Credentials
              </h3>
            </div>

            {!registration ? (
              <p className="text-xs text-slate-400 leading-relaxed">
                Room ID &amp; Password are private and unlock automatically in
                real time only for paid, admin-approved players at{' '}
                {formatPktDateTime(tournament.roomReleaseAt)}.
              </p>
            ) : registration.status === 'pending' ? (
              <p className="text-xs text-amber-300">
                Registration Status: PENDING ADMIN APPROVAL. Once approved and
                released at PKT time, Room ID and Password will appear here
                automatically.
              </p>
            ) : registration.status === 'rejected' ? (
              <p className="text-xs text-red-400">
                Registration Status: REJECTED. Room access is disabled for this
                entry.
              </p>
            ) : !releaseReached ? (
              <p className="text-xs text-emerald-300">
                Registration APPROVED (Paid). Credentials unlock automatically
                here at {formatPktDateTime(tournament.roomReleaseAt)}.
              </p>
            ) : loadingRoom ? (
              <p className="text-xs text-slate-400">Syncing live room access...</p>
            ) : !roomCred ? (
              <p className="text-xs text-amber-300">
                Release time reached. Waiting for the host to enter the Room ID
                &amp; Password—this screen updates automatically the instant
                they publish it.
              </p>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-[#171C26] flex items-center justify-between">
                  <div>
                    <p className="text-[11px] text-slate-400">Room ID</p>
                    <p className="font-mono text-base font-bold text-emerald-400 tabular-nums">
                      {roomCred.roomId}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyValue('id', roomCred.roomId)}
                    className="p-2 rounded-lg hover:bg-white/5 text-slate-300"
                  >
                    {copiedField === 'id' ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
                <div className="p-3 rounded-lg bg-[#171C26] flex items-center justify-between">
                  <div>
                    <p className="text-[11px] text-slate-400">Room Password</p>
                    <p className="font-mono text-base font-bold text-emerald-400">
                      {roomCred.roomPassword}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyValue('pw', roomCred.roomPassword)}
                    className="p-2 rounded-lg hover:bg-white/5 text-slate-300"
                  >
                    {copiedField === 'pw' ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Rules */}
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-white">Tournament Rules</h3>
            <ul className="space-y-1.5 text-xs text-slate-400">
              {(tournament.rules && tournament.rules.length > 0
                ? tournament.rules
                : [
                    'Mobile devices only; emulators and third-party scripts are banned.',
                    'Join the custom room 10 minutes before match time (PKT).',
                  ]
              ).map((rule, idx) => (
                <li key={idx}>• {rule}</li>
              ))}
            </ul>
          </div>

          {/* Registration Form */}
          {registration ? (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
              <div className="text-xs">
                <p className="font-semibold text-white">
                  Registered as {registration.playerUsername} (UID:{' '}
                  {registration.freeFireUid})
                </p>
                <p className="text-slate-300 mt-0.5">
                  Status: {registration.status.toUpperCase()} · Duplicate
                  entries are blocked automatically.
                </p>
              </div>
            </div>
          ) : tournament.status === 'upcoming' &&
            !regClosed &&
            tournament.availableSlots > 0 ? (
            <form onSubmit={handleJoin} className="space-y-3 pt-2 border-t border-[#232A36]">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">
                  Player Registration
                </h3>
                <span className="text-xs text-slate-400">
                  Wallet:{' '}
                  <strong
                    className={
                      hasEnoughBalance ? 'text-emerald-400' : 'text-amber-400'
                    }
                  >
                    PKR {user.walletBalance.toLocaleString()}
                  </strong>
                </span>
              </div>

              {!hasEnoughBalance && (
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                  <p className="text-xs text-amber-200 leading-relaxed">
                    Entry fee is{' '}
                    <strong>PKR {tournament.entryFee.toLocaleString()}</strong>.
                    Deposit via Easypaisa, JazzCash, or SadaPay and upload your
                    payment screenshot to join.
                  </p>
                  {onOpenWallet && (
                    <button
                      type="button"
                      onClick={onOpenWallet}
                      className="h-9 px-3.5 rounded-lg bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shrink-0"
                    >
                      <Wallet className="w-3.5 h-3.5" />
                      Deposit Now
                    </button>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  Free Fire UID
                </label>
                <input
                  type="text"
                  required
                  inputMode="numeric"
                  value={ffUid}
                  onChange={(e) => setFfUid(e.target.value)}
                  placeholder="2048194812"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#090B0E] border border-[#232A36] text-sm font-mono text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              {tournament.mode !== 'solo' && (
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    {tournament.mode.toUpperCase()} Team Name
                  </label>
                  <input
                    type="text"
                    required
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    placeholder="Alpha Strikers PK"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#090B0E] border border-[#232A36] text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              )}
              {error && (
                <p className="text-xs text-red-400">{error}</p>
              )}
              <button
                type="submit"
                disabled={submitting || !hasEnoughBalance}
                className="w-full h-12 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400 transition-colors disabled:opacity-50"
              >
                {submitting
                  ? 'Confirming Entry...'
                  : tournament.entryFee > 0
                  ? `Confirm Join (Fee: PKR ${tournament.entryFee.toLocaleString()})`
                  : 'Confirm Join Tournament'}
              </button>
            </form>
          ) : null}
        </div>
      </div>
    </div>
  );
};

