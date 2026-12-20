'use client';

import React from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';

export default function TeacherPortalLayout({ children }) {
  return <DashboardLayout portal="TEACHER">{children}</DashboardLayout>;
}
