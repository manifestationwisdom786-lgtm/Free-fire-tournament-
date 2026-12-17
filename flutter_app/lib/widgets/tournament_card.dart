import 'package:flutter/material.dart';
import '../core/theme/app_theme.dart';
import '../core/utils/pkt_time.dart';
import '../models/tournament_model.dart';
import 'countdown_badge.dart';

class TournamentCard extends StatelessWidget {
  final TournamentModel tournament;
  final RegistrationModel? registration;
  final VoidCallback onTap;
  final VoidCallback? onJoinPressed;

  const TournamentCard({
    super.key,
    required this.tournament,
    this.registration,
    required this.onTap,
    this.onJoinPressed,
  });

  Color _statusColor(String status) {
    switch (status) {
      case 'live':
        return AppColors.neonGreen;
      case 'completed':
        return AppColors.textSecondary;
      default:
        return AppColors.goldPrize;
    }
  }

  @override
  Widget build(BuildContext context) {
    final filled = (tournament.totalSlots - tournament.availableSlots)
        .clamp(0, tournament.totalSlots);
    final fillRatio =
        tournament.totalSlots > 0 ? filled / tournament.totalSlots : 0.0;
    final regClosed = PktTime.nowPkt().isAfter(PktTime.toPkt(tournament.registrationCloseAt));
    final isFull = tournament.availableSlots <= 0;

    return Card(
      margin: const EdgeInsets.only(bottom: 14),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    '${tournament.mode.toUpperCase()} · ${tournament.mapName}',
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: AppColors.textSecondary,
                    ),
                  ),
                  Text(
                    tournament.status.toUpperCase(),
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: _statusColor(tournament.status),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                tournament.title,
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                      fontSize: 18,
                      fontWeight: FontWeight.w700,
                    ),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: _MetricBlock(
                      label: 'Prize Pool',
                      value: 'PKR ${tournament.prizePool.toStringAsFixed(0)}',
                      valueColor: AppColors.goldPrize,
                    ),
                  ),
                  Expanded(
                    child: _MetricBlock(
                      label: 'Entry Fee',
                      value: tournament.entryFee <= 0
                          ? 'FREE'
                          : 'PKR ${tournament.entryFee.toStringAsFixed(0)}',
                      valueColor: AppColors.textPrimary,
                    ),
                  ),
                  Expanded(
                    child: _MetricBlock(
                      label: 'Slots Left',
                      value: '${tournament.availableSlots}/${tournament.totalSlots}',
                      valueColor: tournament.availableSlots > 0
                          ? AppColors.neonGreen
                          : AppColors.dangerRed,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              ClipRRect(
                borderRadius: BorderRadius.circular(4),
                child: LinearProgressIndicator(
                  value: fillRatio,
                  minHeight: 6,
                  backgroundColor: AppColors.surfaceElevated,
                  valueColor:
                      const AlwaysStoppedAnimation<Color>(AppColors.neonGreen),
                ),
              ),
              const SizedBox(height: 12),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${PktTime.formatDate(tournament.matchAt)} · ${PktTime.formatTime(tournament.matchAt)}',
                        style: const TextStyle(
                          fontSize: 12,
                          color: AppColors.textSecondary,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        'Reg closes: ${PktTime.formatShortDateTime(tournament.registrationCloseAt)}',
                        style: const TextStyle(
                          fontSize: 11,
                          color: AppColors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                  if (tournament.status == 'upcoming')
                    CountdownText(
                      targetTime: tournament.matchAt,
                      prefix: 'Starts in ',
                    ),
                ],
              ),
              const SizedBox(height: 14),
              if (registration != null)
                SizedBox(
                  width: double.infinity,
                  height: 44,
                  child: OutlinedButton(
                    onPressed: onTap,
                    style: OutlinedButton.styleFrom(
                      side: BorderSide(
                        color: registration!.status == 'approved'
                            ? AppColors.neonGreen
                            : registration!.status == 'rejected'
                                ? AppColors.dangerRed
                                : AppColors.goldPrize,
                      ),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    child: Text(
                      'Registered (${registration!.status.toUpperCase()}) · View Match',
                      style: TextStyle(
                        fontWeight: FontWeight.w700,
                        color: registration!.status == 'approved'
                            ? AppColors.neonGreen
                            : registration!.status == 'rejected'
                                ? AppColors.dangerRed
                                : AppColors.goldPrize,
                      ),
                    ),
                  ),
                )
              else
                ElevatedButton(
                  onPressed: (tournament.status == 'upcoming' &&
                          !regClosed &&
                          !isFull)
                      ? (onJoinPressed ?? onTap)
                      : onTap,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: (tournament.status == 'upcoming' &&
                            !regClosed &&
                            !isFull)
                        ? AppColors.neonGreen
                        : AppColors.surfaceElevated,
                    foregroundColor: (tournament.status == 'upcoming' &&
                            !regClosed &&
                            !isFull)
                        ? AppColors.obsidian
                        : AppColors.textSecondary,
                  ),
                  child: Text(
                    tournament.status == 'completed'
                        ? 'View Results'
                        : regClosed
                            ? 'Registration Closed'
                            : isFull
                                ? 'Slots Full'
                                : 'Join Tournament',
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _MetricBlock extends StatelessWidget {
  final String label;
  final String value;
  final Color valueColor;

  const _MetricBlock({
    required this.label,
    required this.value,
    required this.valueColor,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: const TextStyle(fontSize: 11, color: AppColors.textSecondary),
        ),
        const SizedBox(height: 2),
        Text(
          value,
          style: TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.w700,
            color: valueColor,
          ),
        ),
      ],
    );
  }
}
