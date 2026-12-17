import React from 'react';
import { Clock, Trophy, Users } from 'lucide-react';
import type { Registration, Tournament } from '../types/tournament';
import {
  formatCountdown,
  formatPktDate,
  formatPktDateTime,
  formatPktTime,
  toDate,
} from '../utils/pktTime';

interface Props {
  tournament: Tournament;
  registration?: Registration;
  nowMs: number;
  onSelect: (tournament: Tournament) => void;
}

const BANNER_MAP: Record<string, string> = {
  arena: '/src/assets/images/hero_ff_arena_1797535494281.jpg',
  bermuda: '/src/assets/images/banner_bermuda_clash_1797535494035.jpg',
  squad: '/src/assets/images/banner_squad_championship_1797535493761.jpg',
};

export const TournamentCard: React.FC<Props> = ({
  tournament,
  registration,
  nowMs,
  onSelect,
}) => {
  const filled = Math.max(0, tournament.totalSlots - tournament.availableSlots);
  const fillPct =
    tournament.totalSlots > 0
      ? Math.min(100, Math.round((filled / tournament.totalSlots) * 100))
      : 0;

  const regClosed = nowMs > toDate(tournament.registrationCloseAt).getTime();
  const isFull = tournament.availableSlots <= 0;
  const bannerSrc =
    BANNER_MAP[tournament.bannerKey || 'arena'] || BANNER_MAP.arena;

  const statusTone =
    tournament.status === 'live'
      ? 'text-emerald-400'
      : tournament.status === 'completed'
      ? 'text-slate-400'
      : 'text-amber-400';

  return (
    <article className="bg-[#11151C] border border-[#232A36] rounded-2xl overflow-hidden flex flex-col hover:border-emerald-500/40 transition-colors">
      <div className="relative h-36 bg-[#171C26] overflow-hidden">
        <img
          src={bannerSrc}
          alt={tournament.title}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#11151C] via-[#11151C]/35 to-transparent" />
        <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs font-medium">
          <span className="text-slate-200">
            {tournament.mode.toUpperCase()} <span aria-hidden="true">·</span>{' '}
            {tournament.mapName}
          </span>
          <span className={`font-semibold ${statusTone}`}>
            {tournament.status.toUpperCase()}
          </span>
        </div>
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-3">
          <h3 className="text-lg font-bold text-white leading-snug">
            {tournament.title}
          </h3>

          <div className="grid grid-cols-3 gap-3 pt-1">
            <div>
              <p className="text-[11px] text-slate-400 flex items-center gap-1">
                <Trophy className="w-3 h-3 text-amber-400" /> Prize Pool
              </p>
              <p className="text-sm font-bold tabular-nums text-amber-400 mt-0.5">
                PKR {tournament.prizePool.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Entry Fee</p>
              <p className="text-sm font-bold tabular-nums text-white mt-0.5">
                {tournament.entryFee <= 0
                  ? 'FREE'
                  : `PKR ${tournament.entryFee.toLocaleString()}`}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400 flex items-center gap-1">
                <Users className="w-3 h-3 text-emerald-400" /> Slots Left
              </p>
              <p className="text-sm font-bold tabular-nums text-emerald-400 mt-0.5">
                {tournament.availableSlots}/{tournament.totalSlots}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="h-1.5 rounded-full bg-[#1B222E] overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${fillPct}%` }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
            <div>
              <p className="text-slate-300 font-medium">
                {formatPktDate(tournament.matchAt)}{' '}
                <span aria-hidden="true">·</span>{' '}
                {formatPktTime(tournament.matchAt)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Reg closes: {formatPktDateTime(tournament.registrationCloseAt)}
              </p>
            </div>
            {tournament.status === 'upcoming' && (
              <div className="text-right">
                <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums text-emerald-400">
                  <Clock className="w-3.5 h-3.5" />
                  {formatCountdown(tournament.matchAt, nowMs)}
                </span>
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSelect(tournament)}
          className={`w-full h-11 rounded-xl font-semibold text-sm transition-colors whitespace-nowrap ${
            registration
              ? registration.status === 'approved'
                ? 'bg-[#171C26] border border-emerald-500/50 text-emerald-400 hover:bg-emerald-500/10'
                : registration.status === 'rejected'
                ? 'bg-[#171C26] border border-red-500/50 text-red-400 hover:bg-red-500/10'
                : 'bg-[#171C26] border border-amber-500/50 text-amber-300 hover:bg-amber-500/10'
              : tournament.status === 'upcoming' && !regClosed && !isFull
              ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
              : 'bg-[#1B222E] text-slate-300 hover:bg-[#232A36]'
          }`}
        >
          {registration
            ? `Joined (${registration.status.toUpperCase()}) · Open Lobby`
            : tournament.status === 'completed'
            ? 'View Results & Rules'
            : regClosed
            ? 'Registration Closed'
            : isFull
            ? 'Slots Full'
            : 'Join Tournament'}
        </button>
      </div>
    </article>
  );
};
