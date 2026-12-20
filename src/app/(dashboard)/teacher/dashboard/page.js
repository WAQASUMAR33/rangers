'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Grid2 as Grid, Card, CardContent, Typography, Stack, Button, Chip, Box, Divider } from '@mui/material';
import ClassOutlinedIcon from '@mui/icons-material/ClassOutlined';
import PeopleOutlineIcon from '@mui/icons-material/PeopleOutline';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import PendingActionsOutlinedIcon from '@mui/icons-material/PendingActionsOutlined';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import dayjs from 'dayjs';
import PageHeader from '@/components/common/PageHeader';
import StatisticsCard from '@/components/dashboard/StatisticsCard';
import StatusChip from '@/components/common/StatusChip';
import { LoadingState, ErrorState } from '@/components/common/StateViews';

export default function TeacherDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/teacher/dashboard', { credentials: 'include' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setData(json.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingState rows={5} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const kpis = data?.kpis || {};

  return (
    <Box>
      <PageHeader
        title="Teacher Dashboard"
        subtitle={`Welcome back, ${data?.teacher?.fullName || 'Faculty Member'} · Daily classroom attendance, homework diary & assessments`}
        breadcrumbs={[{ label: 'Teacher' }, { label: 'Dashboard' }]}
        action={
          <Stack direction="row" spacing={1.25}>
            <Button component={Link} href="/teacher/diary" variant="outlined" startIcon={<MenuBookOutlinedIcon />}>
              Publish Diary
            </Button>
            <Button component={Link} href="/teacher/attendance" variant="contained" startIcon={<FactCheckOutlinedIcon />}>
              Mark Attendance
            </Button>
          </Stack>
        }
      />

      <Card sx={{ mb: 3, bgcolor: 'primary.main', color: '#fff', border: 'none' }}>
        <CardContent sx={{ p: 3 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} spacing={2}>
            <Box>
              <Chip label={dayjs().format('dddd, DD MMM YYYY')} size="small" sx={{ bgcolor: 'rgba(255,255,255,0.14)', color: '#fff', mb: 1 }} />
              <Typography variant="h5" sx={{ color: '#fff', fontWeight: 800 }}>
                Classroom Command Center
              </Typography>
              <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.78)', mt: 0.5 }}>
                You are assigned {kpis.assignedClassesCount} class(es) and {kpis.totalStudents} active student(s).
              </Typography>
            </Box>
            <Button component={Link} href="/teacher/examinations" variant="contained" sx={{ bgcolor: 'secondary.main', '&:hover': { bgcolor: 'secondary.dark' } }} endIcon={<ArrowForwardIcon />}>
              Manage Exams
            </Button>
          </Stack>
        </CardContent>
      </Card>

      <Grid container spacing={2.25} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatisticsCard title="Assigned Classes" value={kpis.assignedClassesCount} subtitle={`Subjects: ${kpis.assignedSubjectsCount}`} icon={<ClassOutlinedIcon />} color="primary.main" />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatisticsCard title="Total Students" value={kpis.totalStudents} subtitle="In assigned sections" icon={<PeopleOutlineIcon />} color="secondary.main" />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatisticsCard title="Today's Present" value={kpis.todayPresent} subtitle={`Absent: ${kpis.todayAbsent}`} icon={<FactCheckOutlinedIcon />} color="success.main" />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatisticsCard title="Pending Attendance" value={kpis.pendingAttendanceSections} subtitle="Sections unmarked today" icon={<PendingActionsOutlinedIcon />} color="warning.main" />
        </Grid>
      </Grid>

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, lg: 6 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" sx={{ mb: 2 }}>My Assigned Classes & Subjects</Typography>
              <Stack spacing={1.25}>
                {(data?.assignments || []).map((a) => (
                  <Box
                    key={a.id}
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      p: 1.5,
                      bgcolor: '#F8FAFC',
                      border: '1px solid',
                      borderColor: 'divider',
                      borderRadius: 0,
                    }}
                  >
                    <Typography variant="body2" fontWeight={700}>
                      {a.class?.name} – Section {a.section?.name}
                    </Typography>
                    <Stack direction="row" spacing={1}>
                      {a.subject && <Chip label={a.subject.name} size="small" color="primary" variant="outlined" />}
                      {a.isClassTeacher && <Chip label="Class Teacher" size="small" sx={{ bgcolor: 'rgba(15,118,110,0.12)', color: 'secondary.main' }} />}
                    </Stack>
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
                <Typography variant="h6">Recent Daily Diary Entries</Typography>
                <Button component={Link} href="/teacher/diary" size="small" endIcon={<ArrowForwardIcon />}>View All</Button>
              </Stack>
              <Stack divider={<Divider />} spacing={1.5}>
                {(data?.recentDiary || []).length === 0 ? (
                  <Typography variant="body2" color="text.secondary">No diary entries published yet.</Typography>
                ) : (
                  data.recentDiary.map((d) => (
                    <Box key={d.id}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.5 }}>
                        <Typography variant="subtitle2" fontWeight={700}>{d.class?.name}-{d.section?.name} · {d.subject?.name}</Typography>
                        <StatusChip status={d.status} />
                      </Stack>
                      <Typography variant="caption" color="text.secondary">{dayjs(d.date).format('DD MMM YYYY')} — {d.homework || d.classwork || 'Updated'}</Typography>
                    </Box>
                  ))
                )}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
