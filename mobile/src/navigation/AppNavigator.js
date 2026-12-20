import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useParent } from '../context/ParentContext';
import { SplashScreen, LoginScreen, ForgotPasswordScreen } from '../screens/AuthScreens';
import { ParentDashboardScreen, ChildSelectionScreen, ChildProfileScreen } from '../screens/DashboardAndChildScreens';
import {
  FeeVouchersScreen,
  VoucherDetailsScreen,
  OnlinePaymentScreen,
  PaymentHistoryScreen,
  DigitalReceiptsScreen,
} from '../screens/FeeScreens';
import {
  AttendanceScreen,
  DailyDiaryScreen,
  HomeworkScreen,
  ComplaintsScreen,
  ExamResultsScreen,
  ReportCardsScreen,
} from '../screens/AcademicScreens';
import {
  CircularsScreen,
  NotificationsScreen,
  ProfileSettingsScreen,
} from '../screens/CommunicationAndSettingsScreens';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function MainTabs() {
  return (
    <Tab.Navigator screenOptions={{ headerStyle: { backgroundColor: '#163A6B' }, headerTintColor: '#fff' }}>
      <Tab.Screen name="Dashboard" component={ParentDashboardScreen} options={{ title: 'Rangers Parent' }} />
      <Tab.Screen name="FeeVouchers" component={FeeVouchersScreen} options={{ title: 'Fees' }} />
      <Tab.Screen name="DailyDiary" component={DailyDiaryScreen} options={{ title: 'Diary' }} />
      <Tab.Screen name="Notifications" component={NotificationsScreen} options={{ title: 'Alerts' }} />
      <Tab.Screen name="ProfileSettings" component={ProfileSettingsScreen} options={{ title: 'Profile' }} />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const { user, initializing } = useParent();

  if (initializing) return <SplashScreen />;

  return (
    <Stack.Navigator screenOptions={{ headerStyle: { backgroundColor: '#163A6B' }, headerTintColor: '#fff' }}>
      {!user ? (
        <>
          <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
          <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} options={{ title: 'Forgot Password' }} />
        </>
      ) : (
        <>
          <Stack.Screen name="MainTabs" component={MainTabs} options={{ headerShown: false }} />
          <Stack.Screen name="ChildSelection" component={ChildSelectionScreen} options={{ title: 'Select Child' }} />
          <Stack.Screen name="ChildProfile" component={ChildProfileScreen} options={{ title: 'Child Profile' }} />
          <Stack.Screen name="VoucherDetails" component={VoucherDetailsScreen} options={{ title: 'Voucher Details' }} />
          <Stack.Screen name="OnlinePayment" component={OnlinePaymentScreen} options={{ title: 'Online Payment' }} />
          <Stack.Screen name="PaymentHistory" component={PaymentHistoryScreen} options={{ title: 'Payment History' }} />
          <Stack.Screen name="DigitalReceipts" component={DigitalReceiptsScreen} options={{ title: 'Digital Receipt' }} />
          <Stack.Screen name="Attendance" component={AttendanceScreen} options={{ title: 'Attendance' }} />
          <Stack.Screen name="Homework" component={HomeworkScreen} options={{ title: 'Homework' }} />
          <Stack.Screen name="Complaints" component={ComplaintsScreen} options={{ title: 'Complaints' }} />
          <Stack.Screen name="ExamResults" component={ExamResultsScreen} options={{ title: 'Exam Results' }} />
          <Stack.Screen name="ReportCards" component={ReportCardsScreen} options={{ title: 'Report Cards' }} />
          <Stack.Screen name="Circulars" component={CircularsScreen} options={{ title: 'School Circulars' }} />
        </>
      )}
    </Stack.Navigator>
  );
}
