import 'package:flutter/material.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/pkt_time.dart';
import '../../models/tournament_model.dart';
import '../../services/firebase_service.dart';
import '../tournaments/tournament_detail_screen.dart';

class MyMatchesScreen extends StatelessWidget {
  const MyMatchesScreen({super.key});

  Color _badgeColor(String status) {
    switch (status) {
      case 'approved':
        return AppColors.neonGreen;
      case 'rejected':
        return AppColors.dangerRed;
      default:
        return AppColors.goldPrize;
    }
  }

  @override
  Widget build(BuildContext context) {
    final uid = FirebaseService.instance.currentUser?.uid;
    if (uid == null) return const SizedBox.shrink();

    return Scaffold(
      appBar: AppBar(title: const Text('My Matches')),
      body: StreamBuilder<List<RegistrationModel>>(
        stream: FirebaseService.instance.watchMyRegistrations(uid),
        builder: (context, regSnap) {
          if (regSnap.connectionState == ConnectionState.waiting) {
            return const Center(
              child: CircularProgressIndicator(color: AppColors.neonGreen),
            );
          }
          final regs = regSnap.data ?? const <RegistrationModel>[];
          if (regs.isEmpty) {
            return const Center(
              child: Padding(
                padding: EdgeInsets.all(24),
                child: Text(
                  'You have not joined any tournaments yet. Browse the Tournaments tab to enter a match.',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: AppColors.textSecondary),
                ),
              ),
            );
          }

          return StreamBuilder<List<TournamentModel>>(
            stream: FirebaseService.instance.watchTournaments(),
            builder: (context, tourSnap) {
              final tourMap = {
                for (final t in (tourSnap.data ?? const <TournamentModel>[]))
                  t.tournamentId: t
              };

              return ListView.builder(
                padding: const EdgeInsets.all(16),
                itemCount: regs.length,
                itemBuilder: (context, index) {
                  final reg = regs[index];
                  final t = tourMap[reg.tournamentId];
                  return Card(
                    margin: const EdgeInsets.only(bottom: 12),
                    child: ListTile(
                      contentPadding: const EdgeInsets.all(16),
                      title: Text(
                        t?.title ?? reg.tournamentId,
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                      subtitle: Padding(
                        padding: const EdgeInsets.only(top: 6),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'UID: ${reg.freeFireUid} · ${reg.mode.toUpperCase()}',
                              style: const TextStyle(
                                fontSize: 12,
                                color: AppColors.textSecondary,
                              ),
                            ),
                            if (t != null) ...[
                              const SizedBox(height: 2),
                              Text(
                                'Match: ${PktTime.formatShortDateTime(t.matchAt)}',
                                style: const TextStyle(
                                  fontSize: 12,
                                  color: AppColors.textSecondary,
                                ),
                              ),
                            ],
                            const SizedBox(height: 6),
                            Text(
                              'Registration: ${reg.status.toUpperCase()}',
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                color: _badgeColor(reg.status),
                              ),
                            ),
                          ],
                        ),
                      ),
                      trailing: const Icon(Icons.chevron_right),
                      onTap: () {
                        Navigator.push(
                          context,
                          MaterialPageRoute(
                            builder: (_) => TournamentDetailScreen(
                              tournamentId: reg.tournamentId,
                            ),
                          ),
                        );
                      },
                    ),
                  );
                },
              );
            },
          );
        },
      ),
    );
  }
}
