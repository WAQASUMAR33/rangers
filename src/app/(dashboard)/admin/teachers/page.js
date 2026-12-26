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
  FormControlLabel,
  Checkbox,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import AssignmentIndIcon from '@mui/icons-material/AssignmentInd';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import PageHeader from '@/components/common/PageHeader';
import DataTable from '@/components/tables/DataTable';
import StatusChip from '@/components/common/StatusChip';
import { FormDialog, ConfirmationDialog } from '@/components/dialogs/FormDialog';

export default function TeachersPage() {
  const [teachers, setTeachers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [staffCategories, setStaffCategories] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [openModal, setOpenModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [assignTarget, setAssignTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    mobile: '',
    staffCategoryId: '',
    cnic: '',
    qualification: '',
    address: '',
    password: '',
    status: 'ACTIVE',
  });
  const [assignForm, setAssignForm] = useState({ classId: '', sectionId: '', subjectId: '', isClassTeacher: false });

  const loadData = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (categoryFilter) params.set('staffCategoryId', categoryFilter);
    const [tRes, cRes, scRes] = await Promise.all([
      fetch(`/api/teachers?${params.toString()}`, { credentials: 'include' }),
      fetch('/api/classes', { credentials: 'include' }),
      fetch('/api/staff-categories?status=ACTIVE', { credentials: 'include' }),
    ]);
    const [tJson, cJson, scJson] = await Promise.all([tRes.json(), cRes.json(), scRes.json()]);
    setTeachers(tJson.data || []);
    setClasses(cJson.data || []);
    setStaffCategories(scJson.data || []);
    setLoading(false);
  }, [search, categoryFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    const defaultCat = staffCategories.find((c) => c.code === 'TEACHER') || staffCategories[0];
    setForm({
      fullName: '',
      email: '',
      mobile: '',
      staffCategoryId: defaultCat ? String(defaultCat.id) : '',
      cnic: '',
      qualification: '',
      address: '',
      password: '',
      status: 'ACTIVE',
    });
    setOpenModal(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      fullName: row.fullName,
      email: row.email,
      mobile: row.mobile,
      staffCategoryId: row.staffCategoryId ? String(row.staffCategoryId) : '',
      cnic: row.cnic || '',
      qualification: row.qualification || '',
      address: row.address || '',
      password: '',
      status: row.status,
    });
    setOpenModal(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const url = editing ? `/api/teachers/${editing.id}` : '/api/teachers';
      const method = editing ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setOpenModal(false);
      setToast({ open: true, message: editing ? 'Teacher updated' : 'Teacher account created', severity: 'success' });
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
      const res = await fetch(`/api/teachers/${deleteTarget.id}`, { method: 'DELETE', credentials: 'include' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setDeleteTarget(null);
      setToast({ open: true, message: 'Teacher archived', severity: 'success' });
      loadData();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleAssign = async () => {
    if (!assignTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/teachers/${assignTarget.id}/assignments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(assignForm),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setAssignTarget(null);
      setAssignForm({ classId: '', sectionId: '', subjectId: '', isClassTeacher: false });
      setToast({ open: true, message: 'Class & subject assigned to teacher', severity: 'success' });
      loadData();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const selectedClass = classes.find((c) => c.id === Number(assignForm.classId));

  const columns = [
    { field: 'teacherCode', headerName: 'Code', width: 110 },
    { field: 'fullName', headerName: 'Full Name', flex: 1, minWidth: 155 },
    {
      field: 'staffCategory',
      headerName: 'Staff Category',
      width: 145,
      renderCell: (params) =>
        params.row.staffCategory ? (
          <Chip label={params.row.staffCategory.name} size="small" color="primary" variant="outlined" />
        ) : (
          <Chip label="Unassigned" size="small" variant="outlined" />
        ),
    },
    { field: 'email', headerName: 'Email', flex: 1, minWidth: 185 },
    { field: 'mobile', headerName: 'Mobile', width: 135 },
    { field: 'qualification', headerName: 'Qualification', flex: 0.9, minWidth: 140 },
    {
      field: 'assignments',
      headerName: 'Assigned Classes',
      flex: 1.2,
      minWidth: 200,
      renderCell: (params) => (
        <Stack direction="row" spacing={0.5} flexWrap="wrap" sx={{ py: 0.5 }}>
          {(params.row.assignments || []).slice(0, 2).map((a) => (
            <Chip key={a.id} label={`${a.class?.name}-${a.section?.name}${a.subject ? ` (${a.subject.name})` : ''}`} size="small" variant="outlined" />
          ))}
        </Stack>
      ),
    },
    { field: 'status', headerName: 'Status', width: 105, renderCell: (params) => <StatusChip status={params.value} /> },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 145,
      sortable: false,
      renderCell: (params) => (
        <Stack direction="row" spacing={0.25}>
          <Tooltip title="Assign Class / Subject">
            <IconButton size="small" color="secondary" onClick={() => setAssignTarget(params.row)}>
              <AssignmentIndIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Edit Teacher">
            <IconButton size="small" color="primary" onClick={() => openEdit(params.row)}>
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Archive Teacher">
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
        title="Teacher Management"
        subtitle="Create, edit, archive faculty profiles, and manage class/subject assignments"
        breadcrumbs={[{ label: 'Admin', href: '/admin/dashboard' }, { label: 'Teachers' }]}
        action={
          <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}>
            Add Teacher
          </Button>
        }
      />

      <DataTable
        rows={teachers}
        columns={columns}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search staff by name, email, code..."
        filters={
          <TextField
            select
            size="small"
            label="Staff Category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            sx={{ minWidth: 190 }}
          >
            <MenuItem value="">All Categories</MenuItem>
            {staffCategories.map((cat) => (
              <MenuItem key={cat.id} value={String(cat.id)}>
                {cat.name}
              </MenuItem>
            ))}
          </TextField>
        }
      />

      <FormDialog
        open={openModal}
        onClose={() => setOpenModal(false)}
        title={editing ? 'Edit Staff / Teacher Profile' : 'Register New Staff / Teacher'}
        onSubmit={handleSave}
        submitLabel={editing ? 'Update Profile' : 'Create Profile'}
        loading={saving}
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            select
            label="Staff Category"
            value={form.staffCategoryId}
            onChange={(e) => setForm({ ...form, staffCategoryId: e.target.value })}
            fullWidth
          >
            <MenuItem value="">Select Staff Category</MenuItem>
            {staffCategories.map((cat) => (
              <MenuItem key={cat.id} value={String(cat.id)}>
                {cat.name} ({cat.code})
              </MenuItem>
            ))}
          </TextField>
          <TextField label="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required fullWidth />
          {!editing && (
            <TextField label="Email Address" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required fullWidth />
          )}
          <TextField label="Mobile Number" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} required fullWidth />
          <TextField label="CNIC" value={form.cnic} onChange={(e) => setForm({ ...form, cnic: e.target.value })} fullWidth />
          <TextField label="Qualification" value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} fullWidth />
          <TextField label="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} fullWidth />
          {!editing ? (
            <TextField label="Initial Login Password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} helperText="Minimum 8 characters" required fullWidth />
          ) : (
            <TextField select label="Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} fullWidth>
              <MenuItem value="ACTIVE">Active</MenuItem>
              <MenuItem value="INACTIVE">Inactive</MenuItem>
            </TextField>
          )}
        </Stack>
      </FormDialog>

      <FormDialog
        open={Boolean(assignTarget)}
        onClose={() => setAssignTarget(null)}
        title={`Assign Class / Subject — ${assignTarget?.fullName || ''}`}
        onSubmit={handleAssign}
        submitLabel="Assign"
        loading={saving}
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField select label="Class" value={assignForm.classId} onChange={(e) => setAssignForm({ ...assignForm, classId: e.target.value, sectionId: '', subjectId: '' })} required fullWidth>
            {classes.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
          </TextField>
          <TextField select label="Section" value={assignForm.sectionId} onChange={(e) => setAssignForm({ ...assignForm, sectionId: e.target.value })} required fullWidth disabled={!selectedClass}>
            {(selectedClass?.sections || []).map((s) => <MenuItem key={s.id} value={s.id}>Section {s.name}</MenuItem>)}
          </TextField>
          <TextField select label="Subject" value={assignForm.subjectId} onChange={(e) => setAssignForm({ ...assignForm, subjectId: e.target.value })} fullWidth disabled={!selectedClass}>
            <MenuItem value="">All / Class Teacher Only</MenuItem>
            {(selectedClass?.subjects || []).map((sub) => <MenuItem key={sub.id} value={sub.id}>{sub.name}</MenuItem>)}
          </TextField>
          <FormControlLabel
            control={<Checkbox checked={assignForm.isClassTeacher} onChange={(e) => setAssignForm({ ...assignForm, isClassTeacher: e.target.checked })} />}
            label="Designate as Class Teacher for this Section"
          />
        </Stack>
      </FormDialog>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Archive Teacher"
        message={`Archive teacher "${deleteTarget?.fullName}" and deactivate their portal account? Historical records remain preserved.`}
        confirmLabel="Archive"
        loading={saving}
      />

      <Snackbar open={toast.open} autoHideDuration={4000} onClose={() => setToast({ ...toast, open: false })}>
        <Alert severity={toast.severity}>{toast.message}</Alert>
      </Snackbar>
    </Box>
  );
}
