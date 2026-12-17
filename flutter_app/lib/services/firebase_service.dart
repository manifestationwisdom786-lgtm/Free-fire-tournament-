import 'dart:io';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_storage/firebase_storage.dart';
import '../firebase_options.dart';
import '../models/tournament_model.dart';

class FirebaseService {
  FirebaseService._();
  static final FirebaseService instance = FirebaseService._();

  FirebaseAuth get auth => FirebaseAuth.instance;

  FirebaseFirestore get db => FirebaseFirestore.instanceFor(
        app: Firebase.app(),
        databaseId: DefaultFirebaseOptions.firestoreDatabaseId,
      );

  FirebaseStorage get storage => FirebaseStorage.instance;
  FirebaseFunctions get functions => FirebaseFunctions.instance;

  User? get currentUser => auth.currentUser;
  Stream<User?> get authStateChanges => auth.authStateChanges();

  Future<void> signUp({
    required String email,
    required String password,
    required String username,
    required String freeFireUid,
    File? avatarFile,
  }) async {
    final credential = await auth.createUserWithEmailAndPassword(
      email: email.trim(),
      password: password,
    );
    final user = credential.user;
    if (user == null) {
      throw Exception('Account creation failed.');
    }

    String? photoUrl;
    if (avatarFile != null) {
      photoUrl = await _uploadAvatar(user.uid, avatarFile);
    }

    final batch = db.batch();
    final userRef = db.collection('users').doc(user.uid);
    final profileRef = db.collection('playerProfiles').doc(user.uid);

    batch.set(userRef, {
      'uid': user.uid,
      'email': email.trim(),
      'username': username.trim(),
      'freeFireUid': freeFireUid.trim(),
      if (photoUrl != null) 'photoUrl': photoUrl,
      'walletBalance': 0,
      'role': 'player',
      'createdAt': FieldValue.serverTimestamp(),
      'updatedAt': FieldValue.serverTimestamp(),
    });

    batch.set(profileRef, {
      'uid': user.uid,
      'username': username.trim(),
      'freeFireUid': freeFireUid.trim(),
      if (photoUrl != null) 'photoUrl': photoUrl,
      'totalMatches': 0,
      'wins': 0,
      'totalKills': 0,
      'totalPoints': 0,
      'rankTier': 'Gold I',
      'updatedAt': FieldValue.serverTimestamp(),
    });

    await batch.commit();
    await user.sendEmailVerification();
  }

  Future<void> signIn({
    required String email,
    required String password,
  }) async {
    await auth.signInWithEmailAndPassword(
      email: email.trim(),
      password: password,
    );
  }

  Future<void> sendPasswordReset(String email) async {
    await auth.sendPasswordResetEmail(email: email.trim());
  }

  Future<void> signOut() async {
    await auth.signOut();
  }

  Future<String> _uploadAvatar(String uid, File file) async {
    final ref = storage.ref().child('avatars/$uid/avatar.jpg');
    await ref.putFile(file);
    return ref.getDownloadURL();
  }

  Future<String> uploadPaymentProof(String uid, File file) async {
    final name = 'proof_${DateTime.now().millisecondsSinceEpoch}.jpg';
    final ref = storage.ref().child('payment_proofs/$uid/$name');
    await ref.putFile(file);
    return ref.getDownloadURL();
  }

  Future<void> updateProfile({
    required String username,
    required String freeFireUid,
    File? newAvatar,
  }) async {
    final uid = currentUser?.uid;
    if (uid == null) throw Exception('Authentication required.');

    String? photoUrl;
    if (newAvatar != null) {
      photoUrl = await _uploadAvatar(uid, newAvatar);
    }

    final batch = db.batch();
    final updates = <String, dynamic>{
      'username': username.trim(),
      'freeFireUid': freeFireUid.trim(),
      'updatedAt': FieldValue.serverTimestamp(),
      if (photoUrl != null) 'photoUrl': photoUrl,
    };

    batch.update(db.collection('users').doc(uid), updates);
    batch.update(db.collection('playerProfiles').doc(uid), updates);
    await batch.commit();
  }

  Stream<UserAccount?> watchUserAccount(String uid) {
    return db.collection('users').doc(uid).snapshots().map((doc) {
      if (!doc.exists) return null;
      return UserAccount.fromDoc(doc);
    });
  }

  Stream<PlayerProfile?> watchPlayerProfile(String uid) {
    return db.collection('playerProfiles').doc(uid).snapshots().map((doc) {
      if (!doc.exists) return null;
      return PlayerProfile.fromDoc(doc);
    });
  }

  Stream<List<TournamentModel>> watchTournaments() {
    final epoch = Timestamp.fromDate(DateTime.utc(2020, 1, 1));
    return db
        .collection('tournaments')
        .where('matchAt', isGreaterThan: epoch)
        .orderBy('matchAt')
        .limit(50)
        .snapshots()
        .map((snap) => snap.docs.map(TournamentModel.fromDoc).toList());
  }

  Stream<List<RegistrationModel>> watchMyRegistrations(String uid) {
    return db
        .collection('registrations')
        .where('userId', isEqualTo: uid)
        .limit(50)
        .snapshots()
        .map((snap) {
      final list = snap.docs.map(RegistrationModel.fromDoc).toList();
      list.sort((a, b) => b.createdAt.compareTo(a.createdAt));
      return list;
    });
  }

