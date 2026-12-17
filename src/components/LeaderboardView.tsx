import React, { useState } from 'react';
import { Award, Crosshair, Trophy } from 'lucide-react';
import type {
  PlayerProfile,
  Team,
  TournamentResult,
} from '../types/tournament';

interface Props {
  players: PlayerProfile[];
  teams: Team[];
  results: TournamentResult[];
}

export const LeaderboardView: React.FC<Props> = ({
  players,
  teams,
  results,
}) => {
  const [tab, setTab] = useState<'players' | 'teams' | 'results'>('players');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-bold text-white">
            Esports Rankings & Match Results
          </h2>
          <p className="text-sm text-slate-400">
            Verified Free Fire placements, eliminations, points, and prize payouts.
          </p>
        </div>

        <div className="inline-grid grid-cols-3 gap-1 p-1 bg-[#11151C] border border-[#232A36] rounded-xl">
          <button
            type="button"
            onClick={() => setTab('players')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              tab === 'players'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Players
          </button>
          <button
            type="button"
            onClick={() => setTab('teams')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              tab === 'teams'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Teams
          </button>
          <button
            type="button"
            onClick={() => setTab('results')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              tab === 'results'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Match Results
          </button>
        </div>
      </div>

      <div className="bg-[#11151C] border border-[#232A36] rounded-2xl overflow-hidden">
        {tab === 'players' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#232A36] text-xs text-slate-400">
                  <th className="py-3.5 px-5 font-medium">Rank</th>
                  <th className="py-3.5 px-5 font-medium">Player</th>
                  <th className="py-3.5 px-5 font-medium">FF UID</th>
                  <th className="py-3.5 px-5 font-medium text-right">Wins</th>
                  <th className="py-3.5 px-5 font-medium text-right">Kills</th>
                  <th className="py-3.5 px-5 font-medium text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1D2330] text-sm">
                {players.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      No ranked player records yet.
                    </td>
                  </tr>
                ) : (
                  players.map((p, idx) => (
                    <tr key={p.uid} className="hover:bg-white/[0.02]">
                      <td className="py-3.5 px-5 font-mono font-bold tabular-nums text-amber-400">
                        #{idx + 1}
                      </td>
                      <td className="py-3.5 px-5 font-semibold text-white">
                        {p.username}
                      </td>
                      <td className="py-3.5 px-5 font-mono text-xs text-slate-400 tabular-nums">
                        {p.freeFireUid}
                      </td>
                      <td className="py-3.5 px-5 text-right tabular-nums text-slate-200">
                        {p.wins}
                      </td>
                      <td className="py-3.5 px-5 text-right tabular-nums text-slate-200">
                        {p.totalKills}
                      </td>
                      <td className="py-3.5 px-5 text-right font-bold tabular-nums text-emerald-400">
                        {p.totalPoints}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'teams' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#232A36] text-xs text-slate-400">
                  <th className="py-3.5 px-5 font-medium">Rank</th>
                  <th className="py-3.5 px-5 font-medium">Team</th>
                  <th className="py-3.5 px-5 font-medium">Mode</th>
                  <th className="py-3.5 px-5 font-medium text-right">Wins</th>
                  <th className="py-3.5 px-5 font-medium text-right">Kills</th>
                  <th className="py-3.5 px-5 font-medium text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1D2330] text-sm">
                {teams.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      No squad or duo teams ranked yet.
                    </td>
                  </tr>
                ) : (
                  teams.map((t, idx) => (
                    <tr key={t.teamId} className="hover:bg-white/[0.02]">
                      <td className="py-3.5 px-5 font-mono font-bold tabular-nums text-amber-400">
                        #{idx + 1}
                      </td>
                      <td className="py-3.5 px-5 font-semibold text-white">
                        [{t.tag}] {t.name}
                      </td>
                      <td className="py-3.5 px-5 text-xs text-slate-400 uppercase">
                        {t.mode}
                      </td>
                      <td className="py-3.5 px-5 text-right tabular-nums text-slate-200">
                        {t.wins}
                      </td>
                      <td className="py-3.5 px-5 text-right tabular-nums text-slate-200">
                        {t.totalKills}
                      </td>
                      <td className="py-3.5 px-5 text-right font-bold tabular-nums text-emerald-400">
                        {t.totalPoints}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'results' && (
          <div className="divide-y divide-[#1D2330]">
            {results.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-400">
                No verified tournament results published yet.
              </p>
            ) : (
              results.map((r) => (
                <div
                  key={r.resultId}
                  className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="space-y-1">
                    <p className="text-xs text-slate-400">{r.tournamentTitle}</p>
                    <p className="text-base font-bold text-white flex items-center gap-2">
                      <Trophy className="w-4 h-4 text-amber-400" />
                      <span>
                        #{r.placement} · {r.teamName || r.playerUsername}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-6 text-sm tabular-nums">
                    <span className="flex items-center gap-1.5 text-slate-300">
                      <Crosshair className="w-4 h-4 text-emerald-400" />
                      {r.kills} kills
                    </span>
                    <span className="flex items-center gap-1.5 text-slate-300">
                      <Award className="w-4 h-4 text-slate-400" />
                      {r.points} pts
                    </span>
                    <span className="font-bold text-amber-400">
                      PKR {r.prizeWon.toLocaleString()}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
