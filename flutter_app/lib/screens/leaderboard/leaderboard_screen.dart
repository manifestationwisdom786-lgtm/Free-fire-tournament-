import 'package:flutter/material.dart';
import '../../core/theme/app_theme.dart';
import '../../models/tournament_model.dart';
import '../../services/firebase_service.dart';

class LeaderboardScreen extends StatefulWidget {
  const LeaderboardScreen({super.key});

  @override
  State<LeaderboardScreen> createState() => _LeaderboardScreenState();
}

class _LeaderboardScreenState extends State<LeaderboardScreen> {
  String _tab = 'players'; // players | teams | results

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Leaderboard & Results')),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(16),
            child: SegmentedButton<String>(
              segments: const [
                ButtonSegment(value: 'players', label: Text('Players')),
                ButtonSegment(value: 'teams', label: Text('Teams')),
                ButtonSegment(value: 'results', label: Text('Results')),
              ],
              selected: {_tab},
              onSelectionChanged: (v) => setState(() => _tab = v.first),
            ),
          ),
          Expanded(
            child: _tab == 'players'
                ? StreamBuilder<List<PlayerProfile>>(
                    stream: FirebaseService.instance.watchPlayerLeaderboard(),
                    builder: (context, snap) {
                      final items = snap.data ?? const <PlayerProfile>[];
                      if (items.isEmpty) {
                        return const Center(
                          child: Text('No ranked players yet.'),
                        );
                      }
                      return ListView.builder(
                        padding: const EdgeInsets.symmetric(horizontal: 16),
                        itemCount: items.length,
                        itemBuilder: (ctx, i) {
                          final p = items[i];
                          return Card(
                            margin: const EdgeInsets.only(bottom: 10),
                            child: ListTile(
                              leading: CircleAvatar(
                                backgroundColor: AppColors.surfaceElevated,
                                child: Text('#${i + 1}'),
                              ),
                              title: Text(p.username,
                                  style: const TextStyle(
                                      fontWeight: FontWeight.w700)),
                              subtitle: Text(
                                'UID: ${p.freeFireUid} · Wins: ${p.wins} · Kills: ${p.totalKills}',
                                style: const TextStyle(
                                    fontSize: 12,
                                    color: AppColors.textSecondary),
                              ),
                              trailing: Text(
                                '${p.totalPoints} pts',
                                style: const TextStyle(
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.goldPrize,
                                ),
                              ),
                            ),
                          );
                        },
                      );
                    },
                  )
                : _tab == 'teams'
                    ? StreamBuilder<List<TeamModel>>(
                        stream:
                            FirebaseService.instance.watchTeamLeaderboard(),
                        builder: (context, snap) {
                          final items = snap.data ?? const <TeamModel>[];
                          if (items.isEmpty) {
                            return const Center(
                              child: Text('No ranked teams yet.'),
                            );
                          }
                          return ListView.builder(
                            padding: const EdgeInsets.symmetric(horizontal: 16),
                            itemCount: items.length,
                            itemBuilder: (ctx, i) {
                              final team = items[i];
                              return Card(
                                margin: const EdgeInsets.only(bottom: 10),
                                child: ListTile(
                                  leading: CircleAvatar(
                                    backgroundColor: AppColors.surfaceElevated,
                                    child: Text('#${i + 1}'),
                                  ),
                                  title: Text('[${team.tag}] ${team.name}',
                                      style: const TextStyle(
                                          fontWeight: FontWeight.w700)),
                                  subtitle: Text(
                                    '${team.mode.toUpperCase()} · Wins: ${team.wins} · Kills: ${team.totalKills}',
                                    style: const TextStyle(
                                        fontSize: 12,
                                        color: AppColors.textSecondary),
                                  ),
                                  trailing: Text(
                                    '${team.totalPoints} pts',
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w700,
                                      color: AppColors.neonGreen,
                                    ),
                                  ),
                                ),
                              );
                            },
                          );
                        },
                      )
                    : StreamBuilder<List<TournamentResultModel>>(
                        stream: FirebaseService.instance.watchMatchResults(),
                        builder: (context, snap) {
                          final items =
                              snap.data ?? const <TournamentResultModel>[];
                          if (items.isEmpty) {
                            return const Center(
                              child: Text('No verified match results yet.'),
                            );
                          }
                          return ListView.builder(
                            padding: const EdgeInsets.symmetric(horizontal: 16),
                            itemCount: items.length,
                            itemBuilder: (ctx, i) {
                              final r = items[i];
                              return Card(
                                margin: const EdgeInsets.only(bottom: 10),
                                child: ListTile(
                                  title: Text(
                                    '#${r.placement} · ${r.teamName ?? r.playerUsername}',
                                    style: const TextStyle(
                                        fontWeight: FontWeight.w700),
                                  ),
                                  subtitle: Text(
                                    '${r.tournamentTitle} · ${r.kills} kills · ${r.points} pts',
                                    style: const TextStyle(
                                        fontSize: 12,
                                        color: AppColors.textSecondary),
                                  ),
                                  trailing: Text(
                                    'PKR ${r.prizeWon.toStringAsFixed(0)}',
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w700,
                                      color: AppColors.goldPrize,
                                    ),
                                  ),
                                ),
                              );
                            },
                          );
                        },
                      ),
          ),
        ],
      ),
    );
  }
}
