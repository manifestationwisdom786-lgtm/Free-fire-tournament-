import 'package:flutter/material.dart';
import '../../core/theme/app_theme.dart';
import '../../models/tournament_model.dart';
import '../../services/firebase_service.dart';
import '../../widgets/tournament_card.dart';
import '../leaderboard/leaderboard_screen.dart';
import '../notifications/notifications_screen.dart';
import '../tournaments/tournament_detail_screen.dart';

class HomeScreen extends StatefulWidget {
  final ValueChanged<int> onNavigateTab;

  const HomeScreen({super.key, required this.onNavigateTab});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  String _modeFilter = 'all';

  @override
  Widget build(BuildContext context) {
    final uid = FirebaseService.instance.currentUser?.uid;
    if (uid == null) return const SizedBox.shrink();

    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'FF TOURNAMENT PRO',
              style: Theme.of(context).textTheme.headlineSmall,
            ),
            const Text(
              'Pakistan Standard Time (PKT)',
              style: TextStyle(fontSize: 11, color: AppColors.textSecondary),
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'Leaderboard',
            icon: const Icon(Icons.leaderboard_outlined),
            onPressed: () {
              Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const LeaderboardScreen()),
              );
            },
          ),
          IconButton(
            tooltip: 'Notifications',
            icon: const Icon(Icons.notifications_outlined),
            onPressed: () {
              Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const NotificationsScreen()),
              );
            },
          ),
        ],
      ),
      body: StreamBuilder<UserAccount?>(
        stream: FirebaseService.instance.watchUserAccount(uid),
        builder: (context, userSnap) {
          final user = userSnap.data;
          return StreamBuilder<List<RegistrationModel>>(
            stream: FirebaseService.instance.watchMyRegistrations(uid),
            builder: (context, regSnap) {
              final regMap = {
                for (final r in (regSnap.data ?? const <RegistrationModel>[]))
                  r.tournamentId: r
              };
              return StreamBuilder<List<TournamentModel>>(
                stream: FirebaseService.instance.watchTournaments(),
                builder: (context, tourSnap) {
                  if (tourSnap.connectionState == ConnectionState.waiting) {
                    return const Center(
                      child:
                          CircularProgressIndicator(color: AppColors.neonGreen),
                    );
                  }
                  if (tourSnap.hasError) {
                    return Center(
                      child: Text('Error loading arena: ${tourSnap.error}'),
                    );
                  }

                  final all = tourSnap.data ?? const <TournamentModel>[];
                  final filtered = _modeFilter == 'all'
                      ? all
                      : all.where((t) => t.mode == _modeFilter).toList();
                  final featured =
                      filtered.where((t) => t.featured).toList();
                  final live =
                      filtered.where((t) => t.status == 'live').toList();
                  final upcoming =
                      filtered.where((t) => t.status == 'upcoming').toList();
                  final completed =
                      filtered.where((t) => t.status == 'completed').toList();

                  return ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      // Quick Shortcuts: Profile & Wallet
                      Row(
                        children: [
                          Expanded(
                            child: _ShortcutTile(
                              title: user?.username ?? 'Player',
                              subtitle: 'UID: ${user?.freeFireUid ?? "---"}',
                              icon: Icons.person_outline,
                              accent: AppColors.neonGreen,
                              onTap: () => widget.onNavigateTab(4),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: _ShortcutTile(
                              title:
                                  'PKR ${(user?.walletBalance ?? 0).toStringAsFixed(0)}',
                              subtitle: 'Wallet Balance',
                              icon: Icons.account_balance_wallet_outlined,
                              accent: AppColors.goldPrize,
                              onTap: () => widget.onNavigateTab(3),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 18),

                      // Mode Category Filter
                      SingleChildScrollView(
                        scrollDirection: Axis.horizontal,
                        child: Row(
                          children: ['all', 'solo', 'duo', 'squad']
                              .map((mode) {
                            final selected = _modeFilter == mode;
                            return Padding(
                              padding: const EdgeInsets.only(right: 8),
                              child: ChoiceChip(
                                label: Text(mode.toUpperCase()),
                                selected: selected,
                                selectedColor: AppColors.neonGreen,
                                labelStyle: TextStyle(
                                  color: selected
                                      ? AppColors.obsidian
                                      : AppColors.textPrimary,
                                  fontWeight: FontWeight.w700,
                                ),
                                onSelected: (_) =>
                                    setState(() => _modeFilter = mode),
                              ),
                            );
                          }).toList(),
                        ),
                      ),
                      const SizedBox(height: 18),

                      if (featured.isNotEmpty) ...[
                        _SectionHeader(
                          title: 'Featured Tournaments',
                          actionLabel: 'All',
                          onAction: () => widget.onNavigateTab(1),
                        ),
                        const SizedBox(height: 10),
                        ...featured.take(2).map(
                              (t) => TournamentCard(
                                tournament: t,
                                registration: regMap[t.tournamentId],
                                onTap: () => _openDetail(context, t),
                              ),
                            ),
                        const SizedBox(height: 12),
                      ],

                      if (live.isNotEmpty) ...[
                        const _SectionHeader(title: 'Live Matches'),
                        const SizedBox(height: 10),
                        ...live.map(
                          (t) => TournamentCard(
                            tournament: t,
                            registration: regMap[t.tournamentId],
                            onTap: () => _openDetail(context, t),
                          ),
                        ),
                        const SizedBox(height: 12),
                      ],

                      const _SectionHeader(title: 'Upcoming Tournaments'),
                      const SizedBox(height: 10),
                      if (upcoming.isEmpty)
                        const _EmptyNotice(
                          message:
                              'No upcoming tournaments in this category yet.',
                        )
                      else
                        ...upcoming.map(
                          (t) => TournamentCard(
                            tournament: t,
                            registration: regMap[t.tournamentId],
                            onTap: () => _openDetail(context, t),
                          ),
                        ),

                      if (completed.isNotEmpty) ...[
                        const SizedBox(height: 12),
                        const _SectionHeader(title: 'Completed Tournaments'),
                        const SizedBox(height: 10),
                        ...completed.take(3).map(
                              (t) => TournamentCard(
                                tournament: t,
                                registration: regMap[t.tournamentId],
                                onTap: () => _openDetail(context, t),
                              ),
                            ),
                      ],
                    ],
                  );
                },
              );
            },
          );
        },
      ),
    );
  }

  void _openDetail(BuildContext context, TournamentModel tournament) {
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) =>
            TournamentDetailScreen(tournamentId: tournament.tournamentId),
      ),
    );
  }
}

