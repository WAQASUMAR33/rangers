import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { mobileApi } from './api';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function registerForPushNotificationsAsync() {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Rangers School Alerts',
        importance: Notifications.AndroidImportance.MAX,
      });
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') return null;

    const tokenData = await Notifications.getDevicePushTokenAsync();
    const token = tokenData?.data;
    if (token) {
      await mobileApi.registerDeviceToken(token);
    }
    return token;
  } catch {
    return null;
  }
}

export function resolveScreenFromNotification(data = {}) {
  const map = {
    VOUCHER: 'FeeVouchers',
    ATTENDANCE: 'Attendance',
    DIARY: 'DailyDiary',
    COMPLAINT: 'Complaints',
    EXAM: 'ExamResults',
    CIRCULAR: 'Circulars',
  };
  return map[data?.targetType] || 'Notifications';
}
