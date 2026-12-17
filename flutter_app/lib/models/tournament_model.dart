import 'package:cloud_firestore/cloud_firestore.dart';

DateTime _parseTimestamp(dynamic value) {
  if (value is Timestamp) return value.toDate();
  if (value is DateTime) return value;
  return DateTime.now();
}

class UserAccount {
  final String uid;
  final String email;
  final String username;
  final String freeFireUid;
  final String? photoUrl;
  final double walletBalance;
  final String role;

  const UserAccount({
    required this.uid,
    required this.email,
    required this.username,
    required this.freeFireUid,
    this.photoUrl,
    required this.walletBalance,
    required this.role,
  });

  factory UserAccount.fromDoc(DocumentSnapshot<Map<String, dynamic>> doc) {
    final d = doc.data() ?? {};
    return UserAccount(
      uid: (d['uid'] as String?) ?? doc.id,
      email: (d['email'] as String?) ?? '',
      username: (d['username'] as String?) ?? 'Player',
      freeFireUid: (d['freeFireUid'] as String?) ?? '',
      photoUrl: d['photoUrl'] as String?,
      walletBalance: ((d['walletBalance'] as num?) ?? 0).toDouble(),
      role: (d['role'] as String?) ?? 'player',
    );
  }
}

class PlayerProfile {
  final String uid;
  final String username;
  final String freeFireUid;
  final String? photoUrl;
  final int totalMatches;
  final int wins;
  final int totalKills;
  final int totalPoints;
  final String rankTier;

  const PlayerProfile({
    required this.uid,
    required this.username,
    required this.freeFireUid,
    this.photoUrl,
    required this.totalMatches,
    required this.wins,
    required this.totalKills,
    required this.totalPoints,
    required this.rankTier,
  });

  factory PlayerProfile.fromDoc(DocumentSnapshot<Map<String, dynamic>> doc) {
    final d = doc.data() ?? {};
    return PlayerProfile(
      uid: (d['uid'] as String?) ?? doc.id,
      username: (d['username'] as String?) ?? 'Player',
      freeFireUid: (d['freeFireUid'] as String?) ?? '',
      photoUrl: d['photoUrl'] as String?,
      totalMatches: ((d['totalMatches'] as num?) ?? 0).toInt(),
      wins: ((d['wins'] as num?) ?? 0).toInt(),
      totalKills: ((d['totalKills'] as num?) ?? 0).toInt(),
      totalPoints: ((d['totalPoints'] as num?) ?? 0).toInt(),
      rankTier: (d['rankTier'] as String?) ?? 'Heroic',
    );
  }
}

class TournamentModel {
  final String tournamentId;
  final String title;
  final String mode; // solo, duo, squad
  final String mapName;
  final double entryFee;
  final double prizePool;
  final int totalSlots;
  final int availableSlots;
  final DateTime matchAt;
  final DateTime registrationCloseAt;
  final DateTime roomReleaseAt;
  final String status; // upcoming, live, completed, cancelled
  final bool featured;
  final String bannerKey;
  final List<String> rules;

  const TournamentModel({
    required this.tournamentId,
    required this.title,
    required this.mode,
    required this.mapName,
    required this.entryFee,
    required this.prizePool,
    required this.totalSlots,
    required this.availableSlots,
    required this.matchAt,
    required this.registrationCloseAt,
    required this.roomReleaseAt,
    required this.status,
    required this.featured,
    required this.bannerKey,
    required this.rules,
  });

  factory TournamentModel.fromDoc(DocumentSnapshot<Map<String, dynamic>> doc) {
    final d = doc.data() ?? {};
    return TournamentModel(
      tournamentId: (d['tournamentId'] as String?) ?? doc.id,
      title: (d['title'] as String?) ?? 'Tournament',
      mode: (d['mode'] as String?) ?? 'squad',
      mapName: (d['mapName'] as String?) ?? 'Bermuda',
      entryFee: ((d['entryFee'] as num?) ?? 0).toDouble(),
      prizePool: ((d['prizePool'] as num?) ?? 0).toDouble(),
      totalSlots: ((d['totalSlots'] as num?) ?? 48).toInt(),
      availableSlots: ((d['availableSlots'] as num?) ?? 0).toInt(),
      matchAt: _parseTimestamp(d['matchAt']),
      registrationCloseAt: _parseTimestamp(d['registrationCloseAt']),
      roomReleaseAt: _parseTimestamp(d['roomReleaseAt']),
      status: (d['status'] as String?) ?? 'upcoming',
      featured: (d['featured'] as bool?) ?? false,
      bannerKey: (d['bannerKey'] as String?) ?? 'arena',
      rules: List<String>.from((d['rules'] as List?) ?? const []),
    );
  }
}

