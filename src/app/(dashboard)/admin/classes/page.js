'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Box,
  Button,
  IconButton,
  Tooltip,
  Grid2 as Grid,
  Card,
  CardContent,
  Typography,
  Stack,
  Chip,
  TextField,
  MenuItem,
  Divider,
  Alert,
  Snackbar,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import PageHeader from '@/components/common/PageHeader';
import StatusChip from '@/components/common/StatusChip';
import { LoadingState } from '@/components/common/StateViews';
import { FormDialog, ConfirmationDialog } from '@/components/dialogs/FormDialog';

export default function ClassesPage() {
  const [classes, setClasses] = useState([]);
  const [years, setYears] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [sectionHeads, setSectionHeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  const [classDialog, setClassDialog] = useState(false);
  const [editingClass, setEditingClass] = useState(null);
  const [classForm, setClassForm] = useState({ name: '', code: '', maxCapacity: 80, academicYearId: '', sectionHeadId: '', classInchargeId: '', status: 'ACTIVE' });

  const [sectionDialog, setSectionDialog] = useState(false);
  const [editingSection, setEditingSection] = useState(null);
  const [sectionForm, setSectionForm] = useState({ name: '', classId: '', capacity: 35, classTeacherId: '', status: 'ACTIVE' });

  const [subjectDialog, setSubjectDialog] = useState(false);
  const [subjectForm, setSubjectForm] = useState({ name: '', code: '', classId: '' });

  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    const [cRes, yRes, tRes, shRes] = await Promise.all([
      fetch('/api/classes', { credentials: 'include' }),
      fetch('/api/academic-years', { credentials: 'include' }),
      fetch('/api/teachers', { credentials: 'include' }),
      fetch('/api/section-heads?status=ACTIVE', { credentials: 'include' }),
    ]);
    const [cJson, yJson, tJson, shJson] = await Promise.all([cRes.json(), yRes.json(), tRes.json(), shRes.json()]);
    setClasses(cJson.data || []);
    setYears(yJson.data || []);
    setTeachers(tJson.data || []);
    setSectionHeads(shJson.data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const activeYearId = (years.find((y) => y.isActive) || years[0])?.id || '';

  const openCreateClass = () => {
    setEditingClass(null);
    setClassForm({ name: '', code: '', maxCapacity: 80, academicYearId: activeYearId, sectionHeadId: '', classInchargeId: '', status: 'ACTIVE' });
    setClassDialog(true);
  };
  const openEditClass = (cls) => {
    setEditingClass(cls);
    setClassForm({
      name: cls.name,
      code: cls.code,
      maxCapacity: cls.maxCapacity,
      academicYearId: cls.academicYearId,
      sectionHeadId: cls.sectionHeadId || '',
      classInchargeId: cls.classInchargeId || '',
      status: cls.status,
    });
    setClassDialog(true);
  };

  // Map teacherId -> class name for the selected academic year (enforces 1-class-per-incharge in the dropdown)
  const inchargeClassMap = {};
  for (const c of classes) {
    if (
      c.classInchargeId &&
      String(c.academicYearId) === String(classForm.academicYearId || activeYearId) &&
      (!editingClass || c.id !== editingClass.id)
    ) {
      inchargeClassMap[String(c.classInchargeId)] = c.name;
    }
  }

  const openCreateSection = (defaultClassId = '') => {
    setEditingSection(null);
    setSectionForm({ name: '', classId: defaultClassId, capacity: 35, classTeacherId: '', status: 'ACTIVE' });
    setSectionDialog(true);
  };
  const openEditSection = (sec) => {
    setEditingSection(sec);
    setSectionForm({
      name: sec.name,
      classId: sec.classId,
      capacity: sec.capacity,
      classTeacherId: sec.classTeacherId || '',
      status: sec.status,
    });
    setSectionDialog(true);
  };

  const submitForm = async (url, method, payload, closeFn, successMsg) => {
    setSaving(true);
    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      closeFn(false);
      setToast({ open: true, message: successMsg, severity: 'success' });
      loadAll();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await fetch(deleteTarget.url, { method: 'DELETE', credentials: 'include' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setDeleteTarget(null);
      setToast({ open: true, message: 'Deleted successfully', severity: 'success' });
      loadAll();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box>
      <PageHeader
        title="Classes, Sections & Subjects"
        subtitle="Create, edit, and delete grade levels, section capacities, class teachers, and subjects"
        breadcrumbs={[{ label: 'Admin', href: '/admin/dashboard' }, { label: 'Classes & Sections' }]}
        action={
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" startIcon={<AddIcon />} onClick={() => setSubjectDialog(true)}>Add Subject</Button>
            <Button variant="outlined" startIcon={<AddIcon />} onClick={() => openCreateSection('')}>Add Section</Button>
            <Button variant="contained" startIcon={<AddIcon />} onClick={openCreateClass}>Add Class</Button>
          </Stack>
        }
      />

      {loading ? (
        <LoadingState rows={5} />
      ) : (
        <Grid container spacing={2}>
          {classes.map((cls) => (
            <Grid size={{ xs: 12, md: 6, lg: 4 }} key={cls.id}>
              <Card sx={{ height: '100%' }}>
                <CardContent>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                    <Typography variant="h6">
                      {cls.name}{' '}
                      <Typography component="span" variant="caption" color="text.secondary">({cls.code})</Typography>
                    </Typography>
                    <Stack direction="row" spacing={0.25} alignItems="center">
                      <StatusChip status={cls.status} />
                      <Tooltip title="Edit Class">
                        <IconButton size="small" color="primary" onClick={() => openEditClass(cls)}>
                          <EditOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete Class">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => setDeleteTarget({ url: `/api/classes/${cls.id}`, title: 'Delete Class', message: `Delete class "${cls.name}"?` })}
                        >
                          <DeleteOutlineIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  </Stack>

                  <Typography variant="body2" color="text.secondary" sx={{ mb: 0.75 }}>
                    Strength: <strong>{cls._count?.students || 0}</strong> / {cls.maxCapacity} · Session: {cls.academicYear?.name}
                  </Typography>
                  <Stack spacing={0.6} sx={{ mb: 1.5 }}>
                    <Chip
                      size="small"
                      variant={cls.sectionHead ? 'filled' : 'outlined'}
                      color={cls.sectionHead ? 'secondary' : 'default'}
                      label={
                        cls.sectionHead
                          ? `Section Head: ${cls.sectionHead.title} (${cls.sectionHead.fullName})`
                          : 'Section Head: Unassigned'
                      }
                      sx={{ borderRadius: 0, fontWeight: 600, fontSize: '0.72rem', alignSelf: 'flex-start' }}
                    />
                    <Chip
                      size="small"
                      variant={cls.classIncharge ? 'filled' : 'outlined'}
                      color={cls.classIncharge ? 'primary' : 'default'}
                      label={
                        cls.classIncharge
                          ? `Class Incharge: ${cls.classIncharge.fullName} (${cls.classIncharge.teacherCode})`
                          : 'Class Incharge: Unassigned'
                      }
                      sx={{ borderRadius: 0, fontWeight: 600, fontSize: '0.72rem', alignSelf: 'flex-start' }}
                    />
                  </Stack>
                  <Divider sx={{ my: 1.25 }} />

                  <Typography variant="caption" color="text.secondary" fontWeight={700}>
                    SECTIONS ({cls.sections?.length || 0})
                  </Typography>
                  <Stack spacing={0.75} sx={{ mt: 1, mb: 1.5 }}>
                    {(cls.sections || []).map((sec) => (
                      <Box
                        key={sec.id}
                        sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 0.75, bgcolor: '#F8FAFC', border: '1px solid', borderColor: 'divider' }}
                      >
                        <Box>
                          <Typography variant="body2" fontWeight={600}>Section {sec.name}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            {sec._count?.students || 0}/{sec.capacity} · {sec.classTeacher?.fullName || 'No Class Teacher'}
                          </Typography>
                        </Box>
                        <Stack direction="row" spacing={0.25}>
                          <IconButton size="small" color="primary" onClick={() => openEditSection(sec)}>
                            <EditOutlinedIcon sx={{ fontSize: 16 }} />
                          </IconButton>
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => setDeleteTarget({ url: `/api/sections/${sec.id}`, title: 'Delete Section', message: `Delete Section ${sec.name} of ${cls.name}?` })}
                          >
                            <DeleteOutlineIcon sx={{ fontSize: 16 }} />
                          </IconButton>
                        </Stack>
                      </Box>
                    ))}
                  </Stack>

                  <Typography variant="caption" color="text.secondary" fontWeight={700}>
                    SUBJECTS ({cls.subjects?.length || 0})
                  </Typography>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.75 }}>
                    {(cls.subjects || []).map((sub) => (
                      <Chip
                        key={sub.id}
                        label={sub.name}
                        size="small"
                        variant="outlined"
                        onDelete={() => setDeleteTarget({ url: `/api/subjects/${sub.id}`, title: 'Delete Subject', message: `Delete subject "${sub.name}"?` })}
                      />
                    ))}
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      <FormDialog
        open={classDialog}
        onClose={() => setClassDialog(false)}
        title={editingClass ? 'Edit Class' : 'Add New Class'}
        onSubmit={() =>
          submitForm(
            editingClass ? `/api/classes/${editingClass.id}` : '/api/classes',
            editingClass ? 'PUT' : 'POST',
            classForm,
            setClassDialog,
            editingClass ? 'Class updated' : 'Class created'
          )
        }
        loading={saving}
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField label="Class Name" value={classForm.name} onChange={(e) => setClassForm({ ...classForm, name: e.target.value })} required fullWidth />
          <TextField label="Class Code" value={classForm.code} onChange={(e) => setClassForm({ ...classForm, code: e.target.value })} required fullWidth />
          <TextField label="Max Capacity" type="number" value={classForm.maxCapacity} onChange={(e) => setClassForm({ ...classForm, maxCapacity: e.target.value })} required fullWidth />
          <TextField select label="Academic Year" value={classForm.academicYearId} onChange={(e) => setClassForm({ ...classForm, academicYearId: e.target.value })} required fullWidth>
            {years.map((y) => <MenuItem key={y.id} value={y.id}>{y.name}</MenuItem>)}
          </TextField>
          <TextField
            select
            label="Section Head (Can oversee multiple classes)"
            value={classForm.sectionHeadId}
            onChange={(e) => setClassForm({ ...classForm, sectionHeadId: e.target.value })}
            fullWidth
            helperText="A Section Head can be assigned to many classes"
          >
            <MenuItem value="">Unassigned</MenuItem>
            {sectionHeads.map((sh) => (
              <MenuItem key={sh.id} value={sh.id}>
                {sh.title} — {sh.fullName} ({sh.code})
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Class Incharge (Single class only)"
            value={classForm.classInchargeId}
            onChange={(e) => setClassForm({ ...classForm, classInchargeId: e.target.value })}
            fullWidth
            helperText="Each Class Incharge can only be assigned to one class per academic session"
          >
            <MenuItem value="">Unassigned</MenuItem>
            {teachers.map((t) => {
              const takenBy = inchargeClassMap[String(t.id)];
              return (
                <MenuItem key={t.id} value={t.id} disabled={Boolean(takenBy)}>
                  {t.fullName} ({t.teacherCode}){takenBy ? ` — Already Incharge of ${takenBy}` : ''}
                </MenuItem>
              );
            })}
          </TextField>
          {editingClass && (
            <TextField select label="Status" value={classForm.status} onChange={(e) => setClassForm({ ...classForm, status: e.target.value })} fullWidth>
              <MenuItem value="ACTIVE">Active</MenuItem>
              <MenuItem value="INACTIVE">Inactive</MenuItem>
            </TextField>
          )}
        </Stack>
      </FormDialog>

      <FormDialog
        open={sectionDialog}
        onClose={() => setSectionDialog(false)}
        title={editingSection ? 'Edit Section' : 'Add New Section'}
        onSubmit={() =>
          submitForm(
            editingSection ? `/api/sections/${editingSection.id}` : '/api/sections',
            editingSection ? 'PUT' : 'POST',
            { ...sectionForm, classTeacherId: sectionForm.classTeacherId || null },
            setSectionDialog,
            editingSection ? 'Section updated' : 'Section created'
          )
        }
        loading={saving}
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          {!editingSection && (
            <TextField select label="Class" value={sectionForm.classId} onChange={(e) => setSectionForm({ ...sectionForm, classId: e.target.value })} required fullWidth>
              {classes.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
            </TextField>
          )}
          <TextField label="Section Name" value={sectionForm.name} onChange={(e) => setSectionForm({ ...sectionForm, name: e.target.value })} required fullWidth />
          <TextField label="Capacity" type="number" value={sectionForm.capacity} onChange={(e) => setSectionForm({ ...sectionForm, capacity: e.target.value })} required fullWidth />
          <TextField select label="Class Teacher (Optional)" value={sectionForm.classTeacherId} onChange={(e) => setSectionForm({ ...sectionForm, classTeacherId: e.target.value })} fullWidth>
            <MenuItem value="">None</MenuItem>
            {teachers.map((t) => <MenuItem key={t.id} value={t.id}>{t.fullName}</MenuItem>)}
          </TextField>
        </Stack>
      </FormDialog>

      <FormDialog
        open={subjectDialog}
        onClose={() => setSubjectDialog(false)}
        title="Add Subject"
        onSubmit={() => submitForm('/api/subjects', 'POST', subjectForm, setSubjectDialog, 'Subject added')}
        loading={saving}
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField select label="Class" value={subjectForm.classId} onChange={(e) => setSubjectForm({ ...subjectForm, classId: e.target.value })} required fullWidth>
            {classes.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
          </TextField>
          <TextField label="Subject Name" value={subjectForm.name} onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })} required fullWidth />
          <TextField label="Subject Code" value={subjectForm.code} onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value })} required fullWidth />
        </Stack>
      </FormDialog>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title={deleteTarget?.title}
        message={deleteTarget?.message}
        confirmLabel="Delete"
        loading={saving}
      />

      <Snackbar open={toast.open} autoHideDuration={4000} onClose={() => setToast({ ...toast, open: false })}>
        <Alert severity={toast.severity}>{toast.message}</Alert>
      </Snackbar>
    </Box>
  );
}
