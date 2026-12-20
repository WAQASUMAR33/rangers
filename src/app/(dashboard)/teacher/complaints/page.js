'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Box, Button, IconButton, Tooltip, Stack, TextField, MenuItem, Alert, Snackbar } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import dayjs from 'dayjs';
import PageHeader from '@/components/common/PageHeader';
import DataTable from '@/components/tables/DataTable';
import StatusChip from '@/components/common/StatusChip';
import { FormDialog, ConfirmationDialog } from '@/components/dialogs/FormDialog';

export default function TeacherComplaintsPage() {
  const [complaints, setComplaints] = useState([]);
  const [categories, setCategories] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  const [form, setForm] = useState({
    studentId: '',
    categoryId: '',
    date: dayjs().format('YYYY-MM-DD'),
    description: '',
    status: 'OPEN',
    isPublished: true,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    const [cRes, sRes] = await Promise.all([
      fetch('/api/complaints', { credentials: 'include' }),
      fetch('/api/students?limit=200', { credentials: 'include' }),
    ]);
    const [cJson, sJson] = await Promise.all([cRes.json(), sRes.json()]);
    setComplaints(cJson.data?.complaints || []);
    setCategories(cJson.data?.categories || []);
    setStudents(sJson.data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({ studentId: '', categoryId: '', date: dayjs().format('YYYY-MM-DD'), description: '', status: 'OPEN', isPublished: true });
    setOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      studentId: row.studentId,
      categoryId: row.categoryId,
      date: dayjs(row.date).format('YYYY-MM-DD'),
      description: row.description,
      status: row.status,
      isPublished: row.isPublished,
    });
    setOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      let res;
      if (editing) {
        res = await fetch(`/api/complaints/${editing.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            categoryId: Number(form.categoryId),
            description: form.description,
            status: form.status,
          }),
        });
      } else {
        const st = students.find((s) => s.id === Number(form.studentId));
        if (!st) throw new Error('Select a student');
        res = await fetch('/api/complaints', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            studentId: st.id,
            classId: st.classId,
            categoryId: Number(form.categoryId),
            date: form.date,
            description: form.description,
            isPublished: form.isPublished,
          }),
        });
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setOpen(false);
      setToast({ open: true, message: editing ? 'Complaint updated' : 'Complaint recorded and parent notified', severity: 'success' });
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
      const res = await fetch(`/api/complaints/${deleteTarget.id}`, { method: 'DELETE', credentials: 'include' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setDeleteTarget(null);
      setToast({ open: true, message: 'Complaint deleted', severity: 'success' });
      loadData();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { field: 'date', headerName: 'Date', width: 115, valueFormatter: (v) => dayjs(v).format('DD MMM YYYY') },
    { field: 'student', headerName: 'Student', width: 165, valueGetter: (_, r) => r.student?.fullName || '' },
    { field: 'category', headerName: 'Category', width: 170, valueGetter: (_, r) => r.category?.name || '' },
    { field: 'description', headerName: 'Description', flex: 1, minWidth: 200 },
    { field: 'status', headerName: 'Status', width: 110, renderCell: (p) => <StatusChip status={p.value} /> },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 105,
      sortable: false,
      renderCell: (p) => (
        <Stack direction="row" spacing={0.25}>
          <Tooltip title="Edit / Resolve">
            <IconButton size="small" color="primary" onClick={() => openEdit(p.row)}>
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete Complaint">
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
        title="Student Complaints & Behavioral Remarks"
        subtitle="Record, update, resolve, or delete behavioral and academic remarks"
        breadcrumbs={[{ label: 'Teacher', href: '/teacher/dashboard' }, { label: 'Complaints' }]}
        action={
          <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}>
            Record Complaint
          </Button>
        }
      />

      <DataTable rows={complaints} columns={columns} loading={loading} />

      <FormDialog
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Update Student Complaint' : 'Record Student Complaint'}
        onSubmit={handleSave}
        submitLabel={editing ? 'Update Complaint' : 'Record Complaint'}
        loading={saving}
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          {!editing && (
            <TextField select label="Student" value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })} required fullWidth>
              {students.map((s) => (
                <MenuItem key={s.id} value={s.id}>
                  {s.fullName} ({s.admissionNumber} · {s.class?.name}-{s.section?.name})
                </MenuItem>
              ))}
            </TextField>
          )}
          <TextField select label="Complaint Category" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} required fullWidth>
            {categories.map((cat) => <MenuItem key={cat.id} value={cat.id}>{cat.name}</MenuItem>)}
          </TextField>
          {!editing && (
            <TextField label="Date" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} InputLabelProps={{ shrink: true }} required fullWidth />
          )}
          <TextField label="Description" multiline rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required fullWidth />
          {editing && (
            <TextField select label="Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} fullWidth>
              <MenuItem value="OPEN">Open</MenuItem>
              <MenuItem value="ACKNOWLEDGED">Acknowledged</MenuItem>
              <MenuItem value="RESOLVED">Resolved</MenuItem>
            </TextField>
          )}
        </Stack>
      </FormDialog>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Complaint"
        message="Are you sure you want to delete this complaint record?"
        confirmLabel="Delete"
        loading={saving}
      />

      <Snackbar open={toast.open} autoHideDuration={4000} onClose={() => setToast({ ...toast, open: false })}>
        <Alert severity={toast.severity}>{toast.message}</Alert>
      </Snackbar>
    </Box>
  );
}
