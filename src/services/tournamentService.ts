import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  ADMIN_EMAIL,
  auth,
  db,
  handleFirestoreError,
  OperationType,
  storage,
} from '../firebase';
import type {
  PaymentAccounts,
  PaymentMethod,
  PlayerProfile,
  Registration,
  RoomCredential,
  Tournament,
  TournamentMode,
  TransactionType,
  UserAccount,
} from '../types/tournament';

const inflightUserEnsures = new Map<string, Promise<void>>();

export async function ensureUserDocuments(params: {
  uid: string;
  email: string;
  username: string;
  freeFireUid: string;
  photoUrl?: string;
}): Promise<void> {
  const existingPromise = inflightUserEnsures.get(params.uid);
  if (existingPromise) return existingPromise;

  const task = (async () => {
    const userRef = doc(db, 'users', params.uid);
    const profileRef = doc(db, 'playerProfiles', params.uid);
    const cleanUsername = params.username.trim().slice(0, 32);
    const safeUsername = cleanUsername.length >= 3 ? cleanUsername : 'FFPlayer';
    const safePhoto =
      params.photoUrl && params.photoUrl.length <= 500
        ? params.photoUrl
        : undefined;

    try {
      const [userSnap, profileSnap] = await Promise.all([
        getDoc(userRef),
        getDoc(profileRef),
      ]);
      if (!userSnap.exists() || !profileSnap.exists()) {
        const batch = writeBatch(db);
        if (!userSnap.exists()) {
          batch.set(userRef, {
            uid: params.uid,
            email: params.email,
            username: safeUsername,
            freeFireUid: params.freeFireUid,
            ...(safePhoto ? { photoUrl: safePhoto } : {}),
            walletBalance: 0,
            role: 'player',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        if (!profileSnap.exists()) {
          batch.set(profileRef, {
            uid: params.uid,
            username: safeUsername,
            freeFireUid: params.freeFireUid,
            ...(safePhoto ? { photoUrl: safePhoto } : {}),
            totalMatches: 0,
            wins: 0,
            totalKills: 0,
            totalPoints: 0,
            rankTier: 'Gold I',
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${params.uid}`);
    } finally {
      inflightUserEnsures.delete(params.uid);
    }
  })();

  inflightUserEnsures.set(params.uid, task);
  return task;
}

export async function updatePlayerProfileDetails(params: {
  uid: string;
  username: string;
  freeFireUid: string;
  photoFile?: File | null;
}): Promise<void> {
  let photoUrl: string | undefined;
  if (params.photoFile) {
    photoUrl = await uploadImageFile(params.photoFile, `avatars/${params.uid}/avatar_${Date.now()}.jpg`);
  }

  const updates: Record<string, unknown> = {
    username: params.username.trim().slice(0, 32),
    freeFireUid: params.freeFireUid.trim(),
    updatedAt: serverTimestamp(),
    ...(photoUrl ? { photoUrl } : {}),
  };

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', params.uid), updates);
    batch.update(doc(db, 'playerProfiles', params.uid), updates);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${params.uid}`);
  }
}

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

async function uploadImageFile(file: File, storagePath: string): Promise<string> {
  try {
    const storageRef = ref(storage, storagePath);
    await uploadBytes(storageRef, file);
    return await getDownloadURL(storageRef);
  } catch {
    const dataUrl = await fileToDataUrl(file);
    const res = await fetch('/api/upload-proof', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl }),
    });
    const payload = (await res.json()) as { url?: string; error?: string };
    if (!res.ok || !payload.url) {
      throw new Error(payload.error || 'Image upload failed.');
    }
    return payload.url;
  }
}

export async function registerForTournament(params: {
  tournament: Tournament;
  user: UserAccount;
  freeFireUid: string;
  teamName?: string;
}): Promise<void> {
  if (params.user.walletBalance < params.tournament.entryFee) {
    throw new Error(
      `Insufficient wallet balance. Deposit PKR ${params.tournament.entryFee.toLocaleString()} via Easypaisa, JazzCash, or SadaPay first.`
    );
  }

  const regId = `${params.tournament.tournamentId}_${params.user.uid}`;
  const regRef = doc(db, 'registrations', regId);

  try {
    const existing = await getDoc(regRef);
    if (existing.exists()) {
      throw new Error('Duplicate registration blocked: you already joined this tournament.');
    }
    await setDoc(regRef, {
      registrationId: regId,
      tournamentId: params.tournament.tournamentId,
      userId: params.user.uid,
      playerUsername: params.user.username,
      freeFireUid: params.freeFireUid.trim(),
      ...(params.teamName && params.teamName.trim().length > 0
        ? { teamName: params.teamName.trim().slice(0, 40) }
        : {}),
      mode: params.tournament.mode,
      status: 'pending',
      entryFeePaid: params.tournament.entryFee,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Duplicate registration') ||
        error.message.includes('Insufficient wallet balance'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `registrations/${regId}`);
  }
}

export async function fetchRoomCredentials(
  tournamentId: string
): Promise<RoomCredential | null> {
  const credRef = doc(db, 'tournaments', tournamentId, 'privateCredentials', 'room');
  try {
    const snap = await getDoc(credRef);
    if (!snap.exists()) return null;
    return snap.data() as RoomCredential;
  } catch (error) {
    const msg = error instanceof Error ? error.message : '';
    if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
      return null;
    }
    handleFirestoreError(
      error,
      OperationType.GET,
      `tournaments/${tournamentId}/privateCredentials/room`
    );
  }
}

export async function submitWalletRequest(params: {
  uid: string;
  type: TransactionType;
  method: PaymentMethod;
  amount: number;
  accountNumber: string;
  accountTitle: string;
  referenceNumber: string;
  proofFile?: File | null;
}): Promise<void> {
  let proofUrl: string | undefined;
  if (params.proofFile) {
    proofUrl = await uploadImageFile(
      params.proofFile,
      `payment_proofs/${params.uid}/proof_${Date.now()}.jpg`
    );
  }

  const reqRef = doc(collection(db, 'transactionRequests'));
  try {
    await setDoc(reqRef, {
      requestId: reqRef.id,
      userId: params.uid,
      type: params.type,
      method: params.method,
      amount: params.amount,
      referenceNumber: params.referenceNumber.trim().slice(0, 64),
      accountNumber: params.accountNumber.trim().slice(0, 24),
      accountTitle: params.accountTitle.trim().slice(0, 64),
      ...(proofUrl ? { proofUrl } : {}),
      demoMode: false,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `transactionRequests/${reqRef.id}`
    );
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `notifications/${notificationId}`
    );
  }
}

export function isCurrentUserAdmin(): boolean {
  const user = auth.currentUser;
  return Boolean(user && user.email === ADMIN_EMAIL && user.emailVerified);
}

export async function adminCreateTournament(params: {
  title: string;
  mode: TournamentMode;
  mapName: string;
  entryFee: number;
  prizePool: number;
  totalSlots: number;
  matchAtDate: Date;
  registrationCloseAtDate: Date;
  roomReleaseAtDate: Date;
  roomId?: string;
  roomPassword?: string;
}): Promise<void> {
  const id = `ff_${Date.now()}`;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'tournaments', id), {
      tournamentId: id,
      title: params.title.trim(),
      mode: params.mode,
      mapName: params.mapName.trim(),
      entryFee: params.entryFee,
      prizePool: params.prizePool,
      totalSlots: params.totalSlots,
      availableSlots: params.totalSlots,
      matchAt: Timestamp.fromDate(params.matchAtDate),
      registrationCloseAt: Timestamp.fromDate(params.registrationCloseAtDate),
      roomReleaseAt: Timestamp.fromDate(params.roomReleaseAtDate),
      status: 'upcoming',
      featured: true,
      bannerKey: params.mode === 'duo' ? 'bermuda' : 'arena',
      rules: [
        'Mobile devices only. Anti-cheat verification active.',
        'Room ID and Password unlock automatically at scheduled PKT release time for approved players.',
      ],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (params.roomId?.trim() && params.roomPassword?.trim()) {
      batch.set(doc(db, 'tournaments', id, 'privateCredentials', 'room'), {
        tournamentId: id,
        roomId: params.roomId.trim(),
        roomPassword: params.roomPassword.trim(),
        serverRegion: 'Asia / Pakistan',
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `tournaments/${id}`);
  }
}

export async function adminReviewRegistration(params: {
  registration: Registration;
  decision: 'approved' | 'rejected';
}): Promise<void> {
  try {
    const batch = writeBatch(db);

    if (params.decision === 'approved') {
      const userSnap = await getDoc(doc(db, 'users', params.registration.userId));
      if (!userSnap.exists()) {
        throw new Error('Player account not found.');
      }
      const userData = userSnap.data() as UserAccount;
      const fee = Number(params.registration.entryFeePaid || 0);
      if (userData.walletBalance < fee) {
        throw new Error(
          `Player ${params.registration.playerUsername} has insufficient wallet balance (PKR ${userData.walletBalance}) for entry fee PKR ${fee}.`
        );
      }

      if (fee > 0) {
        batch.update(doc(db, 'users', params.registration.userId), {
          walletBalance: userData.walletBalance - fee,
          updatedAt: serverTimestamp(),
        });
      }

      batch.update(doc(db, 'tournaments', params.registration.tournamentId), {
        availableSlots: increment(-1),
        updatedAt: serverTimestamp(),
      });
    }

    batch.update(doc(db, 'registrations', params.registration.registrationId), {
      status: params.decision,
      updatedAt: serverTimestamp(),
    });

    const notifRef = doc(collection(db, 'notifications'));
    batch.set(notifRef, {
      notificationId: notifRef.id,
      userId: params.registration.userId,
      type: params.decision === 'approved' ? 'approval' : 'rejection',
      title: `Registration ${params.decision.toUpperCase()}`,
      body:
        params.decision === 'approved'
          ? `Your slot is confirmed. Room ID & Password will unlock at the scheduled PKT time.`
          : `Your registration was rejected. Check your wallet balance or registration details.`,
      tournamentId: params.registration.tournamentId,
      read: false,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    if (error instanceof Error && error.message.includes('insufficient wallet balance')) {
      throw error;
    }
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `registrations/${params.registration.registrationId}`
    );
  }
}

export async function adminReviewTransaction(params: {
  requestId: string;
  userId: string;
  type: TransactionType;
  method: PaymentMethod;
  amount: number;
  decision: 'approved' | 'rejected';
  adminNote?: string;
}): Promise<void> {
  try {
    const userSnap = await getDoc(doc(db, 'users', params.userId));
    if (!userSnap.exists()) throw new Error('Player account not found.');
    const currentBal = Number(userSnap.data().walletBalance ?? 0);

    if (params.decision === 'approved' && params.type === 'withdrawal' && currentBal < params.amount) {
      throw new Error('Player has insufficient balance for this withdrawal.');
    }

    const batch = writeBatch(db);
    if (params.decision === 'approved') {
      const nextBal =
        params.type === 'deposit'
          ? currentBal + params.amount
          : currentBal - params.amount;
      batch.update(doc(db, 'users', params.userId), {
        walletBalance: nextBal,
        updatedAt: serverTimestamp(),
      });
    }

    batch.update(doc(db, 'transactionRequests', params.requestId), {
      status: params.decision,
      adminNote: params.adminNote?.trim() || `Verified by admin (${params.decision})`,
      updatedAt: serverTimestamp(),
    });

    const notifRef = doc(collection(db, 'notifications'));
    batch.set(notifRef, {
      notificationId: notifRef.id,
      userId: params.userId,
      type: 'wallet',
      title: `Wallet ${params.type} ${params.decision}`,
      body: `PKR ${params.amount.toLocaleString()} via ${params.method.toUpperCase()} was ${params.decision}.`,
      read: false,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('insufficient balance') ||
        error.message.includes('not found'))
    ) {
      throw error;
    }
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `transactionRequests/${params.requestId}`
    );
  }
}

export async function fetchPendingAdminQueues() {
  const [regsSnap, txSnap] = await Promise.all([
    getDocs(
      query(
        collection(db, 'registrations'),
        where('status', '==', 'pending'),
        limit(50)
      )
    ),
    getDocs(
      query(
        collection(db, 'transactionRequests'),
        where('status', '==', 'pending'),
        limit(50)
      )
    ),
  ]);

  return {
    pendingRegistrations: regsSnap.docs.map((d) => d.data() as Registration),
    pendingTransactions: txSnap.docs.map((d) => d.data()),
  };
}

export async function fetchTopPlayers(): Promise<PlayerProfile[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'playerProfiles'),
        where('totalPoints', '>=', 0),
        orderBy('totalPoints', 'desc'),
        limit(30)
      )
    );
    return snap.docs.map((d) => d.data() as PlayerProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'playerProfiles');
  }
}

export async function adminUpdateTournamentStatus(
  tournamentId: string,
  status: 'upcoming' | 'live' | 'completed' | 'cancelled'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'tournaments', tournamentId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `tournaments/${tournamentId}`
    );
  }
}

export async function adminUpdateRoomCredentials(params: {
  tournamentId: string;
  tournamentTitle: string;
  roomId: string;
  roomPassword: string;
}): Promise<number> {
  try {
    await setDoc(
      doc(db, 'tournaments', params.tournamentId, 'privateCredentials', 'room'),
      {
        tournamentId: params.tournamentId,
        roomId: params.roomId.trim(),
        roomPassword: params.roomPassword.trim(),
        serverRegion: 'Asia / Pakistan',
        updatedAt: serverTimestamp(),
      }
    );

    const approvedRegsSnap = await getDocs(
      query(
        collection(db, 'registrations'),
        where('tournamentId', '==', params.tournamentId),
        where('status', '==', 'approved'),
        limit(200)
      )
    );

    if (!approvedRegsSnap.empty) {
      const batch = writeBatch(db);
      approvedRegsSnap.docs.forEach((regDoc) => {
        const reg = regDoc.data() as Registration;
        const notifRef = doc(collection(db, 'notifications'));
        batch.set(notifRef, {
          notificationId: notifRef.id,
          userId: reg.userId,
          type: 'room_release',
          title: 'Room ID & Password Released',
          body: `Credentials for ${params.tournamentTitle} are now available in My Matches & Match Lobby.`,
          tournamentId: params.tournamentId,
          read: false,
          createdAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }

    return approvedRegsSnap.size;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `tournaments/${params.tournamentId}/privateCredentials/room`
    );
  }
}

export async function adminSavePaymentAccounts(
  accounts: Omit<PaymentAccounts, 'updatedAt'>
): Promise<void> {
  try {
    await setDoc(doc(db, 'appSettings', 'paymentAccounts'), {
      easypaisaNumber: (accounts.easypaisaNumber || '').trim(),
      easypaisaTitle: (accounts.easypaisaTitle || '').trim(),
      jazzcashNumber: (accounts.jazzcashNumber || '').trim(),
      jazzcashTitle: (accounts.jazzcashTitle || '').trim(),
      sadapayNumber: (accounts.sadapayNumber || '').trim(),
      sadapayTitle: (accounts.sadapayTitle || '').trim(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      'appSettings/paymentAccounts'
    );
  }
}

export async function adminPublishResult(params: {
  tournamentId: string;
  tournamentTitle: string;
  userId: string;
  playerUsername: string;
  teamName?: string;
  placement: number;
  kills: number;
  points: number;
  prizeWon: number;
}): Promise<void> {
  const resultId = `res_${params.tournamentId}_${Date.now()}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'tournamentResults', resultId), {
      resultId,
      tournamentId: params.tournamentId,
      tournamentTitle: params.tournamentTitle,
      userId: params.userId,
      playerUsername: params.playerUsername.trim(),
      ...(params.teamName && params.teamName.trim()
        ? { teamName: params.teamName.trim() }
        : {}),
      placement: params.placement,
      kills: params.kills,
      points: params.points,
      prizeWon: params.prizeWon,
      verifiedAt: serverTimestamp(),
    });

    const notifRef = doc(collection(db, 'notifications'));
    batch.set(notifRef, {
      notificationId: notifRef.id,
      userId: params.userId,
      type: 'results',
      title: 'Official Match Results Published',
      body: `Placed #${params.placement} in ${params.tournamentTitle} with ${params.kills} kills (${params.points} pts).`,
      tournamentId: params.tournamentId,
      read: false,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `tournamentResults/${resultId}`
    );
  }
}
