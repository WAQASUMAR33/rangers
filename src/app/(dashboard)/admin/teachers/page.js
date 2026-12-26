'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Box,
  Button,
  IconButton,
  Tooltip,
  Stack,
  TextField,
  Autocomplete,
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

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
];

export default function TeachersPage() {
  const [teachers, setTeachers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [staffCategories, setStaffCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [designationFilter, setDesignationFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState(null);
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

  // Load metadata once
  useEffect(() => {
    Promise.all([
      fetch('/api/classes', { credentials: 'include' }).then((r) => r.json()),
      fetch('/api/staff-categories?status=ACTIVE', { credentials: 'include' }).then((r) => r.json()),
    ]).then(([cJson, scJson]) => {
      setClasses(cJson.data || []);
      setStaffCategories(scJson.data || []);
    });
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (selectedCategory?.id) params.set('staffCategoryId', String(selectedCategory.id));
      if (designationFilter.trim()) params.set('designation', designationFilter.trim());
      if (statusFilter?.value) params.set('status', statusFilter.value);

      const tRes = await fetch(`/api/teachers?${params.toString()}`, { credentials: 'include' });
      const tJson = await tRes.json();
      setTeachers(tJson.data || []);
    } finally {
      setLoading(false);
    }
  }, [search, selectedCategory, designationFilter, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const clearFilters = () => {
    setSearch('');
    setSelectedCategory(null);
    setDesignationFilter('');
    setStatusFilter(null);
  };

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
      setToast({ open: true, message: editing ? 'Staff profile updated' : 'Staff account created', severity: 'success' });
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
      setToast({ open: true, message: 'Staff member archived', severity: 'success' });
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
      setToast({ open: true, message: 'Class & subject assigned to staff member', severity: 'success' });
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
    { field: 'fullName', headerName: 'Full Name', flex: 1, minWidth: 165 },
    {
      field: 'staffCategory',
      headerName: 'Staff Category / Designation',
      width: 175,
      valueGetter: (_, row) => row.staffCategory?.name || 'Unassigned',
      renderCell: (params) =>
        params.row.staffCategory ? (
          <Chip label={params.row.staffCategory.name} size="small" color="primary" variant="outlined" />
        ) : (
          <Chip label="Unassigned" size="small" variant="outlined" />
        ),
    },
    { field: 'email', headerName: 'Email', flex: 1, minWidth: 195 },
    { field: 'mobile', headerName: 'Mobile', width: 130 },
    { field: 'qualification', headerName: 'Qualification', flex: 0.9, minWidth: 145 },
    {
      field: 'assignments',
      headerName: 'Assigned Classes',
      flex: 1.1,
      minWidth: 190,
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
      width: 135,
      sortable: false,
      renderCell: (params) => (
        <Stack direction="row" spacing={0.25}>
          <Tooltip title="Assign Class / Subject">
            <IconButton size="small" color="secondary" onClick={() => setAssignTarget(params.row)}>
              <AssignmentIndIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Edit Staff">
            <IconButton size="small" color="primary" onClick={() => openEdit(params.row)}>
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Archive Staff">
            <IconButton size="small" color="error" onClick={() => setDeleteTarget(params.row)}>
              <DeleteOutlineIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>
      ),
    },
  ];

  const hasActiveFilters = Boolean(search || selectedCategory || designationFilter || statusFilter);

  return (
    <Box>
      <PageHeader
        title="Teachers & Staff Management"
        subtitle="Create, edit, filter, and archive teaching & administrative staff profiles"
        breadcrumbs={[{ label: 'Admin', href: '/admin/dashboard' }, { label: 'Teachers & Staff' }]}
        action={
          <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}>
            Add Staff
          </Button>
        }
      />

      <DataTable
        rows={teachers}
        columns={columns}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search staff by name, email, code, mobile..."
        filterSlot={
          <>
            <Autocomplete
              size="small"
              options={staffCategories}
              value={selectedCategory}
              onChange={(_, val) => setSelectedCategory(val)}
              getOptionLabel={(opt) => `${opt.name} (${opt.code})`}
              isOptionEqualToValue={(opt, val) => opt.id === val.id}
              sx={{ minWidth: 220 }}
              renderInput={(params) => <TextField {...params} label="Staff Category" placeholder="Type to filter..." />}
            />

            <TextField
              size="small"
              label="Designation / Qualification"
              placeholder="e.g. Teacher, Clerk, MSc..."
              value={designationFilter}
              onChange={(e) => setDesignationFilter(e.target.value)}
              sx={{ minWidth: 210 }}
            />

            <Autocomplete
              size="small"
              options={STATUS_OPTIONS}
              value={statusFilter}
              onChange={(_, val) => setStatusFilter(val)}
              getOptionLabel={(opt) => opt.label}
              isOptionEqualToValue={(opt, val) => opt.value === val.value}
              sx={{ minWidth: 140 }}
              renderInput={(params) => <TextField {...params} label="Status" />}
            />

            {hasActiveFilters && (
              <Button size="small" color="inherit" onClick={clearFilters}>
                Clear
              </Button>
            )}
          </>
        }
      />

      {/* Create / Edit Staff Modal */}
      <FormDialog
        open={openModal}
        onClose={() => setOpenModal(false)}
        title={editing ? 'Edit Staff / Teacher Profile' : 'Register New Staff / Teacher'}
        onSubmit={handleSave}
        submitLabel={editing ? 'Update Profile' : 'Create Profile'}
        loading={saving}
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Autocomplete
            options={staffCategories}
            value={staffCategories.find((cat) => String(cat.id) === String(form.staffCategoryId)) || null}
            onChange={(_, val) => setForm({ ...form, staffCategoryId: val ? String(val.id) : '' })}
            getOptionLabel={(opt) => `${opt.name} (${opt.code})`}
            isOptionEqualToValue={(opt, val) => opt.id === val.id}
            renderInput={(params) => (
              <TextField {...params} label="Staff Category" placeholder="Type to search category..." fullWidth />
            )}
          />
          <TextField label="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required fullWidth />
          {!editing && (
            <TextField label="Email Address" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required fullWidth />
          )}
          <TextField label="Mobile Number" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} required fullWidth />
          <TextField label="CNIC" value={form.cnic} onChange={(e) => setForm({ ...form, cnic: e.target.value })} fullWidth />
          <TextField label="Qualification" value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} fullWidth />
          <TextField label="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} fullWidth />
          {!editing ? (
            <TextField
              label="Initial Login Password"
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              helperText="Minimum 8 characters"
              required
              fullWidth
            />
          ) : (
            <Autocomplete
              options={STATUS_OPTIONS}
              value={STATUS_OPTIONS.find((s) => s.value === form.status) || STATUS_OPTIONS[0]}
              onChange={(_, val) => setForm({ ...form, status: val ? val.value : 'ACTIVE' })}
              getOptionLabel={(opt) => opt.label}
              isOptionEqualToValue={(opt, val) => opt.value === val.value}
              disableClearable
              renderInput={(params) => <TextField {...params} label="Status" fullWidth />}
            />
          )}
        </Stack>
      </FormDialog>

      {/* Assign Class / Subject Modal */}
      <FormDialog
        open={Boolean(assignTarget)}
        onClose={() => setAssignTarget(null)}
        title={`Assign Class / Subject — ${assignTarget?.fullName || ''}`}
        onSubmit={handleAssign}
        submitLabel="Assign"
        loading={saving}
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Autocomplete
            options={classes}
            value={classes.find((c) => String(c.id) === String(assignForm.classId)) || null}
            onChange={(_, val) => setAssignForm({ ...assignForm, classId: val ? val.id : '', sectionId: '', subjectId: '' })}
            getOptionLabel={(opt) => `${opt.name} (${opt.code})`}
            isOptionEqualToValue={(opt, val) => opt.id === val.id}
            renderInput={(params) => <TextField {...params} label="Class" required fullWidth />}
          />
          <Autocomplete
            options={selectedClass?.sections || []}
            value={(selectedClass?.sections || []).find((s) => String(s.id) === String(assignForm.sectionId)) || null}
            onChange={(_, val) => setAssignForm({ ...assignForm, sectionId: val ? val.id : '' })}
            getOptionLabel={(opt) => `Section ${opt.name}`}
            isOptionEqualToValue={(opt, val) => opt.id === val.id}
            disabled={!selectedClass}
            renderInput={(params) => <TextField {...params} label="Section" required fullWidth />}
          />
          <Autocomplete
            options={selectedClass?.subjects || []}
            value={(selectedClass?.subjects || []).find((sub) => String(sub.id) === String(assignForm.subjectId)) || null}
            onChange={(_, val) => setAssignForm({ ...assignForm, subjectId: val ? val.id : '' })}
            getOptionLabel={(opt) => opt.name}
            isOptionEqualToValue={(opt, val) => opt.id === val.id}
            disabled={!selectedClass}
            renderInput={(params) => <TextField {...params} label="Subject (Optional)" fullWidth />}
          />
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
        title="Archive Staff Member"
        message={`Archive "${deleteTarget?.fullName}" and deactivate their portal account? Historical records remain preserved.`}
        confirmLabel="Archive"
        loading={saving}
      />

      <Snackbar open={toast.open} autoHideDuration={4000} onClose={() => setToast({ ...toast, open: false })}>
        <Alert severity={toast.severity}>{toast.message}</Alert>
      </Snackbar>
    </Box>
  );
}
