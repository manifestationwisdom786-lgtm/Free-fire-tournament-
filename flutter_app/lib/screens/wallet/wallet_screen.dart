import 'dart:io';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/pkt_time.dart';
import '../../models/tournament_model.dart';
import '../../services/firebase_service.dart';

class WalletScreen extends StatefulWidget {
  const WalletScreen({super.key});

  @override
  State<WalletScreen> createState() => _WalletScreenState();
}

class _WalletScreenState extends State<WalletScreen> {
  String _mode = 'deposit'; // deposit | withdrawal
  String _method = 'easypaisa'; // easypaisa | jazzcash | sadapay
  bool _submitting = false;
  File? _proofFile;

  final _formKey = GlobalKey<FormState>();
  final _amountCtrl = TextEditingController();
  final _accountNumberCtrl = TextEditingController();
  final _accountTitleCtrl = TextEditingController();
  final _refCtrl = TextEditingController();

  @override
  void dispose() {
    _amountCtrl.dispose();
    _accountNumberCtrl.dispose();
    _accountTitleCtrl.dispose();
    _refCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickProof() async {
    final picker = ImagePicker();
    final picked =
        await picker.pickImage(source: ImageSource.gallery, imageQuality: 80);
    if (picked != null && mounted) {
      setState(() => _proofFile = File(picked.path));
    }
  }

  Future<void> _submit(double currentBalance) async {
    if (!_formKey.currentState!.validate()) return;
    final amount = double.tryParse(_amountCtrl.text.trim()) ?? 0;
    if (_mode == 'withdrawal' && amount > currentBalance) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Insufficient wallet balance.')),
      );
      return;
    }

