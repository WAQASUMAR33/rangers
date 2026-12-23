import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import '../config/app_config.dart';

class ApiException implements Exception {
  final String message;
  final int? statusCode;

  ApiException(this.message, {this.statusCode});

  @override
  String toString() => message;
}

class ApiService {
  static const String _tokenKey = 'rangers_parent_jwt';
  static const String _baseUrlKey = 'rangers_api_base_url';

  String _baseUrl = AppConfig.defaultApiBaseUrl;
  String? _token;

  String get baseUrl => _baseUrl;
  String? get token => _token;

  Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    _token = prefs.getString(_tokenKey);
    final savedUrl = prefs.getString(_baseUrlKey);
    if (savedUrl != null && savedUrl.trim().isNotEmpty) {
      _baseUrl = savedUrl.trim().replaceAll(RegExp(r'/+$'), '');
    }
  }

  Future<void> setBaseUrl(String url) async {
    final cleaned = url.trim().replaceAll(RegExp(r'/+$'), '');
    if (cleaned.isEmpty) return;
    _baseUrl = cleaned;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_baseUrlKey, cleaned);
  }

  Future<void> setToken(String token) async {
    _token = token;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_tokenKey, token);
  }

  Future<void> clearToken() async {
    _token = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_tokenKey);
  }

  Map<String, String> _headers() => {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        if (_token != null && _token!.isNotEmpty) 'Authorization': 'Bearer $_token',
      };

  Future<Map<String, dynamic>> _request(
    String method,
    String path, {
    Map<String, dynamic>? body,
  }) async {
    final uri = Uri.parse('$_baseUrl$path');
    late http.Response res;

    try {
      if (method == 'GET') {
        res = await http.get(uri, headers: _headers()).timeout(const Duration(seconds: 20));
      } else if (method == 'POST') {
        res = await http
            .post(uri, headers: _headers(), body: body != null ? jsonEncode(body) : null)
            .timeout(const Duration(seconds: 20));
      } else if (method == 'PUT') {
        res = await http
            .put(uri, headers: _headers(), body: body != null ? jsonEncode(body) : null)
            .timeout(const Duration(seconds: 20));
      } else {
        throw ApiException('Unsupported HTTP method: $method');
      }
    } catch (e) {
      throw ApiException('Unable to connect to server ($_baseUrl). Please check network or server URL.');
    }

    Map<String, dynamic> decoded = {};
    try {
      final parsed = jsonDecode(res.body);
      if (parsed is Map<String, dynamic>) {
        decoded = parsed;
      }
    } catch (_) {
      // non-JSON response
    }

    if (res.statusCode >= 200 && res.statusCode < 300) {
      return decoded;
    }

    final message = decoded['message']?.toString() ?? 'Request failed (${res.statusCode})';
    throw ApiException(message, statusCode: res.statusCode);
  }

  // ============================================================
  // AUTHENTICATION
  // ============================================================

  Future<Map<String, dynamic>> login(String email, String password) async {
    final res = await _request('POST', '/api/auth/login', body: {
      'email': email.trim(),
      'password': password,
    });
    final data = (res['data'] as Map<String, dynamic>?) ?? {};
    final jwt = data['token']?.toString();
    if (jwt != null && jwt.isNotEmpty) {
      await setToken(jwt);
    }
    return data;
  }

  Future<Map<String, dynamic>> me() async {
    final res = await _request('GET', '/api/auth/me');
    return (res['data'] as Map<String, dynamic>?) ?? {};
  }

  Future<void> logout() async {
    try {
      await _request('POST', '/api/auth/logout');
    } catch (_) {
      // ignore server logout errors
    } finally {
      await clearToken();
    }
  }

  Future<String> forgotPassword(String email) async {
    final res = await _request('POST', '/api/auth/forgot-password', body: {'email': email.trim()});
    return res['message']?.toString() ?? 'Password reset instructions have been sent.';
  }

  Future<String> changePassword(String currentPassword, String newPassword) async {
    final res = await _request('POST', '/api/auth/change-password', body: {
      'currentPassword': currentPassword,
      'newPassword': newPassword,
    });
    return res['message']?.toString() ?? 'Password changed successfully.';
  }

  // ============================================================
  // PARENT PORTAL DATA
  // ============================================================

  Future<List<Map<String, dynamic>>> getChildren() async {
    final res = await _request('GET', '/api/parent/children');
    final list = (res['data'] as List<dynamic>?) ?? [];
    return list.map((e) => Map<String, dynamic>.from(e as Map)).toList();
  }

  Future<Map<String, dynamic>> getParentDashboard(int studentId) async {
    final res = await _request('GET', '/api/parent/dashboard?studentId=$studentId');
    return (res['data'] as Map<String, dynamic>?) ?? {};
  }

  // ============================================================
  // NOTIFICATIONS
  // ============================================================

  Future<List<Map<String, dynamic>>> getNotifications() async {
    final res = await _request('GET', '/api/notifications?limit=50');
    final data = res['data'];
    if (data is List) {
      return data.map((e) => Map<String, dynamic>.from(e as Map)).toList();
    }
    if (data is Map && data['items'] is List) {
      return (data['items'] as List).map((e) => Map<String, dynamic>.from(e as Map)).toList();
    }
    return [];
  }

  Future<void> markNotificationRead(int id) async {
    await _request('PUT', '/api/notifications/$id/read');
  }

  Future<void> registerDeviceToken(String deviceToken, {String platform = 'ANDROID'}) async {
    await _request('POST', '/api/notifications/device-token', body: {
      'token': deviceToken,
      'platform': platform,
    });
  }

  // ============================================================
  // ONLINE PAYMENTS
  // ============================================================

  Future<List<Map<String, dynamic>>> getPaymentGateways() async {
    final res = await _request('GET', '/api/payments/create');
    final list = (res['data'] as List<dynamic>?) ?? [];
    return list.map((e) => Map<String, dynamic>.from(e as Map)).toList();
  }

  Future<Map<String, dynamic>> createOnlinePayment({
    required int voucherId,
    required String gatewayCode,
    required double amount,
  }) async {
    final res = await _request('POST', '/api/payments/create', body: {
      'voucherId': voucherId,
      'gatewayCode': gatewayCode,
      'amount': amount,
    });
    return (res['data'] as Map<String, dynamic>?) ?? {};
  }

  Future<Map<String, dynamic>> completeSandboxPayment({
    required String transactionRef,
    String outcome = 'SUCCESS',
  }) async {
    final res = await _request('POST', '/api/payments/sandbox-complete', body: {
      'transactionRef': transactionRef,
      'outcome': outcome,
    });
    return (res['data'] as Map<String, dynamic>?) ?? {};
  }

  // ============================================================
  // PDF DOWNLOAD URLS
  // ============================================================

  String voucherPdfUrl(int voucherId) => '$_baseUrl/api/fees/vouchers/$voucherId/pdf';
  String receiptPdfUrl(int receiptId) => '$_baseUrl/api/fees/receipts/$receiptId/pdf';
  String reportCardPdfUrl(int examId, int studentId) =>
      '$_baseUrl/api/exams/$examId/report-card?studentId=$studentId';
}
