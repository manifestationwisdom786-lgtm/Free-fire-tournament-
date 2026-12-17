import type { Timestamp } from 'firebase/firestore';

export type TournamentMode = 'solo' | 'duo' | 'squad';
export type TournamentStatus = 'upcoming' | 'live' | 'completed' | 'cancelled';
export type RegistrationStatus = 'pending' | 'approved' | 'rejected';
export type PaymentMethod = 'easypaisa' | 'jazzcash' | 'sadapay';
export type TransactionType = 'deposit' | 'withdrawal';
export type TransactionStatus = 'pending' | 'approved' | 'rejected';

export interface UserAccount {
  uid: string;
  email: string;
  username: string;
  freeFireUid: string;
  photoUrl?: string;
  walletBalance: number;
  role: 'player' | 'admin';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PlayerProfile {
  uid: string;
  username: string;
  freeFireUid: string;
  photoUrl?: string;
  totalMatches: number;
  wins: number;
  totalKills: number;
  totalPoints: number;
  rankTier?: string;
  updatedAt?: Timestamp;
}

export interface Tournament {
  tournamentId: string;
  title: string;
  mode: TournamentMode;
  mapName: string;
  entryFee: number;
  prizePool: number;
  totalSlots: number;
  availableSlots: number;
  matchAt: Timestamp;
  registrationCloseAt: Timestamp;
  roomReleaseAt: Timestamp;
  status: TournamentStatus;
  featured: boolean;
  bannerKey?: string;
  rules?: string[];
}

export interface RoomCredential {
  tournamentId: string;
  roomId: string;
  roomPassword: string;
  serverRegion?: string;
}

export interface Registration {
  registrationId: string;
  tournamentId: string;
  userId: string;
  playerUsername: string;
  freeFireUid: string;
  teamId?: string;
  teamName?: string;
  mode: TournamentMode;
  status: RegistrationStatus;
  entryFeePaid: number;
  createdAt?: Timestamp;
}

export interface Team {
  teamId: string;
  name: string;
  tag: string;
  captainId: string;
  mode: 'duo' | 'squad';
  memberUids: string[];
  memberNames?: string[];
  wins: number;
  totalKills: number;
  totalPoints: number;
}

export interface TransactionRequest {
  requestId: string;
  userId: string;
  type: TransactionType;
  method: PaymentMethod;
  amount: number;
  referenceNumber: string;
  accountNumber: string;
  accountTitle: string;
  proofUrl?: string;
  demoMode: boolean;
  status: TransactionStatus;
  adminNote?: string;
  createdAt?: Timestamp;
}

export interface TournamentResult {
  resultId: string;
  tournamentId: string;
  tournamentTitle: string;
  userId: string;
  teamId?: string;
  playerUsername: string;
  teamName?: string;
  placement: number;
  kills: number;
  points: number;
  prizeWon: number;
  verifiedAt?: Timestamp;
}

export interface NotificationItem {
  notificationId: string;
  userId: string;
  type:
    | 'registration'
    | 'approval'
    | 'rejection'
    | 'reminder'
    | 'room_release'
    | 'results'
    | 'wallet';
  title: string;
  body: string;
  tournamentId?: string;
  read: boolean;
  createdAt?: Timestamp;
}

export interface PaymentAccounts {
  easypaisaNumber?: string;
  easypaisaTitle?: string;
  jazzcashNumber?: string;
  jazzcashTitle?: string;
  sadapayNumber?: string;
  sadapayTitle?: string;
  updatedAt?: Timestamp;
}
