'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Box,
  Card,
  CardContent,
  Grid2 as Grid,
  Stack,
  TextField,
  MenuItem,
  Button,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  TablePagination,
  Typography,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Divider,
  Chip,
  Paper,
  InputAdornment,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import PrintIcon from '@mui/icons-material/Print';
import RefreshIcon from '@mui/icons-material/Refresh';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import SearchIcon from '@mui/icons-material/Search';
import AssessmentOutlinedIcon from '@mui/icons-material/AssessmentOutlined';
import PageHeader from '@/components/common/PageHeader';
import { LoadingState } from '@/components/common/StateViews';

const REPORT_MENU = [
  {
    value: 'DAILY_RECEIVING_LIST',
    label: 'Daily Receiving List',
    filters: ['class', 'section', 'dateRange', 'search'],
  },
  {
    value: 'CLASS_WISE_REPORT',
    label: 'Class Wise Report',
    filters: ['class', 'section', 'billingMonth'],
  },
  {
    value: 'STRENGTH_OF_STUDENTS',
    label: 'Strength of Students',
    filters: ['class', 'section', 'category'],
  },
  {
    value: 'TOTAL_NO_OF_STUDENT_CLASS_WISE',
    label: 'Total No of Student Class Wise',
    filters: ['class', 'category'],
  },
  {
    value: 'DATE_WISE_ADMISSION_REPORT',
    label: 'Date Wise Admission Report',
    filters: ['class', 'section', 'category', 'dateRange', 'search'],
  },
  {
    value: 'BANK_VOUCHER_CLASS_WISE',
    label: 'Bank Voucher Class Wise',
    filters: ['class', 'section', 'category', 'billingMonth', 'search'],
  },
  {
    value: 'STUDENTS_LEDGER',
    label: "Student's Ledger",
    filters: ['class', 'section', 'search'],
  },
  {
    value: 'FEE_SUMMARY_CATEGORY_WISE',
    label: 'Fee Summary Category Wise',
    filters: ['class', 'billingMonth'],
  },
  {
    value: 'FEE_DEFAULTER_STUDENT',
    label: 'Fee Defaulter Student',
    filters: ['class', 'section', 'category', 'billingMonth', 'search'],
  },
  {
    value: 'FEE_SUMMARY_DATE_WISE',
    label: 'Fee Summary Date Wise',
    filters: ['class', 'dateRange'],
  },
  {
    value: 'MONTHLY_SUMMARY_REPORT',
    label: 'Monthly Summary Report',
    filters: ['class', 'category'],
  },
  {
    value: 'PRESENT_WAITING_STUDENT',
    label: 'Present & Waiting Student',
    filters: ['class', 'category'],
  },
  {
    value: 'STUDENTS_CONTACTS',
    label: 'Students Contacts',
    filters: ['class', 'section', 'search'],
  },
  {
    value: 'VOUCHER_WISE_REPORT',
    label: 'Voucher Wise Report',
    filters: ['class', 'section', 'billingMonth', 'voucherStatus', 'search'],
  },
  {
    value: 'CLASS_TUITION_FEE',
    label: 'Class Tuition Fee',
    filters: ['class', 'category'],
  },
  {
    value: 'STUDENT_DETAIL_REPORT',
    label: 'Student Detail Report',
    filters: ['class', 'section', 'category', 'search'],
  },
  {
    value: 'STUDENT_SECURITY_FEE_REPORT',
    label: 'Student Security Fee Report',
    filters: ['class', 'section', 'billingMonth', 'search'],
  },
  {
    value: 'FREE_SHIP_CLASS_WISE',
    label: 'Free Ship Class Wise',
    filters: ['class', 'section', 'category', 'search'],
  },
  {
    value: 'DAILY_ATTENDANCE',
    label: 'Daily Attendance Report',
    filters: ['class', 'section', 'dateRange'],
  },
  {
    value: 'EXAM_RESULTS',
    label: 'Examination Results Report',
    filters: [],
  },
];

