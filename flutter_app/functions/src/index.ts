import * as admin from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

admin.initializeApp();

const DATABASE_ID =
  'ai-studio-fftournamentpro-3c1295b4-8b1f-426b-85f6-e32ce031daa2';
const db = getFirestore(admin.app(), DATABASE_ID);

async function assertAdmin(uid: string, email?: string) {
  const adminDoc = await db.collection('admins').doc(uid).get();
  if (!adminDoc.exists && email !== 'manifestationwisdom786@gmail.com') {
    throw new HttpsError('permission-denied', 'Admin privileges required.');
  }
}

/**
 * Atomic, duplicate-safe tournament registration with server-side wallet deduction.
 */
export const joinTournament = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }

  const { tournamentId, freeFireUid, playerUsername, teamName } =
    request.data as {
      tournamentId: string;
      freeFireUid: string;
      playerUsername: string;
      teamName?: string;
    };

  if (!tournamentId || !/^[0-9]{6,16}$/.test(freeFireUid ?? '')) {
    throw new HttpsError('invalid-argument', 'Invalid tournament or FF UID.');
  }

  const regId = `${tournamentId}_${uid}`;
  const tourRef = db.collection('tournaments').doc(tournamentId);
  const userRef = db.collection('users').doc(uid);
  const regRef = db.collection('registrations').doc(regId);
  const notifRef = db.collection('notifications').doc();

  await db.runTransaction(async (tx) => {
    const [tourSnap, userSnap, regSnap] = await Promise.all([
      tx.get(tourRef),
      tx.get(userRef),
      tx.get(regRef),
    ]);

    if (!tourSnap.exists) {
      throw new HttpsError('not-found', 'Tournament not found.');
    }
    if (!userSnap.exists) {
      throw new HttpsError('not-found', 'User account not found.');
    }
    if (regSnap.exists) {
      throw new HttpsError(
        'already-exists',
        'Duplicate registration blocked.'
      );
    }

    const t = tourSnap.data()!;
    const u = userSnap.data()!;
    const now = admin.firestore.Timestamp.now();

    if (t.status !== 'upcoming') {
      throw new HttpsError('failed-precondition', 'Tournament is not open.');
    }
    if (t.availableSlots <= 0) {
      throw new HttpsError('resource-exhausted', 'All slots are filled.');
    }
    if (now.toMillis() > t.registrationCloseAt.toMillis()) {
      throw new HttpsError('failed-precondition', 'Registration deadline passed.');
    }

    const entryFee = Number(t.entryFee ?? 0);
    const balance = Number(u.walletBalance ?? 0);
    if (balance < entryFee) {
      throw new HttpsError('failed-precondition', 'Insufficient wallet balance.');
    }

    tx.update(userRef, {
      walletBalance: balance - entryFee,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    tx.update(tourRef, {
      availableSlots: Number(t.availableSlots) - 1,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    tx.set(regRef, {
      registrationId: regId,
      tournamentId,
      userId: uid,
      playerUsername: playerUsername.trim(),
      freeFireUid: freeFireUid.trim(),
      ...(teamName ? { teamName: teamName.trim() } : {}),
      mode: t.mode,
      status: 'pending',
      entryFeePaid: entryFee,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    tx.set(notifRef, {
      notificationId: notifRef.id,
      userId: uid,
      type: 'registration',
      title: 'Tournament Registration Received',
      body: `Your entry for ${t.title} is pending review.`,
      tournamentId,
      read: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  });

  return { ok: true, registrationId: regId };
});

/**
 * Admin-only wallet deposit/withdrawal approval or rejection.
 */
export const processTransactionRequest = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Authentication required.');
  await assertAdmin(uid, request.auth?.token.email);

  const { requestId, decision, adminNote } = request.data as {
    requestId: string;
    decision: 'approved' | 'rejected';
    adminNote?: string;
  };

  const reqRef = db.collection('transactionRequests').doc(requestId);
  await db.runTransaction(async (tx) => {
    const reqSnap = await tx.get(reqRef);
    if (!reqSnap.exists) throw new HttpsError('not-found', 'Request not found.');
    const req = reqSnap.data()!;
    if (req.status !== 'pending') {
      throw new HttpsError('failed-precondition', 'Already processed.');
    }

    const userRef = db.collection('users').doc(req.userId);
    const userSnap = await tx.get(userRef);
    if (!userSnap.exists) throw new HttpsError('not-found', 'User missing.');

    const currentBalance = Number(userSnap.data()!.walletBalance ?? 0);
    const amount = Number(req.amount);

    if (decision === 'approved') {
      if (req.type === 'withdrawal' && currentBalance < amount) {
        throw new HttpsError('failed-precondition', 'Insufficient balance.');
      }
      const nextBalance =
        req.type === 'deposit'
          ? currentBalance + amount
          : currentBalance - amount;
      tx.update(userRef, {
        walletBalance: nextBalance,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    }

    tx.update(reqRef, {
      status: decision,
      ...(adminNote ? { adminNote } : {}),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    const notifRef = db.collection('notifications').doc();
    tx.set(notifRef, {
      notificationId: notifRef.id,
      userId: req.userId,
      type: 'wallet',
      title: `Wallet ${req.type} ${decision}`,
      body: `PKR ${amount} via ${req.method} was ${decision}.`,
      read: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  });

  return { ok: true };
});

/**
 * Admin-only registration approval/rejection with automatic entry fee refund on rejection.
 */
export const reviewRegistration = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Authentication required.');
  await assertAdmin(uid, request.auth?.token.email);

  const { registrationId, decision } = request.data as {
    registrationId: string;
    decision: 'approved' | 'rejected';
  };

  const regRef = db.collection('registrations').doc(registrationId);
  await db.runTransaction(async (tx) => {
    const regSnap = await tx.get(regRef);
    if (!regSnap.exists) throw new HttpsError('not-found', 'Not found.');
    const reg = regSnap.data()!;
    if (reg.status !== 'pending') {
      throw new HttpsError('failed-precondition', 'Already reviewed.');
    }

    tx.update(regRef, {
      status: decision,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    if (decision === 'rejected') {
      const tourRef = db.collection('tournaments').doc(reg.tournamentId);
      const userRef = db.collection('users').doc(reg.userId);
      tx.update(tourRef, {
        availableSlots: admin.firestore.FieldValue.increment(1),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      if (Number(reg.entryFeePaid ?? 0) > 0) {
        tx.update(userRef, {
          walletBalance: admin.firestore.FieldValue.increment(
            Number(reg.entryFeePaid)
          ),
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }
    }

    const notifRef = db.collection('notifications').doc();
    tx.set(notifRef, {
      notificationId: notifRef.id,
      userId: reg.userId,
      type: decision === 'approved' ? 'approval' : 'rejection',
      title: `Match Registration ${decision.toUpperCase()}`,
      body:
        decision === 'approved'
          ? 'Your slot is confirmed. Room ID will unlock at scheduled PKT time.'
          : 'Your registration was rejected and any paid entry fee was refunded.',
      tournamentId: reg.tournamentId,
      read: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  });

  return { ok: true };
});
