import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'core/config/app_config.dart';
import 'core/theme/app_theme.dart';
import 'providers/parent_provider.dart';
import 'screens/auth_screens.dart';
import 'screens/main_shell_screen.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(
    ChangeNotifierProvider(
      create: (_) => ParentProvider()..bootstrap(),
      child: const RangersParentApp(),
    ),
  );
}

class RangersParentApp extends StatelessWidget {
  const RangersParentApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: AppConfig.appName,
      debugShowCheckedModeBanner: false,
      theme: AppTheme.lightTheme,
      home: Consumer<ParentProvider>(
        builder: (context, provider, _) {
          if (provider.initializing) {
            return const SplashScreen();
          }
          if (!provider.isAuthenticated) {
            return const LoginScreen();
          }
          return const MainShellScreen();
        },
      ),
    );
  }
}
