import 'package:flutter/foundation.dart';
import '../core/services/api_service.dart';

class ParentProvider extends ChangeNotifier {
  final ApiService api = ApiService();

  bool initializing = true;
  bool loading = false;
  String? error;

  Map<String, dynamic>? user;
  List<Map<String, dynamic>> children = [];
  Map<String, dynamic>? selectedChild;
  Map<String, dynamic>? dashboard;
  List<Map<String, dynamic>> notifications = [];

  bool get isAuthenticated => user != null;

  int get unreadNotificationsCount =>
      notifications.where((n) => n['isRead'] != true).length;

  List<Map<String, dynamic>> get vouchers => _asList(dashboard?['vouchers']);
  List<Map<String, dynamic>> get payments => _asList(dashboard?['payments']);
  List<Map<String, dynamic>> get attendance => _asList(dashboard?['attendance']);
  List<Map<String, dynamic>> get diary => _asList(dashboard?['diary']);
  List<Map<String, dynamic>> get complaints => _asList(dashboard?['complaints']);
  List<Map<String, dynamic>> get examResults => _asList(dashboard?['examResults']);
  List<Map<String, dynamic>> get circulars => _asList(dashboard?['circulars']);
  Map<String, dynamic> get summary =>
      (dashboard?['summary'] as Map<String, dynamic>?) ?? {};

  List<Map<String, dynamic>> _asList(dynamic val) {
    if (val is List) {
      return val.map((e) => Map<String, dynamic>.from(e as Map)).toList();
    }
    return [];
  }

  Future<void> bootstrap() async {
    initializing = true;
    notifyListeners();
    try {
      await api.init();
      if (api.token != null && api.token!.isNotEmpty) {
        final meData = await api.me();
        user = (meData['user'] as Map<String, dynamic>?) ?? meData;
        await loadChildrenAndDashboard();
      }
    } catch (_) {
      await api.clearToken();
      user = null;
    } finally {
      initializing = false;
      notifyListeners();
    }
  }

  Future<void> login(String email, String password) async {
    loading = true;
    error = null;
    notifyListeners();
    try {
      final data = await api.login(email, password);
      user = (data['user'] as Map<String, dynamic>?) ?? data;
      await loadChildrenAndDashboard();
    } catch (e) {
      error = e.toString();
      rethrow;
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  Future<void> logout() async {
    await api.logout();
    user = null;
    children = [];
    selectedChild = null;
    dashboard = null;
    notifications = [];
    error = null;
    notifyListeners();
  }

  Future<void> loadChildrenAndDashboard() async {
    loading = true;
    error = null;
    notifyListeners();
    try {
      children = await api.getChildren();
      if (children.isNotEmpty) {
        final currentId = selectedChild?['id'];
        selectedChild = children.firstWhere(
          (c) => c['id'] == currentId,
          orElse: () => children.first,
        );
        await _fetchChildDashboard(selectedChild!['id'] as int);
      } else {
        selectedChild = null;
        dashboard = null;
      }
      await refreshNotifications();
    } catch (e) {
      error = e.toString();
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  Future<void> selectChild(Map<String, dynamic> child) async {
    if (selectedChild?['id'] == child['id']) return;
    selectedChild = child;
    loading = true;
    error = null;
    notifyListeners();
    try {
      await _fetchChildDashboard(child['id'] as int);
    } catch (e) {
      error = e.toString();
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  Future<void> refreshDashboard() async {
    if (selectedChild == null) {
      await loadChildrenAndDashboard();
      return;
    }
    loading = true;
    error = null;
    notifyListeners();
    try {
      await _fetchChildDashboard(selectedChild!['id'] as int);
      await refreshNotifications();
    } catch (e) {
      error = e.toString();
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  Future<void> _fetchChildDashboard(int studentId) async {
    dashboard = await api.getParentDashboard(studentId);
  }

  Future<void> refreshNotifications() async {
    try {
      notifications = await api.getNotifications();
      notifyListeners();
    } catch (_) {
      // ignore non-critical notification fetch errors
    }
  }

  Future<void> markNotificationRead(int id) async {
    try {
      await api.markNotificationRead(id);
      for (final n in notifications) {
        if (n['id'] == id) {
          n['isRead'] = true;
        }
      }
      notifyListeners();
    } catch (_) {
      // ignore
    }
  }

  Future<void> updateServerUrl(String url) async {
    await api.setBaseUrl(url);
    notifyListeners();
  }
}
