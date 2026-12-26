'use client';

import React from 'react';
import { Card, CardContent, Box, Typography, alpha, useTheme } from '@mui/material';

function resolveColor(theme, colorPath) {
  if (!colorPath) return theme.palette.primary.main;
  const parts = String(colorPath).split('.');
  if (parts.length === 2 && theme.palette[parts[0]]?.[parts[1]]) {
    return theme.palette[parts[0]][parts[1]];
  }
  // Support bare palette keys like "primary", "success"
  if (parts.length === 1 && theme.palette[parts[0]]?.main) {
    return theme.palette[parts[0]].main;
  }
  // Only allow valid CSS color strings; fall back to primary otherwise
  if (/^(#|rgb|hsl|color\()/i.test(colorPath)) return colorPath;
  return theme.palette.primary.main;
}

export default function StatisticsCard({ title, value, subtitle, icon, color = 'primary.main' }) {
  const theme = useTheme();
  const accent = resolveColor(theme, color);

  return (
    <Card
      sx={{
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        transition: 'transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease',
        '&:hover': {
          transform: 'translateY(-2px)',
          boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)',
          borderColor: alpha(accent, 0.35),
        },
        '&::before': {
          content: '""',
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 3,
          bgcolor: accent,
        },
      }}
    >
      <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1.5 }}>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography
              variant="caption"
              sx={{
                color: 'text.secondary',
                fontWeight: 700,
                fontSize: '0.7rem',
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                display: 'block',
              }}
            >
              {title}
            </Typography>
            <Typography
              variant="h5"
              sx={{
                mt: 1,
                mb: 0.5,
                fontWeight: 800,
                color: 'text.primary',
                fontVariantNumeric: 'tabular-nums',
                letterSpacing: '-0.02em',
              }}
            >
              {value}
            </Typography>
            {subtitle && (
              <Typography
                variant="caption"
                sx={{
                  color: 'text.secondary',
                  fontWeight: 500,
                  display: 'block',
                  lineHeight: 1.35,
                }}
              >
                {subtitle}
              </Typography>
            )}
          </Box>
          {icon && (
            <Box
              sx={{
                width: 44,
                height: 44,
                borderRadius: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: alpha(accent, 0.11),
                color: accent,
                flexShrink: 0,
                '& svg': { fontSize: 22 },
              }}
            >
              {icon}
            </Box>
          )}
        </Box>
      </CardContent>
    </Card>
  );
}
