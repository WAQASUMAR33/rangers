import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { mobileApi, getStoredToken, setStoredToken, clearStoredToken } from '../services/api';
import { registerForPushNotificationsAsync } from '../services/notifications';

const ParentContext = createContext(null);

export function ParentProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [childrenList, setChildrenList] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [loadingDashboard, setLoadingDashboard] = useState(false);

  const loadDashboard = useCallback(async (childId) => {
    if (!childId) return;
    setLoadingDashboard(true);
    try {
      const res = await mobileApi.getDashboard(childId);
      setDashboard(res.data);
    } finally {
      setLoadingDashboard(false);
    }
  }, []);

  const bootstrap = useCallback(async () => {
    try {
      const token = await getStoredToken();
      if (!token) return;
      const meRes = await mobileApi.me();
      setUser(meRes.data);
      const childRes = await mobileApi.getChildren();
      const list = childRes.data || [];
      setChildrenList(list);
      if (list[0]) {
        setSelectedChildId(list[0].id);
        await loadDashboard(list[0].id);
      }
      registerForPushNotificationsAsync().catch(() => {});
    } catch {
      await clearStoredToken();
      setUser(null);
    } finally {
      setInitializing(false);
    }
  }, [loadDashboard]);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const signIn = async (email, password) => {
    const res = await mobileApi.login(email, password);
    await setStoredToken(res.data.token);
    setUser(res.data.user);
    const childRes = await mobileApi.getChildren();
    const list = childRes.data || [];
    setChildrenList(list);
    if (list[0]) {
      setSelectedChildId(list[0].id);
      await loadDashboard(list[0].id);
    }
    registerForPushNotificationsAsync().catch(() => {});
  };

  const signOut = async () => {
    try {
      await mobileApi.logout();
    } catch {
      // ignore
    }
    await clearStoredToken();
    setUser(null);
    setChildrenList([]);
    setSelectedChildId(null);
    setDashboard(null);
  };

  const selectChild = async (childId) => {
    setSelectedChildId(childId);
    await loadDashboard(childId);
  };

  return (
    <ParentContext.Provider
      value={{
        user,
        initializing,
        childrenList,
        selectedChildId,
        selectChild,
        dashboard,
        loadingDashboard,
        refreshDashboard: () => loadDashboard(selectedChildId),
        signIn,
        signOut,
      }}
    >
      {children}
    </ParentContext.Provider>
  );
}

export function useParent() {
  return useContext(ParentContext);
}