class _ShortcutTile extends StatelessWidget {
  final String title;
  final String subtitle;
  final IconData icon;
  final Color accent;
  final VoidCallback onTap;

  const _ShortcutTile({
    required this.title,
    required this.subtitle,
    required this.icon,
    required this.accent,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: AppColors.charcoal,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: AppColors.borderSubtle),
        ),
        child: Row(
          children: [
            Icon(icon, color: accent, size: 22),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontWeight: FontWeight.w700,
                      fontSize: 14,
                    ),
                  ),
                  Text(
                    subtitle,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 11,
                      color: AppColors.textSecondary,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _SectionHeader extends StatelessWidget {
  final String title;
  final String? actionLabel;
  final VoidCallback? onAction;

  const _SectionHeader({
    required this.title,
    this.actionLabel,
    this.onAction,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(title, style: Theme.of(context).textTheme.headlineSmall),
        if (actionLabel != null && onAction != null)
          TextButton(onPressed: onAction, child: Text(actionLabel!)),
      ],
    );
  }
}

class _EmptyNotice extends StatelessWidget {
  final String message;

  const _EmptyNotice({required this.message});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: AppColors.charcoal,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.borderSubtle),
      ),
      child: Text(
        message,
        style: const TextStyle(color: AppColors.textSecondary),
      ),
    );
  }
}
