import 'package:flutter/foundation.dart';

class AppConfig {
  static const String appName = 'Rangers School Parent Portal';
  static const String schoolName = 'Rangers Public School & College';

  /// Override at build/run time with:
  /// flutter run --dart-define=API_BASE_URL=http://192.168.1.10:3000
  static const String _envBaseUrl = String.fromEnvironment('API_BASE_URL', defaultValue: '');

  static String get defaultApiBaseUrl {
    if (_envBaseUrl.isNotEmpty) return _envBaseUrl;
    if (kIsWeb) return 'http://localhost:3000';
    if (defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:3000';
    }
    return 'http://localhost:3000';
  }
}
