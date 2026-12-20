'use client';

import React from 'react';
import Link from 'next/link';
import { Box, Typography, Breadcrumbs, Link as MuiLink, Stack } from '@mui/material';
import NavigateNextIcon from '@mui/icons-material/NavigateNext';

export default function PageHeader({ title, subtitle, breadcrumbs = [], action }) {
  return (
    <Box
      sx={{
        mb: 3,
        pb: 2.25,
        borderBottom: '1px solid',
        borderColor: 'divider',
      }}
    >
      {breadcrumbs.length > 0 && (
        <Breadcrumbs
          separator={<NavigateNextIcon sx={{ fontSize: 15, color: 'text.disabled' }} />}
          aria-label="breadcrumb"
          sx={{ mb: 1 }}
        >
          {breadcrumbs.map((bc, idx) =>
            bc.href ? (
              <MuiLink
                key={idx}
                component={Link}
                href={bc.href}
                underline="hover"
                color="text.secondary"
                sx={{ fontSize: '0.78rem', fontWeight: 500 }}
              >
                {bc.label}
              </MuiLink>
            ) : (
              <Typography key={idx} color="primary.main" sx={{ fontSize: '0.78rem', fontWeight: 600 }}>
                {bc.label}
              </Typography>
            )
          )}
        </Breadcrumbs>
      )}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={2}
      >
        <Box>
          <Typography variant="h4" color="text.primary" sx={{ fontWeight: 800 }}>
            {title}
          </Typography>
          {subtitle && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, maxWidth: 720 }}>
              {subtitle}
            </Typography>
          )}
        </Box>
        {action && <Box sx={{ flexShrink: 0 }}>{action}</Box>}
      </Stack>
    </Box>
  );
}
