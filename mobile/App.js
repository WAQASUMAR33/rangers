import React, { useEffect, useRef } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { PaperProvider, MD3LightTheme } from 'react-native-paper';
import * as Notifications from 'expo-notifications';
import { ParentProvider } from './src/context/ParentContext';
import AppNavigator from './src/navigation/AppNavigator';
import { resolveScreenFromNotification } from './src/services/notifications';

const theme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: '#163A6B',
    secondary: '#1E6F5C',
    background: '#F5F7FA',
    surface: '#FFFFFF',
  },
};

export default function App() {
  const navRef = useRef(null);

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response?.notification?.request?.content?.data;
      const targetScreen = resolveScreenFromNotification(data);
      if (navRef.current && targetScreen) {
        navRef.current.navigate(targetScreen);
      }
    });
    return () => sub.remove();
  }, []);

  return (
    <PaperProvider theme={theme}>
      <ParentProvider>
        <NavigationContainer ref={navRef}>
          <AppNavigator />
        </NavigationContainer>
      </ParentProvider>
    </PaperProvider>
  );
}
