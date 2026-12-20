'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  Box,
  Button,
  IconButton,
  Tooltip,
  Stack,
  TextField,
  MenuItem,
  Alert,
  Snackbar,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import VisibilityIcon from '@mui/icons-material/Visibility';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import PageHeader from '@/components/common/PageHeader';
import DataTable from '@/components/tables/DataTable';
import StatusChip from '@/components/common/StatusChip';
import { FormDialog, ConfirmationDialog } from '@/components/dialogs/FormDialog';

export default function StudentsPage() {
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [years, setYears] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [filterClassId, setFilterClassId] = useState('');
  const [filterCategoryId, setFilterCategoryId] = useState('');
  const [filterStudentType, setFilterStudentType] = useState('');

  const [openPromote, setOpenPromote] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [editForm, setEditForm] = useState({ fullName: '', fatherName: '', classId: '', sectionId: '', categoryId: '', admissionStatus: 'ACTIVE', address: '' });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  const [promoteForm, setPromoteForm] = useState({
    sourceClassId: '',
    targetAcademicYearId: '',
    targetClassId: '',
    targetSectionId: '',
  });

  const loadMeta = useCallback(async () => {
    const [cRes, catRes, yRes] = await Promise.all([
      fetch('/api/classes', { credentials: 'include' }),
      fetch('/api/categories', { credentials: 'include' }),
      fetch('/api/academic-years', { credentials: 'include' }),
    ]);
    const [cJson, catJson, yJson] = await Promise.all([cRes.json(), catRes.json(), yRes.json()]);
    setClasses(cJson.data || []);
    setCategories(catJson.data || []);
    setYears(yJson.data || []);
  }, []);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (search) qs.set('search', search);
    if (filterClassId) qs.set('classId', filterClassId);
    if (filterCategoryId) qs.set('categoryId', filterCategoryId);
    if (filterStudentType) qs.set('studentType', filterStudentType);
    const res = await fetch(`/api/students?${qs.toString()}`, { credentials: 'include' });
    const json = await res.json();
    setStudents(json.data || []);
    setLoading(false);
  }, [search, filterClassId, filterCategoryId, filterStudentType]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const targetPromoteClass = classes.find((c) => c.id === Number(promoteForm.targetClassId));
  const editSelectedClass = classes.find((c) => c.id === Number(editForm.classId));

  const openEdit = (row) => {
    setEditingStudent(row);
    setEditForm({
      fullName: row.fullName,
      fatherName: row.fatherName,
      classId: row.classId,
      sectionId: row.sectionId,
      categoryId: row.categoryId,
      admissionStatus: row.admissionStatus,
      address: row.address || '',
    });
  };

  const handleUpdateStudent = async () => {
    if (!editingStudent) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/students/${editingStudent.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(editForm),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setEditingStudent(null);
      setToast({ open: true, message: 'Student updated successfully', severity: 'success' });
      loadStudents();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveStudent = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/students/${deleteTarget.id}`, { method: 'DELETE', credentials: 'include' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setDeleteTarget(null);
      setToast({ open: true, message: 'Student archived (historical records preserved)', severity: 'success' });
      loadStudents();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handlePromote = async () => {
    setSaving(true);
    try {
      const eligible = students.filter((s) => !promoteForm.sourceClassId || s.classId === Number(promoteForm.sourceClassId));
      const res = await fetch('/api/students/promote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          studentIds: eligible.map((s) => s.id),
          targetAcademicYearId: Number(promoteForm.targetAcademicYearId),
          targetClassId: Number(promoteForm.targetClassId),
          targetSectionId: Number(promoteForm.targetSectionId),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setOpenPromote(false);
      setToast({ open: true, message: `Promoted ${json.data.promotedCount} student(s)`, severity: 'success' });
      loadStudents();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { field: 'admissionNumber', headerName: 'Admission #', width: 130 },
    { field: 'studentType', headerName: 'Wing', width: 115, valueFormatter: (v) => (v === 'INTERMEDIATE' ? 'Intermediate' : 'School') },
    { field: 'fullName', headerName: 'Student Name', flex: 1, minWidth: 155 },
    { field: 'fatherName', headerName: 'Father Name', flex: 0.9, minWidth: 145 },
    { field: 'classSection', headerName: 'Class & Sec', width: 140, valueGetter: (_, row) => `${row.class?.name || ''} - ${row.section?.name || ''}` },
    { field: 'category', headerName: 'Category', flex: 0.9, minWidth: 145, valueGetter: (_, row) => row.category?.name || '' },
    { field: 'admissionStatus', headerName: 'Status', width: 105, renderCell: (params) => <StatusChip status={params.value} /> },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 140,
      sortable: false,
      renderCell: (params) => (
        <Stack direction="row" spacing={0.25}>
          <Tooltip title="View 9-Tab Profile">
            <IconButton component={Link} href={`/admin/students/${params.row.id}`} size="small" color="secondary">
              <VisibilityIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Edit Student">
            <IconButton size="small" color="primary" onClick={() => openEdit(params.row)}>
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Archive / Withdraw Student">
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
        title="Student Registration & Directory"
        subtitle="Register admissions, edit student records, manage promotions, and view complete 9-tab dossiers"
        breadcrumbs={[{ label: 'Admin', href: '/admin/dashboard' }, { label: 'Students' }]}
        action={
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" startIcon={<TrendingUpIcon />} onClick={() => setOpenPromote(true)}>
              Promote Students
            </Button>
            <Button component={Link} href="/admin/students/new" variant="contained" startIcon={<AddIcon />}>
              New Admission
            </Button>
          </Stack>
        }
      />

      <DataTable
        rows={students}
        columns={columns}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by name, admission #, B-Form, father name..."
        filterSlot={
          <>
            <TextField select size="small" label="Wing" value={filterStudentType} onChange={(e) => setFilterStudentType(e.target.value)} sx={{ minWidth: 135 }}>
              <MenuItem value="">All Wings</MenuItem>
              <MenuItem value="SCHOOL">School (PG–10th)</MenuItem>
              <MenuItem value="INTERMEDIATE">Intermediate / College</MenuItem>
            </TextField>
            <TextField select size="small" label="Class" value={filterClassId} onChange={(e) => setFilterClassId(e.target.value)} sx={{ minWidth: 135 }}>
              <MenuItem value="">All Classes</MenuItem>
              {classes.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
            </TextField>
            <TextField select size="small" label="Category" value={filterCategoryId} onChange={(e) => setFilterCategoryId(e.target.value)} sx={{ minWidth: 165 }}>
              <MenuItem value="">All Categories</MenuItem>
              {categories.map((cat) => <MenuItem key={cat.id} value={cat.id}>{cat.name}</MenuItem>)}
            </TextField>
          </>
        }
      />

      {/* Quick Edit Student Dialog */}
      <FormDialog
        open={Boolean(editingStudent)}
        onClose={() => setEditingStudent(null)}
        title={`Edit Student — ${editingStudent?.admissionNumber || ''}`}
        onSubmit={handleUpdateStudent}
        submitLabel="Update Student"
        loading={saving}
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField label="Student Full Name" value={editForm.fullName} onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })} required fullWidth />
          <TextField label="Father Name" value={editForm.fatherName} onChange={(e) => setEditForm({ ...editForm, fatherName: e.target.value })} required fullWidth />
          <TextField select label="Class" value={editForm.classId} onChange={(e) => setEditForm({ ...editForm, classId: e.target.value, sectionId: '' })} required fullWidth>
            {classes.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
          </TextField>
          <TextField select label="Section" value={editForm.sectionId} onChange={(e) => setEditForm({ ...editForm, sectionId: e.target.value })} required fullWidth disabled={!editSelectedClass}>
            {(editSelectedClass?.sections || []).map((s) => <MenuItem key={s.id} value={s.id}>Section {s.name}</MenuItem>)}
          </TextField>
          <TextField select label="Student Category" value={editForm.categoryId} onChange={(e) => setEditForm({ ...editForm, categoryId: e.target.value })} required fullWidth>
            {categories.map((cat) => <MenuItem key={cat.id} value={cat.id}>{cat.name}</MenuItem>)}
          </TextField>
          <TextField select label="Admission Status" value={editForm.admissionStatus} onChange={(e) => setEditForm({ ...editForm, admissionStatus: e.target.value })} fullWidth>
            <MenuItem value="ACTIVE">Active</MenuItem>
            <MenuItem value="INACTIVE">Inactive</MenuItem>
            <MenuItem value="GRADUATED">Graduated</MenuItem>
            <MenuItem value="WITHDRAWN">Withdrawn</MenuItem>
            <MenuItem value="SUSPENDED">Suspended</MenuItem>
          </TextField>
          <TextField label="Present Address" value={editForm.address} onChange={(e) => setEditForm({ ...editForm, address: e.target.value })} multiline rows={2} fullWidth />
        </Stack>
      </FormDialog>

      {/* Bulk Promotion Dialog */}
      <FormDialog open={openPromote} onClose={() => setOpenPromote(false)} title="Promote Students to Next Academic Session" onSubmit={handlePromote} submitLabel="Promote Eligible Students" loading={saving}>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Alert severity="info">Historical academic enrollments, attendance, exams, and fee records are strictly preserved during promotion.</Alert>
          <TextField select label="Source Class" value={promoteForm.sourceClassId} onChange={(e) => setPromoteForm({ ...promoteForm, sourceClassId: e.target.value })} required fullWidth>
            {classes.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
          </TextField>
          <TextField select label="Destination Academic Year" value={promoteForm.targetAcademicYearId} onChange={(e) => setPromoteForm({ ...promoteForm, targetAcademicYearId: e.target.value })} required fullWidth>
            {years.map((y) => <MenuItem key={y.id} value={y.id}>{y.name}</MenuItem>)}
          </TextField>
          <TextField select label="Destination Class" value={promoteForm.targetClassId} onChange={(e) => setPromoteForm({ ...promoteForm, targetClassId: e.target.value, targetSectionId: '' })} required fullWidth>
            {classes.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
          </TextField>
          <TextField select label="Destination Section" value={promoteForm.targetSectionId} onChange={(e) => setPromoteForm({ ...promoteForm, targetSectionId: e.target.value })} required fullWidth disabled={!targetPromoteClass}>
            {(targetPromoteClass?.sections || []).map((s) => <MenuItem key={s.id} value={s.id}>Section {s.name}</MenuItem>)}
          </TextField>
        </Stack>
      </FormDialog>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleArchiveStudent}
        title="Archive / Withdraw Student"
        message={`Archive "${deleteTarget?.fullName}" (${deleteTarget?.admissionNumber})? All historical attendance, exam, and fee records will be preserved.`}
        confirmLabel="Archive Student"
        loading={saving}
      />

      <Snackbar open={toast.open} autoHideDuration={4000} onClose={() => setToast({ ...toast, open: false })}>
        <Alert severity={toast.severity}>{toast.message}</Alert>
      </Snackbar>
    </Box>
  );
}
