'use client';

import { createTheme, alpha } from '@mui/material/styles';

const PRIMARY = '#0F294A';
const SECONDARY = '#0F766E';

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: PRIMARY,
      light: '#1E467A',
      dark: '#091A31',
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: SECONDARY,
      light: '#149A8F',
      dark: '#0A524C',
      contrastText: '#FFFFFF',
    },
    success: {
      main: '#15803D',
      light: '#DCFCE7',
      dark: '#166534',
    },
    warning: {
      main: '#B45309',
      light: '#FEF3C7',
      dark: '#92400E',
    },
    error: {
      main: '#BE123C',
      light: '#FFE4E6',
      dark: '#9F1239',
    },
    info: {
      main: '#0369A1',
      light: '#E0F2FE',
      dark: '#075985',
    },
    background: {
      default: '#F1F5F9',
      paper: '#FFFFFF',
    },
    text: {
      primary: '#0F172A',
      secondary: '#475569',
    },
    divider: '#E2E8F0',
  },
  typography: {
    fontFamily: 'var(--font-plus-jakarta), "Plus Jakarta Sans", "Inter", "Roboto", sans-serif',
    h4: { fontWeight: 800, fontSize: '1.6rem', letterSpacing: '-0.025em', lineHeight: 1.25 },
    h5: { fontWeight: 700, fontSize: '1.28rem', letterSpacing: '-0.02em', lineHeight: 1.3 },
    h6: { fontWeight: 700, fontSize: '1.02rem', letterSpacing: '-0.01em' },
    subtitle1: { fontWeight: 600, fontSize: '0.94rem' },
    subtitle2: { fontWeight: 600, fontSize: '0.84rem' },
    body1: { fontSize: '0.91rem', lineHeight: 1.55 },
    body2: { fontSize: '0.84rem', lineHeight: 1.5 },
    caption: { fontSize: '0.75rem', lineHeight: 1.4 },
    button: { textTransform: 'none', fontWeight: 600, letterSpacing: '-0.005em' },
  },
  shape: {
    borderRadius: 0,
  },
  shadows: [
    'none',
    '0 1px 2px rgba(15, 23, 42, 0.04)',
    '0 2px 6px rgba(15, 23, 42, 0.05), 0 1px 2px rgba(15, 23, 42, 0.03)',
    '0 4px 12px rgba(15, 23, 42, 0.06), 0 2px 4px rgba(15, 23, 42, 0.03)',
    '0 8px 20px rgba(15, 23, 42, 0.08), 0 2px 6px rgba(15, 23, 42, 0.04)',
    ...Array(20).fill('0 14px 32px rgba(15, 23, 42, 0.12)'),
  ],
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: '#F1F5F9',
          color: '#0F172A',
        },
        '*::-webkit-scrollbar': { width: 7, height: 7 },
        '*::-webkit-scrollbar-track': { background: 'transparent' },
        '*::-webkit-scrollbar-thumb': { background: '#CBD5E1', borderRadius: 0 },
        '*::-webkit-scrollbar-thumb:hover': { background: '#94A3B8' },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 0,
          paddingLeft: 16,
          paddingRight: 16,
          paddingTop: 7,
          paddingBottom: 7,
          transition: 'all 0.18s ease',
        },
        containedPrimary: {
          backgroundColor: PRIMARY,
          '&:hover': {
            backgroundColor: '#173A68',
            boxShadow: '0 4px 12px rgba(15, 41, 74, 0.22)',
          },
        },
        outlined: {
          borderColor: '#CBD5E1',
          backgroundColor: '#FFFFFF',
          '&:hover': {
            borderColor: PRIMARY,
            backgroundColor: alpha(PRIMARY, 0.04),
          },
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: { borderRadius: 0 },
      },
    },
    MuiToggleButtonGroup: {
      styleOverrides: {
        root: { borderRadius: 0 },
        grouped: { borderRadius: 0 },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: { borderRadius: 0 },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          border: '1px solid rgba(15, 23, 42, 0.09)',
          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04), 0 4px 14px rgba(15, 23, 42, 0.025)',
          borderRadius: 0,
          backgroundImage: 'none',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: { borderRadius: 0 },
        outlined: {
          borderColor: 'rgba(15, 23, 42, 0.1)',
          borderRadius: 0,
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 0,
          backgroundColor: '#FFFFFF',
          '& fieldset': { borderColor: '#CBD5E1' },
          '&:hover fieldset': { borderColor: '#94A3B8' },
          '&.Mui-focused fieldset': { borderColor: PRIMARY, borderWidth: 1.5 },
        },
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: { borderRadius: 0 },
      },
    },
    MuiTableHead: {
      styleOverrides: {
        root: {
          backgroundColor: '#F8FAFC',
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        head: {
          fontWeight: 700,
          backgroundColor: '#F8FAFC',
          color: '#475569',
          fontSize: '0.74rem',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          borderBottom: '1px solid #E2E8F0',
          paddingTop: 12,
          paddingBottom: 12,
        },
        body: {
          borderBottom: '1px solid #F1F5F9',
          paddingTop: 11,
          paddingBottom: 11,
        },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: {
          '&.MuiTableRow-hover:hover': {
            backgroundColor: '#F8FAFC',
          },
        },
      },
    },
    MuiTabs: {
      styleOverrides: {
        indicator: {
          height: 3,
          borderRadius: 0,
        },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          fontWeight: 600,
          fontSize: '0.86rem',
          minHeight: 46,
          textTransform: 'none',
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 0,
          boxShadow: '0 20px 50px rgba(15, 23, 42, 0.18)',
        },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: { borderRadius: 0 },
      },
    },
    MuiPopover: {
      styleOverrides: {
        paper: { borderRadius: 0 },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: { borderRadius: 0 },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 600,
          fontSize: '0.75rem',
          borderRadius: 0,
        },
      },
    },
    MuiAvatar: {
      styleOverrides: {
        root: { borderRadius: 0 },
      },
    },
    MuiBadge: {
      styleOverrides: {
        badge: { borderRadius: 0 },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: 0,
        },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: { borderRadius: 0 },
        bar: { borderRadius: 0 },
      },
    },
    MuiSkeleton: {
      styleOverrides: {
        root: { borderRadius: 0 },
      },
    },
  },
});

export default theme;