class RoomCredential {
  final String tournamentId;
  final String roomId;
  final String roomPassword;
  final String serverRegion;

  const RoomCredential({
    required this.tournamentId,
    required this.roomId,
    required this.roomPassword,
    required this.serverRegion,
  });

  factory RoomCredential.fromDoc(DocumentSnapshot<Map<String, dynamic>> doc) {
    final d = doc.data() ?? {};
    return RoomCredential(
      tournamentId: (d['tournamentId'] as String?) ?? '',
      roomId: (d['roomId'] as String?) ?? '',
      roomPassword: (d['roomPassword'] as String?) ?? '',
      serverRegion: (d['serverRegion'] as String?) ?? 'PK / Singapore',
    );
  }
}

class RegistrationModel {
  final String registrationId;
  final String tournamentId;
  final String userId;
  final String playerUsername;
  final String freeFireUid;
  final String? teamName;
  final String mode;
  final String status; // pending, approved, rejected
  final double entryFeePaid;
  final DateTime createdAt;

  const RegistrationModel({
    required this.registrationId,
    required this.tournamentId,
    required this.userId,
    required this.playerUsername,
    required this.freeFireUid,
    this.teamName,
    required this.mode,
    required this.status,
    required this.entryFeePaid,
    required this.createdAt,
  });

  factory RegistrationModel.fromDoc(DocumentSnapshot<Map<String, dynamic>> doc) {
    final d = doc.data() ?? {};
    return RegistrationModel(
      registrationId: (d['registrationId'] as String?) ?? doc.id,
      tournamentId: (d['tournamentId'] as String?) ?? '',
      userId: (d['userId'] as String?) ?? '',
      playerUsername: (d['playerUsername'] as String?) ?? '',
      freeFireUid: (d['freeFireUid'] as String?) ?? '',
      teamName: d['teamName'] as String?,
      mode: (d['mode'] as String?) ?? 'squad',
      status: (d['status'] as String?) ?? 'pending',
      entryFeePaid: ((d['entryFeePaid'] as num?) ?? 0).toDouble(),
      createdAt: _parseTimestamp(d['createdAt']),
    );
  }
}

class TransactionRequestModel {
  final String requestId;
  final String userId;
  final String type; // deposit, withdrawal
  final String method; // easypaisa, jazzcash, sadapay
  final double amount;
  final String referenceNumber;
  final String accountNumber;
  final String accountTitle;
  final String? proofUrl;
  final bool demoMode;
  final String status; // pending, approved, rejected
  final String? adminNote;
  final DateTime createdAt;

  const TransactionRequestModel({
    required this.requestId,
    required this.userId,
    required this.type,
    required this.method,
    required this.amount,
    required this.referenceNumber,
    required this.accountNumber,
    required this.accountTitle,
    this.proofUrl,
    required this.demoMode,
    required this.status,
    this.adminNote,
    required this.createdAt,
  });

  factory TransactionRequestModel.fromDoc(
      DocumentSnapshot<Map<String, dynamic>> doc) {
    final d = doc.data() ?? {};
    return TransactionRequestModel(
      requestId: (d['requestId'] as String?) ?? doc.id,
      userId: (d['userId'] as String?) ?? '',
      type: (d['type'] as String?) ?? 'deposit',
      method: (d['method'] as String?) ?? 'easypaisa',
      amount: ((d['amount'] as num?) ?? 0).toDouble(),
      referenceNumber: (d['referenceNumber'] as String?) ?? '',
      accountNumber: (d['accountNumber'] as String?) ?? '',
      accountTitle: (d['accountTitle'] as String?) ?? '',
      proofUrl: d['proofUrl'] as String?,
      demoMode: (d['demoMode'] as bool?) ?? true,
      status: (d['status'] as String?) ?? 'pending',
      adminNote: d['adminNote'] as String?,
      createdAt: _parseTimestamp(d['createdAt']),
    );
  }
}

