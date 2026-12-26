'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Box,
  Drawer,
  Typography,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Collapse,
  TextField,
  InputAdornment,
  Tooltip,
  Avatar,
  Divider,
  Chip,
  alpha,
  useTheme,
} from '@mui/material';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import PeopleOutlineIcon from '@mui/icons-material/PeopleOutline';
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined';
import ClassOutlinedIcon from '@mui/icons-material/ClassOutlined';
import CategoryOutlinedIcon from '@mui/icons-material/CategoryOutlined';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import AccountBalanceWalletOutlinedIcon from '@mui/icons-material/AccountBalanceWalletOutlined';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';
import AssessmentOutlinedIcon from '@mui/icons-material/AssessmentOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import ManageAccountsOutlinedIcon from '@mui/icons-material/ManageAccountsOutlined';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import ReportProblemOutlinedIcon from '@mui/icons-material/ReportProblemOutlined';
import GradingOutlinedIcon from '@mui/icons-material/GradingOutlined';
import CampaignOutlinedIcon from '@mui/icons-material/CampaignOutlined';
import ChildCareOutlinedIcon from '@mui/icons-material/ChildCareOutlined';
import AdminPanelSettingsOutlinedIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
import CorporateFareOutlinedIcon from '@mui/icons-material/CorporateFareOutlined';
import ApartmentOutlinedIcon from '@mui/icons-material/ApartmentOutlined';
import SupervisorAccountOutlinedIcon from '@mui/icons-material/SupervisorAccountOutlined';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import SearchIcon from '@mui/icons-material/Search';
import CloseIcon from '@mui/icons-material/Close';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import KeyboardDoubleArrowLeftIcon from '@mui/icons-material/KeyboardDoubleArrowLeft';
import KeyboardDoubleArrowRightIcon from '@mui/icons-material/KeyboardDoubleArrowRight';

export const DRAWER_WIDTH_EXPANDED = 272;
export const DRAWER_WIDTH_COLLAPSED = 76;

