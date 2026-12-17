import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/pkt_time.dart';
import '../../models/tournament_model.dart';
import '../../services/firebase_service.dart';
import '../../widgets/countdown_badge.dart';

class TournamentDetailScreen extends StatefulWidget {
  final String tournamentId;

  const TournamentDetailScreen({super.key, required this.tournamentId});

  @override
  State<TournamentDetailScreen> createState() => _TournamentDetailScreenState();
}

class _TournamentDetailScreenState extends State<TournamentDetailScreen> {
  bool _submitting = false;
  RoomCredential? _roomCredential;
  bool _loadingRoom = false;

  Future<void> _loadRoomIfEligible(
      TournamentModel t, RegistrationModel? reg) async {
    if (reg == null || reg.status != 'approved') return;
    final released = !PktTime.nowPkt().isBefore(PktTime.toPkt(t.roomReleaseAt));
    if (!released || _roomCredential != null || _loadingRoom) return;

    setState(() => _loadingRoom = true);
    try {
      final cred =
          await FirebaseService.instance.fetchRoomCredentials(t.tournamentId);
      if (mounted) setState(() => _roomCredential = cred);
    } finally {
      if (mounted) setState(() => _loadingRoom = false);
    }
  }

  Future<void> _showJoinDialog(
      TournamentModel tournament, UserAccount user) async {
    final ffUidCtrl = TextEditingController(text: user.freeFireUid);
    final teamCtrl = TextEditingController();
    final formKey = GlobalKey<FormState>();

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.charcoal,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(
          20,
          20,
          20,
          MediaQuery.of(ctx).viewInsets.bottom + 24,
        ),
        child: Form(
          key: formKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Confirm Tournament Registration',
                style: Theme.of(context).textTheme.headlineSmall,
              ),
              const SizedBox(height: 6),
              Text(
                'Entry Fee: ${tournament.entryFee <= 0 ? "FREE" : "PKR ${tournament.entryFee.toStringAsFixed(0)}"} · Wallet Balance: PKR ${user.walletBalance.toStringAsFixed(0)}',
                style: const TextStyle(color: AppColors.textSecondary),
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: ffUidCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(
                  labelText: 'Player Free Fire UID',
                ),
                validator: (v) {
                  final trimmed = v?.trim() ?? '';
                  if (!RegExp(r'^[0-9]{6,16}$').hasMatch(trimmed)) {
                    return 'Enter a valid 6–16 digit Free Fire UID';
                  }
                  return null;
                },
              ),
              if (tournament.mode != 'solo') ...[
                const SizedBox(height: 12),
                TextFormField(
                  controller: teamCtrl,
                  decoration: InputDecoration(
                    labelText: '${tournament.mode.toUpperCase()} Team Name',
                  ),
                  validator: (v) => (v == null || v.trim().length < 2)
                      ? 'Enter your team name'
                      : null,
                ),
              ],
              const SizedBox(height: 18),
              ElevatedButton(
                onPressed: _submitting
                    ? null
                    : () async {
                        if (!formKey.currentState!.validate()) return;
                        setState(() => _submitting = true);
                        try {
                          await FirebaseService.instance.registerForTournament(
                            tournament: tournament,
                            freeFireUid: ffUidCtrl.text,
                            username: user.username,
                            teamName: teamCtrl.text,
                          );
                          if (ctx.mounted) Navigator.pop(ctx);
                          if (mounted) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(
                                content: Text(
                                  'Registration submitted! Track status in My Matches.',
                                ),
                              ),
                            );
                          }
                        } catch (e) {
                          if (mounted) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(
                                content: Text(e
                                    .toString()
                                    .replaceFirst('Exception: ', '')),
                              ),
                            );
                          }
                        } finally {
                          if (mounted) setState(() => _submitting = false);
                        }
                      },
                child: Text(_submitting ? 'Submitting...' : 'Confirm Join'),
              ),
            ],
          ),
        ),
      ),
    );
    ffUidCtrl.dispose();
    teamCtrl.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final uid = FirebaseService.instance.currentUser?.uid;
    if (uid == null) return const SizedBox.shrink();

    return Scaffold(
      appBar: AppBar(title: const Text('Match Lobby')),
      body: StreamBuilder<DocumentSnapshot<Map<String, dynamic>>>(
        stream: FirebaseService.instance.db
            .collection('tournaments')
            .doc(widget.tournamentId)
            .snapshots(),
        builder: (context, tSnap) {
          if (!tSnap.hasData || !tSnap.data!.exists) {
            return const Center(
              child: CircularProgressIndicator(color: AppColors.neonGreen),
            );
          }
          final tournament = TournamentModel.fromDoc(tSnap.data!);

          return StreamBuilder<UserAccount?>(
            stream: FirebaseService.instance.watchUserAccount(uid),
            builder: (context, userSnap) {
              final user = userSnap.data;
              return StreamBuilder<DocumentSnapshot<Map<String, dynamic>>>(
                stream: FirebaseService.instance.db
                    .collection('registrations')
                    .doc('${tournament.tournamentId}_$uid')
                    .snapshots(),
                builder: (context, regSnap) {
                  final reg = (regSnap.hasData && regSnap.data!.exists)
                      ? RegistrationModel.fromDoc(regSnap.data!)
                      : null;

                  _loadRoomIfEligible(tournament, reg);
                  final releaseReached = !PktTime.nowPkt()
                      .isBefore(PktTime.toPkt(tournament.roomReleaseAt));
                  final regClosed = PktTime.nowPkt()
                      .isAfter(PktTime.toPkt(tournament.registrationCloseAt));

                  return ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      Container(
                        padding: const EdgeInsets.all(18),
                        decoration: BoxDecoration(
                          color: AppColors.charcoal,
                          borderRadius: BorderRadius.circular(18),
                          border: Border.all(color: AppColors.borderSubtle),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              '${tournament.mode.toUpperCase()} · ${tournament.mapName} · ${tournament.status.toUpperCase()}',
                              style: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                color: AppColors.neonGreen,
                              ),
                            ),
                            const SizedBox(height: 8),
                            Text(
                              tournament.title,
                              style: Theme.of(context).textTheme.displaySmall,
                            ),
                            const SizedBox(height: 14),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                _StatItem(
                                  label: 'Prize Pool',
                                  value:
                                      'PKR ${tournament.prizePool.toStringAsFixed(0)}',
                                  color: AppColors.goldPrize,
                                ),
                                _StatItem(
                                  label: 'Entry Fee',
                                  value: tournament.entryFee <= 0
                                      ? 'FREE'
                                      : 'PKR ${tournament.entryFee.toStringAsFixed(0)}',
                                  color: AppColors.textPrimary,
                                ),
                                _StatItem(
                                  label: 'Slots',
                                  value:
                                      '${tournament.availableSlots}/${tournament.totalSlots}',
                                  color: AppColors.neonGreen,
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 16),

                      // Schedule in PKT
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(16),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Match Schedule (Asia/Karachi PKT)',
                                style: Theme.of(context).textTheme.titleMedium,
                              ),
                              const SizedBox(height: 10),
                              _ScheduleRow(
                                label: 'Match Start',
                                value:
                                    '${PktTime.formatDate(tournament.matchAt)} · ${PktTime.formatTime(tournament.matchAt)}',
                              ),
                              _ScheduleRow(
                                label: 'Registration Closes',
                                value: PktTime.formatShortDateTime(
                                  tournament.registrationCloseAt,
                                ),
                              ),
                              _ScheduleRow(
                                label: 'Room ID Release',
                                value: PktTime.formatShortDateTime(
                                  tournament.roomReleaseAt,
                                ),
                              ),
                              const SizedBox(height: 8),
                              CountdownText(
                                targetTime: releaseReached
                                    ? tournament.matchAt
                                    : tournament.roomReleaseAt,
                                prefix: releaseReached
                                    ? 'Match countdown: '
                                    : 'Room release in: ',
                              ),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(height: 16),

                      // Secure Room Access Card
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(16),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Icon(
                                    (reg?.status == 'approved' &&
                                            releaseReached)
                                        ? Icons.lock_open_outlined
                                        : Icons.lock_outline,
                                    color: (reg?.status == 'approved' &&
                                            releaseReached)
                                        ? AppColors.neonGreen
                                        : AppColors.goldPrize,
                                  ),
                                  const SizedBox(width: 8),
                                  Text(
                                    'Room Access Credentials',
                                    style:
                                        Theme.of(context).textTheme.titleMedium,
                                  ),
                                ],
                              ),
                              const SizedBox(height: 10),
                              if (reg == null)
                                const Text(
                                  'Join this tournament to request access. Room credentials stay hidden until your registration is approved and release time is reached.',
                                  style:
                                      TextStyle(color: AppColors.textSecondary),
                                )
                              else if (reg.status == 'pending')
                                const Text(
                                  'Registration pending review. Room ID and Password will unlock automatically once approved and released.',
                                  style: TextStyle(color: AppColors.goldPrize),
                                )
                              else if (reg.status == 'rejected')
                                const Text(
                                  'Your registration was rejected. Room access is restricted.',
                                  style: TextStyle(color: AppColors.dangerRed),
                                )
                              else if (!releaseReached)
                                const Text(
                                  'Your registration is APPROVED. Room credentials remain encrypted server-side until the scheduled PKT release time.',
                                  style: TextStyle(color: AppColors.neonGreen),
                                )
                              else if (_loadingRoom)
                                const CircularProgressIndicator(
                                  color: AppColors.neonGreen,
                                )
                              else if (_roomCredential == null)
                                const Text(
                                  'Waiting for room host to publish credentials...',
                                  style:
                                      TextStyle(color: AppColors.textSecondary),
                                )
                              else ...[
                                _CopyRow(
                                  label: 'Room ID',
                                  value: _roomCredential!.roomId,
                                ),
                                const SizedBox(height: 8),
                                _CopyRow(
                                  label: 'Room Password',
                                  value: _roomCredential!.roomPassword,
                                ),
                              ],
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(height: 16),

                      // Tournament Rules
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(16),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Tournament Rules',
                                style: Theme.of(context).textTheme.titleMedium,
                              ),
                              const SizedBox(height: 10),
                              if (tournament.rules.isEmpty)
                                const Text(
                                  'No emulators or third-party scripts. Join room 10 minutes before match start PKT.',
                                  style:
                                      TextStyle(color: AppColors.textSecondary),
                                )
                              else
                                ...tournament.rules.map(
                                  (r) => Padding(
                                    padding: const EdgeInsets.only(bottom: 6),
                                    child: Text(
                                      '• $r',
                                      style: const TextStyle(
                                        color: AppColors.textSecondary,
                                      ),
                                    ),
                                  ),
                                ),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(height: 20),

                      if (reg == null &&
                          tournament.status == 'upcoming' &&
                          !regClosed &&
                          tournament.availableSlots > 0 &&
                          user != null)
                        ElevatedButton(
                          onPressed: () => _showJoinDialog(tournament, user),
                          child: const Text('Join Tournament'),
                        ),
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
}

class _StatItem extends StatelessWidget {
  final String label;
  final String value;
  final Color color;

  const _StatItem({
    required this.label,
    required this.value,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label,
            style:
                const TextStyle(fontSize: 12, color: AppColors.textSecondary)),
        const SizedBox(height: 2),
        Text(value,
            style: TextStyle(
                fontSize: 17, fontWeight: FontWeight.w700, color: color)),
      ],
    );
  }
}

class _ScheduleRow extends StatelessWidget {
  final String label;
  final String value;

  const _ScheduleRow({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(color: AppColors.textSecondary)),
          Text(value,
              style: const TextStyle(
                  fontWeight: FontWeight.w600, color: AppColors.textPrimary)),
        ],
      ),
    );
  }
}

class _CopyRow extends StatelessWidget {
  final String label;
  final String value;

  const _CopyRow({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: AppColors.surfaceElevated,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(label,
                  style: const TextStyle(
                      fontSize: 11, color: AppColors.textSecondary)),
              Text(
                value,
                style: const TextStyle(
                  fontFamily: 'monospace',
                  fontSize: 16,
                  fontWeight: FontWeight.w700,
                  color: AppColors.neonGreen,
                ),
              ),
            ],
          ),
          IconButton(
            icon: const Icon(Icons.copy, size: 18),
            onPressed: () {
              Clipboard.setData(ClipboardData(text: value));
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(content: Text('$label copied')),
              );
            },
          ),
        ],
      ),
    );
  }
}
