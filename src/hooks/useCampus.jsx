'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './useAuth';

const CampusContext = createContext({
  campuses: [],
  activeCampusId: 'ALL',
  activeCampus: null,
  isHeadOffice: false,
  loadingCampuses: false,
  switchCampus: async () => {},
  refreshCampuses: async () => {},
});

export function CampusProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const [campuses, setCampuses] = useState([]);
  const [activeCampusId, setActiveCampusId] = useState('ALL');
  const [activeCampus, setActiveCampus] = useState(null);
  const [loadingCampuses, setLoadingCampuses] = useState(false);

  const isHeadOffice = Boolean(
    user &&
      (user.isHeadOffice ||
        user.role === 'SUPER_ADMIN' ||
        user.role === 'HEAD_OFFICE_ADMIN' ||
        (user.role === 'SCHOOL_ADMIN' && !user.campusId))
  );

  const refreshCampuses = useCallback(async () => {
    if (!user) {
      setCampuses([]);
      setActiveCampusId('ALL');
      setActiveCampus(null);
      return;
    }

    setLoadingCampuses(true);
    try {
      const [campRes, ctxRes] = await Promise.all([
        fetch('/api/campuses', { credentials: 'include' }),
        fetch('/api/campus-context', { credentials: 'include' }),
      ]);
      const campJson = await campRes.json();
      const ctxJson = await ctxRes.json();

      if (campRes.ok && campJson.data) {
        setCampuses(campJson.data);
      }
      if (ctxRes.ok && ctxJson.data) {
        setActiveCampusId(ctxJson.data.activeCampusId || 'ALL');
        setActiveCampus(ctxJson.data.activeCampus || null);
      }
    } catch {
      // ignore network errors
    } finally {
      setLoadingCampuses(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authLoading) {
      refreshCampuses();
    }
  }, [authLoading, user?.id, refreshCampuses]);

  const switchCampus = useCallback(
    async (campusId) => {
      if (!isHeadOffice) return;
      try {
        const res = await fetch('/api/campus-context', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ campusId }),
        });
        const json = await res.json();
        if (res.ok && json.data) {
          setActiveCampusId(json.data.activeCampusId || 'ALL');
          setActiveCampus(json.data.activeCampus || null);
        }
      } catch {
        // ignore
      }
    },
    [isHeadOffice]
  );

  return (
    <CampusContext.Provider
      value={{
        campuses,
        activeCampusId,
        activeCampus,
        isHeadOffice,
        loadingCampuses,
        switchCampus,
        refreshCampuses,
      }}
    >
      {children}
    </CampusContext.Provider>
  );
}

export function useCampus() {
  return useContext(CampusContext);
}
