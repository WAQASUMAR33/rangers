'use client';

import React from 'react';
import { Box, Grid2 as Grid, Card, Table, TableHead, TableRow, TableCell, TableBody } from '@mui/material';
import dayjs from 'dayjs';
import PageHeader from '@/components/common/PageHeader';
import StatisticsCard from '@/components/dashboard/StatisticsCard';
import StatusChip from '@/components/common/StatusChip';
import { LoadingState } from '@/components/common/StateViews';
import { useParentChild } from '@/hooks/useParentChild';

export default function ParentAttendancePage() {
  const { dashboardData, loading } = useParentChild();
  if (loading || !dashboardData) return <LoadingState rows={5} />;

  const att = dashboardData.summary?.attendance || {};
  const records = dashboardData.attendance || [];

  return (
    <Box>
      <PageHeader
        title="Attendance History"
        subtitle={`Monthly attendance breakdown for ${dashboardData.selectedChild?.fullName || ''}`}
        breadcrumbs={[{ label: 'Parent', href: '/parent/dashboard' }, { label: 'Attendance' }]}
      />

      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 6, md: 3 }}><StatisticsCard title="Attendance %" value={`${att.percentage ?? 100}%`} color="primary.main" /></Grid>
        <Grid size={{ xs: 6, md: 3 }}><StatisticsCard title="Present Days" value={att.present || 0} color="success.main" /></Grid>
        <Grid size={{ xs: 6, md: 3 }}><StatisticsCard title="Absent Days" value={att.absent || 0} color="error.main" /></Grid>
        <Grid size={{ xs: 6, md: 3 }}><StatisticsCard title="Leave / Late" value={`${att.leave || 0} / ${att.late || 0}`} color="warning.main" /></Grid>
      </Grid>

      <Card>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Date</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Teacher Remarks</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {records.length === 0 ? (
              <TableRow><TableCell colSpan={3} align="center" sx={{ py: 4 }}>No attendance records this month.</TableCell></TableRow>
            ) : (
              records.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{dayjs(r.date).format('dddd, DD MMM YYYY')}</TableCell>
                  <TableCell><StatusChip status={r.status} /></TableCell>
                  <TableCell>{r.remarks || '-'}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </Box>
  );
}
