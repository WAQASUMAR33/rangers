'use client';

import React from 'react';
import { Box, Stack, Card, CardContent, Typography, Chip } from '@mui/material';
import dayjs from 'dayjs';
import PageHeader from '@/components/common/PageHeader';
import { LoadingState, EmptyState } from '@/components/common/StateViews';
import { useParentChild } from '@/hooks/useParentChild';

export default function ParentDiaryPage() {
  const { dashboardData, loading } = useParentChild();
  if (loading || !dashboardData) return <LoadingState rows={4} />;

  const diary = dashboardData.diary || [];

  return (
    <Box>
      <PageHeader
        title="Daily Class Diary & Homework"
        subtitle={`Published classwork, homework, and test schedules for ${dashboardData.selectedChild?.fullName || ''}`}
        breadcrumbs={[{ label: 'Parent', href: '/parent/dashboard' }, { label: 'Daily Diary' }]}
      />

      {diary.length === 0 ? (
        <EmptyState title="No diary entries yet" description="Published teacher homework updates will appear here." />
      ) : (
        <Stack spacing={2}>
          {diary.map((d) => (
            <Card key={d.id}>
              <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                  <Typography variant="h6">{d.subject?.name}</Typography>
                  <Chip label={dayjs(d.date).format('DD MMM YYYY')} size="small" color="primary" variant="outlined" />
                </Stack>
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
                  Teacher: {d.teacher?.fullName}
                </Typography>
                {d.classwork && <Typography variant="body2" sx={{ mb: 0.75 }}><strong>Classwork:</strong> {d.classwork}</Typography>}
                {d.homework && <Typography variant="body2" sx={{ mb: 0.75 }}><strong>Homework:</strong> {d.homework}</Typography>}
                {d.testSchedule && <Typography variant="body2" sx={{ mb: 0.75 }}><strong>Test Schedule:</strong> {d.testSchedule}</Typography>}
                {d.instructions && <Typography variant="body2" color="text.secondary"><strong>Instructions:</strong> {d.instructions}</Typography>}
              </CardContent>
            </Card>
          ))}
        </Stack>
      )}
    </Box>
  );
}
