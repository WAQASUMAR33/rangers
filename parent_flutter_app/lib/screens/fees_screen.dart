import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/theme/app_theme.dart';
import '../providers/parent_provider.dart';
import '../widgets/common_widgets.dart';

class FeesScreen extends StatelessWidget {
  const FeesScreen({super.key});

  Future<void> _openPdf(BuildContext context, String url) async {
    final uri = Uri.parse(url);
    final launched = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!launched && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Could not open PDF URL: $url')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<ParentProvider>();
    final vouchers = provider.vouchers;
    final payments = provider.payments;

    return DefaultTabController(
      length: 2,
      child: Column(
        children: [
          Container(
            color: Colors.white,
            child: TabBar(
              labelColor: AppColors.primary,
              unselectedLabelColor: AppColors.textSecondary,
              indicatorColor: AppColors.primary,
              tabs: [
                Tab(text: 'Vouchers (${vouchers.length})'),
                Tab(text: 'Receipts (${payments.length})'),
              ],
            ),
          ),
          Expanded(
            child: TabBarView(
              children: [
                // Tab 1: Fee Vouchers
                RefreshIndicator(
                  onRefresh: provider.refreshDashboard,
                  child: vouchers.isEmpty
                      ? ListView(
                          padding: const EdgeInsets.all(16),
                          children: const [
                            EmptySectionView(
                              icon: Icons.receipt_long_outlined,
                              title: 'No Fee Vouchers Yet',
                              subtitle: 'Generated monthly fee vouchers will appear here.',
                            ),
                          ],
                        )
                      : ListView.separated(
                          padding: const EdgeInsets.all(16),
                          itemCount: vouchers.length,
                          separatorBuilder: (_, __) => const SizedBox(height: 12),
                          itemBuilder: (context, idx) {
                            final v = vouchers[idx];
                            final status = v['status']?.toString() ?? 'UNPAID';
                            final balance = double.tryParse(v['balanceAmount']?.toString() ?? '0') ?? 0;
                            final isPayable = status != 'PAID' && status != 'CANCELLED' && balance > 0;
                            final items = (v['items'] as List<dynamic>?) ?? [];

                            return Container(
                              padding: const EdgeInsets.all(16),
                              decoration: BoxDecoration(
                                color: Colors.white,
                                border: Border.all(color: AppColors.border),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              v['voucherNumber']?.toString() ?? 'Voucher',
                                              style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
                                            ),
                                            Text(
                                              'Month: ${v['billingMonth']} · Due: ${formatDate(v['dueDate'])}',
                                              style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                                            ),
                                          ],
                                        ),
                                      ),
                                      StatusBadge(status: status),
                                    ],
                                  ),
                                  const Divider(height: 18),
                                  ...items.map((it) {
                                    final map = Map<String, dynamic>.from(it as Map);
                                    return Padding(
                                      padding: const EdgeInsets.only(bottom: 4),
                                      child: Row(
                                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                        children: [
                                          Expanded(
                                            child: Text(
                                              map['description']?.toString() ?? 'Fee Item',
                                              style: const TextStyle(fontSize: 12.5),
                                            ),
                                          ),
                                          Text(
                                            formatPkr(map['netAmount'] ?? map['amount']),
                                            style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600),
                                          ),
                                        ],
                                      ),
                                    );
                                  }),
                                  const Divider(height: 16),
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            'Net Payable: ${formatPkr(v['netPayable'])}',
                                            style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                                          ),
                                          Text(
                                            'Paid: ${formatPkr(v['paidAmount'])}',
                                            style: const TextStyle(fontSize: 12, color: AppColors.success),
                                          ),
                                        ],
                                      ),
                                      Column(
                                        crossAxisAlignment: CrossAxisAlignment.end,
                                        children: [
                                          const Text('BALANCE', style: TextStyle(fontSize: 10.5, color: AppColors.textSecondary)),
                                          Text(
                                            formatPkr(balance),
                                            style: TextStyle(
                                              fontSize: 16,
                                              fontWeight: FontWeight.w800,
                                              color: balance > 0 ? AppColors.error : AppColors.success,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 12),
                                  Row(
                                    children: [
                                      Expanded(
                                        child: OutlinedButton.icon(
                                          onPressed: () => _openPdf(
                                            context,
                                            provider.api.voucherPdfUrl(v['id'] as int),
                                          ),
                                          icon: const Icon(Icons.picture_as_pdf_outlined, size: 17),
                                          label: const Text('3-Part PDF'),
                                        ),
                                      ),
                                      if (isPayable) ...[
                                        const SizedBox(width: 10),
                                        Expanded(
                                          child: ElevatedButton.icon(
                                            onPressed: () {
                                              Navigator.push(
                                                context,
                                                MaterialPageRoute(
                                                  builder: (_) => OnlinePaymentScreen(voucher: v),
                                                ),
                                              );
                                            },
                                            style: ElevatedButton.styleFrom(
                                              backgroundColor: AppColors.secondary,
                                              minimumSize: const Size(0, 42),
                                            ),
                                            icon: const Icon(Icons.payment, size: 17),
                                            label: const Text('Pay Online'),
                                          ),
                                        ),
                                      ],
                                    ],
                                  ),
                                ],
                              ),
                            );
                          },
                        ),
                ),

                // Tab 2: Payment History & Digital Receipts
                RefreshIndicator(
                  onRefresh: provider.refreshDashboard,
                  child: payments.isEmpty
                      ? ListView(
                          padding: const EdgeInsets.all(16),
                          children: const [
                            EmptySectionView(
                              icon: Icons.payments_outlined,
                              title: 'No Payments Recorded Yet',
                              subtitle: 'Paid fee receipts will appear here for download.',
                            ),
                          ],
                        )
                      : ListView.separated(
                          padding: const EdgeInsets.all(16),
                          itemCount: payments.length,
                          separatorBuilder: (_, __) => const SizedBox(height: 10),
                          itemBuilder: (context, idx) {
                            final p = payments[idx];
                            final receipt = p['receipt'] as Map<String, dynamic>?;
                            final voucher = p['voucher'] as Map<String, dynamic>?;
                            return Container(
                              padding: const EdgeInsets.all(14),
                              decoration: BoxDecoration(
                                color: Colors.white,
                                border: Border.all(color: AppColors.border),
                              ),
                              child: Row(
                                children: [
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          formatPkr(p['amount']),
                                          style: const TextStyle(
                                            fontSize: 16,
                                            fontWeight: FontWeight.w800,
                                            color: AppColors.success,
                                          ),
                                        ),
                                        const SizedBox(height: 3),
                                        Text(
                                          '${p['paymentMethod']} · ${formatDate(p['paymentDate'])}',
                                          style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                                        ),
                                        if (voucher != null)
                                          Text(
                                            'Voucher: ${voucher['voucherNumber']} (${voucher['billingMonth']})',
                                            style: const TextStyle(fontSize: 11.5, color: AppColors.textSecondary),
                                          ),
                                        if (receipt != null)
                                          Text(
                                            'Receipt #: ${receipt['receiptNumber']}',
                                            style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600),
                                          ),
                                      ],
                                    ),
                                  ),
                                  if (receipt != null)
                                    OutlinedButton.icon(
                                      onPressed: () => _openPdf(
                                        context,
                                        provider.api.receiptPdfUrl(receipt['id'] as int),
                                      ),
                                      icon: const Icon(Icons.download_outlined, size: 16),
                                      label: const Text('Receipt'),
                                    ),
                                ],
                              ),
                            );
                          },
                        ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class OnlinePaymentScreen extends StatefulWidget {
  final Map<String, dynamic> voucher;

  const OnlinePaymentScreen({super.key, required this.voucher});

  @override
  State<OnlinePaymentScreen> createState() => _OnlinePaymentScreenState();
}

