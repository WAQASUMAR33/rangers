'use client';

import React, { useEffect, useState, useCallback } from 'react';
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
  TextField,
  MenuItem,
  Chip,
  IconButton,
  Tooltip,
  Alert,
  Snackbar,
  FormControlLabel,
  Checkbox,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import SearchIcon from '@mui/icons-material/Search';
import PageHeader from '@/components/common/PageHeader';
import StatusChip from '@/components/common/StatusChip';
import { FormDialog, ConfirmationDialog } from '@/components/dialogs/FormDialog';
import { LoadingState, ErrorState, EmptyState } from '@/components/common/StateViews';
import { useCampus } from '@/hooks/useCampus';
import dayjs from 'dayjs';

const EMPTY_FORM = {
  name: '',
  code: '',
  campusType: 'COMBINED',
  principalName: '',
  email: '',
  phone: '',
  address: '',
  city: 'Mandi Bahauddin',
  capacity: 1000,
  isHeadOffice: false,
  establishedDate: '',
  status: 'ACTIVE',
};

export default function CampusesPage() {
  const router = useRouter();
  const { switchCampus, refreshCampuses } = useCampus();
  const [campuses, setCampuses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCampus, setEditingCampus] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  const loadCampuses = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (typeFilter) qs.set('campusType', typeFilter);
      if (statusFilter) qs.set('status', statusFilter);

      const res = await fetch(`/api/campuses?${qs.toString()}`, { credentials: 'include' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to load campuses');
      setCampuses(json.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, statusFilter]);

  useEffect(() => {
    loadCampuses();
  }, [loadCampuses]);

  const handleOpenAdd = () => {
    setEditingCampus(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  };

  const handleOpenEdit = (campus) => {
    setEditingCampus(campus);
    setForm({
      name: campus.name || '',
      code: campus.code || '',
      campusType: campus.campusType || 'COMBINED',
      principalName: campus.principalName || '',
      email: campus.email || '',
      phone: campus.phone || '',
      address: campus.address || '',
      city: campus.city || '',
      capacity: campus.capacity || 1000,
      isHeadOffice: Boolean(campus.isHeadOffice),
      establishedDate: campus.establishedDate ? dayjs(campus.establishedDate).format('YYYY-MM-DD') : '',
      status: campus.status || 'ACTIVE',
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const url = editingCampus ? `/api/campuses/${editingCampus.id}` : '/api/campuses';
      const method = editingCampus ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to save campus');
      setToast({
        open: true,
        message: editingCampus ? 'Campus updated successfully.' : 'Campus created successfully.',
        severity: 'success',
      });
      setDialogOpen(false);
      await loadCampuses();
      await refreshCampuses();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/campuses/${deleteTarget.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to delete campus');
      setToast({ open: true, message: 'Campus archived successfully.', severity: 'success' });
      setDeleteTarget(null);
      await loadCampuses();
      await refreshCampuses();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  const handleSwitchToCampus = async (campusId) => {
    await switchCampus(String(campusId));
    router.push('/admin/dashboard');
  };

  return (
    <Box>
      <PageHeader
        title="Campus Directory"
        subtitle="Create, configure, and manage all school & college campuses under the Head Office"
        breadcrumbs={[{ label: 'Admin' }, { label: 'Head Office', href: '/admin/head-office' }, { label: 'Campuses' }]}
        action={
          <Button variant="contained" startIcon={<AddIcon />} onClick={handleOpenAdd}>
            Add Campus
          </Button>
        }
      />

      {/* Filter Bar */}
      <Card sx={{ mb: 2.5, borderRadius: 0 }}>
        <CardContent sx={{ p: 2 }}>
          <Grid container spacing={2} alignItems="center">
            <Grid size={{ xs: 12, sm: 5 }}>
              <TextField
                size="small"
                fullWidth
                placeholder="Search by campus name, code, city, or principal..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                slotProps={{
                  input: {
                    startAdornment: <SearchIcon fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />,
                  },
                }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 3.5 }}>
              <TextField
                select
                size="small"
                fullWidth
                label="Campus Type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <MenuItem value="">All Types</MenuItem>
                <MenuItem value="COMBINED">Combined (School + College)</MenuItem>
                <MenuItem value="SCHOOL">School Wing</MenuItem>
                <MenuItem value="COLLEGE">College / Intermediate</MenuItem>
                <MenuItem value="HEAD_OFFICE">Head Office Wing</MenuItem>
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 3.5 }}>
              <TextField
                select
                size="small"
                fullWidth
                label="Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <MenuItem value="">All Statuses</MenuItem>
                <MenuItem value="ACTIVE">Active</MenuItem>
                <MenuItem value="INACTIVE">Inactive</MenuItem>
              </TextField>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* Campuses Table */}
      {loading ? (
        <LoadingState rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadCampuses} />
      ) : campuses.length === 0 ? (
        <EmptyState title="No campuses found" description="Create your first campus or adjust your filters." />
      ) : (
        <Card sx={{ borderRadius: 0 }}>
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Code</TableCell>
                  <TableCell>Campus Name</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell>Principal</TableCell>
                  <TableCell>Contact</TableCell>
                  <TableCell align="right">Students</TableCell>
                  <TableCell align="right">Faculty</TableCell>
                  <TableCell align="right">Classes</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {campuses.map((c) => (
                  <TableRow key={c.id} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight={700} color="primary.main">
                        {c.code}
                      </Typography>
                      {c.isHeadOffice && (
                        <Chip label="HQ" size="small" color="primary" sx={{ height: 18, fontSize: '0.65rem', mt: 0.25, borderRadius: 0 }} />
                      )}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={700}>
                        {c.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {c.address || c.city || '—'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip label={c.campusType} size="small" variant="outlined" sx={{ borderRadius: 0, fontWeight: 600 }} />
                    </TableCell>
                    <TableCell>{c.principalName || '—'}</TableCell>
                    <TableCell>
                      <Typography variant="caption" display="block">
                        {c.phone || '—'}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" display="block">
                        {c.email || '—'}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" fontWeight={700}>
                        {c._count?.students || 0}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Cap: {c.capacity}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">{c._count?.teachers || 0}</TableCell>
                    <TableCell align="right">{c._count?.classes || 0}</TableCell>
                    <TableCell>
                      <StatusChip status={c.status} />
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                        <Tooltip title="Switch to this campus">
                          <IconButton size="small" color="primary" onClick={() => handleSwitchToCampus(c.id)}>
                            <OpenInNewIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Edit campus">
                          <IconButton size="small" onClick={() => handleOpenEdit(c)}>
                            <EditOutlinedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Archive / Delete campus">
                          <IconButton size="small" color="error" onClick={() => setDeleteTarget(c)}>
                            <DeleteOutlineIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        </Card>
      )}

      {/* Add / Edit Campus Dialog */}
      <FormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editingCampus ? `Edit Campus — ${editingCampus.code}` : 'Add New Campus'}
        onSubmit={handleSave}
        loading={saving}
        submitLabel={editingCampus ? 'Save Changes' : 'Create Campus'}
        maxWidth="md"
      >
        <Grid container spacing={2} sx={{ mt: 0.5 }}>
          <Grid size={{ xs: 12, sm: 8 }}>
            <TextField
              label="Campus Name"
              fullWidth
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Boys Wing Campus — Mandi Bahauddin"
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField
              label="Campus Code"
              fullWidth
              required
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              placeholder="e.g. MBD-BOYS"
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField
              select
              label="Campus Type"
              fullWidth
              value={form.campusType}
              onChange={(e) => setForm({ ...form, campusType: e.target.value })}
            >
              <MenuItem value="COMBINED">Combined (School + College)</MenuItem>
              <MenuItem value="SCHOOL">School Wing</MenuItem>
              <MenuItem value="COLLEGE">College / Intermediate</MenuItem>
              <MenuItem value="HEAD_OFFICE">Head Office Wing</MenuItem>
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField
              label="Student Capacity"
              type="number"
              fullWidth
              value={form.capacity}
              onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField
              select
              label="Status"
              fullWidth
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <MenuItem value="ACTIVE">Active</MenuItem>
              <MenuItem value="INACTIVE">Inactive</MenuItem>
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              label="Principal / Campus Head"
              fullWidth
              value={form.principalName}
              onChange={(e) => setForm({ ...form, principalName: e.target.value })}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              label="Established Date"
              type="date"
              fullWidth
              slotProps={{ inputLabel: { shrink: true } }}
              value={form.establishedDate}
              onChange={(e) => setForm({ ...form, establishedDate: e.target.value })}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              label="Campus Email"
              type="email"
              fullWidth
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              label="Campus Phone"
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
          <Grid size={{ xs: 12, sm: 8 }}>
            <TextField
              label="Campus Address"
              fullWidth
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </Grid>
          <Grid size={{ xs: 12 }}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={form.isHeadOffice}
                  onChange={(e) => setForm({ ...form, isHeadOffice: e.target.checked })}
                />
              }
              label="Mark as primary Head Office campus"
            />
          </Grid>
        </Grid>
      </FormDialog>

      {/* Delete Confirmation Dialog */}
      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Archive Campus"
        message={`Are you sure you want to archive "${deleteTarget?.name}" (${deleteTarget?.code})? Campuses with active students or faculty cannot be archived until reassigned.`}
        confirmLabel="Archive Campus"
        confirmColor="error"
        loading={deleting}
      />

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
