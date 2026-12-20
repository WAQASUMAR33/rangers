'use client';

import React from 'react';
import Link from 'next/link';
import { Grid2 as Grid, Card, CardContent, Typography, Stack, Button, Divider, Box, Chip, LinearProgress } from '@mui/material';
import AccountBalanceWalletOutlinedIcon from '@mui/icons-material/AccountBalanceWalletOutlined';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import ReportProblemOutlinedIcon from '@mui/icons-material/ReportProblemOutlined';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import dayjs from 'dayjs';
import PageHeader from '@/components/common/PageHeader';
import StatisticsCard from '@/components/dashboard/StatisticsCard';
import StatusChip from '@/components/common/StatusChip';
import { LoadingState } from '@/components/common/StateViews';
import { useParentChild } from '@/hooks/useParentChild';

export default function ParentDashboardPage() {
  const { dashboardData, loading } = useParentChild();
  if (loading || !dashboardData) return <LoadingState rows={5} />;

  const { selectedChild, summary, vouchers = [], diary = [], circulars = [] } = dashboardData;
  const attPct = Number(summary?.attendance?.percentage ?? 100);

  return (
    <Box>
      <PageHeader
        title={`Parent Dashboard — ${selectedChild?.fullName || ''}`}
        subtitle={`${selectedChild?.class?.name || ''} · Section ${selectedChild?.section?.name || ''} · ${selectedChild?.category?.name || ''}`}
        breadcrumbs={[{ label: 'Parent' }, { label: 'Dashboard' }]}
        action={
          <Button component={Link} href="/parent/fees" variant="contained" startIcon={<AccountBalanceWalletOutlinedIcon />}>
            Pay Fee Online
          </Button>
        }
      />

      <Card sx={{ mb: 3, bgcolor: 'primary.main', color: '#fff', border: 'none' }}>
        <CardContent sx={{ p: 3 }}>
          <Grid container spacing={3} alignItems="center">
            <Grid size={{ xs: 12, md: 7 }}>
              <Chip label={`Admission # ${selectedChild?.admissionNumber || ''}`} size="small" sx={{ bgcolor: 'rgba(255,255,255,0.14)', color: '#fff', mb: 1 }} />
              <Typography variant="h5" sx={{ color: '#fff', fontWeight: 800 }}>
                {selectedChild?.fullName}
              </Typography>
              <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.78)', mt: 0.5 }}>
                {selectedChild?.class?.name} – Section {selectedChild?.section?.name} · {selectedChild?.category?.name}
              </Typography>
            </Grid>
            <Grid size={{ xs: 12, md: 5 }}>
              <Box sx={{ p: 2, borderRadius: 0, bgcolor: 'rgba(255,255,255,0.1)' }}>
                <Stack direction="row" justifyContent="space-between" sx={{ mb: 1 }}>
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.8)', fontWeight: 600 }}>
                    MONTHLY ATTENDANCE RATE
                  </Typography>
                  <Typography variant="subtitle2" sx={{ color: '#fff', fontWeight: 800 }}>
                    {attPct}%
                  </Typography>
                </Stack>
                <LinearProgress
                  variant="determinate"
                  value={attPct}
                  sx={{
                    height: 8,
                    borderRadius: 0,
                    bgcolor: 'rgba(255,255,255,0.2)',
                    '& .MuiLinearProgress-bar': { bgcolor: '#2DD4BF', borderRadius: 0 },
                  }}
                />
              </Box>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      <Grid container spacing={2.25} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatisticsCard
            title="Outstanding Fees"
            value={`PKR ${Number(summary?.outstandingBalance || 0).toLocaleString()}`}
            subtitle={`Pending Vouchers: ${summary?.pendingVouchersCount || 0}`}
            icon={<AccountBalanceWalletOutlinedIcon />}
            color="warning.main"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatisticsCard
            title="Monthly Attendance"
            value={`${attPct}%`}
            subtitle={`Present: ${summary?.attendance?.present || 0} · Absent: ${summary?.attendance?.absent || 0}`}
            icon={<FactCheckOutlinedIcon />}
            color="success.main"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatisticsCard
            title="Recent Diary Updates"
            value={diary.length}
            subtitle="Homework & classwork entries"
            icon={<MenuBookOutlinedIcon />}
            color="primary.main"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatisticsCard
            title="Teacher Remarks"
            value={summary?.complaintsCount || 0}
            subtitle="Published complaints / notes"
            icon={<ReportProblemOutlinedIcon />}
            color="error.main"
          />
        </Grid>
      </Grid>

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, lg: 6 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                <Typography variant="h6">Recent Fee Vouchers</Typography>
                <Button component={Link} href="/parent/fees" size="small" endIcon={<ArrowForwardIcon />}>View All</Button>
              </Stack>
              <Stack divider={<Divider />} spacing={1.5}>
                {vouchers.slice(0, 4).map((v) => (
                  <Box key={v.id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Box>
                      <Typography variant="subtitle2" fontWeight={700}>{v.voucherNumber} ({v.billingMonth})</Typography>
                      <Typography variant="caption" color="text.secondary">
                        Due: {dayjs(v.dueDate).format('DD MMM YYYY')} · Balance: PKR {Number(v.balanceAmount).toLocaleString()}
                      </Typography>
                    </Box>
                    <StatusChip status={v.status} />
                  </Box>
                ))}
                {vouchers.length === 0 && <Typography variant="body2" color="text.secondary">No fee vouchers issued yet.</Typography>}
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, lg: 6 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                <Typography variant="h6">School Circulars</Typography>
                <Button component={Link} href="/parent/circulars" size="small" endIcon={<ArrowForwardIcon />}>View All</Button>
              </Stack>
              <Stack divider={<Divider />} spacing={1.5}>
                {circulars.slice(0, 4).map((c) => (
                  <Box key={c.id}>
                    <Typography variant="subtitle2" fontWeight={700}>{c.title}</Typography>
                    <Typography variant="body2" color="text.secondary" noWrap>{c.content}</Typography>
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
