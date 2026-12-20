'use client';

import React from 'react';
import { Grid2 as Grid, Card, CardContent, Typography, Avatar, Stack, Button, Box } from '@mui/material';
import dayjs from 'dayjs';
import PageHeader from '@/components/common/PageHeader';
import StatusChip from '@/components/common/StatusChip';
import { useParentChild } from '@/hooks/useParentChild';

export default function ParentChildrenPage() {
  const { childrenList, selectedChildId, setSelectedChildId } = useParentChild();

  return (
    <Box>
      <PageHeader
        title="My Children"
        subtitle="Switch between your linked children to view their attendance, homework, exam results, and fee vouchers"
        breadcrumbs={[{ label: 'Parent', href: '/parent/dashboard' }, { label: 'My Children' }]}
      />

      <Grid container spacing={2.5}>
        {childrenList.map((child) => {
          const isSelected = String(child.id) === String(selectedChildId);
          return (
            <Grid size={{ xs: 12, md: 6 }} key={child.id}>
              <Card sx={{ borderColor: isSelected ? 'primary.main' : 'divider', borderWidth: isSelected ? 2 : 1 }}>
                <CardContent>
                  <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2 }}>
                    <Avatar sx={{ width: 52, height: 52, bgcolor: 'primary.main' }}>
                      {child.fullName?.charAt(0)}
                    </Avatar>
                    <Box sx={{ flex: 1 }}>
                      <Typography variant="h6">{child.fullName}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {child.class?.name} – Section {child.section?.name} · {child.admissionNumber}
                      </Typography>
                    </Box>
                    <StatusChip status={child.admissionStatus} />
                  </Stack>
                  <Typography variant="body2" color="text.secondary">
                    Category: <strong>{child.category?.name}</strong> · DOB: {dayjs(child.dateOfBirth).format('DD MMM YYYY')}
                  </Typography>
                  <Box sx={{ mt: 2 }}>
                    <Button
                      variant={isSelected ? 'contained' : 'outlined'}
                      size="small"
                      onClick={() => setSelectedChildId(String(child.id))}
                    >
                      {isSelected ? 'Currently Selected' : 'Select Child'}
                    </Button>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          );
        })}
      </Grid>
    </Box>
  );
}