const PORTAL_MENUS = {
  ADMIN: [
    {
      section: 'Overview',
      items: [
        {
          id: 'admin-dashboard',
          label: 'Dashboard',
          href: '/admin/dashboard',
          icon: <DashboardOutlinedIcon fontSize="small" />,
        },
        {
          id: 'admin-headoffice-group',
          label: 'Head Office & Campuses',
          icon: <CorporateFareOutlinedIcon fontSize="small" />,
          headOfficeOnly: true,
          children: [
            { label: 'Head Office Overview', href: '/admin/head-office', icon: <CorporateFareOutlinedIcon fontSize="small" /> },
            { label: 'Manage Campuses', href: '/admin/campuses', icon: <ApartmentOutlinedIcon fontSize="small" /> },
          ],
        },
      ],
    },
    {
      section: 'Academic Operations',
      items: [
        {
          id: 'admin-students-group',
          label: 'Students',
          icon: <PeopleOutlineIcon fontSize="small" />,
          children: [
            { label: 'Student Directory', href: '/admin/students', icon: <PeopleOutlineIcon fontSize="small" /> },
            { label: 'New Admission', href: '/admin/students/new', icon: <PeopleOutlineIcon fontSize="small" /> },
            { label: 'Student Categories', href: '/admin/categories', icon: <CategoryOutlinedIcon fontSize="small" /> },
          ],
        },
        {
          id: 'admin-academics-group',
          label: 'Academics',
          icon: <SchoolOutlinedIcon fontSize="small" />,
          children: [
            { label: 'Academic Years', href: '/admin/academic-years', icon: <CalendarMonthOutlinedIcon fontSize="small" /> },
            { label: 'Wings Management', href: '/admin/wings', icon: <AccountTreeOutlinedIcon fontSize="small" /> },
            { label: 'Section Heads', href: '/admin/section-heads', icon: <SupervisorAccountOutlinedIcon fontSize="small" /> },
            { label: 'Classes & Sections', href: '/admin/classes', icon: <ClassOutlinedIcon fontSize="small" /> },
            { label: 'Staff Categories', href: '/admin/staff-categories', icon: <BadgeOutlinedIcon fontSize="small" /> },
            { label: 'Teachers & Staff', href: '/admin/teachers', icon: <SchoolOutlinedIcon fontSize="small" /> },
          ],
        },
      ],
    },
    {
      section: 'Financials',
      items: [
        {
          id: 'admin-finance-group',
          label: 'Finance & Fees',
          icon: <AccountBalanceWalletOutlinedIcon fontSize="small" />,
          children: [
            { label: 'Fee Configuration', href: '/admin/fees', icon: <AccountBalanceWalletOutlinedIcon fontSize="small" /> },
            { label: 'Fee Vouchers & PDF', href: '/admin/vouchers', icon: <ReceiptLongOutlinedIcon fontSize="small" /> },
            { label: 'Payments & Ledger', href: '/admin/payments', icon: <PaymentsOutlinedIcon fontSize="small" /> },
          ],
        },
        {
          id: 'admin-reports',
          label: 'Reports & Export',
          href: '/admin/reports',
          icon: <AssessmentOutlinedIcon fontSize="small" />,
        },
      ],
    },
    {
      section: 'Communication & System',
      items: [
        {
          id: 'admin-circulars',
          label: 'School Circulars',
          href: '/admin/circulars',
          icon: <CampaignOutlinedIcon fontSize="small" />,
        },
        {
          id: 'admin-system-group',
          label: 'Administration',
          icon: <AdminPanelSettingsOutlinedIcon fontSize="small" />,
          children: [
            { label: 'User Management', href: '/admin/users', icon: <ManageAccountsOutlinedIcon fontSize="small" /> },
            { label: 'School Settings', href: '/admin/settings', icon: <SettingsOutlinedIcon fontSize="small" /> },
          ],
        },
      ],
    },
  ],
  TEACHER: [
    {
      section: 'Overview',
      items: [
        {
          id: 'teacher-dashboard',
          label: 'Dashboard',
          href: '/teacher/dashboard',
          icon: <DashboardOutlinedIcon fontSize="small" />,
        },
      ],
    },
    {
      section: 'Daily Classroom',
      items: [
        {
          id: 'teacher-classroom-group',
          label: 'Classroom',
          icon: <ClassOutlinedIcon fontSize="small" />,
          children: [
            { label: 'Student Attendance', href: '/teacher/attendance', icon: <FactCheckOutlinedIcon fontSize="small" /> },
            { label: 'Daily Class Diary', href: '/teacher/diary', icon: <MenuBookOutlinedIcon fontSize="small" /> },
            { label: 'Student Complaints', href: '/teacher/complaints', icon: <ReportProblemOutlinedIcon fontSize="small" /> },
          ],
        },
        {
          id: 'teacher-exams-group',
          label: 'Assessments',
          icon: <GradingOutlinedIcon fontSize="small" />,
          children: [
            { label: 'Examinations & Results', href: '/teacher/examinations', icon: <GradingOutlinedIcon fontSize="small" /> },
          ],
        },
      ],
    },
  ],
  PARENT: [
    {
      section: 'Overview',
      items: [
        {
          id: 'parent-dashboard',
          label: 'Dashboard',
          href: '/parent/dashboard',
          icon: <DashboardOutlinedIcon fontSize="small" />,
        },
      ],
    },
    {
      section: 'Student Progress',
      items: [
        {
          id: 'parent-children-group',
          label: 'My Children',
          icon: <ChildCareOutlinedIcon fontSize="small" />,
          children: [
            { label: 'Children Profiles', href: '/parent/children', icon: <ChildCareOutlinedIcon fontSize="small" /> },
            { label: 'Attendance History', href: '/parent/attendance', icon: <FactCheckOutlinedIcon fontSize="small" /> },
            { label: 'Daily Diary & Homework', href: '/parent/diary', icon: <MenuBookOutlinedIcon fontSize="small" /> },
            { label: 'Teacher Complaints', href: '/parent/complaints', icon: <ReportProblemOutlinedIcon fontSize="small" /> },
          ],
        },
        {
          id: 'parent-academics-group',
          label: 'Results & Notices',
          icon: <GradingOutlinedIcon fontSize="small" />,
          children: [
            { label: 'Exam Results & PDF', href: '/parent/results', icon: <GradingOutlinedIcon fontSize="small" /> },
            { label: 'School Circulars', href: '/parent/circulars', icon: <CampaignOutlinedIcon fontSize="small" /> },
          ],
        },
      ],
    },
    {
      section: 'Financials',
      items: [
        {
          id: 'parent-fees',
          label: 'Fee Vouchers & Pay',
          href: '/parent/fees',
          icon: <ReceiptLongOutlinedIcon fontSize="small" />,
        },
      ],
    },
  ],
};

