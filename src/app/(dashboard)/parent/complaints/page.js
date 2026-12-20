'use client';

import React from 'react';
import { Box, Card, Table, TableHead, TableRow, TableCell, TableBody } from '@mui/material';
import dayjs from 'dayjs';
import PageHeader from '@/components/common/PageHeader';
import StatusChip from '@/components/common/StatusChip';
import { LoadingState, EmptyState } from '@/components/common/StateViews';
import { useParentChild } from '@/hooks/useParentChild';

export default function ParentComplaintsPage() {
  const { dashboardData, loading } = useParentChild();
  if (loading || !dashboardData) return <LoadingState rows={4} />;

  const complaints = dashboardData.complaints || [];

  return (
    <Box>
      <PageHeader
        title="Teacher Remarks & Complaints"
        subtitle={`Published behavioral and academic remarks for ${dashboardData.selectedChild?.fullName || ''}`}
        breadcrumbs={[{ label: 'Parent', href: '/parent/dashboard' }, { label: 'Complaints' }]}
      />

      {complaints.length === 0 ? (
        <EmptyState title="No complaints recorded" description="Great news! There are no published complaints for this child." />
      ) : (
        <Card>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Date</TableCell>
                <TableCell>Category</TableCell>
                <TableCell>Description</TableCell>
                <TableCell>Teacher</TableCell>
                <TableCell>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {complaints.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>{dayjs(c.date).format('DD MMM YYYY')}</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>{c.category?.name}</TableCell>
                  <TableCell>{c.description}</TableCell>
                  <TableCell>{c.teacher?.fullName}</TableCell>
                  <TableCell><StatusChip status={c.status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </Box>
  );
}
