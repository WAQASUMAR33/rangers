'use client';

import React from 'react';
import { Box, Stack, Card, CardContent, Typography, Chip } from '@mui/material';
import dayjs from 'dayjs';
import PageHeader from '@/components/common/PageHeader';
import { LoadingState, EmptyState } from '@/components/common/StateViews';
import { useParentChild } from '@/hooks/useParentChild';

export default function ParentCircularsPage() {
  const { dashboardData, loading } = useParentChild();
  if (loading || !dashboardData) return <LoadingState rows={4} />;

  const circulars = dashboardData.circulars || [];

  return (
    <Box>
      <PageHeader
        title="School Circulars & Notices"
        subtitle="Official announcements, holiday notices, and event updates from Rangers School"
        breadcrumbs={[{ label: 'Parent', href: '/parent/dashboard' }, { label: 'Circulars' }]}
      />

      {circulars.length === 0 ? (
        <EmptyState title="No circulars published" description="School notices will appear here." />
      ) : (
        <Stack spacing={2}>
          {circulars.map((c) => (
            <Card key={c.id}>
              <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                  <Typography variant="h6">{c.title}</Typography>
                  <Chip label={c.category} size="small" color="primary" variant="outlined" />
                </Stack>
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                  Published: {dayjs(c.publishedAt).format('DD MMM YYYY')}
                </Typography>
                <Typography variant="body2">{c.content}</Typography>
              </CardContent>
            </Card>
          ))}
        </Stack>
      )}
    </Box>
  );
}
