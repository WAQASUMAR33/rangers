'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Box, Button, IconButton, Tooltip, Stack, TextField, MenuItem, Alert, Snackbar } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import PageHeader from '@/components/common/PageHeader';
import DataTable from '@/components/tables/DataTable';
import StatusChip from '@/components/common/StatusChip';
import { FormDialog, ConfirmationDialog } from '@/components/dialogs/FormDialog';

export default function CategoriesPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });
  const [form, setForm] = useState({ name: '', description: '', discountType: 'PERCENTAGE', discountValue: 0, status: 'ACTIVE' });

  const loadData = useCallback(async () => {
    setLoading(true);
    const res = await fetch('/api/categories', { credentials: 'include' });
    const json = await res.json();
    if (res.ok) setRows(json.data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', description: '', discountType: 'PERCENTAGE', discountValue: 0, status: 'ACTIVE' });
    setOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      name: row.name,
      description: row.description || '',
      discountType: row.discountType,
      discountValue: Number(row.discountValue),
      status: row.status,
    });
    setOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const url = editing ? `/api/categories/${editing.id}` : '/api/categories';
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
      setToast({ open: true, message: editing ? 'Category updated' : 'Category created', severity: 'success' });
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
      const res = await fetch(`/api/categories/${deleteTarget.id}`, { method: 'DELETE', credentials: 'include' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setDeleteTarget(null);
      setToast({ open: true, message: 'Category deleted', severity: 'success' });
      loadData();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { field: 'name', headerName: 'Category Name', flex: 1, minWidth: 200 },
    { field: 'description', headerName: 'Description', flex: 1.2, minWidth: 220 },
    { field: 'discountType', headerName: 'Discount Type', width: 130 },
    {
      field: 'discountValue',
      headerName: 'Discount Value',
      width: 135,
      valueFormatter: (val, row) => (row.discountType === 'PERCENTAGE' ? `${Number(val)}%` : `PKR ${Number(val)}`),
    },
    { field: 'students', headerName: 'Students', width: 95, valueGetter: (_, row) => row._count?.students || 0 },
    { field: 'status', headerName: 'Status', width: 110, renderCell: (params) => <StatusChip status={params.value} /> },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 110,
      sortable: false,
      renderCell: (params) => (
        <Stack direction="row" spacing={0.5}>
          <Tooltip title="Edit Category">
            <IconButton size="small" color="primary" onClick={() => openEdit(params.row)}>
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete Category">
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
        title="Student Categories & Discounts"
        subtitle="Create, edit, and manage fee concession quotas applied automatically on fee vouchers"
        breadcrumbs={[{ label: 'Admin', href: '/admin/dashboard' }, { label: 'Categories' }]}
        action={
          <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}>
            Add Category
          </Button>
        }
      />

      <DataTable rows={rows} columns={columns} loading={loading} />

      <FormDialog
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Edit Student Category' : 'Create Student Category'}
        onSubmit={handleSave}
        submitLabel={editing ? 'Update Category' : 'Create Category'}
        loading={saving}
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField label="Category Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required fullWidth />
          <TextField label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} multiline rows={2} fullWidth />
          <TextField select label="Discount Type" value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })} fullWidth>
            <MenuItem value="PERCENTAGE">Percentage (%)</MenuItem>
            <MenuItem value="FIXED">Fixed Amount (PKR)</MenuItem>
          </TextField>
          <TextField
            label={form.discountType === 'PERCENTAGE' ? 'Discount Percentage (0-100)' : 'Fixed Discount Amount (PKR)'}
            type="number"
            value={form.discountValue}
            onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
            required
            fullWidth
          />
          {editing && (
            <TextField select label="Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} fullWidth>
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
        title="Delete Student Category"
        message={`Delete category "${deleteTarget?.name}"? Categories referenced by students cannot be deleted.`}
        confirmLabel="Delete"
        loading={saving}
      />

      <Snackbar open={toast.open} autoHideDuration={4000} onClose={() => setToast({ ...toast, open: false })}>
        <Alert severity={toast.severity}>{toast.message}</Alert>
      </Snackbar>
    </Box>
  );
}
