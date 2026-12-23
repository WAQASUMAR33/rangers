import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/theme/app_theme.dart';
import '../providers/parent_provider.dart';
import '../widgets/common_widgets.dart';

class DashboardScreen extends StatelessWidget {
  final ValueChanged<int> onNavigateTab;

  const DashboardScreen({super.key, required this.onNavigateTab});

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<ParentProvider>();
    final child = provider.selectedChild;
    final summary = provider.summary;
    final att = (summary['attendance'] as Map<String, dynamic>?) ?? {};

    if (provider.loading && child == null) {
      return const Center(child: CircularProgressIndicator());
    }

    if (child == null) {
      return const Padding(
        padding: EdgeInsets.all(16),
        child: EmptySectionView(
          icon: Icons.child_care_outlined,
          title: 'No Linked Students Found',
          subtitle: 'Please contact Rangers School administration to link your children to this parent account.',
        ),
      );
    }

    final cls = (child['class'] as Map<String, dynamic>?)?['name'] ?? 'Class';
    final sec = (child['section'] as Map<String, dynamic>?)?['name'] ?? '';
    final cat = (child['category'] as Map<String, dynamic>?)?['name'] ?? 'Standard';
    final pendingVouchers = provider.vouchers
        .where((v) => v['status'] != 'PAID' && v['status'] != 'CANCELLED')
        .toList();

    return RefreshIndicator(
      onRefresh: provider.refreshDashboard,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // Active Child Identity Banner
          Container(
            color: AppColors.primary,
            padding: const EdgeInsets.all(18),
            child: Row(
              children: [
                CircleAvatar(
                  radius: 26,
                  backgroundColor: AppColors.secondary,
                  child: Text(
                    (child['fullName']?.toString() ?? 'S').substring(0, 1).toUpperCase(),
                    style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w800),
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        child['fullName']?.toString() ?? 'Student',
                        style: const TextStyle(color: Colors.white, fontSize: 17, fontWeight: FontWeight.w800),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        '$cls${sec.isNotEmpty ? ' · Section $sec' : ''} · ${child['admissionNumber'] ?? ''}',
                        style: const TextStyle(color: Colors.white70, fontSize: 12.5),
                      ),
                      const SizedBox(height: 6),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                        color: Colors.white.withValues(alpha: 0.16),
                        child: Text(
                          'Category: $cat',
                          style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w600),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          // 4 KPI Cards
          GridView.count(
            crossAxisCount: 2,
            crossAxisSpacing: 12,
            mainAxisSpacing: 12,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            childAspectRatio: 1.42,
            children: [
              KpiCard(
                label: 'Outstanding Fee',
                value: formatPkr(summary['outstandingBalance'] ?? 0),
                subtitle: '${summary['pendingVouchersCount'] ?? 0} pending voucher(s)',
                icon: Icons.receipt_long_outlined,
                accentColor: (summary['outstandingBalance'] ?? 0) > 0 ? AppColors.warning : AppColors.success,
                onTap: () => onNavigateTab(1),
              ),
              KpiCard(
                label: 'Attendance',
                value: '${att['percentage'] ?? 100}%',
                subtitle: 'P: ${att['present'] ?? 0} · A: ${att['absent'] ?? 0} · L: ${att['leave'] ?? 0}',
                icon: Icons.fact_check_outlined,
                accentColor: AppColors.secondary,
                onTap: () => onNavigateTab(2),
              ),
              KpiCard(
                label: 'Homework Diary',
                value: '${provider.diary.length}',
                subtitle: 'Published entries',
                icon: Icons.menu_book_outlined,
                accentColor: AppColors.info,
                onTap: () => onNavigateTab(2),
              ),
              KpiCard(
                label: 'Remarks / Alerts',
                value: '${summary['complaintsCount'] ?? 0}',
                subtitle: '${provider.unreadNotificationsCount} unread alerts',
                icon: Icons.notifications_active_outlined,
                accentColor: AppColors.error,
                onTap: () => onNavigateTab(3),
              ),
            ],
          ),
          const SizedBox(height: 20),

          // Pending Fee Vouchers Preview
          SectionHeader(
            title: 'Pending Fee Vouchers',
            actionLabel: 'View All Fees',
            onAction: () => onNavigateTab(1),
          ),
          const SizedBox(height: 8),
          if (pendingVouchers.isEmpty)
            const EmptySectionView(
              icon: Icons.check_circle_outline,
              title: 'All Fee Vouchers Paid',
              subtitle: 'There are no outstanding fee dues for this child.',
            )
          else
            ...pendingVouchers.take(2).map((v) => Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: InkWell(
                    onTap: () => onNavigateTab(1),
                    child: Container(
                      color: Colors.white,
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
                                  '${v['voucherNumber']} (${v['billingMonth']})',
                                  style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  'Due: ${formatDate(v['dueDate'])} · Balance: ${formatPkr(v['balanceAmount'])}',
                                  style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                                ),
                              ],
                            ),
                          ),
                          StatusBadge(status: v['status']?.toString() ?? 'UNPAID'),
                        ],
                      ),
                    ),
                  ),
                )),

          const SizedBox(height: 16),

          // Recent Homework Preview
          SectionHeader(
            title: 'Latest Daily Diary & Homework',
            actionLabel: 'Open Academics',
            onAction: () => onNavigateTab(2),
          ),
          const SizedBox(height: 8),
          if (provider.diary.isEmpty)
            const EmptySectionView(
              icon: Icons.menu_book_outlined,
              title: 'No Diary Entries Yet',
              subtitle: 'Published classwork and homework will appear here.',
            )
          else
            ...provider.diary.take(3).map((d) => Container(
                  margin: const EdgeInsets.only(bottom: 10),
                  padding: const EdgeInsets.all(14),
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
                          Text(
                            (d['subject'] as Map<String, dynamic>?)?['name']?.toString() ?? 'Subject',
                            style: const TextStyle(fontWeight: FontWeight.w700, color: AppColors.primary),
                          ),
                          Text(
                            formatDate(d['date']),
                            style: const TextStyle(fontSize: 11.5, color: AppColors.textSecondary),
                          ),
                        ],
                      ),
                      if (d['homework'] != null && d['homework'].toString().isNotEmpty) ...[
                        const SizedBox(height: 6),
                        Text(
                          'Homework: ${d['homework']}',
                          style: const TextStyle(fontSize: 13),
                        ),
                      ],
                    ],
                  ),
                )),
        ],
      ),
    );
  }
}

