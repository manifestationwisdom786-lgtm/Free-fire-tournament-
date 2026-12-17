import React, { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { ArrowDownLeft, ArrowUpRight, Copy, Check, Upload } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  PaymentAccounts,
  PaymentMethod,
  TransactionRequest,
  TransactionType,
  UserAccount,
} from '../types/tournament';
import { submitWalletRequest } from '../services/tournamentService';
import { formatPktDateTime } from '../utils/pktTime';

interface Props {
  user: UserAccount;
  transactions: TransactionRequest[];
}

export const WalletView: React.FC<Props> = ({ user, transactions }) => {
  const [txType, setTxType] = useState<TransactionType>('deposit');
  const [method, setMethod] = useState<PaymentMethod>('easypaisa');
  const [amount, setAmount] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountTitle, setAccountTitle] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<PaymentAccounts | null>(null);
  const [copiedAcc, setCopiedAcc] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'appSettings', 'paymentAccounts'),
      (snap) => {
        if (snap.exists()) {
          setAccounts(snap.data() as PaymentAccounts);
        }
      },
      (err) =>
        handleFirestoreError(err, OperationType.GET, 'appSettings/paymentAccounts')
    );
    return unsub;
  }, []);

  const receiverNumber =
    method === 'easypaisa'
      ? accounts?.easypaisaNumber
      : method === 'jazzcash'
      ? accounts?.jazzcashNumber
      : accounts?.sadapayNumber;

  const receiverTitle =
    method === 'easypaisa'
      ? accounts?.easypaisaTitle
      : method === 'jazzcash'
      ? accounts?.jazzcashTitle
      : accounts?.sadapayTitle;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 50) {
      setError('Minimum transaction amount is PKR 50.');
      return;
    }
    if (txType === 'withdrawal' && parsedAmount > user.walletBalance) {
      setError('Insufficient wallet balance for this withdrawal request.');
      return;
    }
    if (accountNumber.trim().length < 7) {
      setError('Enter a valid mobile wallet or IBAN account number.');
      return;
    }
    if (txType === 'deposit') {
      if (referenceNumber.trim().length < 4) {
        setError('Enter the payment transaction reference ID (TID).');
        return;
      }
      if (!proofFile) {
        setError('Please upload your payment screenshot proof so the admin can verify your deposit.');
        return;
      }
    }

    setSubmitting(true);
    try {
      await submitWalletRequest({
        uid: user.uid,
        type: txType,
        method,
        amount: parsedAmount,
        accountNumber,
        accountTitle,
        referenceNumber:
          txType === 'withdrawal' && !referenceNumber.trim()
            ? `WDR-${Date.now().toString().slice(-6)}`
            : referenceNumber,
        proofFile,
      });
      setAmount('');
      setReferenceNumber('');
      setProofFile(null);
      setSuccess(
        'Submitted for admin verification. Your balance will update as soon as your screenshot and TID are approved.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-[#11151C] border border-[#232A36] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="text-xs text-slate-400">Available Wallet Balance</p>
              <p className="font-display text-4xl font-bold tabular-nums text-amber-400 mt-1">
                PKR{' '}
                {user.walletBalance.toLocaleString('en-PK', {
                  minimumFractionDigits: 2,
                })}
              </p>
            </div>
            <div className="text-xs text-slate-400 space-y-1">
              <p>Easypaisa · JazzCash · SadaPay</p>
              <p>Verified directly by tournament admin</p>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="bg-[#11151C] border border-[#232A36] rounded-2xl p-6 space-y-5"
          >
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#090B0E] rounded-xl border border-[#232A36]">
              <button
                type="button"
                onClick={() => {
                  setTxType('deposit');
                  setError(null);
                }}
                className={`py-2.5 text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors ${
                  txType === 'deposit'
                    ? 'bg-[#171C26] text-emerald-400'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <ArrowDownLeft className="w-4 h-4" />
                Deposit
              </button>
              <button
                type="button"
                onClick={() => {
                  setTxType('withdrawal');
                  setError(null);
                }}
                className={`py-2.5 text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors ${
                  txType === 'withdrawal'
                    ? 'bg-[#171C26] text-amber-400'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <ArrowUpRight className="w-4 h-4" />
                Withdraw
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-2">
                Select Payment Channel
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['easypaisa', 'jazzcash', 'sadapay'] as PaymentMethod[]).map(
                  (ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setMethod(ch)}
                      className={`h-11 rounded-xl text-xs font-bold uppercase border transition-colors ${
                        method === ch
                          ? 'bg-emerald-500/15 border-emerald-500 text-emerald-400'
                          : 'bg-[#090B0E] border-[#232A36] text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      {ch}
                    </button>
                  )
                )}
              </div>
            </div>

            {txType === 'deposit' && (
              <div className="p-4 rounded-xl bg-[#090B0E] border border-[#232A36] flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-400">
                    Send {method.toUpperCase()} Payment To:
                  </p>
                  {receiverNumber ? (
                    <>
                      <p className="font-mono text-base font-bold text-emerald-400 mt-0.5 tabular-nums">
                        {receiverNumber}
                      </p>
                      <p className="text-xs text-slate-300">
                        Account Title: {receiverTitle || 'Tournament Host'}
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-amber-300 mt-1">
                      Admin has not published {method.toUpperCase()} receiving
                      account details yet.
                    </p>
                  )}
                </div>
                {receiverNumber && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(receiverNumber);
                      setCopiedAcc(true);
                      setTimeout(() => setCopiedAcc(false), 1500);
                    }}
                    className="h-9 px-3 rounded-lg bg-[#171C26] text-xs font-semibold text-white flex items-center gap-1.5 shrink-0"
                  >
                    {copiedAcc ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                )}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Amount (PKR)
                </label>
                <input
                  type="number"
                  min={50}
                  max={500000}
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="500"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#090B0E] border border-[#232A36] text-sm font-mono tabular-nums text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Your Account / Mobile Number
                </label>
                <input
                  type="text"
                  required
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="03001234567"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#090B0E] border border-[#232A36] text-sm font-mono text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Your Account Holder Title
                </label>
                <input
                  type="text"
                  required
                  value={accountTitle}
                  onChange={(e) => setAccountTitle(e.target.value)}
                  placeholder="Muhammad Ali"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#090B0E] border border-[#232A36] text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {txType === 'deposit'
                    ? 'Transaction ID (TID / Reference)'
                    : 'Optional Reference Note'}
                </label>
                <input
                  type="text"
                  required={txType === 'deposit'}
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  placeholder="TID 94810294"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#090B0E] border border-[#232A36] text-sm font-mono text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {txType === 'deposit' && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Payment Proof Screenshot (Required)
                </label>
                <label className="flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-[#090B0E] border border-dashed border-[#344054] text-xs text-slate-300 hover:border-emerald-500 cursor-pointer">
                  <Upload className="w-4 h-4 text-emerald-400" />
                  <span className="truncate">
                    {proofFile
                      ? proofFile.name
                      : 'Upload Easypaisa / JazzCash / SadaPay screenshot'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                {error}
              </div>
            )}
            {success && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
                {success}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-12 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400 transition-colors disabled:opacity-60"
            >
              {submitting
                ? 'Uploading & Submitting...'
                : txType === 'deposit'
                ? 'Submit Deposit Proof'
                : 'Request Withdrawal'}
            </button>
          </form>
        </div>

        {/* Transaction History */}
        <div className="lg:col-span-5 bg-[#11151C] border border-[#232A36] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-2xl font-bold text-white">
              Transaction History
            </h3>
            <span className="text-xs text-slate-400 tabular-nums">
              {transactions.length} records
            </span>
          </div>

          {transactions.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">
              No deposit or withdrawal requests submitted yet.
            </p>
          ) : (
            <div className="divide-y divide-[#1E2430]">
              {transactions.map((tx) => {
                const statusColor =
                  tx.status === 'approved'
                    ? 'text-emerald-400'
                    : tx.status === 'rejected'
                    ? 'text-red-400'
                    : 'text-amber-400';
                return (
                  <div
                    key={tx.requestId}
                    className="py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {tx.type.toUpperCase()} · {tx.method.toUpperCase()}
                      </p>
                      <p className="text-xs text-slate-400 truncate mt-0.5">
                        Ref: {tx.referenceNumber} ·{' '}
                        {formatPktDateTime(tx.createdAt)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-bold tabular-nums text-white">
                        PKR {tx.amount.toLocaleString()}
                      </p>
                      <p className={`text-xs font-semibold ${statusColor}`}>
                        {tx.status.toUpperCase()}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
