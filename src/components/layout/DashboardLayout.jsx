'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Box,
  AppBar,
  Toolbar,
  Typography,
  IconButton,
  Divider,
  Avatar,
  Menu,
  MenuItem,
  ListItemIcon,
  Badge,
  CircularProgress,
  Chip,
  Tooltip,
  Stack,
  Select,
  FormControl,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import MenuOpenIcon from '@mui/icons-material/MenuOpen';
import NotificationsNoneIcon from '@mui/icons-material/NotificationsNone';
import LogoutIcon from '@mui/icons-material/Logout';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import CorporateFareOutlinedIcon from '@mui/icons-material/CorporateFareOutlined';
import ApartmentOutlinedIcon from '@mui/icons-material/ApartmentOutlined';
import dayjs from 'dayjs';
import { useAuth } from '@/hooks/useAuth';
import { useCampus } from '@/hooks/useCampus';
import NotificationPanel from './NotificationPanel';
import Sidebar, { DRAWER_WIDTH_EXPANDED, DRAWER_WIDTH_COLLAPSED } from './Sidebar';

export default function DashboardLayout({ portal = 'ADMIN', children }) {
  const { user, loading, logout } = useAuth();
  const { campuses, activeCampusId, activeCampus, isHeadOffice, switchCampus } = useCampus();
  const router = useRouter();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [profileAnchor, setProfileAnchor] = useState(null);
  const [notifAnchor, setNotifAnchor] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('rangers_sidebar_collapsed');
      if (saved === 'true') setCollapsed(true);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('rangers_sidebar_collapsed', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    } else if (!loading && user) {
      const isAdminRole = ['SUPER_ADMIN', 'HEAD_OFFICE_ADMIN', 'CAMPUS_ADMIN', 'SCHOOL_ADMIN'].includes(user.role);
      if (portal === 'ADMIN' && !isAdminRole) {
        router.replace(user.role === 'TEACHER' ? '/teacher/dashboard' : '/parent/dashboard');
      } else if (portal === 'TEACHER' && user.role !== 'TEACHER' && !isAdminRole) {
        router.replace('/parent/dashboard');
      } else if (portal === 'PARENT' && user.role !== 'PARENT' && !isAdminRole) {
        router.replace('/teacher/dashboard');
      }
    }
  }, [loading, user, portal, router]);

  if (loading || !user) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'background.default' }}>
        <CircularProgress />
      </Box>
    );
  }

  const activeDrawerWidth = collapsed ? DRAWER_WIDTH_COLLAPSED : DRAWER_WIDTH_EXPANDED;

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar
        position="fixed"
        color="inherit"
        elevation={0}
        sx={{
          width: { md: `calc(100% - ${activeDrawerWidth}px)` },
          ml: { md: `${activeDrawerWidth}px` },
          borderBottom: '1px solid',
          borderColor: 'divider',
          bgcolor: 'rgba(255, 255, 255, 0.88)',
          backdropFilter: 'blur(12px)',
          transition: 'width 0.22s cubic-bezier(0.4, 0, 0.2, 1), margin-left 0.22s cubic-bezier(0.4, 0, 0.2, 1)',
        }}
      >
        <Toolbar sx={{ justifyContent: 'space-between', minHeight: 64, px: { xs: 2, sm: 3 } }}>
          <Stack direction="row" alignItems="center" spacing={1.25}>
            <IconButton edge="start" onClick={() => setMobileOpen(!mobileOpen)} sx={{ display: { md: 'none' } }}>
              <MenuIcon />
            </IconButton>
            <Tooltip title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
              <IconButton
                edge="start"
                onClick={toggleCollapse}
                sx={{
                  display: { xs: 'none', md: 'inline-flex' },
                  color: 'text.secondary',
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 0,
                  width: 34,
                  height: 34,
                  '&:hover': { bgcolor: '#F8FAFC', color: 'primary.main' },
                }}
              >
                {collapsed ? <MenuIcon fontSize="small" /> : <MenuOpenIcon fontSize="small" />}
              </IconButton>
            </Tooltip>
            <Chip
              label={user.roleDisplayName || user.role}
              size="small"
              sx={{
                bgcolor: 'rgba(15, 41, 74, 0.08)',
                color: 'primary.main',
                fontWeight: 700,
                borderRadius: 0,
                px: 0.5,
              }}
            />
            <Chip
              icon={<CalendarTodayOutlinedIcon sx={{ fontSize: 13 }} />}
              label={dayjs().format('ddd, DD MMM YYYY')}
              size="small"
              variant="outlined"
              sx={{
                display: { xs: 'none', sm: 'inline-flex' },
                borderColor: 'divider',
                color: 'text.secondary',
                borderRadius: 0,
              }}
            />
          </Stack>

          <Stack direction="row" alignItems="center" spacing={1.25}>
            {/* Multi-Campus Context Switcher (Head Office) or Locked Campus Badge */}
            {portal === 'ADMIN' && isHeadOffice && campuses.length > 0 && (
              <FormControl size="small" sx={{ minWidth: { xs: 150, sm: 220 } }}>
                <Select
                  value={activeCampusId}
                  onChange={(e) => switchCampus(e.target.value)}
                  displayEmpty
                  renderValue={(val) => {
                    if (val === 'ALL') {
                      return (
                        <Stack direction="row" alignItems="center" spacing={0.75}>
                          <CorporateFareOutlinedIcon sx={{ fontSize: 16, color: 'primary.main' }} />
                          <Typography variant="body2" fontWeight={700} noWrap sx={{ fontSize: '0.8rem' }}>
                            Head Office · All Campuses
                          </Typography>
                        </Stack>
                      );
                    }
                    const found = campuses.find((c) => String(c.id) === String(val));
                    return (
                      <Stack direction="row" alignItems="center" spacing={0.75}>
                        <ApartmentOutlinedIcon sx={{ fontSize: 16, color: 'secondary.main' }} />
                        <Typography variant="body2" fontWeight={700} noWrap sx={{ fontSize: '0.8rem' }}>
                          {found ? `${found.code} · ${found.name}` : 'Selected Campus'}
                        </Typography>
                      </Stack>
                    );
                  }}
                  sx={{
                    height: 36,
                    borderRadius: 0,
                    bgcolor: '#F8FAFC',
                    '& .MuiOutlinedInput-notchedOutline': { borderColor: 'divider' },
                  }}
                >
                  <MenuItem value="ALL" sx={{ py: 1 }}>
                    <ListItemIcon sx={{ minWidth: 30, color: 'primary.main' }}>
                      <CorporateFareOutlinedIcon fontSize="small" />
                    </ListItemIcon>
                    <Box>
                      <Typography variant="body2" fontWeight={700}>
                        Head Office — All Campuses
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Consolidated multi-campus view
                      </Typography>
                    </Box>
                  </MenuItem>
                  <Divider />
                  {campuses.map((c) => (
                    <MenuItem key={c.id} value={String(c.id)} sx={{ py: 0.9 }}>
                      <ListItemIcon sx={{ minWidth: 30, color: 'secondary.main' }}>
                        <ApartmentOutlinedIcon fontSize="small" />
                      </ListItemIcon>
                      <Box>
                        <Typography variant="body2" fontWeight={600}>
                          {c.name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {c.code} · {c.campusType}
                        </Typography>
                      </Box>
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}

            {!isHeadOffice && (activeCampus || user.campus) && (
              <Chip
                icon={<ApartmentOutlinedIcon sx={{ fontSize: 15 }} />}
                label={`${(activeCampus || user.campus).code} · ${(activeCampus || user.campus).name}`}
                size="small"
                sx={{
                  display: { xs: 'none', sm: 'inline-flex' },
                  bgcolor: 'rgba(15, 118, 110, 0.1)',
                  color: 'secondary.dark',
                  fontWeight: 700,
                  borderRadius: 0,
                }}
              />
            )}

            <Tooltip title="Notifications">
              <IconButton
                onClick={(e) => setNotifAnchor(e.currentTarget)}
                sx={{
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 0,
                  width: 38,
                  height: 38,
                  bgcolor: '#FFFFFF',
                  '&:hover': { bgcolor: '#F8FAFC' },
                }}
              >
                <Badge badgeContent={unreadCount} color="error">
                  <NotificationsNoneIcon fontSize="small" />
                </Badge>
              </IconButton>
            </Tooltip>

            <Box
              onClick={(e) => setProfileAnchor(e.currentTarget)}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.25,
                pl: 0.75,
                pr: 1.25,
                py: 0.5,
                borderRadius: 0,
                border: '1px solid',
                borderColor: 'divider',
                bgcolor: '#FFFFFF',
                cursor: 'pointer',
                transition: 'border-color 0.15s ease, background-color 0.15s ease',
                '&:hover': { borderColor: 'primary.light', bgcolor: '#F8FAFC' },
              }}
            >
              <Avatar sx={{ width: 30, height: 30, bgcolor: 'primary.main', fontSize: '0.82rem', fontWeight: 700 }}>
                {user.fullName?.charAt(0)?.toUpperCase() || 'U'}
              </Avatar>
              <Box sx={{ display: { xs: 'none', sm: 'block' }, lineHeight: 1.15 }}>
                <Typography variant="body2" fontWeight={700} sx={{ fontSize: '0.8rem', maxWidth: 140 }} noWrap>
                  {user.fullName}
                </Typography>
              </Box>
              <KeyboardArrowDownIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
            </Box>
          </Stack>
        </Toolbar>
      </AppBar>

      <NotificationPanel
        anchorEl={notifAnchor}
        open={Boolean(notifAnchor)}
        onClose={() => setNotifAnchor(null)}
        onUnreadCountChange={setUnreadCount}
      />

      <Menu
        anchorEl={profileAnchor}
        open={Boolean(profileAnchor)}
        onClose={() => setProfileAnchor(null)}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
        slotProps={{ paper: { sx: { minWidth: 210, mt: 1, borderRadius: 0 } } }}
      >
        <Box sx={{ px: 2, py: 1.25 }}>
          <Typography variant="subtitle2">{user.fullName}</Typography>
          <Typography variant="caption" color="text.secondary">
            {user.email}
          </Typography>
        </Box>
        <Divider />
        <MenuItem
          onClick={() => {
            setProfileAnchor(null);
            logout();
          }}
          sx={{ py: 1.1, color: 'error.main' }}
        >
          <ListItemIcon sx={{ color: 'error.main' }}>
            <LogoutIcon fontSize="small" />
          </ListItemIcon>
          Sign Out
        </MenuItem>
      </Menu>

      <Sidebar
        portal={portal}
        user={user}
        isMobile={isMobile}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
      />

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: { xs: 2, sm: 3, lg: 3.5 },
          width: { md: `calc(100% - ${activeDrawerWidth}px)` },
          mt: '64px',
          minWidth: 0,
          transition: 'width 0.22s cubic-bezier(0.4, 0, 0.2, 1)',
        }}
      >
        <Box key={activeCampusId} sx={{ maxWidth: 1520, mx: 'auto' }}>{children}</Box>
      </Box>
    </Box>
  );
}
