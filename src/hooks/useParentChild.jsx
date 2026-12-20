'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const ParentChildContext = createContext(null);

export function ParentChildProvider({ children }) {
  const [childrenList, setChildrenList] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState('');
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadChildren = useCallback(async () => {
    const res = await fetch('/api/parent/children', { credentials: 'include' });
    const json = await res.json();
    const list = json.data || [];
    setChildrenList(list);
    if (list.length > 0) {
      setSelectedChildId((prev) => prev || String(list[0].id));
    } else {
      setLoading(false);
    }
  }, []);

  const refreshDashboard = useCallback(async (childId) => {
    if (!childId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/parent/dashboard?studentId=${childId}`, { credentials: 'include' });
      const json = await res.json();
      if (res.ok) setDashboardData(json.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadChildren();
  }, [loadChildren]);

  useEffect(() => {
    if (selectedChildId) {
      refreshDashboard(selectedChildId);
    }
  }, [selectedChildId, refreshDashboard]);

  return (
    <ParentChildContext.Provider
      value={{
        childrenList,
        selectedChildId,
        setSelectedChildId,
        dashboardData,
        loading,
        refreshDashboard: () => refreshDashboard(selectedChildId),
      }}
    >
      {children}
    </ParentChildContext.Provider>
  );
}

export function useParentChild() {
  const ctx = useContext(ParentChildContext);
  if (!ctx) throw new Error('useParentChild must be used inside ParentChildProvider');
  return ctx;
}
