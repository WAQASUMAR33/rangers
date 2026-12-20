'use client';

import React from 'react';
import { Chip, Box } from '@mui/material';

const STATUS_MAP = {
  ACTIVE: { bg: '#DCFCE7', fg: '#166534', dot: '#16A34A', label: 'Active' },
  INACTIVE: { bg: '#F1F5F9', fg: '#475569', dot: '#94A3B8', label: 'Inactive' },
  PAID: { bg: '#DCFCE7', fg: '#166534', dot: '#16A34A', label: 'Paid' },
  PARTIAL: { bg: '#FEF3C7', fg: '#92400E', dot: '#D97706', label: 'Partial' },
  UNPAID: { bg: '#FFE4E6', fg: '#9F1239', dot: '#E11D48', label: 'Unpaid' },
  OVERDUE: { bg: '#FFE4E6', fg: '#9F1239', dot: '#E11D48', label: 'Overdue' },
  CANCELLED: { bg: '#F1F5F9', fg: '#64748B', dot: '#94A3B8', label: 'Cancelled' },
  PRESENT: { bg: '#DCFCE7', fg: '#166534', dot: '#16A34A', label: 'Present' },
  ABSENT: { bg: '#FFE4E6', fg: '#9F1239', dot: '#E11D48', label: 'Absent' },
  LEAVE: { bg: '#E0F2FE', fg: '#075985', dot: '#0284C7', label: 'Leave' },
  LATE: { bg: '#FEF3C7', fg: '#92400E', dot: '#D97706', label: 'Late' },
  PUBLISHED: { bg: '#DCFCE7', fg: '#166534', dot: '#16A34A', label: 'Published' },
  DRAFT: { bg: '#F1F5F9', fg: '#475569', dot: '#94A3B8', label: 'Draft' },
  OPEN: { bg: '#FEF3C7', fg: '#92400E', dot: '#D97706', label: 'Open' },
  ACKNOWLEDGED: { bg: '#E0F2FE', fg: '#075985', dot: '#0284C7', label: 'Acknowledged' },
  RESOLVED: { bg: '#DCFCE7', fg: '#166534', dot: '#16A34A', label: 'Resolved' },
  VERIFIED: { bg: '#DCFCE7', fg: '#166534', dot: '#16A34A', label: 'Verified' },
  INITIATED: { bg: '#E0F2FE', fg: '#075985', dot: '#0284C7', label: 'Initiated' },
  PENDING: { bg: '#FEF3C7', fg: '#92400E', dot: '#D97706', label: 'Pending' },
  FAILED: { bg: '#FFE4E6', fg: '#9F1239', dot: '#E11D48', label: 'Failed' },
  PROMOTED: { bg: '#DCFCE7', fg: '#166534', dot: '#16A34A', label: 'Promoted' },
  UPCOMING: { bg: '#E0F2FE', fg: '#075985', dot: '#0284C7', label: 'Upcoming' },
  ARCHIVED: { bg: '#F1F5F9', fg: '#475569', dot: '#94A3B8', label: 'Archived' },
};

export default function StatusChip({ status, size = 'small' }) {
  const key = String(status || '').toUpperCase();
  const cfg = STATUS_MAP[key] || { bg: '#F1F5F9', fg: '#475569', dot: '#94A3B8', label: status || 'Unknown' };

  return (
    <Chip
      size={size}
      label={
        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
          <Box sx={{ width: 6, height: 6, borderRadius: 0, bgcolor: cfg.dot }} />
          <span>{cfg.label}</span>
        </Box>
      }
      sx={{
        bgcolor: cfg.bg,
        color: cfg.fg,
        border: 'none',
        fontWeight: 600,
        height: size === 'small' ? 24 : 30,
        borderRadius: 0,
        '& .MuiChip-label': { px: 1.25 },
      }}
    />
  );
}
