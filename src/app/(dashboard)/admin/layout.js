'use client';

import React from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';

export default function AdminPortalLayout({ children }) {
  return <DashboardLayout portal="ADMIN">{children}</DashboardLayout>;
}
