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

export default function TeacherDiaryPage() {
  const [entries, setEntries] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  const [form, setForm] = useState({
    assignmentIndex: '',
    date: dayjs().format('YYYY-MM-DD'),
    classwork: '',
    homework: '',
    testSchedule: '',
    instructions: '',
    status: 'PUBLISHED',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    const [dRes, tRes] = await Promise.all([
      fetch('/api/diary', { credentials: 'include' }),
      fetch('/api/teacher/dashboard', { credentials: 'include' }),
    ]);
    const [dJson, tJson] = await Promise.all([dRes.json(), tRes.json()]);
    setEntries(dJson.data || []);
    setAssignments((tJson.data?.assignments || []).filter((a) => a.subjectId));
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({ assignmentIndex: '', date: dayjs().format('YYYY-MM-DD'), classwork: '', homework: '', testSchedule: '', instructions: '', status: 'PUBLISHED' });
    setOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      assignmentIndex: '',
      date: dayjs(row.date).format('YYYY-MM-DD'),
      classwork: row.classwork || '',
      homework: row.homework || '',
      testSchedule: row.testSchedule || '',
      instructions: row.instructions || '',
      status: row.status,
    });
    setOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      let res;
      if (editing) {
        res = await fetch(`/api/diary/${editing.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            date: form.date,
            classwork: form.classwork,
            homework: form.homework,
            testSchedule: form.testSchedule,
            instructions: form.instructions,
            status: form.status,
          }),
        });
      } else {
        const a = assignments[Number(form.assignmentIndex)];
        if (!a) throw new Error('Select a class and subject');
        res = await fetch('/api/diary', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            classId: a.classId,
            sectionId: a.sectionId,
            subjectId: a.subjectId,
            date: form.date,
            classwork: form.classwork,
            homework: form.homework,
            testSchedule: form.testSchedule,
            instructions: form.instructions,
            status: form.status,
          }),
        });
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setOpen(false);
      setToast({ open: true, message: editing ? 'Diary entry updated' : 'Daily diary published to parents', severity: 'success' });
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
      const res = await fetch(`/api/diary/${deleteTarget.id}`, { method: 'DELETE', credentials: 'include' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setDeleteTarget(null);
      setToast({ open: true, message: 'Diary entry deleted', severity: 'success' });
      loadData();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { field: 'date', headerName: 'Date', width: 115, valueFormatter: (v) => dayjs(v).format('DD MMM YYYY') },
    { field: 'classSec', headerName: 'Class', width: 120, valueGetter: (_, r) => `${r.class?.name}-${r.section?.name}` },
    { field: 'subject', headerName: 'Subject', width: 130, valueGetter: (_, r) => r.subject?.name || '' },
    { field: 'classwork', headerName: 'Classwork', flex: 1, minWidth: 160 },
    { field: 'homework', headerName: 'Homework', flex: 1, minWidth: 160 },
    { field: 'status', headerName: 'Status', width: 105, renderCell: (p) => <StatusChip status={p.value} /> },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 105,
      sortable: false,
      renderCell: (p) => (
        <Stack direction="row" spacing={0.25}>
          <Tooltip title="Edit Diary">
            <IconButton size="small" color="primary" onClick={() => openEdit(p.row)}>
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete Diary">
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
        title="Daily Class Diary & Homework"
        subtitle="Create, edit, publish, or delete daily classwork, homework assignments, and test schedules"
        breadcrumbs={[{ label: 'Teacher', href: '/teacher/dashboard' }, { label: 'Daily Diary' }]}
        action={
          <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}>
            New Diary Entry
          </Button>
        }
      />

      <DataTable rows={entries} columns={columns} loading={loading} />

      <FormDialog
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Edit Daily Diary' : 'Publish Daily Diary'}
        onSubmit={handleSave}
        submitLabel={editing ? 'Update Diary' : 'Save Diary'}
        loading={saving}
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          {!editing && (
            <TextField select label="Assigned Class & Subject" value={form.assignmentIndex} onChange={(e) => setForm({ ...form, assignmentIndex: e.target.value })} required fullWidth>
              {assignments.map((a, idx) => (
                <MenuItem key={a.id} value={idx}>
                  {a.class?.name} – Section {a.section?.name} ({a.subject?.name})
                </MenuItem>
              ))}
            </TextField>
          )}
          <TextField label="Date" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} InputLabelProps={{ shrink: true }} required fullWidth />
          <TextField label="Classwork" multiline rows={2} value={form.classwork} onChange={(e) => setForm({ ...form, classwork: e.target.value })} fullWidth />
          <TextField label="Homework" multiline rows={2} value={form.homework} onChange={(e) => setForm({ ...form, homework: e.target.value })} required fullWidth />
          <TextField label="Test Schedule (Optional)" value={form.testSchedule} onChange={(e) => setForm({ ...form, testSchedule: e.target.value })} fullWidth />
          <TextField label="Teacher Instructions" value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} fullWidth />
          <TextField select label="Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} fullWidth>
            <MenuItem value="PUBLISHED">Published (Visible to Parents)</MenuItem>
            <MenuItem value="DRAFT">Draft</MenuItem>
          </TextField>
        </Stack>
      </FormDialog>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Diary Entry"
        message="Are you sure you want to delete this daily diary entry?"
        confirmLabel="Delete"
        loading={saving}
      />

      <Snackbar open={toast.open} autoHideDuration={4000} onClose={() => setToast({ ...toast, open: false })}>
        <Alert severity={toast.severity}>{toast.message}</Alert>
      </Snackbar>
    </Box>
  );
}
