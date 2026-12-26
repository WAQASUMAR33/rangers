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
  Chip,
  Alert,
  Snackbar,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import PageHeader from '@/components/common/PageHeader';
import DataTable from '@/components/tables/DataTable';
import StatusChip from '@/components/common/StatusChip';
import { FormDialog, ConfirmationDialog } from '@/components/dialogs/FormDialog';

function toCategoryCode(name) {
  return name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 30);
}

export default function StaffCategoriesPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [codeTouched, setCodeTouched] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });
  const [form, setForm] = useState({ name: '', code: '', description: '', status: 'ACTIVE' });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = search ? `?search=${encodeURIComponent(search)}` : '';
      const res = await fetch(`/api/staff-categories${qs}`, { credentials: 'include' });
      const json = await res.json();
      if (res.ok) setRows(json.data || []);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setCodeTouched(false);
    setForm({ name: '', code: '', description: '', status: 'ACTIVE' });
    setOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setCodeTouched(true);
    setForm({
      name: row.name,
      code: row.code,
      description: row.description || '',
      status: row.status,
    });
    setOpen(true);
  };

  const handleNameChange = (value) => {
    setForm((prev) => ({
      ...prev,
      name: value,
      code: !editing && !codeTouched ? toCategoryCode(value) : prev.code,
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const url = editing ? `/api/staff-categories/${editing.id}` : '/api/staff-categories';
      const method = editing ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Operation failed');
      setOpen(false);
      setToast({
        open: true,
        message: editing ? 'Staff category updated' : 'Staff category created',
        severity: 'success',
      });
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
      const res = await fetch(`/api/staff-categories/${deleteTarget.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to delete');
      setDeleteTarget(null);
      setToast({ open: true, message: 'Staff category deleted', severity: 'success' });
      loadData();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      field: 'code',
      headerName: 'Code',
      width: 150,
      renderCell: (params) => <Chip label={params.value} size="small" variant="outlined" color="primary" />,
    },
    { field: 'name', headerName: 'Staff Category', flex: 1, minWidth: 190 },
    { field: 'description', headerName: 'Description', flex: 1.4, minWidth: 230 },
    {
      field: 'staffCount',
      headerName: 'Staff Members',
      width: 125,
      valueGetter: (_, row) => row._count?.staff || 0,
    },
    { field: 'status', headerName: 'Status', width: 110, renderCell: (params) => <StatusChip status={params.value} /> },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 110,
      sortable: false,
      renderCell: (params) => (
        <Stack direction="row" spacing={0.5}>
          <Tooltip title="Edit Staff Category">
            <IconButton size="small" color="primary" onClick={() => openEdit(params.row)}>
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete Staff Category">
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
        title="Staff Categories"
        subtitle="Manage staff categories such as Teacher, Staff Head, Accountant, Clerk, Principal, and Office Staff"
        breadcrumbs={[{ label: 'Admin', href: '/admin/dashboard' }, { label: 'Staff Categories' }]}
        action={
          <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}>
            Add Staff Category
          </Button>
        }
      />

      <DataTable
        rows={rows}
        columns={columns}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search staff category by name or code..."
      />

      <FormDialog
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Edit Staff Category' : 'Create Staff Category'}
        onSubmit={handleSave}
        submitLabel={editing ? 'Update Category' : 'Create Category'}
        loading={saving}
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            label="Category Name"
            placeholder="e.g. Teacher, Staff Head, Accountant, Clerk"
            value={form.name}
            onChange={(e) => handleNameChange(e.target.value)}
            required
            fullWidth
          />
          <TextField
            label="Category Code"
            placeholder="e.g. TEACHER, STAFF_HEAD, ACCOUNTANT, CLERK"
            value={form.code}
            onChange={(e) => {
              setCodeTouched(true);
              setForm({ ...form, code: e.target.value.toUpperCase() });
            }}
            helperText="Unique uppercase identifier (letters, numbers, underscores, hyphens)"
            required
            fullWidth
          />
          <TextField
            label="Description"
            placeholder="Role summary or responsibilities for this staff category"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            multiline
            rows={2}
            fullWidth
          />
          {editing && (
            <TextField
              select
              label="Status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              fullWidth
            >
              <MenuItem value="ACTIVE">Active</MenuItem>
              <MenuItem value="INACTIVE">Inactive</MenuItem>
            </TextField>
          )}
        </Stack>
      </FormDialog>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Staff Category"
        message={`Delete staff category "${deleteTarget?.name}"? Categories assigned to active staff cannot be deleted.`}
        confirmLabel="Delete"
        loading={saving}
      />

      <Snackbar open={toast.open} autoHideDuration={4000} onClose={() => setToast({ ...toast, open: false })}>
        <Alert severity={toast.severity}>{toast.message}</Alert>
      </Snackbar>
    </Box>
  );
}
