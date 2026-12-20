'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Box,
  Button,
  IconButton,
  Tooltip,
  Stack,
  TextField,
  MenuItem,
  FormControlLabel,
  Switch,
  Alert,
  Snackbar,
  Chip,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import dayjs from 'dayjs';
import PageHeader from '@/components/common/PageHeader';
import DataTable from '@/components/tables/DataTable';
import StatusChip from '@/components/common/StatusChip';
import { FormDialog, ConfirmationDialog } from '@/components/dialogs/FormDialog';

export default function AcademicYearsPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });
  const [form, setForm] = useState({
    name: '',
    startDate: dayjs().format('YYYY-MM-DD'),
    endDate: dayjs().add(1, 'year').format('YYYY-MM-DD'),
    isActive: false,
    status: 'UPCOMING',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    const res = await fetch('/api/academic-years', { credentials: 'include' });
    const json = await res.json();
    if (res.ok) setRows(json.data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', startDate: dayjs().format('YYYY-MM-DD'), endDate: dayjs().add(1, 'year').format('YYYY-MM-DD'), isActive: false, status: 'UPCOMING' });
    setOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      name: row.name,
      startDate: dayjs(row.startDate).format('YYYY-MM-DD'),
      endDate: dayjs(row.endDate).format('YYYY-MM-DD'),
      isActive: Boolean(row.isActive),
      status: row.status,
    });
    setOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const url = editing ? `/api/academic-years/${editing.id}` : '/api/academic-years';
      const method = editing ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setOpen(false);
      setToast({ open: true, message: editing ? 'Academic year updated' : 'Academic year created', severity: 'success' });
      loadData();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/academic-years/${deleteTarget.id}`, { method: 'DELETE', credentials: 'include' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setDeleteTarget(null);
      setToast({ open: true, message: 'Academic year deleted', severity: 'success' });
      loadData();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const setActive = async (id) => {
    const res = await fetch(`/api/academic-years/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ isActive: true, status: 'ACTIVE' }),
    });
    if (res.ok) {
      setToast({ open: true, message: 'Active academic year updated', severity: 'success' });
      loadData();
    }
  };

  const columns = [
    { field: 'name', headerName: 'Academic Year', flex: 1, minWidth: 160 },
    { field: 'startDate', headerName: 'Start Date', width: 135, valueFormatter: (val) => dayjs(val).format('DD MMM YYYY') },
    { field: 'endDate', headerName: 'End Date', width: 135, valueFormatter: (val) => dayjs(val).format('DD MMM YYYY') },
    {
      field: 'isActive',
      headerName: 'Active Session',
      width: 145,
      renderCell: (params) => (params.value ? <Chip label="Active Year" color="primary" size="small" icon={<CheckCircleIcon />} /> : '-'),
    },
    { field: 'status', headerName: 'Status', width: 115, renderCell: (params) => <StatusChip status={params.value} /> },
    { field: 'students', headerName: 'Students', width: 95, valueGetter: (_, row) => row._count?.students || 0 },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 210,
      sortable: false,
      renderCell: (params) => (
        <Stack direction="row" spacing={0.5} alignItems="center">
          {!params.row.isActive && (
            <Button size="small" variant="outlined" onClick={() => setActive(params.row.id)}>
              Set Active
            </Button>
          )}
          <Tooltip title="Edit Academic Year">
            <IconButton size="small" color="primary" onClick={() => openEdit(params.row)}>
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete Academic Year">
            <IconButton size="small" color="error" onClick={() => setDeleteTarget(params.row)}>
              <DeleteOutlineIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>
      ),
    },
  ];

  return (
    <Box>
      <PageHeader
        title="Academic Years"
        subtitle="Create, edit, activate, and manage school academic sessions"
        breadcrumbs={[{ label: 'Admin', href: '/admin/dashboard' }, { label: 'Academic Years' }]}
        action={
          <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}>
            Add Academic Year
          </Button>
        }
      />

      <DataTable rows={rows} columns={columns} loading={loading} />

      <FormDialog
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Edit Academic Year' : 'Create Academic Year'}
        onSubmit={handleSave}
        submitLabel={editing ? 'Update Year' : 'Create Year'}
        loading={saving}
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField label="Academic Year Name" placeholder="e.g. 2027-2028" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required fullWidth />
          <TextField label="Start Date" type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} InputLabelProps={{ shrink: true }} required fullWidth />
          <TextField label="End Date" type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} InputLabelProps={{ shrink: true }} required fullWidth />
          {editing && (
            <TextField select label="Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} fullWidth>
              <MenuItem value="ACTIVE">Active</MenuItem>
              <MenuItem value="UPCOMING">Upcoming</MenuItem>
              <MenuItem value="ARCHIVED">Archived</MenuItem>
            </TextField>
          )}
          <FormControlLabel
            control={<Switch checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />}
            label="Set as Active Academic Year"
          />
        </Stack>
      </FormDialog>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Academic Year"
        message={`Are you sure you want to delete academic year "${deleteTarget?.name}"?`}
        confirmLabel="Delete"
        loading={saving}
      />

      <Snackbar open={toast.open} autoHideDuration={4000} onClose={() => setToast({ ...toast, open: false })}>
        <Alert severity={toast.severity}>{toast.message}</Alert>
      </Snackbar>
    </Box>
  );
}
