'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Box, Button, IconButton, Tooltip, Stack, TextField, MenuItem, Alert, Snackbar, Chip } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import dayjs from 'dayjs';
import PageHeader from '@/components/common/PageHeader';
import DataTable from '@/components/tables/DataTable';
import { FormDialog, ConfirmationDialog } from '@/components/dialogs/FormDialog';

export default function AdminCircularsPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });
  const [form, setForm] = useState({ title: '', category: 'GENERAL', targetScope: 'ALL', content: '' });

  const loadData = useCallback(async () => {
    setLoading(true);
    const res = await fetch('/api/circulars', { credentials: 'include' });
    const json = await res.json();
    if (res.ok) setRows(json.data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({ title: '', category: 'GENERAL', targetScope: 'ALL', content: '' });
    setOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({ title: row.title, category: row.category, targetScope: row.targetScope, content: row.content });
    setOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const url = editing ? `/api/circulars/${editing.id}` : '/api/circulars';
      const method = editing ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ ...form, isPublished: true }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setOpen(false);
      setToast({ open: true, message: editing ? 'Circular updated' : 'Circular published & parents notified', severity: 'success' });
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
      const res = await fetch(`/api/circulars/${deleteTarget.id}`, { method: 'DELETE', credentials: 'include' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setDeleteTarget(null);
      setToast({ open: true, message: 'Circular deleted', severity: 'success' });
      loadData();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { field: 'publishedAt', headerName: 'Date', width: 125, valueFormatter: (v) => dayjs(v).format('DD MMM YYYY') },
    { field: 'title', headerName: 'Title', flex: 1, minWidth: 190 },
    { field: 'category', headerName: 'Category', width: 125, renderCell: (p) => <Chip label={p.value} size="small" variant="outlined" /> },
    { field: 'targetScope', headerName: 'Audience', width: 110 },
    { field: 'content', headerName: 'Message', flex: 1.4, minWidth: 240 },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 110,
      sortable: false,
      renderCell: (p) => (
        <Stack direction="row" spacing={0.5}>
          <Tooltip title="Edit Circular">
            <IconButton size="small" color="primary" onClick={() => openEdit(p.row)}>
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete Circular">
            <IconButton size="small" color="error" onClick={() => setDeleteTarget(p.row)}>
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
        title="School Circulars & Announcements"
        subtitle="Publish, edit, and manage official notices, holiday announcements, and exam schedules"
        breadcrumbs={[{ label: 'Admin', href: '/admin/dashboard' }, { label: 'Circulars' }]}
        action={
          <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}>
            Publish Circular
          </Button>
        }
      />

      <DataTable rows={rows} columns={columns} loading={loading} />

      <FormDialog
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Edit School Circular' : 'Publish School Circular'}
        onSubmit={handleSave}
        submitLabel={editing ? 'Update Circular' : 'Publish & Notify'}
        loading={saving}
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField label="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required fullWidth />
          <TextField select label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} fullWidth>
            <MenuItem value="GENERAL">General Announcement</MenuItem>
            <MenuItem value="HOLIDAY">Holiday Notice</MenuItem>
            <MenuItem value="EXAM">Examination Notice</MenuItem>
            <MenuItem value="EVENT">School Event</MenuItem>
            <MenuItem value="IMPORTANT">Important Instruction</MenuItem>
          </TextField>
          <TextField label="Announcement Content" multiline rows={4} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} required fullWidth />
        </Stack>
      </FormDialog>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Circular"
        message={`Delete circular "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
        loading={saving}
      />

      <Snackbar open={toast.open} autoHideDuration={4000} onClose={() => setToast({ ...toast, open: false })}>
        <Alert severity={toast.severity}>{toast.message}</Alert>
      </Snackbar>
    </Box>
  );
}