  Future<void> registerForTournament({
    required TournamentModel tournament,
    required String freeFireUid,
    required String username,
    String? teamName,
  }) async {
    final uid = currentUser?.uid;
    if (uid == null) throw Exception('Please sign in first.');

    if (tournament.entryFee > 0) {
      // Paid entry fees are validated and deducted atomically server-side
      final callable = functions.httpsCallable('joinTournament');
      await callable.call({
        'tournamentId': tournament.tournamentId,
        'freeFireUid': freeFireUid.trim(),
        'playerUsername': username.trim(),
        if (teamName != null && teamName.trim().isNotEmpty)
          'teamName': teamName.trim(),
      });
      return;
    }

    // Free tournament registration using deterministic ID to block duplicates
    final regId = '${tournament.tournamentId}_$uid';
    final regRef = db.collection('registrations').doc(regId);
    final existing = await regRef.get();
    if (existing.exists) {
      throw Exception('You have already registered for this tournament.');
    }

    await regRef.set({
      'registrationId': regId,
      'tournamentId': tournament.tournamentId,
      'userId': uid,
      'playerUsername': username.trim(),
      'freeFireUid': freeFireUid.trim(),
      if (teamName != null && teamName.trim().isNotEmpty)
        'teamName': teamName.trim(),
      'mode': tournament.mode,
      'status': 'pending',
      'entryFeePaid': 0,
      'createdAt': FieldValue.serverTimestamp(),
      'updatedAt': FieldValue.serverTimestamp(),
    });
  }

  Future<RoomCredential?> fetchRoomCredentials(String tournamentId) async {
    try {
      final doc = await db
          .collection('tournaments')
          .doc(tournamentId)
          .collection('privateCredentials')
          .doc('room')
          .get();
      if (!doc.exists) return null;
      return RoomCredential.fromDoc(doc);
    } on FirebaseException catch (e) {
      if (e.code == 'permission-denied') {
        return null;
      }
      rethrow;
    }
  }

  Stream<List<TransactionRequestModel>> watchWalletTransactions(String uid) {
    return db
        .collection('transactionRequests')
        .where('userId', isEqualTo: uid)
        .limit(50)
        .snapshots()
        .map((snap) {
      final list = snap.docs.map(TransactionRequestModel.fromDoc).toList();
      list.sort((a, b) => b.createdAt.compareTo(a.createdAt));
      return list;
    });
  }

  Future<void> submitTransactionRequest({
    required String type,
    required String method,
    required double amount,
    required String referenceNumber,
    required String accountNumber,
    required String accountTitle,
    File? proofFile,
  }) async {
    final uid = currentUser?.uid;
    if (uid == null) throw Exception('Please sign in first.');

    String? proofUrl;
    if (proofFile != null) {
      proofUrl = await uploadPaymentProof(uid, proofFile);
    }

    final reqRef = db.collection('transactionRequests').doc();
    await reqRef.set({
      'requestId': reqRef.id,
      'userId': uid,
      'type': type,
      'method': method,
      'amount': amount,
      'referenceNumber': referenceNumber.trim(),
      'accountNumber': accountNumber.trim(),
      'accountTitle': accountTitle.trim(),
      if (proofUrl != null) 'proofUrl': proofUrl,
      'demoMode': true,
      'status': 'pending',
      'createdAt': FieldValue.serverTimestamp(),
      'updatedAt': FieldValue.serverTimestamp(),
    });
  }

  Stream<List<PlayerProfile>> watchPlayerLeaderboard() {
    return db
        .collection('playerProfiles')
        .where('totalPoints', isGreaterThanOrEqualTo: 0)
        .orderBy('totalPoints', descending: true)
        .limit(50)
        .snapshots()
        .map((snap) => snap.docs.map(PlayerProfile.fromDoc).toList());
  }

  Stream<List<TeamModel>> watchTeamLeaderboard() {
    return db
        .collection('teams')
        .where('totalPoints', isGreaterThanOrEqualTo: 0)
        .orderBy('totalPoints', descending: true)
        .limit(50)
        .snapshots()
        .map((snap) => snap.docs.map(TeamModel.fromDoc).toList());
  }

  Stream<List<TournamentResultModel>> watchMatchResults() {
    final epoch = Timestamp.fromDate(DateTime.utc(2020, 1, 1));
    return db
        .collection('tournamentResults')
        .where('verifiedAt', isGreaterThan: epoch)
        .orderBy('verifiedAt', descending: true)
        .limit(50)
        .snapshots()
        .map((snap) => snap.docs.map(TournamentResultModel.fromDoc).toList());
  }

  Stream<List<NotificationModel>> watchNotifications(String uid) {
    return db
        .collection('notifications')
        .where('userId', isEqualTo: uid)
        .limit(40)
        .snapshots()
        .map((snap) {
      final list = snap.docs.map(NotificationModel.fromDoc).toList();
      list.sort((a, b) => b.createdAt.compareTo(a.createdAt));
      return list;
    });
  }

  Future<void> markNotificationRead(String notificationId) async {
    await db.collection('notifications').doc(notificationId).update({
      'read': true,
    });
  }
}