class ChildrenProfileScreen extends StatelessWidget {
  const ChildrenProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<ParentProvider>();
    final children = provider.children;

    return Scaffold(
      appBar: AppBar(title: const Text('My Children')),
      body: children.isEmpty
          ? const Padding(
              padding: EdgeInsets.all(16),
              child: EmptySectionView(
                icon: Icons.family_restroom_outlined,
                title: 'No Children Linked',
                subtitle: 'Contact the school office to link your children.',
              ),
            )
          : ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: children.length,
              separatorBuilder: (_, __) => const SizedBox(height: 12),
              itemBuilder: (context, idx) {
                final c = children[idx];
                final isSelected = provider.selectedChild?['id'] == c['id'];
                final cls = (c['class'] as Map<String, dynamic>?)?['name'] ?? '-';
                final sec = (c['section'] as Map<String, dynamic>?)?['name'] ?? '-';
                final cat = (c['category'] as Map<String, dynamic>?)?['name'] ?? '-';

                return InkWell(
                  onTap: () async {
                    await provider.selectChild(c);
                    if (context.mounted) Navigator.pop(context);
                  },
                  child: Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      border: Border.all(
                        color: isSelected ? AppColors.primary : AppColors.border,
                        width: isSelected ? 2 : 1,
                      ),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            CircleAvatar(
                              backgroundColor: isSelected ? AppColors.primary : AppColors.secondary,
                              child: Text(
                                (c['fullName']?.toString() ?? 'S').substring(0, 1).toUpperCase(),
                                style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700),
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    c['fullName']?.toString() ?? '',
                                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                                  ),
                                  Text(
                                    'Admission #: ${c['admissionNumber'] ?? '-'}',
                                    style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                                  ),
                                ],
                              ),
                            ),
                            if (isSelected) const StatusBadge(status: 'ACTIVE'),
                          ],
                        ),
                        const Divider(height: 20),
                        Wrap(
                          spacing: 16,
                          runSpacing: 8,
                          children: [
                            _InfoTile(label: 'Class & Section', value: '$cls ($sec)'),
                            _InfoTile(label: 'Category', value: cat),
                            _InfoTile(label: 'Father Name', value: c['fatherName']?.toString() ?? '-'),
                            _InfoTile(label: 'DOB', value: formatDate(c['dateOfBirth'])),
                          ],
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
    );
  }
}

class _InfoTile extends StatelessWidget {
  final String label;
  final String value;

  const _InfoTile({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 145,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: const TextStyle(fontSize: 11, color: AppColors.textSecondary)),
          const SizedBox(height: 2),
          Text(value, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
        ],
      ),
    );
  }
}
