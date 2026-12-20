'use client';

import React from 'react';
import { Box, Typography, Button, Skeleton, Alert, Stack } from '@mui/material';
import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined';
import RefreshIcon from '@mui/icons-material/Refresh';

export function LoadingState({ rows = 5 }) {
  return (
    <Stack spacing={1.5} sx={{ py: 2 }}>
      <Skeleton variant="rectangular" height={40} sx={{ borderRadius: 0 }} />
      {Array.from({ length: rows }).map((_, idx) => (
        <Skeleton key={idx} variant="rectangular" height={48} sx={{ borderRadius: 0 }} />
      ))}
    </Stack>
  );
}

export function EmptyState({ title = 'No records found', description = 'Try adjusting your filters or add a new record.', action }) {
  return (
    <Box
      sx={{
        py: 7,
        px: 3,
        textAlign: 'center',
        border: '1px dashed',
        borderColor: 'divider',
        borderRadius: 0,
        bgcolor: 'background.paper',
      }}
    >
      <InboxOutlinedIcon sx={{ fontSize: 44, color: 'text.secondary', mb: 1 }} />
      <Typography variant="subtitle1" color="text.primary" gutterBottom>
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: action ? 2.5 : 0 }}>
        {description}
      </Typography>
      {action}
    </Box>
  );
}

export function ErrorState({ message = 'Failed to load data.', onRetry }) {
  return (
    <Alert
      severity="error"
      sx={{ my: 2 }}
      action={
        onRetry ? (
          <Button color="inherit" size="small" startIcon={<RefreshIcon />} onClick={onRetry}>
            Retry
          </Button>
        ) : null
      }
    >
      {message}
    </Alert>
  );
}