    setState(() => _submitting = true);
    try {
      await FirebaseService.instance.submitTransactionRequest(
        type: _mode,
        method: _method,
        amount: amount,
        referenceNumber: _mode == 'withdrawal' && _refCtrl.text.trim().isEmpty
            ? 'WDR-${DateTime.now().millisecondsSinceEpoch}'
            : _refCtrl.text,
        accountNumber: _accountNumberCtrl.text,
        accountTitle: _accountTitleCtrl.text,
        proofFile: _proofFile,
      );
      _amountCtrl.clear();
      _refCtrl.clear();
      setState(() => _proofFile = null);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              'Request submitted as PENDING. Admin verification is required.',
            ),
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Submission failed: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Color _statusColor(String status) {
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
      appBar: AppBar(title: const Text('Wallet')),
      body: StreamBuilder<UserAccount?>(
        stream: FirebaseService.instance.watchUserAccount(uid),
        builder: (context, userSnap) {
          final balance = userSnap.data?.walletBalance ?? 0;
          return ListView(
            padding: const EdgeInsets.all(16),
            children: [
              // Demo mode transparency banner
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: AppColors.goldPrize.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(
                      color: AppColors.goldPrize.withValues(alpha: 0.4)),
                ),
                child: const Text(
                  'Demo Payment Mode: All deposit and withdrawal requests stay PENDING until verified by an authorized admin or merchant gateway.',
                  style: TextStyle(fontSize: 12, color: AppColors.goldPrize),
                ),
              ),
              const SizedBox(height: 14),

              // Balance Card
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(20),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Available Balance',
                        style: TextStyle(
                            fontSize: 12, color: AppColors.textSecondary),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'PKR ${balance.toStringAsFixed(2)}',
                        style:
                            Theme.of(context).textTheme.displaySmall?.copyWith(
                                  color: AppColors.goldPrize,
                                ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 16),

              SegmentedButton<String>(
                segments: const [
                  ButtonSegment(value: 'deposit', label: Text('Deposit')),
                  ButtonSegment(value: 'withdrawal', label: Text('Withdraw')),
                ],
                selected: {_mode},
                onSelectionChanged: (v) => setState(() => _mode = v.first),
              ),
              const SizedBox(height: 14),

              Wrap(
                spacing: 8,
                children: ['easypaisa', 'jazzcash', 'sadapay'].map((m) {
                  final selected = _method == m;
                  return ChoiceChip(
                    label: Text(m.toUpperCase()),
                    selected: selected,
                    selectedColor: AppColors.neonGreen,
                    labelStyle: TextStyle(
                      color:
                          selected ? AppColors.obsidian : AppColors.textPrimary,
                      fontWeight: FontWeight.w700,
                    ),
                    onSelected: (_) => setState(() => _method = m),
                  );
                }).toList(),
              ),
              const SizedBox(height: 14),

              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Form(
                    key: _formKey,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        TextFormField(
                          controller: _amountCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(
                            labelText: 'Amount (PKR)',
                            hintText: 'Minimum 50',
                          ),
                          validator: (v) {
                            final n = double.tryParse(v?.trim() ?? '');
                            if (n == null || n < 50) {
                              return 'Enter at least PKR 50';
                            }
                            return null;
                          },
                        ),
                        const SizedBox(height: 12),
                        TextFormField(
                          controller: _accountNumberCtrl,
                          keyboardType: TextInputType.phone,
                          decoration: const InputDecoration(
                            labelText: 'Mobile / IBAN Account Number',
                            hintText: '03XXXXXXXXX',
                          ),
                          validator: (v) => (v == null || v.trim().length < 7)
                              ? 'Enter a valid account number'
                              : null,
                        ),
                        const SizedBox(height: 12),
                        TextFormField(
                          controller: _accountTitleCtrl,
                          decoration: const InputDecoration(
                            labelText: 'Account Holder Title',
                          ),
                          validator: (v) => (v == null || v.trim().length < 2)
                              ? 'Enter account title'
                              : null,
                        ),
                        if (_mode == 'deposit') ...[
                          const SizedBox(height: 12),
                          TextFormField(
                            controller: _refCtrl,
                            decoration: const InputDecoration(
                              labelText: 'Transaction Reference / TID',
                            ),
                            validator: (v) => (v == null || v.trim().length < 4)
                                ? 'Enter the transaction reference ID'
                                : null,
                          ),
                          const SizedBox(height: 12),
                          OutlinedButton.icon(
                            onPressed: _pickProof,
                            icon: const Icon(Icons.upload_file_outlined),
                            label: Text(
                              _proofFile == null
                                  ? 'Upload Payment Proof Screenshot'
                                  : 'Proof Selected (${_proofFile!.path.split('/').last})',
                            ),
                          ),
                        ],
                        const SizedBox(height: 16),
                        ElevatedButton(
                          onPressed: _submitting ? null : () => _submit(balance),
                          child: Text(
                            _submitting
                                ? 'Submitting...'
                                : _mode == 'deposit'
                                    ? 'Submit Deposit Request'
                                    : 'Submit Withdrawal Request',
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 20),

              Text(
                'Transaction History',
                style: Theme.of(context).textTheme.headlineSmall,
              ),
              const SizedBox(height: 10),
              StreamBuilder<List<TransactionRequestModel>>(
                stream: FirebaseService.instance.watchWalletTransactions(uid),
                builder: (context, txSnap) {
                  final list =
                      txSnap.data ?? const <TransactionRequestModel>[];
                  if (list.isEmpty) {
                    return const Padding(
                      padding: EdgeInsets.symmetric(vertical: 24),
                      child: Text(
                        'No deposit or withdrawal requests yet.',
                        style: TextStyle(color: AppColors.textSecondary),
                      ),
                    );
                  }
                  return Column(
                    children: list.map((tx) {
                      return Card(
                        margin: const EdgeInsets.only(bottom: 10),
                        child: ListTile(
                          title: Text(
                            '${tx.type.toUpperCase()} · ${tx.method.toUpperCase()} · PKR ${tx.amount.toStringAsFixed(0)}',
                            style: const TextStyle(
                              fontWeight: FontWeight.w700,
                              fontSize: 14,
                            ),
                          ),
                          subtitle: Text(
                            'Ref: ${tx.referenceNumber} · ${PktTime.formatShortDateTime(tx.createdAt)}',
                            style: const TextStyle(
                              fontSize: 12,
                              color: AppColors.textSecondary,
                            ),
                          ),
                          trailing: Text(
                            tx.status.toUpperCase(),
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: _statusColor(tx.status),
                            ),
                          ),
                        ),
                      );
                    }).toList(),
                  );
                },
              ),
            ],
          );
        },
      ),
    );
  }
}
