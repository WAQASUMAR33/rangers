import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/theme/app_theme.dart';
import '../providers/parent_provider.dart';
import '../widgets/common_widgets.dart';
import 'dashboard_screen.dart';

class AlertsScreen extends StatelessWidget {
  const AlertsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<ParentProvider>();
    final notifications = provider.notifications;
    final circulars = provider.circulars;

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
                Tab(text: 'Notifications (${provider.unreadNotificationsCount} unread)'),
                Tab(text: 'Circulars (${circulars.length})'),
              ],
            ),
          ),
          Expanded(
            child: TabBarView(
              children: [
                // Notifications Tab
                RefreshIndicator(
                  onRefresh: provider.refreshNotifications,
                  child: notifications.isEmpty
                      ? ListView(
                          padding: const EdgeInsets.all(16),
                          children: const [
                            EmptySectionView(
                              icon: Icons.notifications_none,
                              title: 'No Notifications',
                              subtitle: 'Attendance, fee voucher, homework, and result alerts will appear here.',
                            ),
                          ],
                        )
                      : ListView.separated(
                          padding: const EdgeInsets.all(16),
                          itemCount: notifications.length,
                          separatorBuilder: (_, __) => const SizedBox(height: 8),
                          itemBuilder: (context, idx) {
                            final n = notifications[idx];
                            final isRead = n['isRead'] == true;
                            return InkWell(
                              onTap: () {
                                if (!isRead && n['id'] is int) {
                                  provider.markNotificationRead(n['id'] as int);
                                }
                              },
                              child: Container(
                                padding: const EdgeInsets.all(14),
                                decoration: BoxDecoration(
                                  color: isRead ? Colors.white : AppColors.primary.withValues(alpha: 0.05),
                                  border: Border.all(
                                    color: isRead ? AppColors.border : AppColors.primary.withValues(alpha: 0.4),
                                  ),
                                ),
                                child: Row(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Icon(
                                      isRead ? Icons.notifications_none : Icons.notifications_active,
                                      size: 20,
                                      color: isRead ? AppColors.textSecondary : AppColors.primary,
                                    ),
                                    const SizedBox(width: 12),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            n['title']?.toString() ?? 'Notification',
                                            style: TextStyle(
                                              fontWeight: isRead ? FontWeight.w600 : FontWeight.w800,
                                              fontSize: 13.5,
                                            ),
                                          ),
                                          const SizedBox(height: 3),
                                          Text(
                                            n['message']?.toString() ?? '',
                                            style: const TextStyle(fontSize: 12.5, color: AppColors.textSecondary),
                                          ),
                                          const SizedBox(height: 4),
                                          Text(
                                            formatDate(n['createdAt']),
                                            style: const TextStyle(fontSize: 11, color: AppColors.textSecondary),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            );
                          },
                        ),
                ),

                // Circulars Tab
                RefreshIndicator(
                  onRefresh: provider.refreshDashboard,
                  child: circulars.isEmpty
                      ? ListView(
                          padding: const EdgeInsets.all(16),
                          children: const [
                            EmptySectionView(
                              icon: Icons.campaign_outlined,
                              title: 'No School Circulars',
                              subtitle: 'Official school announcements and holiday notices will appear here.',
                            ),
                          ],
                        )
                      : ListView.separated(
                          padding: const EdgeInsets.all(16),
                          itemCount: circulars.length,
                          separatorBuilder: (_, __) => const SizedBox(height: 10),
                          itemBuilder: (context, idx) {
                            final c = circulars[idx];
                            return Container(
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
                                      StatusBadge(status: c['category']?.toString() ?? 'GENERAL'),
                                      Text(
                                        formatDate(c['publishedAt']),
                                        style: const TextStyle(fontSize: 11.5, color: AppColors.textSecondary),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 8),
                                  Text(
                                    c['title']?.toString() ?? 'Circular',
                                    style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
                                  ),
                                  const SizedBox(height: 6),
                                  Text(
                                    c['content']?.toString() ?? '',
                                    style: const TextStyle(fontSize: 13, height: 1.45),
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

class ProfileSettingsScreen extends StatelessWidget {
  const ProfileSettingsScreen({super.key});

  Future<void> _showChangePasswordDialog(BuildContext context) async {
    final currentCtrl = TextEditingController();
    final nextCtrl = TextEditingController();
    final provider = context.read<ParentProvider>();

    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Change Password'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: currentCtrl,
              obscureText: true,
              decoration: const InputDecoration(labelText: 'Current Password'),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: nextCtrl,
              obscureText: true,
              decoration: const InputDecoration(labelText: 'New Password (min 8 chars)'),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          ElevatedButton(
            style: ElevatedButton.styleFrom(minimumSize: const Size(110, 40)),
            onPressed: () async {
              try {
                final msg = await provider.api.changePassword(currentCtrl.text, nextCtrl.text);
                if (ctx.mounted) Navigator.pop(ctx);
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(content: Text(msg), backgroundColor: AppColors.success),
                  );
                }
              } catch (e) {
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(content: Text(e.toString()), backgroundColor: AppColors.error),
                  );
                }
              }
            },
            child: const Text('Update'),
          ),
        ],
      ),
    );
  }

  Future<void> _showServerDialog(BuildContext context) async {
    final provider = context.read<ParentProvider>();
    final ctrl = TextEditingController(text: provider.api.baseUrl);
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Backend Server URL'),
        content: TextField(controller: ctrl, decoration: const InputDecoration(labelText: 'API Base URL')),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          ElevatedButton(
            style: ElevatedButton.styleFrom(minimumSize: const Size(96, 40)),
            onPressed: () async {
              await provider.updateServerUrl(ctrl.text);
              if (ctx.mounted) Navigator.pop(ctx);
            },
            child: const Text('Save'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<ParentProvider>();
    final user = provider.user ?? {};

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Container(
          color: Colors.white,
          padding: const EdgeInsets.all(18),
          child: Row(
            children: [
              CircleAvatar(
                radius: 28,
                backgroundColor: AppColors.primary,
                child: Text(
                  (user['fullName']?.toString() ?? 'P').substring(0, 1).toUpperCase(),
                  style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w800),
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      user['fullName']?.toString() ?? 'Parent Account',
                      style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                    ),
                    Text(
                      user['email']?.toString() ?? '',
                      style: const TextStyle(fontSize: 12.5, color: AppColors.textSecondary),
                    ),
                    const SizedBox(height: 4),
                    StatusBadge(status: user['role']?.toString() ?? 'PARENT'),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        Container(
          color: Colors.white,
          child: Column(
            children: [
              ListTile(
                leading: const Icon(Icons.family_restroom_outlined, color: AppColors.primary),
                title: const Text('Linked Children'),
                subtitle: Text('${provider.children.length} student(s) linked'),
                trailing: const Icon(Icons.chevron_right),
                onTap: () {
                  Navigator.push(
                    context,
                    MaterialPageRoute(builder: (_) => const ChildrenProfileScreen()),
                  );
                },
              ),
              const Divider(),
              ListTile(
                leading: const Icon(Icons.lock_reset_outlined, color: AppColors.primary),
                title: const Text('Change Password'),
                subtitle: const Text('Update your parent portal password'),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => _showChangePasswordDialog(context),
              ),
              const Divider(),
              ListTile(
                leading: const Icon(Icons.dns_outlined, color: AppColors.primary),
                title: const Text('Server Connection'),
                subtitle: Text(provider.api.baseUrl),
                trailing: const Icon(Icons.edit_outlined, size: 18),
                onTap: () => _showServerDialog(context),
              ),
            ],
          ),
        ),
        const SizedBox(height: 20),
        ElevatedButton.icon(
          onPressed: () => provider.logout(),
          style: ElevatedButton.styleFrom(backgroundColor: AppColors.error),
          icon: const Icon(Icons.logout, size: 18),
          label: const Text('Sign Out'),
        ),
      ],
    );
  }
}
