import 'package:flutter/material.dart';
import '../../core/theme/app_theme.dart';
import '../../models/tournament_model.dart';
import '../../services/firebase_service.dart';
import '../../widgets/tournament_card.dart';
import 'tournament_detail_screen.dart';

class TournamentsScreen extends StatefulWidget {
  const TournamentsScreen({super.key});

  @override
  State<TournamentsScreen> createState() => _TournamentsScreenState();
}

class _TournamentsScreenState extends State<TournamentsScreen> {
  String _statusFilter = 'upcoming';
  String _modeFilter = 'all';

  @override
  Widget build(BuildContext context) {
    final uid = FirebaseService.instance.currentUser?.uid;
    if (uid == null) return const SizedBox.shrink();

    return Scaffold(
      appBar: AppBar(title: const Text('Tournaments')),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
            child: SegmentedButton<String>(
              segments: const [
                ButtonSegment(value: 'upcoming', label: Text('Upcoming')),
                ButtonSegment(value: 'live', label: Text('Live')),
                ButtonSegment(value: 'completed', label: Text('Completed')),
              ],
              selected: {_statusFilter},
              onSelectionChanged: (v) =>
                  setState(() => _statusFilter = v.first),
            ),
          ),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
            child: Row(
              children: ['all', 'solo', 'duo', 'squad'].map((mode) {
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
                    onSelected: (_) => setState(() => _modeFilter = mode),
                  ),
                );
              }).toList(),
            ),
          ),
          Expanded(
            child: StreamBuilder<List<RegistrationModel>>(
              stream: FirebaseService.instance.watchMyRegistrations(uid),
              builder: (context, regSnap) {
                final regMap = {
                  for (final r
                      in (regSnap.data ?? const <RegistrationModel>[]))
                    r.tournamentId: r
                };
                return StreamBuilder<List<TournamentModel>>(
                  stream: FirebaseService.instance.watchTournaments(),
                  builder: (context, tourSnap) {
                    if (tourSnap.connectionState == ConnectionState.waiting) {
                      return const Center(
                        child: CircularProgressIndicator(
                          color: AppColors.neonGreen,
                        ),
                      );
                    }
                    final list = (tourSnap.data ?? const <TournamentModel>[])
                        .where((t) =>
                            t.status == _statusFilter &&
                            (_modeFilter == 'all' || t.mode == _modeFilter))
                        .toList();

                    if (list.isEmpty) {
                      return const Center(
                        child: Text(
                          'No tournaments match your current filters.',
                          style: TextStyle(color: AppColors.textSecondary),
                        ),
                      );
                    }

                    return ListView.builder(
                      padding: const EdgeInsets.all(16),
                      itemCount: list.length,
                      itemBuilder: (context, index) {
                        final item = list[index];
                        return TournamentCard(
                          tournament: item,
                          registration: regMap[item.tournamentId],
                          onTap: () {
                            Navigator.push(
                              context,
                              MaterialPageRoute(
                                builder: (_) => TournamentDetailScreen(
                                  tournamentId: item.tournamentId,
                                ),
                              ),
                            );
                          },
                        );
                      },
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