export default function Sidebar({
  portal = 'ADMIN',
  user,
  isMobile,
  mobileOpen,
  onMobileClose,
  collapsed,
  onToggleCollapse,
}) {
  const pathname = usePathname();
  const theme = useTheme();
  const [search, setSearch] = useState('');
  const [openGroups, setOpenGroups] = useState({});

  const isHeadOffice = Boolean(
    user &&
      (user.isHeadOffice ||
        user.role === 'SUPER_ADMIN' ||
        user.role === 'HEAD_OFFICE_ADMIN' ||
        (user.role === 'SCHOOL_ADMIN' && !user.campusId))
  );

  const menuSections = useMemo(() => {
    const raw = PORTAL_MENUS[portal] || PORTAL_MENUS.ADMIN;
    return raw
      .map((sec) => ({
        ...sec,
        items: sec.items.filter((item) => !item.headOfficeOnly || isHeadOffice),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [portal, isHeadOffice]);

  const isRouteActive = (href) => {
    if (!href) return false;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  // Auto-expand the group containing the currently active route
  useEffect(() => {
    const initialOpen = {};
    for (const sec of menuSections) {
      for (const item of sec.items) {
        if (item.children?.some((child) => isRouteActive(child.href))) {
          initialOpen[item.id] = true;
        }
      }
    }
    setOpenGroups((prev) => ({ ...prev, ...initialOpen }));
  }, [pathname, menuSections]);

  // Filter sections & submenus by search query
  const filteredSections = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return menuSections;

    return menuSections
      .map((sec) => {
        const items = sec.items
          .map((item) => {
            const parentMatches = item.label.toLowerCase().includes(q);
            if (item.children) {
              const matchingChildren = item.children.filter((c) => c.label.toLowerCase().includes(q));
              if (parentMatches) return item;
              if (matchingChildren.length > 0) return { ...item, children: matchingChildren };
              return null;
            }
            return parentMatches ? item : null;
          })
          .filter(Boolean);
        return items.length > 0 ? { ...sec, items } : null;
      })
      .filter(Boolean);
  }, [menuSections, search]);

  const handleGroupClick = (groupId) => {
    if (collapsed && !isMobile) {
      onToggleCollapse();
      setOpenGroups((prev) => ({ ...prev, [groupId]: true }));
      return;
    }
    setOpenGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const isMini = collapsed && !isMobile;
  const drawerWidth = isMini ? DRAWER_WIDTH_COLLAPSED : DRAWER_WIDTH_EXPANDED;
  const portalLabel = portal === 'ADMIN' ? 'Admin Portal' : portal === 'TEACHER' ? 'Teacher Portal' : 'Parent Portal';

  const content = (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        bgcolor: '#FFFFFF',
        overflowX: 'hidden',
      }}
    >
      {/* Brand Header */}
      <Box
        sx={{
          px: isMini ? 1.5 : 2.25,
          py: 1.75,
          minHeight: 64,
          display: 'flex',
          alignItems: 'center',
          justifyContent: isMini ? 'center' : 'space-between',
          bgcolor: 'primary.main',
          color: '#FFFFFF',
          transition: 'padding 0.2s ease',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.4, minWidth: 0 }}>
          <Box
            component="img"
            src="/logos/rangers-logo.png"
            alt="Rangers Public School & College Logo"
            sx={{
              width: 38,
              height: 38,
              objectFit: 'contain',
              bgcolor: '#FFFFFF',
              p: 0.25,
              flexShrink: 0,
              boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
            }}
          />
          {!isMini && (
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="subtitle1" noWrap sx={{ color: '#fff', fontWeight: 700, lineHeight: 1.2 }}>
                Rangers School
              </Typography>
              <Typography variant="caption" noWrap sx={{ color: 'rgba(255,255,255,0.78)', display: 'block' }}>
                {portalLabel}
              </Typography>
            </Box>
          )}
        </Box>

        {!isMobile && !isMini && (
          <Tooltip title="Collapse sidebar">
            <IconButton
              size="small"
              onClick={onToggleCollapse}
              sx={{
                color: 'rgba(255,255,255,0.85)',
                bgcolor: 'rgba(255,255,255,0.1)',
                '&:hover': { bgcolor: 'rgba(255,255,255,0.2)' },
              }}
            >
              <KeyboardDoubleArrowLeftIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </Box>

      {/* Expand button when collapsed */}
      {!isMobile && isMini && (
        <Box sx={{ display: 'flex', justifyContent: 'center', pt: 1.25, pb: 0.5 }}>
          <Tooltip title="Expand sidebar" placement="right">
            <IconButton
              size="small"
              onClick={onToggleCollapse}
              sx={{
                border: '1px solid',
                borderColor: 'divider',
                bgcolor: '#F8FAFC',
                '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.08), color: 'primary.main' },
              }}
            >
              <KeyboardDoubleArrowRightIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      )}

      {/* Search Box */}
      {!isMini ? (
        <Box sx={{ px: 1.75, pt: 1.75, pb: 1 }}>
          <TextField
            size="small"
            fullWidth
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search menu..."
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
                  </InputAdornment>
                ),
                endAdornment: search ? (
                  <InputAdornment position="end">
                    <IconButton size="small" onClick={() => setSearch('')} edge="end">
                      <CloseIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                  </InputAdornment>
                ) : null,
              },
            }}
            sx={{
              '& .MuiOutlinedInput-root': {
                bgcolor: '#F8FAFC',
                borderRadius: 0,
                fontSize: '0.84rem',
                '& fieldset': { borderColor: '#E2E8F0' },
                '&:hover fieldset': { borderColor: 'primary.light' },
              },
            }}
          />
        </Box>
      ) : (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 0.75 }}>
          <Tooltip title="Search menu (click to expand)" placement="right">
            <IconButton
              size="small"
              onClick={onToggleCollapse}
              sx={{ color: 'text.secondary' }}
            >
              <SearchIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      )}

      {/* Navigation Sections */}
      <Box
        sx={{
          flex: 1,
          overflowY: 'auto',
          overflowX: 'hidden',
          px: isMini ? 1 : 1.5,
          py: 0.75,
          '&::-webkit-scrollbar': { width: 5 },
          '&::-webkit-scrollbar-thumb': { bgcolor: '#CBD5E1', borderRadius: 0 },
        }}
      >
        {filteredSections.length === 0 ? (
          !isMini && (
            <Box sx={{ py: 4, px: 2, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                No matching menu items
              </Typography>
            </Box>
          )
        ) : (
          filteredSections.map((sec, secIdx) => (
            <Box key={sec.section} sx={{ mb: 1.25 }}>
              {!isMini ? (
                <Typography
                  variant="caption"
                  sx={{
                    px: 1.25,
                    py: 0.75,
                    display: 'block',
                    fontWeight: 700,
                    fontSize: '0.68rem',
                    letterSpacing: '0.07em',
                    textTransform: 'uppercase',
                    color: 'text.secondary',
                  }}
                >
                  {sec.section}
                </Typography>
              ) : (
                secIdx > 0 && <Divider sx={{ my: 1 }} />
              )}

              <List disablePadding>
                {sec.items.map((item) => {
                  const hasChildren = Boolean(item.children && item.children.length > 0);
                  const active = hasChildren
                    ? item.children.some((c) => isRouteActive(c.href))
                    : isRouteActive(item.href);
                  const isOpen = Boolean(search.trim()) || Boolean(openGroups[item.id]);

                  const buttonNode = (
                    <ListItemButton
                      component={hasChildren ? 'div' : Link}
                      href={hasChildren ? undefined : item.href}
                      onClick={() => {
                        if (hasChildren) {
                          handleGroupClick(item.id);
                        } else if (isMobile) {
                          onMobileClose();
                        }
                      }}
                      selected={!hasChildren && active}
                      sx={{
                        borderRadius: 0,
                        mb: 0.4,
                        py: 0.9,
                        px: isMini ? 1.25 : 1.5,
                        justifyContent: isMini ? 'center' : 'flex-start',
                        position: 'relative',
                        transition: 'all 0.15s ease',
                        color: active ? 'primary.main' : 'text.primary',
                        bgcolor: active && hasChildren ? alpha(theme.palette.primary.main, 0.07) : 'transparent',
                        '&:hover': {
                          bgcolor: alpha(theme.palette.primary.main, 0.08),
                        },
                        '&.Mui-selected': {
                          bgcolor: 'primary.main',
                          color: '#FFFFFF',
                          boxShadow: '0 2px 6px rgba(22, 58, 107, 0.22)',
                          '& .MuiListItemIcon-root': { color: '#FFFFFF' },
                          '&:hover': { bgcolor: 'primary.dark' },
                        },
                      }}
                    >
                      <ListItemIcon
                        sx={{
                          minWidth: isMini ? 0 : 34,
                          justifyContent: 'center',
                          color: !hasChildren && active ? '#FFFFFF' : active ? 'primary.main' : 'text.secondary',
                        }}
                      >
                        {item.icon}
                      </ListItemIcon>

                      {!isMini && (
                        <>
                          <ListItemText
                            primary={item.label}
                            primaryTypographyProps={{
                              fontSize: '0.86rem',
                              fontWeight: active ? 600 : 500,
                              noWrap: true,
                            }}
                          />
                          {hasChildren && (
                            <Box sx={{ display: 'flex', alignItems: 'center', color: 'text.secondary' }}>
                              {isOpen ? <ExpandMoreIcon fontSize="small" /> : <ChevronRightIcon fontSize="small" />}
                            </Box>
                          )}
                        </>
                      )}
                    </ListItemButton>
                  );

                  return (
                    <React.Fragment key={item.id}>
                      {isMini ? (
                        <Tooltip title={item.label} placement="right" arrow>
                          {buttonNode}
                        </Tooltip>
                      ) : (
                        buttonNode
                      )}

                      {/* Submenu Items */}
                      {hasChildren && !isMini && (
                        <Collapse in={isOpen} timeout="auto" unmountOnExit>
                          <List
                            disablePadding
                            sx={{
                              ml: 2.5,
                              pl: 1.25,
                              mb: 0.75,
                              borderLeft: '1.5px solid',
                              borderColor: active ? alpha(theme.palette.primary.main, 0.35) : '#E2E8F0',
                            }}
                          >
                            {item.children.map((sub) => {
                              const subActive = isRouteActive(sub.href);
                              return (
                                <ListItemButton
                                  key={sub.href}
                                  component={Link}
                                  href={sub.href}
                                  onClick={() => isMobile && onMobileClose()}
                                  selected={subActive}
                                  sx={{
                                    borderRadius: 0,
                                    mb: 0.35,
                                    py: 0.7,
                                    px: 1.25,
                                    transition: 'all 0.15s ease',
                                    '&:hover': {
                                      bgcolor: alpha(theme.palette.primary.main, 0.06),
                                    },
                                    '&.Mui-selected': {
                                      bgcolor: alpha(theme.palette.primary.main, 0.12),
                                      color: 'primary.main',
                                      '& .MuiListItemIcon-root': { color: 'primary.main' },
                                      '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.16) },
                                    },
                                  }}
                                >
                                  <ListItemIcon
                                    sx={{
                                      minWidth: 28,
                                      color: subActive ? 'primary.main' : 'text.secondary',
                                      '& svg': { fontSize: '1.05rem' },
                                    }}
                                  >
                                    {sub.icon}
                                  </ListItemIcon>
                                  <ListItemText
                                    primary={sub.label}
                                    primaryTypographyProps={{
                                      fontSize: '0.82rem',
                                      fontWeight: subActive ? 600 : 500,
                                      noWrap: true,
                                    }}
                                  />
                                  {subActive && (
                                    <Box
                                      sx={{
                                        width: 6,
                                        height: 6,
                                        borderRadius: 0,
                                        bgcolor: 'primary.main',
                                        ml: 0.5,
                                      }}
                                    />
                                  )}
                                </ListItemButton>
                              );
                            })}
                          </List>
                        </Collapse>
                      )}
                    </React.Fragment>
                  );
                })}
              </List>
            </Box>
          ))
        )}
      </Box>

      {/* Footer User Strip */}
      <Divider />
      <Box
        sx={{
          p: isMini ? 1.25 : 1.75,
          display: 'flex',
          alignItems: 'center',
          justifyContent: isMini ? 'center' : 'space-between',
          gap: 1.25,
          bgcolor: '#F8FAFC',
        }}
      >
        <Tooltip title={isMini ? `${user?.fullName || ''} (${user?.roleDisplayName || ''})` : ''} placement="right">
          <Avatar
            sx={{
              width: 34,
              height: 34,
              bgcolor: 'primary.main',
              fontSize: '0.85rem',
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            {user?.fullName?.charAt(0)?.toUpperCase() || 'U'}
          </Avatar>
        </Tooltip>
        {!isMini && (
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography variant="body2" fontWeight={600} noWrap>
              {user?.fullName}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap display="block">
              RAPIDTECHPRO
            </Typography>
          </Box>
        )}
        {!isMini && <Chip label={portal} size="small" color="secondary" variant="outlined" sx={{ height: 20, fontSize: '0.68rem' }} />}
      </Box>
    </Box>
  );

  return (
    <Box
      component="nav"
      sx={{
        width: { md: drawerWidth },
        flexShrink: { md: 0 },
        transition: 'width 0.22s cubic-bezier(0.4, 0, 0.2, 1)',
      }}
    >
      <Drawer
        variant={isMobile ? 'temporary' : 'permanent'}
        open={isMobile ? mobileOpen : true}
        onClose={onMobileClose}
        ModalProps={{ keepMounted: true }}
        sx={{
          '& .MuiDrawer-paper': {
            boxSizing: 'border-box',
            width: isMobile ? DRAWER_WIDTH_EXPANDED : drawerWidth,
            borderRight: '1px solid',
            borderColor: 'divider',
            overflowX: 'hidden',
            transition: 'width 0.22s cubic-bezier(0.4, 0, 0.2, 1)',
            boxShadow: isMobile ? 4 : 'none',
          },
        }}
      >
        {content}
      </Drawer>
    </Box>
  );
}
