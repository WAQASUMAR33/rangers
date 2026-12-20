'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  Grid2 as Grid,
  Card,
  CardContent,
  Typography,
  Stack,
  Button,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Chip,
  Box,
  Divider,
  Avatar,
} from '@mui/material';
import { BarChart } from '@mui/x-charts/BarChart';
import { PieChart } from '@mui/x-charts/PieChart';
import PeopleOutlineIcon from '@mui/icons-material/PeopleOutline';
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import HighlightOffIcon from '@mui/icons-material/HighlightOff';
import AccountBalanceWalletOutlinedIcon from '@mui/icons-material/AccountBalanceWalletOutlined';
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';
import AccountBalanceOutlinedIcon from '@mui/icons-material/AccountBalanceOutlined';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import AddIcon from '@mui/icons-material/Add';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import dayjs from 'dayjs';
import PageHeader from '@/components/common/PageHeader';
import StatisticsCard from '@/components/dashboard/StatisticsCard';
import StatusChip from '@/components/common/StatusChip';
import { LoadingState, ErrorState } from '@/components/common/StateViews';

const fmtPkr = (v) => `PKR ${Number(v || 0).toLocaleString('en-PK')}`;

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/dashboard', { credentials: 'include' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to load dashboard');
      setData(json.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) return <LoadingState rows={6} />;
  if (error) return <ErrorState message={error} onRetry={loadDashboard} />;

  const kpis = data?.kpis || {};
  const feeTrend = data?.charts?.monthlyFeeTrend || [];
  const attToday = data?.charts?.attendanceToday || [];

  return (
    <Box>
      <PageHeader
        title="Administrative Dashboard"
        subtitle={`Academic Session ${data?.activeAcademicYear?.name || 'N/A'} · Real-time school operations, attendance & financial analytics`}
        breadcrumbs={[{ label: 'Admin' }, { label: 'Dashboard' }]}
        action={
          <Stack direction="row" spacing={1.25}>
            <Button component={Link} href="/admin/students/new" variant="outlined" startIcon={<AddIcon />}>
              New Admission
            </Button>
            <Button component={Link} href="/admin/vouchers" variant="contained" startIcon={<ReceiptLongOutlinedIcon />}>
              Generate Vouchers
            </Button>
          </Stack>
        }
      />

      {/* Executive Summary Banner */}
      <Card
        sx={{
          mb: 3,
          bgcolor: 'primary.main',
          color: '#FFFFFF',
          border: 'none',
          boxShadow: '0 8px 24px rgba(15, 41, 74, 0.16)',
        }}
      >
        <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
          <Box>
            <Chip
              label={`Active Session · ${data?.activeAcademicYear?.name || 'Current'}`}
              size="small"
              sx={{ bgcolor: 'rgba(255,255,255,0.14)', color: '#fff', fontWeight: 600, mb: 1.25 }}
            />
            <Typography variant="h5" sx={{ color: '#fff', fontWeight: 800, mb: 0.5 }}>
              Rangers School Executive Overview
            </Typography>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.78)' }}>
              Monitoring {kpis.activeStudents} active students across {kpis.totalClasses} classes and {kpis.totalTeachers} faculty members.
            </Typography>
          </Box>
        </CardContent>
      </Card>

      {/* Row 1: Academic & Attendance KPIs */}
      <Grid container spacing={2.25} sx={{ mb: 2.25 }}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatisticsCard
            title="Active Students"
            value={kpis.activeStudents}
            subtitle={`Total Registered: ${kpis.totalStudents}`}
            icon={<PeopleOutlineIcon />}
            color="primary.main"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatisticsCard
            title="Faculty & Classes"
            value={kpis.totalTeachers}
            subtitle={`Active Classes: ${kpis.totalClasses}`}
            icon={<SchoolOutlinedIcon />}
            color="secondary.main"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatisticsCard
            title="Today's Present"
            value={kpis.presentToday}
            subtitle={`On Leave: ${kpis.leaveToday} · Late: ${kpis.lateToday}`}
            icon={<CheckCircleOutlineIcon />}
            color="success.main"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatisticsCard
            title="Today's Absent"
            value={kpis.absentToday}
            subtitle="Parents notified automatically"
            icon={<HighlightOffIcon />}
            color="error.main"
          />
        </Grid>
      </Grid>

      {/* Row 2: Financial KPIs */}
      <Grid container spacing={2.25} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatisticsCard
            title="Monthly Fee Billing"
            value={fmtPkr(kpis.monthlyBilling)}
            subtitle={`Collected: ${fmtPkr(kpis.monthlyCollection)}`}
            icon={<AccountBalanceWalletOutlinedIcon />}
            color="info.main"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatisticsCard
            title="Online Collection"
            value={fmtPkr(kpis.onlineCollection)}
            icon={<PaymentsOutlinedIcon />}
            color="secondary.main"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatisticsCard
            title="Cash & Bank Collection"
            value={fmtPkr(kpis.cashBankCollection)}
            subtitle="Recorded this month"
            icon={<AccountBalanceOutlinedIcon />}
            color="primary.light"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatisticsCard
            title="Outstanding Fees"
            value={fmtPkr(kpis.outstandingFees)}
            subtitle={`Fee Defaulters: ${kpis.feeDefaultersCount} student(s)`}
            icon={<WarningAmberOutlinedIcon />}
            color="warning.main"
          />
        </Grid>
      </Grid>

      {/* Row 3: Charts */}
      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, lg: 8 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="flex-start" sx={{ mb: 2 }}>
                <Box>
                  <Typography variant="h6">Monthly Fee Billing vs Collection</Typography>
                  <Typography variant="caption" color="text.secondary">
                    Real-time comparison across generated billing cycles (PKR)
                  </Typography>
                </Box>
                <Button component={Link} href="/admin/reports" size="small" endIcon={<ArrowForwardIcon />}>
                  Financial Reports
                </Button>
              </Stack>
              {feeTrend.length > 0 ? (
                <BarChart
                  xAxis={[{ scaleType: 'band', data: feeTrend.map((f) => f.month) }]}
                  series={[
                    { data: feeTrend.map((f) => f.billed), label: 'Billed (PKR)', color: '#0F294A' },
                    { data: feeTrend.map((f) => f.collected), label: 'Collected (PKR)', color: '#0F766E' },
                  ]}
                  height={285}
                />
              ) : (
                <Box sx={{ py: 8, textAlign: 'center', bgcolor: '#F8FAFC', borderRadius: 0 }}>
                  <Typography variant="body2" color="text.secondary">
                    Generate fee vouchers to populate monthly billing & collection charts.
                  </Typography>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, lg: 4 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6">Today&apos;s Attendance Split</Typography>
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 2 }}>
                Live distribution for {dayjs().format('DD MMM YYYY')}
              </Typography>
              {attToday.some((a) => a.value > 0) ? (
                <PieChart
                  colors={['#15803D', '#BE123C', '#0369A1', '#B45309']}
                  series={[
                    {
                      data: attToday.map((a, i) => ({
                        id: i,
                        value: a.value,
                        label: a.label,
                      })),
                      innerRadius: 52,
                      outerRadius: 96,
                      paddingAngle: 3,
                      cornerRadius: 4,
                    },
                  ]}
                  height={265}
                />
              ) : (
                <Box sx={{ py: 8, textAlign: 'center', bgcolor: '#F8FAFC', borderRadius: 0 }}>
                  <Typography variant="body2" color="text.secondary">
                    No attendance marked yet for today.
                  </Typography>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Row 4: Recent Registrations & Recent Payments */}
      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, lg: 6 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                <Box>
                  <Typography variant="h6">Recent Student Registrations</Typography>
                  <Typography variant="caption" color="text.secondary">Latest admissions enrolled in the system</Typography>
                </Box>
                <Button component={Link} href="/admin/students" size="small" endIcon={<ArrowForwardIcon />}>
                  Directory
                </Button>
              </Stack>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Student</TableCell>
                    <TableCell>Class</TableCell>
                    <TableCell>Category</TableCell>
                    <TableCell>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {(data?.recentRegistrations || []).map((st) => (
                    <TableRow key={st.id} hover>
                      <TableCell>
                        <Stack direction="row" spacing={1.25} alignItems="center">
                          <Avatar sx={{ width: 30, height: 30, bgcolor: 'rgba(15, 41, 74, 0.1)', color: 'primary.main', fontSize: '0.78rem', fontWeight: 700 }}>
                            {st.fullName?.charAt(0)}
                          </Avatar>
                          <Box>
                            <Typography variant="body2" fontWeight={600}>
                              {st.fullName}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {st.admissionNumber}
                            </Typography>
                          </Box>
                        </Stack>
                      </TableCell>
                      <TableCell>{`${st.class?.name} - ${st.section?.name}`}</TableCell>
                      <TableCell>
                        <Typography variant="caption" fontWeight={500}>{st.category?.name}</Typography>
                      </TableCell>
                      <TableCell>
                        <StatusChip status={st.admissionStatus} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, lg: 6 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                <Box>
                  <Typography variant="h6">Recent Fee Payments</Typography>
                  <Typography variant="caption" color="text.secondary">Verified manual & online fee transactions</Typography>
                </Box>
                <Button component={Link} href="/admin/payments" size="small" endIcon={<ArrowForwardIcon />}>
                  View Ledger
                </Button>
              </Stack>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Student</TableCell>
                    <TableCell>Voucher</TableCell>
                    <TableCell>Method</TableCell>
                    <TableCell align="right">Amount</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {(data?.recentPayments || []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                        No fee payments recorded yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.recentPayments.map((p) => (
                      <TableRow key={p.id} hover>
                        <TableCell sx={{ fontWeight: 600 }}>{p.student?.fullName}</TableCell>
                        <TableCell>
                          <Typography variant="caption" sx={{ fontFamily: 'monospace', fontWeight: 600 }}>
                            {p.voucher?.voucherNumber}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Chip label={p.paymentMethod} size="small" sx={{ bgcolor: '#F1F5F9', fontWeight: 600 }} />
                        </TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700, color: 'success.main' }}>
                          {fmtPkr(p.amount)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Row 5: Recent Activities & Circulars */}
      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, lg: 6 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Recent System Audit Activity
              </Typography>
              <Stack divider={<Divider />} spacing={1.5}>
                {(data?.recentActivities || []).map((a) => (
                  <Box key={a.id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                    <Box>
                      <Typography variant="body2" fontWeight={600}>
                        {a.action.replace(/_/g, ' ')}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {a.user?.fullName || 'System'} · {a.module}
                      </Typography>
                    </Box>
                    <Chip
                      label={dayjs(a.createdAt).format('DD MMM, hh:mm A')}
                      size="small"
                      variant="outlined"
                      sx={{ borderColor: 'divider', color: 'text.secondary', fontSize: '0.72rem' }}
                    />
                  </Box>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, lg: 6 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                <Typography variant="h6">Recent School Circulars</Typography>
                <Button component={Link} href="/admin/circulars" size="small" endIcon={<ArrowForwardIcon />}>
                  Manage
                </Button>
              </Stack>
              <Stack divider={<Divider />} spacing={1.5}>
                {(data?.upcomingCirculars || []).map((c) => (
                  <Box key={c.id}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.5 }}>
                      <Typography variant="subtitle2" fontWeight={700}>{c.title}</Typography>
                      <Chip label={c.category} size="small" sx={{ bgcolor: 'rgba(15, 118, 110, 0.1)', color: 'secondary.main' }} />
                    </Stack>
                    <Typography variant="body2" color="text.secondary" noWrap>
                      {c.content}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
