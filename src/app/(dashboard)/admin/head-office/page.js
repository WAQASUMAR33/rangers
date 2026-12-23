'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Stack,
  Button,
  Grid2 as Grid,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Chip,
  TextField,
  Alert,
  Snackbar,
  Divider,
} from '@mui/material';
import CorporateFareOutlinedIcon from '@mui/icons-material/CorporateFareOutlined';
import ApartmentOutlinedIcon from '@mui/icons-material/ApartmentOutlined';
import PeopleOutlineIcon from '@mui/icons-material/PeopleOutline';
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined';
import AccountBalanceWalletOutlinedIcon from '@mui/icons-material/AccountBalanceWalletOutlined';
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import PageHeader from '@/components/common/PageHeader';
import StatisticsCard from '@/components/dashboard/StatisticsCard';
import StatusChip from '@/components/common/StatusChip';
import { FormDialog } from '@/components/dialogs/FormDialog';
import { LoadingState, ErrorState } from '@/components/common/StateViews';
import { useCampus } from '@/hooks/useCampus';

const fmtPkr = (v) => `PKR ${Number(v || 0).toLocaleString('en-PK')}`;

export default function HeadOfficePage() {
  const router = useRouter();
  const { switchCampus, refreshCampuses } = useCampus();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  const [form, setForm] = useState({
    name: '',
    code: '',
    registrationNo: '',
    directorName: '',
    email: '',
    phone: '',
    website: '',
    address: '',
    city: '',
    province: '',
  });

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/head-office', { credentials: 'include' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to load Head Office overview');
      setData(json.data);
      if (json.data?.headOffice) {
        const ho = json.data.headOffice;
        setForm({
          name: ho.name || '',
          code: ho.code || '',
          registrationNo: ho.registrationNo || '',
          directorName: ho.directorName || '',
          email: ho.email || '',
          phone: ho.phone || '',
          website: ho.website || '',
          address: ho.address || '',
          city: ho.city || '',
          province: ho.province || '',
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/head-office', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to update Head Office profile');
      setToast({ open: true, message: 'Head Office profile updated successfully.', severity: 'success' });
      setEditOpen(false);
      await loadOverview();
      await refreshCampuses();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleOpenCampus = async (campusId) => {
    await switchCampus(String(campusId));
    router.push('/admin/dashboard');
  };

  if (loading) return <LoadingState rows={6} />;
  if (error) return <ErrorState message={error} onRetry={loadOverview} />;

  const ho = data?.headOffice || {};
  const totals = data?.totals || {};
  const campuses = data?.campuses || [];

  return (
    <Box>
      <PageHeader
        title="Head Office Command Center"
        subtitle="Centralized oversight, governance, and live financial & academic performance across all campuses"
        breadcrumbs={[{ label: 'Admin' }, { label: 'Head Office' }]}
        action={
          <Stack direction="row" spacing={1.25}>
            <Button variant="outlined" startIcon={<EditOutlinedIcon />} onClick={() => setEditOpen(true)}>
              Edit Head Office
            </Button>
            <Button component={Link} href="/admin/campuses" variant="contained" startIcon={<ApartmentOutlinedIcon />}>
              Manage Campuses
            </Button>
          </Stack>
        }
      />

      {/* Head Office Identity Banner */}
      <Card sx={{ mb: 3, bgcolor: 'primary.main', color: '#FFFFFF', border: 'none', borderRadius: 0 }}>
        <CardContent sx={{ p: { xs: 2.5, sm: 3.5 } }}>
          <Grid container spacing={3} alignItems="center">
            <Grid size={{ xs: 12, md: 8 }}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.25 }}>
                <Chip
                  icon={<CorporateFareOutlinedIcon sx={{ color: '#fff !important', fontSize: 16 }} />}
                  label={`HEAD OFFICE · ${ho.code || 'RPS-HO'}`}
                  size="small"
                  sx={{ bgcolor: 'rgba(255,255,255,0.16)', color: '#fff', fontWeight: 700, borderRadius: 0 }}
                />
                {ho.registrationNo && (
                  <Chip
                    label={`Reg: ${ho.registrationNo}`}
                    size="small"
                    sx={{ bgcolor: 'rgba(255,255,255,0.1)', color: '#fff', fontWeight: 600, borderRadius: 0 }}
                  />
                )}
              </Stack>
              <Typography variant="h4" sx={{ color: '#fff', fontWeight: 800, mb: 0.75 }}>
                {ho.name || 'Rangers Public School & College — Head Office'}
              </Typography>
              <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.82)' }}>
                {ho.address || 'Head Office Complex'} {ho.city ? `· ${ho.city}` : ''} {ho.province ? `, ${ho.province}` : ''}
              </Typography>
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <Box sx={{ p: 2, bgcolor: 'rgba(255,255,255,0.1)', borderRadius: 0 }}>
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)', display: 'block', textTransform: 'uppercase', fontWeight: 700 }}>
                  Director / Head of Network
                </Typography>
                <Typography variant="subtitle1" sx={{ color: '#fff', fontWeight: 700, mb: 1 }}>
                  {ho.directorName || 'Not Configured'}
                </Typography>
                <Divider sx={{ borderColor: 'rgba(255,255,255,0.15)', my: 1 }} />
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.85)', display: 'block' }}>
                  Phone: {ho.phone || '—'}
                </Typography>
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.85)', display: 'block' }}>
                  Email: {ho.email || '—'}
                </Typography>
              </Box>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* Consolidated Multi-Campus KPIs */}
      <Grid container spacing={2.25} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
          <StatisticsCard
            title="Total Campuses"
            value={totals.totalCampuses || 0}
            subtitle={`Active: ${totals.activeCampuses || 0}`}
            icon={<ApartmentOutlinedIcon />}
            color="primary.main"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
          <StatisticsCard
            title="Active Students"
            value={totals.activeStudents || 0}
            subtitle={`Registered: ${totals.totalStudents || 0}`}
            icon={<PeopleOutlineIcon />}
            color="secondary.main"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
          <StatisticsCard
            title="Total Faculty"
            value={totals.totalTeachers || 0}
            subtitle={`Classes: ${totals.totalClasses || 0}`}
            icon={<SchoolOutlinedIcon />}
            color="info.main"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
          <StatisticsCard
            title="Monthly Billing"
            value={fmtPkr(totals.monthlyBilling)}
            subtitle="All campuses"
            icon={<AccountBalanceWalletOutlinedIcon />}
            color="primary.light"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
          <StatisticsCard
            title="Monthly Collection"
            value={fmtPkr(totals.monthlyCollection)}
            subtitle="All campuses"
            icon={<PaymentsOutlinedIcon />}
            color="success.main"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
          <StatisticsCard
            title="Outstanding Fees"
            value={fmtPkr(totals.outstandingFees)}
            subtitle="Pending receivables"
            icon={<WarningAmberOutlinedIcon />}
            color="warning.main"
          />
        </Grid>
      </Grid>

      {/* Campus Comparison Table */}
      <Card sx={{ borderRadius: 0 }}>
        <CardContent sx={{ p: 0 }}>
          <Box sx={{ p: 2.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid', borderColor: 'divider' }}>
            <Box>
              <Typography variant="h6">Campus-Wise Operations & Financial Summary</Typography>
              <Typography variant="caption" color="text.secondary">
                Select any campus to switch context and inspect its live dashboard, students, staff, and financials
              </Typography>
            </Box>
            <Button component={Link} href="/admin/campuses" size="small" variant="outlined" startIcon={<SettingsOutlinedIcon />}>
              Configure Campuses
            </Button>
          </Box>

          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Campus</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell>Principal</TableCell>
                  <TableCell align="right">Students</TableCell>
                  <TableCell align="right">Faculty</TableCell>
                  <TableCell align="right">Classes</TableCell>
                  <TableCell align="right">Monthly Billed</TableCell>
                  <TableCell align="right">Collected</TableCell>
                  <TableCell align="right">Outstanding</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {campuses.map((c) => (
                  <TableRow key={c.id} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight={700}>
                        {c.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {c.code} {c.city ? `· ${c.city}` : ''}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip label={c.campusType} size="small" variant="outlined" sx={{ borderRadius: 0, fontWeight: 600 }} />
                    </TableCell>
                    <TableCell>{c.principalName || '—'}</TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" fontWeight={700}>
                        {c.activeStudents}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        / {c.capacity}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">{c.totalTeachers}</TableCell>
                    <TableCell align="right">{c.totalClasses}</TableCell>
                    <TableCell align="right">{fmtPkr(c.monthlyBilling)}</TableCell>
                    <TableCell align="right" sx={{ color: 'success.dark', fontWeight: 700 }}>
                      {fmtPkr(c.monthlyCollection)}
                    </TableCell>
                    <TableCell align="right" sx={{ color: c.outstandingFees > 0 ? 'warning.dark' : 'text.secondary', fontWeight: 600 }}>
                      {fmtPkr(c.outstandingFees)}
                    </TableCell>
                    <TableCell>
                      <StatusChip status={c.status} />
                    </TableCell>
                    <TableCell align="right">
                      <Button
                        size="small"
                        variant="outlined"
                        endIcon={<OpenInNewIcon sx={{ fontSize: '0.85rem !important' }} />}
                        onClick={() => handleOpenCampus(c.id)}
                        sx={{ borderRadius: 0 }}
                      >
                        Open Campus
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        </CardContent>
      </Card>

      {/* Edit Head Office Profile Dialog */}
      <FormDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Head Office Profile"
        onSubmit={handleSaveProfile}
        loading={saving}
        submitLabel="Save Profile"
        maxWidth="md"
      >
        <Grid container spacing={2} sx={{ mt: 0.5 }}>
          <Grid size={{ xs: 12, sm: 8 }}>
            <TextField
              label="Head Office Name"
              fullWidth
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField
              label="Head Office Code"
              fullWidth
              required
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              label="Director / Executive Head"
              fullWidth
              value={form.directorName}
              onChange={(e) => setForm({ ...form, directorName: e.target.value })}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              label="Registration Number"
              fullWidth
              value={form.registrationNo}
              onChange={(e) => setForm({ ...form, registrationNo: e.target.value })}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              label="Official Email"
              type="email"
              fullWidth
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              label="Phone Number"
              fullWidth
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField
              label="City"
              fullWidth
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField
              label="Province"
              fullWidth
              value={form.province}
              onChange={(e) => setForm({ ...form, province: e.target.value })}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField
              label="Website"
              fullWidth
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
            />
          </Grid>
          <Grid size={{ xs: 12 }}>
            <TextField
              label="Head Office Address"
              fullWidth
              multiline
              rows={2}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </Grid>
        </Grid>
      </FormDialog>

      <Snackbar
        open={toast.open}
        autoHideDuration={4000}
        onClose={() => setToast({ ...toast, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert severity={toast.severity} onClose={() => setToast({ ...toast, open: false })} sx={{ borderRadius: 0 }}>
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
