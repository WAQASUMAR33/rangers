import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/theme/app_theme.dart';
import '../providers/parent_provider.dart';
import 'dashboard_screen.dart';
import 'fees_screen.dart';
import 'academics_screen.dart';
import 'alerts_and_profile_screens.dart';

class MainShellScreen extends StatefulWidget {
  const MainShellScreen({super.key});

  @override
  State<MainShellScreen> createState() => _MainShellScreenState();
}

class _MainShellScreenState extends State<MainShellScreen> {
  int _tabIndex = 0;

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<ParentProvider>();
    final children = provider.children;
    final selected = provider.selectedChild;
    final unread = provider.unreadNotificationsCount;

    final screens = [
      DashboardScreen(onNavigateTab: (i) => setState(() => _tabIndex = i)),
      const FeesScreen(),
      const AcademicsScreen(),
      const AlertsScreen(),
      const ProfileSettingsScreen(),
    ];

    return Scaffold(
      appBar: AppBar(
        title: const Text('Rangers Parent Portal'),
        actions: [
          if (children.length > 1 && selected != null)
            PopupMenuButton<Map<String, dynamic>>(
              tooltip: 'Switch Child',
              onSelected: (child) => provider.selectChild(child),
              itemBuilder: (_) => children
                  .map(
                    (c) => PopupMenuItem<Map<String, dynamic>>(
                      value: c,
                      child: Row(
                        children: [
                          Icon(
                            c['id'] == selected['id'] ? Icons.check_box : Icons.check_box_outline_blank,
                            size: 18,
                            color: AppColors.primary,
                          ),
                          const SizedBox(width: 8),
                          Text(c['fullName']?.toString() ?? 'Student'),
                        ],
                      ),
                    ),
                  )
                  .toList(),
              child: Container(
                margin: const EdgeInsets.symmetric(vertical: 10, horizontal: 6),
                padding: const EdgeInsets.symmetric(horizontal: 10),
                color: Colors.white.withValues(alpha: 0.16),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      (selected['fullName']?.toString() ?? 'Child').split(' ').first,
                      style: const TextStyle(color: Colors.white, fontSize: 12.5, fontWeight: FontWeight.w700),
                    ),
                    const Icon(Icons.arrow_drop_down, color: Colors.white, size: 18),
                  ],
                ),
              ),
            ),
          IconButton(
            tooltip: 'Refresh',
            icon: const Icon(Icons.refresh),
            onPressed: provider.refreshDashboard,
          ),
        ],
      ),
      body: screens[_tabIndex],
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tabIndex,
        onDestinationSelected: (i) => setState(() => _tabIndex = i),
        destinations: [
          const NavigationDestination(
            icon: Icon(Icons.dashboard_outlined),
            selectedIcon: Icon(Icons.dashboard, color: AppColors.primary),
            label: 'Home',
          ),
          const NavigationDestination(
            icon: Icon(Icons.receipt_long_outlined),
            selectedIcon: Icon(Icons.receipt_long, color: AppColors.primary),
            label: 'Fees',
          ),
          const NavigationDestination(
            icon: Icon(Icons.school_outlined),
            selectedIcon: Icon(Icons.school, color: AppColors.primary),
            label: 'Academics',
          ),
          NavigationDestination(
            icon: Badge(
              isLabelVisible: unread > 0,
              label: Text('$unread'),
              child: const Icon(Icons.notifications_outlined),
            ),
            selectedIcon: Badge(
              isLabelVisible: unread > 0,
              label: Text('$unread'),
              child: const Icon(Icons.notifications, color: AppColors.primary),
            ),
            label: 'Alerts',
          ),
          const NavigationDestination(
            icon: Icon(Icons.person_outline),
            selectedIcon: Icon(Icons.person, color: AppColors.primary),
            label: 'Profile',
          ),
        ],
      ),
    );
  }
}
