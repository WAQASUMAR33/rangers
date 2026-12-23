'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Box, Button, IconButton, Tooltip, Stack, TextField, MenuItem, Alert, Snackbar, Chip } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import dayjs from 'dayjs';
import PageHeader from '@/components/common/PageHeader';
import DataTable from '@/components/tables/DataTable';
import StatusChip from '@/components/common/StatusChip';
import { FormDialog, ConfirmationDialog } from '@/components/dialogs/FormDialog';

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [campuses, setCampuses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', roleId: '', campusId: '', password: '', isActive: true });

  const loadData = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`/api/users?search=${encodeURIComponent(search)}`, { credentials: 'include' });
    const json = await res.json();
    if (res.ok) {
      setUsers(json.data?.users || []);
      setRoles(json.data?.roles || []);
      setCampuses(json.data?.campuses || []);
    }
    setLoading(false);
  }, [search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({ fullName: '', email: '', phone: '', roleId: '', campusId: '', password: '', isActive: true });
    setOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      fullName: row.fullName,
      email: row.email,
      phone: row.phone || '',
      roleId: row.role?.id || '',
      campusId: row.campusId || '',
      password: '',
      isActive: Boolean(row.isActive),
    });
    setOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const url = editing ? `/api/users/${editing.id}` : '/api/users';
      const method = editing ? 'PUT' : 'POST';
      const payload = editing
        ? {
            fullName: form.fullName,
            phone: form.phone,
            roleId: form.roleId,
            campusId: form.campusId || null,
            isActive: form.isActive,
            ...(form.password ? { newPassword: form.password } : {}),
          }
        : { ...form, campusId: form.campusId || null };
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setOpen(false);
      setToast({ open: true, message: editing ? 'User updated' : 'User created', severity: 'success' });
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
      const res = await fetch(`/api/users/${deleteTarget.id}`, { method: 'DELETE', credentials: 'include' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setDeleteTarget(null);
      setToast({ open: true, message: 'User deleted', severity: 'success' });
      loadData();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { field: 'fullName', headerName: 'Full Name', flex: 1, minWidth: 160 },
    { field: 'email', headerName: 'Email', flex: 1.2, minWidth: 200 },
    {
      field: 'role',
      headerName: 'Role',
      width: 185,
      renderCell: (params) => <Chip label={params.row.role?.displayName || ''} size="small" color="primary" variant="outlined" />,
    },
    {
      field: 'campus',
      headerName: 'Campus Scope',
      width: 170,
      renderCell: (params) =>
        params.row.campus ? (
          <Chip label={`${params.row.campus.code} · ${params.row.campus.name}`} size="small" color="secondary" variant="outlined" />
        ) : (
          <Chip label="Head Office (All)" size="small" variant="filled" color="default" />
        ),
    },
    { field: 'isActive', headerName: 'Status', width: 105, renderCell: (params) => <StatusChip status={params.value ? 'ACTIVE' : 'INACTIVE'} /> },
    { field: 'lastLoginAt', headerName: 'Last Login', width: 150, valueFormatter: (val) => (val ? dayjs(val).format('DD MMM YYYY HH:mm') : 'Never') },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 110,
      sortable: false,
      renderCell: (params) => (
        <Stack direction="row" spacing={0.5}>
          <Tooltip title="Edit User / Reset Password">
            <IconButton size="small" color="primary" onClick={() => openEdit(params.row)}>
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete User">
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
        title="User Management & Access Control"
        subtitle="Create, edit, reset passwords, deactivate, or delete portal user accounts"
        breadcrumbs={[{ label: 'Admin', href: '/admin/dashboard' }, { label: 'Users' }]}
        action={
          <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}>
            Create User
          </Button>
        }
      />

      <DataTable rows={users} columns={columns} loading={loading} searchValue={search} onSearchChange={setSearch} searchPlaceholder="Search by name, email, phone..." />

      <FormDialog
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? `Edit User — ${editing.email}` : 'Create User Account'}
        onSubmit={handleSave}
        submitLabel={editing ? 'Update User' : 'Create User'}
        loading={saving}
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField label="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required fullWidth />
          {!editing && (
            <TextField label="Email Address" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required fullWidth />
          )}
          <TextField label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} fullWidth />
          <TextField select label="Role" value={form.roleId} onChange={(e) => setForm({ ...form, roleId: e.target.value })} required fullWidth>
            {roles.map((r) => <MenuItem key={r.id} value={r.id}>{r.displayName}</MenuItem>)}
          </TextField>
          <TextField
            select
            label="Assigned Campus"
            value={form.campusId}
            onChange={(e) => setForm({ ...form, campusId: e.target.value })}
            fullWidth
            helperText="Leave as Head Office (All Campuses) for Head Office roles"
          >
            <MenuItem value="">Head Office (All Campuses)</MenuItem>
            {campuses.map((c) => (
              <MenuItem key={c.id} value={c.id}>
                {c.code} — {c.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label={editing ? 'Reset Password (Leave blank to keep current)' : 'Password'}
            type="password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            required={!editing}
            fullWidth
            helperText="Minimum 8 characters"
          />
          {editing && (
            <TextField select label="Account Status" value={form.isActive ? 'ACTIVE' : 'INACTIVE'} onChange={(e) => setForm({ ...form, isActive: e.target.value === 'ACTIVE' })} fullWidth>
              <MenuItem value="ACTIVE">Active</MenuItem>
              <MenuItem value="INACTIVE">Deactivated</MenuItem>
            </TextField>
          )}
        </Stack>
      </FormDialog>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete User Account"
        message={`Deactivate and remove user "${deleteTarget?.fullName}" (${deleteTarget?.email})?`}
        confirmLabel="Delete User"
        loading={saving}
      />

      <Snackbar open={toast.open} autoHideDuration={4000} onClose={() => setToast({ ...toast, open: false })}>
        <Alert severity={toast.severity}>{toast.message}</Alert>
      </Snackbar>
    </Box>
  );
}