class _OnlinePaymentScreenState extends State<OnlinePaymentScreen> {
  List<Map<String, dynamic>> _gateways = [];
  String _selectedGateway = 'SANDBOX';
  late TextEditingController _amountCtrl;
  bool _loadingGateways = true;
  bool _processing = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    final bal = double.tryParse(widget.voucher['balanceAmount']?.toString() ?? '0') ?? 0;
    _amountCtrl = TextEditingController(text: bal.toStringAsFixed(0));
    _loadGateways();
  }

  @override
  void dispose() {
    _amountCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadGateways() async {
    try {
      final list = await context.read<ParentProvider>().api.getPaymentGateways();
      if (mounted) {
        setState(() {
          _gateways = list;
          if (_gateways.isNotEmpty) {
            _selectedGateway = _gateways.first['code']?.toString() ?? 'SANDBOX';
          }
        });
      }
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loadingGateways = false);
    }
  }

  Future<void> _initiatePayment() async {
    final amount = double.tryParse(_amountCtrl.text.trim()) ?? 0;
    if (amount <= 0) {
      setState(() => _error = 'Enter a valid payment amount.');
      return;
    }

    setState(() {
      _processing = true;
      _error = null;
    });

    try {
      final provider = context.read<ParentProvider>();
      final tx = await provider.api.createOnlinePayment(
        voucherId: widget.voucher['id'] as int,
        gatewayCode: _selectedGateway,
        amount: amount,
      );

      final txRef = tx['transactionRef']?.toString() ?? '';
      final checkoutUrl = tx['checkoutUrl']?.toString() ?? '';

      if (txRef.isNotEmpty && checkoutUrl.contains('/parent/fees/checkout/')) {
        // Sandbox gateway: verify via server-side HMAC webhook endpoint
        await provider.api.completeSandboxPayment(transactionRef: txRef, outcome: 'SUCCESS');
        await provider.refreshDashboard();
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Payment verified & reconciled! Digital receipt generated.'),
              backgroundColor: AppColors.success,
            ),
          );
          Navigator.pop(context);
        }
      } else if (checkoutUrl.isNotEmpty) {
        await launchUrl(Uri.parse(checkoutUrl), mode: LaunchMode.externalApplication);
        await provider.refreshDashboard();
      }
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _processing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final v = widget.voucher;

    return Scaffold(
      appBar: AppBar(title: const Text('Online Fee Payment')),
      body: _loadingGateways
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                Container(
                  color: Colors.white,
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Voucher ${v['voucherNumber']}',
                        style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Billing Month: ${v['billingMonth']} · Due: ${formatDate(v['dueDate'])}',
                        style: const TextStyle(fontSize: 12.5, color: AppColors.textSecondary),
                      ),
                      const Divider(height: 20),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          const Text('Outstanding Balance', style: TextStyle(fontWeight: FontWeight.w600)),
                          Text(
                            formatPkr(v['balanceAmount']),
                            style: const TextStyle(
                              fontSize: 18,
                              fontWeight: FontWeight.w800,
                              color: AppColors.primary,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
                Container(
                  color: Colors.white,
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const Text(
                        'Payment Details',
                        style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
                      ),
                      const SizedBox(height: 12),
                      if (_error != null) ...[
                        Container(
                          padding: const EdgeInsets.all(10),
                          color: AppColors.error.withValues(alpha: 0.1),
                          child: Text(_error!, style: const TextStyle(color: AppColors.error, fontSize: 12.5)),
                        ),
                        const SizedBox(height: 12),
                      ],
                      TextField(
                        controller: _amountCtrl,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(
                          labelText: 'Amount to Pay (PKR)',
                          prefixIcon: Icon(Icons.account_balance_wallet_outlined, size: 20),
                        ),
                      ),
                      const SizedBox(height: 14),
                      const Text(
                        'Select Payment Channel',
                        style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
                      ),
                      const SizedBox(height: 8),
                      ..._gateways.map((g) {
                        final code = g['code']?.toString() ?? '';
                        final selected = _selectedGateway == code;
                        return InkWell(
                          onTap: () => setState(() => _selectedGateway = code),
                          child: Container(
                            margin: const EdgeInsets.only(bottom: 8),
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              border: Border.all(
                                color: selected ? AppColors.primary : AppColors.border,
                                width: selected ? 1.5 : 1,
                              ),
                              color: selected ? AppColors.primary.withValues(alpha: 0.05) : Colors.white,
                            ),
                            child: Row(
                              children: [
                                Icon(
                                  selected ? Icons.radio_button_checked : Icons.radio_button_unchecked,
                                  color: selected ? AppColors.primary : AppColors.textSecondary,
                                  size: 20,
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        g['name']?.toString() ?? code,
                                        style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5),
                                      ),
                                      Text(
                                        'Mode: ${g['mode'] ?? 'SANDBOX'}',
                                        style: const TextStyle(fontSize: 11.5, color: AppColors.textSecondary),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        );
                      }),
                      const SizedBox(height: 12),
                      ElevatedButton(
                        onPressed: _processing ? null : _initiatePayment,
                        style: ElevatedButton.styleFrom(backgroundColor: AppColors.secondary),
                        child: _processing
                            ? const SizedBox(
                                width: 20,
                                height: 20,
                                child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2),
                              )
                            : const Text('Proceed to Secure Payment'),
                      ),
                    ],
                  ),
                ),
              ],
            ),
    );
  }
}
