'use client';

import React from 'react';
import { Box, Card, CardContent, Stack, Typography, TextField, MenuItem } from '@mui/material';
import ChildCareIcon from '@mui/icons-material/ChildCare';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { ParentChildProvider, useParentChild } from '@/hooks/useParentChild';

function ChildSelectorBar() {
  const { childrenList, selectedChildId, setSelectedChildId } = useParentChild();
  if (childrenList.length === 0) return null;

  return (
    <Card sx={{ mb: 2.5, bgcolor: '#F8FAFC' }}>
      <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} spacing={1.5}>
          <Stack direction="row" alignItems="center" spacing={1}>
            <ChildCareIcon color="primary" />
            <Typography variant="subtitle2">Active Child Profile:</Typography>
          </Stack>
          <TextField
            select
            size="small"
            value={selectedChildId}
            onChange={(e) => setSelectedChildId(e.target.value)}
            sx={{ minWidth: 280, bgcolor: '#fff' }}
          >
            {childrenList.map((c) => (
              <MenuItem key={c.id} value={String(c.id)}>
                {c.fullName} — {c.class?.name} ({c.section?.name}) · {c.admissionNumber}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
      </CardContent>
    </Card>
  );
}

export default function ParentPortalLayout({ children }) {
  return (
    <DashboardLayout portal="PARENT">
      <ParentChildProvider>
        <ChildSelectorBar />
        <Box>{children}</Box>
      </ParentChildProvider>
    </DashboardLayout>
  );
}