class TeamModel {
  final String teamId;
  final String name;
  final String tag;
  final String captainId;
  final String mode;
  final int wins;
  final int totalKills;
  final int totalPoints;

  const TeamModel({
    required this.teamId,
    required this.name,
    required this.tag,
    required this.captainId,
    required this.mode,
    required this.wins,
    required this.totalKills,
    required this.totalPoints,
  });

  factory TeamModel.fromDoc(DocumentSnapshot<Map<String, dynamic>> doc) {
    final d = doc.data() ?? {};
    return TeamModel(
      teamId: (d['teamId'] as String?) ?? doc.id,
      name: (d['name'] as String?) ?? 'Squad',
      tag: (d['tag'] as String?) ?? 'FF',
      captainId: (d['captainId'] as String?) ?? '',
      mode: (d['mode'] as String?) ?? 'squad',
      wins: ((d['wins'] as num?) ?? 0).toInt(),
      totalKills: ((d['totalKills'] as num?) ?? 0).toInt(),
      totalPoints: ((d['totalPoints'] as num?) ?? 0).toInt(),
    );
  }
}

class TournamentResultModel {
  final String resultId;
  final String tournamentId;
  final String tournamentTitle;
  final String userId;
  final String playerUsername;
  final String? teamName;
  final int placement;
  final int kills;
  final int points;
  final double prizeWon;
  final DateTime verifiedAt;

  const TournamentResultModel({
    required this.resultId,
    required this.tournamentId,
    required this.tournamentTitle,
    required this.userId,
    required this.playerUsername,
    this.teamName,
    required this.placement,
    required this.kills,
    required this.points,
    required this.prizeWon,
    required this.verifiedAt,
  });

  factory TournamentResultModel.fromDoc(
      DocumentSnapshot<Map<String, dynamic>> doc) {
    final d = doc.data() ?? {};
    return TournamentResultModel(
      resultId: (d['resultId'] as String?) ?? doc.id,
      tournamentId: (d['tournamentId'] as String?) ?? '',
      tournamentTitle: (d['tournamentTitle'] as String?) ?? '',
      userId: (d['userId'] as String?) ?? '',
      playerUsername: (d['playerUsername'] as String?) ?? '',
      teamName: d['teamName'] as String?,
      placement: ((d['placement'] as num?) ?? 1).toInt(),
      kills: ((d['kills'] as num?) ?? 0).toInt(),
      points: ((d['points'] as num?) ?? 0).toInt(),
      prizeWon: ((d['prizeWon'] as num?) ?? 0).toDouble(),
      verifiedAt: _parseTimestamp(d['verifiedAt']),
    );
  }
}

class NotificationModel {
  final String notificationId;
  final String userId;
  final String type;
  final String title;
  final String body;
  final String? tournamentId;
  final bool read;
  final DateTime createdAt;

  const NotificationModel({
    required this.notificationId,
    required this.userId,
    required this.type,
    required this.title,
    required this.body,
    this.tournamentId,
    required this.read,
    required this.createdAt,
  });

  factory NotificationModel.fromDoc(DocumentSnapshot<Map<String, dynamic>> doc) {
    final d = doc.data() ?? {};
    return NotificationModel(
      notificationId: (d['notificationId'] as String?) ?? doc.id,
      userId: (d['userId'] as String?) ?? '',
      type: (d['type'] as String?) ?? 'registration',
      title: (d['title'] as String?) ?? '',
      body: (d['body'] as String?) ?? '',
      tournamentId: d['tournamentId'] as String?,
      read: (d['read'] as bool?) ?? false,
      createdAt: _parseTimestamp(d['createdAt']),
    );
  }
}
