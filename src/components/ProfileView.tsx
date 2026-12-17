import React, { useState } from 'react';
import { signOut } from 'firebase/auth';
import { Edit3, LogOut, Trophy } from 'lucide-react';
import { auth } from '../firebase';
import type {
  PlayerProfile,
  TournamentResult,
  UserAccount,
} from '../types/tournament';
import { updatePlayerProfileDetails } from '../services/tournamentService';

interface Props {
  user: UserAccount;
  profile: PlayerProfile | null;
  results: TournamentResult[];
}

export const ProfileView: React.FC<Props> = ({ user, profile, results }) => {
  const [editing, setEditing] = useState(false);
  const [username, setUsername] = useState(user.username);
  const [ffUid, setFfUid] = useState(user.freeFireUid);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const myHistory = results.filter((r) => r.userId === user.uid);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[0-9]{6,16}$/.test(ffUid.trim())) {
      setMsg('Free Fire UID must be 6 to 16 digits.');
      return;
    }
    setSaving(true);
    setMsg(null);
    try {
      await updatePlayerProfileDetails({
        uid: user.uid,
        username,
        freeFireUid: ffUid,
        photoFile: avatarFile,
      });
      setEditing(false);
      setMsg('Profile updated.');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#11151C] border border-[#232A36] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
        <div className="flex items-center gap-4">
          {user.photoUrl ? (
            <img
              src={user.photoUrl}
              alt={user.username}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-2xl object-cover border border-emerald-500/40"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-[#171C26] border border-[#232A36] flex items-center justify-center text-emerald-400 font-display text-2xl font-bold">
              {user.username.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <h2 className="font-display text-3xl font-bold text-white">
              {user.username}
            </h2>
            <p className="text-sm text-slate-400">
              Free Fire UID:{' '}
              <span className="font-mono text-white tabular-nums">
                {user.freeFireUid}
              </span>{' '}
              <span aria-hidden="true">·</span>{' '}
              <span className="text-amber-400 font-semibold">
                {profile?.rankTier || 'Gold I'}
              </span>
            </p>
            <p className="text-xs text-slate-500 mt-0.5">{user.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setEditing(!editing)}
            className="h-11 px-4 rounded-xl bg-[#171C26] border border-[#232A36] text-sm font-semibold text-white hover:border-emerald-500/50 flex items-center gap-2"
          >
            <Edit3 className="w-4 h-4 text-emerald-400" />
            Edit Profile
          </button>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="h-11 px-4 rounded-xl bg-red-500/10 border border-red-500/30 text-sm font-semibold text-red-300 hover:bg-red-500/20 flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>

      {msg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
          {msg}
        </div>
      )}

      {editing && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-[#11151C] border border-[#232A36] rounded-2xl p-6 space-y-4"
        >
          <h3 className="font-display text-2xl font-bold text-white">
            Edit Player Profile
          </h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">
                Username
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#090B0E] border border-[#232A36] text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">
                Free Fire UID
              </label>
              <input
                type="text"
                required
                inputMode="numeric"
                value={ffUid}
                onChange={(e) => setFfUid(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#090B0E] border border-[#232A36] text-sm font-mono text-white"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">
              Update Profile Photo (Optional)
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setAvatarFile(e.target.files?.[0] ?? null)}
              className="text-xs text-slate-300"
            />
          </div>
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={saving}
              className="px-5 h-11 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-5 h-11 rounded-xl bg-[#171C26] text-slate-300 text-sm"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#11151C] border border-[#232A36] rounded-2xl p-5">
          <p className="text-xs text-slate-400">Total Matches</p>
          <p className="font-display text-3xl font-bold tabular-nums text-white mt-1">
            {profile?.totalMatches ?? 0}
          </p>
        </div>
        <div className="bg-[#11151C] border border-[#232A36] rounded-2xl p-5">
          <p className="text-xs text-slate-400">Booyah Wins</p>
          <p className="font-display text-3xl font-bold tabular-nums text-amber-400 mt-1">
            {profile?.wins ?? 0}
          </p>
        </div>
        <div className="bg-[#11151C] border border-[#232A36] rounded-2xl p-5">
          <p className="text-xs text-slate-400">Total Eliminations</p>
          <p className="font-display text-3xl font-bold tabular-nums text-emerald-400 mt-1">
            {profile?.totalKills ?? 0}
          </p>
        </div>
        <div className="bg-[#11151C] border border-[#232A36] rounded-2xl p-5">
          <p className="text-xs text-slate-400">Season Points</p>
          <p className="font-display text-3xl font-bold tabular-nums text-white mt-1">
            {profile?.totalPoints ?? 0}
          </p>
        </div>
      </div>

      {/* Tournament History */}
      <div className="bg-[#11151C] border border-[#232A36] rounded-2xl p-6 space-y-4">
        <h3 className="font-display text-2xl font-bold text-white flex items-center gap-2">
          <Trophy className="w-5 h-5 text-amber-400" />
          Tournament History
        </h3>
        {myHistory.length === 0 ? (
          <p className="text-sm text-slate-400">
            No completed tournament results recorded for your UID yet.
          </p>
        ) : (
          <div className="divide-y divide-[#1D2330]">
            {myHistory.map((r) => (
              <div
                key={r.resultId}
                className="py-3 flex items-center justify-between text-sm"
              >
                <div>
                  <p className="font-semibold text-white">{r.tournamentTitle}</p>
                  <p className="text-xs text-slate-400">
                    Rank #{r.placement} · {r.kills} kills · {r.points} pts
                  </p>
                </div>
                <span className="font-bold tabular-nums text-amber-400">
                  PKR {r.prizeWon.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