export default function AdminReportsPage() {
  const [type, setType] = useState('TOTAL_NO_OF_STUDENT_CLASS_WISE');
  const [menuSearch, setMenuSearch] = useState('');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState([]);
  const [categories, setCategories] = useState([]);

  // Filter state
  const [classId, setClassId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [billingMonth, setBillingMonth] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');

  // Table pagination
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(50);

  useEffect(() => {
    Promise.all([
      fetch('/api/classes', { credentials: 'include' }).then((r) => r.json()),
      fetch('/api/categories', { credentials: 'include' }).then((r) => r.json()),
    ]).then(([cJson, catJson]) => {
      setClasses(cJson.data || []);
      setCategories(catJson.data || []);
    });
  }, []);

  const currentReportDef = useMemo(
    () => REPORT_MENU.find((r) => r.value === type) || REPORT_MENU[0],
    [type]
  );

  const selectedClass = useMemo(
    () => classes.find((c) => String(c.id) === String(classId)),
    [classes, classId]
  );

  const buildQueryString = useCallback(
    (extra = {}) => {
      const params = new URLSearchParams();
      params.set('type', type);
      if (classId) params.set('classId', classId);
      if (sectionId) params.set('sectionId', sectionId);
      if (categoryId) params.set('categoryId', categoryId);
      if (billingMonth) params.set('billingMonth', billingMonth);
      if (fromDate) params.set('fromDate', fromDate);
      if (toDate) params.set('toDate', toDate);
      if (status) params.set('status', status);
      if (search.trim()) params.set('search', search.trim());
      for (const [k, v] of Object.entries(extra)) {
        if (v) params.set(k, v);
      }
      return params.toString();
    },
    [type, classId, sectionId, categoryId, billingMonth, fromDate, toDate, status, search]
  );

  const loadReport = useCallback(async () => {
    setLoading(true);
    setPage(0);
    try {
      const res = await fetch(`/api/reports?${buildQueryString()}`, { credentials: 'include' });
      const json = await res.json();
      if (res.ok) setReport(json.data);
    } finally {
      setLoading(false);
    }
  }, [buildQueryString]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleSelectReport = (newType) => {
    setType(newType);
    setStatus('');
    setPage(0);
  };

  const resetFilters = () => {
    setClassId('');
    setSectionId('');
    setCategoryId('');
    setBillingMonth('');
    setFromDate('');
    setToDate('');
    setStatus('');
    setSearch('');
  };

  const filteredMenu = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    if (!q) return REPORT_MENU;
    return REPORT_MENU.filter((r) => r.label.toLowerCase().includes(q));
  }, [menuSearch]);

  const activeFilters = currentReportDef.filters || [];
  const allRows = report?.rows || [];
  const visibleRows = allRows.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

  return (
    <Box>
      <PageHeader
        title="School & Financial Reports"
        subtitle="All 18 academic, student strength, fee collection, voucher, and concession reports with Excel (.xlsx) export"
        breadcrumbs={[{ label: 'Admin', href: '/admin/dashboard' }, { label: 'Reports' }]}
        action={
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" startIcon={<RefreshIcon />} onClick={loadReport}>
              Refresh
            </Button>
            <Button variant="outlined" startIcon={<PrintIcon />} onClick={() => window.print()}>
              Print
            </Button>
            <Button
              variant="contained"
              startIcon={<DownloadIcon />}
              href={`/api/reports?${buildQueryString({ format: 'xlsx' })}`}
            >
              Export Excel (.xlsx)
            </Button>
          </Stack>
        }
      />

      <Grid container spacing={2.5}>
        {/* Left Reports Tree / Explorer */}
        <Grid size={{ xs: 12, md: 3.2 }}>
          <Card sx={{ position: { md: 'sticky' }, top: 80 }}>
            <Box sx={{ p: 1.75, bgcolor: 'primary.main', color: '#fff', display: 'flex', alignItems: 'center', gap: 1 }}>
              <AssessmentOutlinedIcon fontSize="small" />
              <Typography variant="subtitle2" fontWeight={700} letterSpacing="0.04em">
                REPORTS ({REPORT_MENU.length})
              </Typography>
            </Box>
            <Box sx={{ p: 1.25 }}>
              <TextField
                size="small"
                fullWidth
                placeholder="Filter reports..."
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchIcon sx={{ fontSize: 17, color: 'text.secondary' }} />
                      </InputAdornment>
                    ),
                  },
                }}
              />
            </Box>
            <Divider />
            <List
              dense
              disablePadding
              sx={{
                maxHeight: { md: 'calc(100vh - 260px)' },
                overflowY: 'auto',
                py: 0.5,
              }}
            >
              {filteredMenu.map((item, idx) => {
                const selected = item.value === type;
                return (
                  <ListItemButton
                    key={item.value}
                    selected={selected}
                    onClick={() => handleSelectReport(item.value)}
                    sx={{
                      py: 0.8,
                      px: 1.5,
                      borderLeft: '3px solid',
                      borderColor: selected ? 'primary.main' : 'transparent',
                      '&.Mui-selected': {
                        bgcolor: 'rgba(22, 58, 107, 0.1)',
                        color: 'primary.main',
                        '&:hover': { bgcolor: 'rgba(22, 58, 107, 0.15)' },
                      },
                    }}
                  >
                    <ListItemIcon sx={{ minWidth: 28, color: selected ? 'primary.main' : 'text.secondary' }}>
                      <DescriptionOutlinedIcon sx={{ fontSize: 17 }} />
                    </ListItemIcon>
                    <ListItemText
                      primary={`${idx + 1}. ${item.label}`}
                      primaryTypographyProps={{
                        fontSize: '0.8rem',
                        fontWeight: selected ? 700 : 500,
                      }}
                    />
                  </ListItemButton>
                );
              })}
            </List>
          </Card>
        </Grid>

        {/* Right Report Workspace */}
        <Grid size={{ xs: 12, md: 8.8 }}>
          {/* Dynamic Filters */}
          {activeFilters.length > 0 && (
            <Card sx={{ mb: 2 }}>
              <CardContent sx={{ py: 1.75, '&:last-child': { pb: 1.75 } }}>
                <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap alignItems="center">
                  {activeFilters.includes('class') && (
                    <TextField
                      select
                      size="small"
                      label="Class"
                      value={classId}
                      onChange={(e) => {
                        setClassId(e.target.value);
                        setSectionId('');
                      }}
                      sx={{ minWidth: 165 }}
                    >
                      <MenuItem value="">All Classes</MenuItem>
                      {classes.map((c) => (
                        <MenuItem key={c.id} value={String(c.id)}>
                          {c.name}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}

                  {activeFilters.includes('section') && (
                    <TextField
                      select
                      size="small"
                      label="Section"
                      value={sectionId}
                      onChange={(e) => setSectionId(e.target.value)}
                      disabled={!classId}
                      sx={{ minWidth: 150 }}
                    >
                      <MenuItem value="">All Sections</MenuItem>
                      {(selectedClass?.sections || []).map((s) => (
                        <MenuItem key={s.id} value={String(s.id)}>
                          {s.name}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}

                  {activeFilters.includes('category') && (
                    <TextField
                      select
                      size="small"
                      label="Category"
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      sx={{ minWidth: 150 }}
                    >
                      <MenuItem value="">All Categories</MenuItem>
                      {categories.map((cat) => (
                        <MenuItem key={cat.id} value={String(cat.id)}>
                          {cat.name}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}

                  {activeFilters.includes('billingMonth') && (
                    <TextField
                      type="month"
                      size="small"
                      label="Billing Month"
                      value={billingMonth}
                      onChange={(e) => setBillingMonth(e.target.value)}
                      slotProps={{ inputLabel: { shrink: true } }}
                      sx={{ minWidth: 165 }}
                    />
                  )}

                  {activeFilters.includes('dateRange') && (
                    <>
                      <TextField
                        type="date"
                        size="small"
                        label="From Date"
                        value={fromDate}
                        onChange={(e) => setFromDate(e.target.value)}
                        slotProps={{ inputLabel: { shrink: true } }}
                      />
                      <TextField
                        type="date"
                        size="small"
                        label="To Date"
                        value={toDate}
                        onChange={(e) => setToDate(e.target.value)}
                        slotProps={{ inputLabel: { shrink: true } }}
                      />
                    </>
                  )}

                  {activeFilters.includes('voucherStatus') && (
                    <TextField
                      select
                      size="small"
                      label="Voucher Status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                      sx={{ minWidth: 145 }}
                    >
                      <MenuItem value="">All Status</MenuItem>
                      <MenuItem value="UNPAID">Unpaid</MenuItem>
                      <MenuItem value="PARTIAL">Partial</MenuItem>
                      <MenuItem value="PAID">Paid</MenuItem>
                      <MenuItem value="OVERDUE">Overdue</MenuItem>
                    </TextField>
                  )}

                  {activeFilters.includes('search') && (
                    <TextField
                      size="small"
                      label="Search Student / Adm #"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      sx={{ minWidth: 210 }}
                    />
                  )}

                  <Button size="small" color="inherit" onClick={resetFilters}>
                    Clear Filters
                  </Button>
                </Stack>
              </CardContent>
            </Card>
          )}

          {/* Summary KPI Strip */}
          {!loading && (report?.summary || []).length > 0 && (
            <Grid container spacing={1.5} sx={{ mb: 2 }}>
              {report.summary.map((kpi) => (
                <Grid key={kpi.label} size={{ xs: 6, sm: 3 }}>
                  <Paper variant="outlined" sx={{ p: 1.5, bgcolor: '#F8FAFC' }}>
                    <Typography variant="caption" color="text.secondary" display="block">
                      {kpi.label}
                    </Typography>
                    <Typography variant="h6" fontWeight={700} color="primary.main">
                      {kpi.value}
                    </Typography>
                  </Paper>
                </Grid>
              ))}
            </Grid>
          )}

          {/* Report Table */}
          {loading ? (
            <LoadingState rows={8} />
          ) : (
            <Card>
              <CardContent sx={{ pb: 0 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                  <Typography variant="h6" fontWeight={700}>
                    {report?.title}
                  </Typography>
                  <Chip label={`${report?.total?.toLocaleString() || 0} records`} size="small" color="primary" variant="outlined" />
                </Stack>

                <Box sx={{ overflowX: 'auto' }}>
                  <Table size="small" stickyHeader>
                    <TableHead>
                      <TableRow>
                        {(report?.columns || []).map((col) => (
                          <TableCell
                            key={col}
                            sx={{ fontWeight: 700, bgcolor: '#F1F5F9', whiteSpace: 'nowrap' }}
                          >
                            {col}
                          </TableCell>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {visibleRows.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={(report?.columns || []).length || 1}
                            align="center"
                            sx={{ py: 5, color: 'text.secondary' }}
                          >
                            No records match the current report & filters.
                          </TableCell>
                        </TableRow>
                      ) : (
                        visibleRows.map((r, idx) => (
                          <TableRow key={idx} hover>
                            {report.columns.map((col) => (
                              <TableCell key={col} sx={{ whiteSpace: 'nowrap', fontSize: '0.82rem' }}>
                                {typeof r[col] === 'number' && col.includes('PKR')
                                  ? r[col].toLocaleString()
                                  : String(r[col] ?? '')}
                              </TableCell>
                            ))}
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </Box>

                <TablePagination
                  component="div"
                  count={allRows.length}
                  page={page}
                  onPageChange={(_, newPage) => setPage(newPage)}
                  rowsPerPage={rowsPerPage}
                  onRowsPerPageChange={(e) => {
                    setRowsPerPage(parseInt(e.target.value, 10));
                    setPage(0);
                  }}
                  rowsPerPageOptions={[25, 50, 100, 250]}
                />
              </CardContent>
            </Card>
          )}
        </Grid>
      </Grid>
    </Box>
  );
}
