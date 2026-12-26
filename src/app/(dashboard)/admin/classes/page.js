'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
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
  Autocomplete,
  Divider,
  Alert,
  Snackbar,
  InputAdornment,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import SearchIcon from '@mui/icons-material/Search';
import PageHeader from '@/components/common/PageHeader';
import StatusChip from '@/components/common/StatusChip';
import { LoadingState } from '@/components/common/StateViews';
import { FormDialog, ConfirmationDialog } from '@/components/dialogs/FormDialog';

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
];

export default function ClassesPage() {
  const [classes, setClasses] = useState([]);
  const [years, setYears] = useState([]);
  const [wings, setWings] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [sectionHeads, setSectionHeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  // Page filters
  const [search, setSearch] = useState('');
  const [filterYear, setFilterYear] = useState(null);
  const [filterWing, setFilterWing] = useState(null);
  const [filterClass, setFilterClass] = useState(null);
  const [filterSectionHead, setFilterSectionHead] = useState(null);
  const [filterStatus, setFilterStatus] = useState(null);

  const [classDialog, setClassDialog] = useState(false);
  const [editingClass, setEditingClass] = useState(null);
  const [classForm, setClassForm] = useState({
    name: '',
    code: '',
    maxCapacity: 80,
    academicYearId: '',
    wingId: '',
    sectionHeadId: '',
    classInchargeId: '',
    status: 'ACTIVE',
  });

  const [sectionDialog, setSectionDialog] = useState(false);
  const [editingSection, setEditingSection] = useState(null);
  const [sectionForm, setSectionForm] = useState({
    name: '',
    classId: '',
    capacity: 35,
    classTeacherId: '',
    status: 'ACTIVE',
  });

  const [subjectDialog, setSubjectDialog] = useState(false);
  const [subjectForm, setSubjectForm] = useState({ name: '', code: '', classId: '' });

  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, yRes, wRes, tRes, shRes] = await Promise.all([
        fetch('/api/classes', { credentials: 'include' }),
        fetch('/api/academic-years', { credentials: 'include' }),
        fetch('/api/wings?status=ACTIVE', { credentials: 'include' }),
        // Fetch ONLY active staff in the TEACHER category (exclude drivers, clerks, ayas, etc.)
        fetch('/api/teachers?status=ACTIVE&staffCategoryCode=TEACHER', { credentials: 'include' }),
        fetch('/api/section-heads?status=ACTIVE', { credentials: 'include' }),
      ]);
      const [cJson, yJson, wJson, tJson, shJson] = await Promise.all([
        cRes.json(),
        yRes.json(),
        wRes.json(),
        tRes.json(),
        shRes.json(),
      ]);
      setClasses(cJson.data || []);
      setYears(yJson.data || []);
      setWings(wJson.data || []);
      setTeachers(tJson.data || []);
      setSectionHeads(shJson.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const activeYearId = (years.find((y) => y.isActive) || years[0])?.id || '';

  const filteredClasses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return classes.filter((cls) => {
      if (filterYear && String(cls.academicYearId) !== String(filterYear.id)) return false;
      if (filterWing && String(cls.wingId || '') !== String(filterWing.id)) return false;
      if (filterClass && String(cls.id) !== String(filterClass.id)) return false;
      if (filterSectionHead && String(cls.sectionHeadId || '') !== String(filterSectionHead.id)) return false;
      if (filterStatus && cls.status !== filterStatus.value) return false;
      if (q) {
        const haystacks = [
          cls.name,
          cls.code,
          cls.wing?.name,
          cls.wing?.vp?.fullName,
          cls.sectionHead?.fullName,
          cls.sectionHead?.title,
          cls.classIncharge?.fullName,
          ...(cls.sections || []).flatMap((s) => [s.name, s.classTeacher?.fullName]),
          ...(cls.subjects || []).map((sub) => sub.name),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystacks.includes(q)) return false;
      }
      return true;
    });
  }, [classes, search, filterYear, filterWing, filterClass, filterSectionHead, filterStatus]);

  const clearFilters = () => {
    setSearch('');
    setFilterYear(null);
    setFilterWing(null);
    setFilterClass(null);
    setFilterSectionHead(null);
    setFilterStatus(null);
  };

  const openCreateClass = () => {
    setEditingClass(null);
    setClassForm({
      name: '',
      code: '',
      maxCapacity: 80,
      academicYearId: activeYearId,
      wingId: '',
      sectionHeadId: '',
      classInchargeId: '',
      status: 'ACTIVE',
    });
    setClassDialog(true);
  };

  const openEditClass = (cls) => {
    setEditingClass(cls);
    setClassForm({
      name: cls.name,
      code: cls.code,
      maxCapacity: cls.maxCapacity,
      academicYearId: cls.academicYearId,
      wingId: cls.wingId || '',
      sectionHeadId: cls.sectionHeadId || '',
      classInchargeId: cls.classInchargeId || '',
      status: cls.status,
    });
    setClassDialog(true);
  };

  // Map teacherId -> class name for the selected academic year (enforces 1-class-per-incharge)
  const inchargeClassMap = useMemo(() => {
    const map = {};
    for (const c of classes) {
      if (
        c.classInchargeId &&
        String(c.academicYearId) === String(classForm.academicYearId || activeYearId) &&
        (!editingClass || c.id !== editingClass.id)
      ) {
        map[String(c.classInchargeId)] = c.name;
      }
    }
    return map;
  }, [classes, classForm.academicYearId, activeYearId, editingClass]);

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
            <Button variant="outlined" startIcon={<AddIcon />} onClick={() => setSubjectDialog(true)}>
              Add Subject
            </Button>
            <Button variant="outlined" startIcon={<AddIcon />} onClick={() => openCreateSection('')}>
              Add Section
            </Button>
            <Button variant="contained" startIcon={<AddIcon />} onClick={openCreateClass}>
              Add Class
            </Button>
          </Stack>
        }
      />

      {/* Filter Bar */}
      <Card sx={{ mb: 2.5 }}>
        <CardContent sx={{ py: 1.75, '&:last-child': { pb: 1.75 } }}>
          <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap alignItems="center">
            <TextField
              size="small"
              placeholder="Search class, section, teacher, subject..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              sx={{ minWidth: 250 }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
                    </InputAdornment>
                  ),
                },
              }}
            />

            <Autocomplete
              size="small"
              options={years}
              value={filterYear}
              onChange={(_, val) => setFilterYear(val)}
              getOptionLabel={(opt) => opt.name || ''}
              isOptionEqualToValue={(opt, val) => opt.id === val.id}
              sx={{ minWidth: 170 }}
              renderInput={(params) => <TextField {...params} label="Academic Year" />}
            />

            <Autocomplete
              size="small"
              options={wings}
              value={filterWing}
              onChange={(_, val) => setFilterWing(val)}
              getOptionLabel={(opt) => `${opt.name}${opt.vp ? ` (VP: ${opt.vp.fullName})` : ''}`}
              isOptionEqualToValue={(opt, val) => opt.id === val.id}
              sx={{ minWidth: 200 }}
              renderInput={(params) => <TextField {...params} label="Wing" />}
            />

            <Autocomplete
              size="small"
              options={classes}
              value={filterClass}
              onChange={(_, val) => setFilterClass(val)}
              getOptionLabel={(opt) => `${opt.name} (${opt.code})`}
              isOptionEqualToValue={(opt, val) => opt.id === val.id}
              sx={{ minWidth: 200 }}
              renderInput={(params) => <TextField {...params} label="Filter Class" />}
            />

            <Autocomplete
              size="small"
              options={sectionHeads}
              value={filterSectionHead}
              onChange={(_, val) => setFilterSectionHead(val)}
              getOptionLabel={(opt) => `${opt.title} — ${opt.fullName}`}
              isOptionEqualToValue={(opt, val) => opt.id === val.id}
              sx={{ minWidth: 220 }}
              renderInput={(params) => <TextField {...params} label="Section Head" />}
            />

            <Autocomplete
              size="small"
              options={STATUS_OPTIONS}
              value={filterStatus}
              onChange={(_, val) => setFilterStatus(val)}
              getOptionLabel={(opt) => opt.label}
              isOptionEqualToValue={(opt, val) => opt.value === val.value}
              sx={{ minWidth: 140 }}
              renderInput={(params) => <TextField {...params} label="Status" />}
            />

            {(search || filterYear || filterWing || filterClass || filterSectionHead || filterStatus) && (
              <Button size="small" color="inherit" onClick={clearFilters}>
                Clear Filters
              </Button>
            )}

            <Box sx={{ ml: 'auto !important' }}>
              <Chip
                size="small"
                variant="outlined"
                color="primary"
                label={`Showing ${filteredClasses.length} of ${classes.length} classes`}
              />
            </Box>
          </Stack>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState rows={5} />
      ) : filteredClasses.length === 0 ? (
        <Card>
          <CardContent sx={{ py: 5, textAlign: 'center' }}>
            <Typography color="text.secondary">No classes match your current filters.</Typography>
          </CardContent>
        </Card>
      ) : (
        <Grid container spacing={2}>
          {filteredClasses.map((cls) => (
            <Grid size={{ xs: 12, md: 6, lg: 4 }} key={cls.id}>
              <Card sx={{ height: '100%' }}>
                <CardContent>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                    <Typography variant="h6">
                      {cls.name}{' '}
                      <Typography component="span" variant="caption" color="text.secondary">
                        ({cls.code})
                      </Typography>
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
                          onClick={() =>
                            setDeleteTarget({
                              url: `/api/classes/${cls.id}`,
                              title: 'Delete Class',
                              message: `Delete class "${cls.name}"?`,
                            })
                          }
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
                      variant={cls.wing ? 'filled' : 'outlined'}
                      color={cls.wing ? 'info' : 'default'}
                      label={
                        cls.wing
                          ? `Wing: ${cls.wing.name}${cls.wing.vp ? ` · VP: ${cls.wing.vp.fullName}` : ''}`
                          : 'Wing: Unassigned'
                      }
                      sx={{ borderRadius: 0, fontWeight: 600, fontSize: '0.72rem', alignSelf: 'flex-start' }}
                    />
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
                  </Stack>
                  <Divider sx={{ my: 1.25 }} />

                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Typography variant="caption" color="text.secondary" fontWeight={700}>
                      SECTIONS ({cls.sections?.length || 0})
                    </Typography>
                    <Button size="small" onClick={() => openCreateSection(cls.id)} sx={{ py: 0, fontSize: '0.72rem' }}>
                      + Add Section
                    </Button>
                  </Stack>
                  <Stack spacing={0.75} sx={{ mt: 1, mb: 1.5 }}>
                    {(cls.sections || []).map((sec) => (
                      <Box
                        key={sec.id}
                        sx={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          p: 0.75,
                          bgcolor: '#F8FAFC',
                          border: '1px solid',
                          borderColor: 'divider',
                        }}
                      >
                        <Box>
                          <Typography variant="body2" fontWeight={600}>
                            Section {sec.name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {sec._count?.students || 0}/{sec.capacity} · Class Incharge: {sec.classTeacher?.fullName || 'Unassigned'}
                          </Typography>
                        </Box>
                        <Stack direction="row" spacing={0.25}>
                          <IconButton size="small" color="primary" onClick={() => openEditSection(sec)}>
                            <EditOutlinedIcon sx={{ fontSize: 16 }} />
                          </IconButton>
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() =>
                              setDeleteTarget({
                                url: `/api/sections/${sec.id}`,
                                title: 'Delete Section',
                                message: `Delete Section ${sec.name} of ${cls.name}?`,
                              })
                            }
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
                        onDelete={() =>
                          setDeleteTarget({
                            url: `/api/subjects/${sub.id}`,
                            title: 'Delete Subject',
                            message: `Delete subject "${sub.name}"?`,
                          })
                        }
                      />
                    ))}
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {/* Add / Edit Class Dialog */}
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
          <TextField
            label="Class Name"
            value={classForm.name}
            onChange={(e) => setClassForm({ ...classForm, name: e.target.value })}
            required
            fullWidth
          />
          <TextField
            label="Class Code"
            value={classForm.code}
            onChange={(e) => setClassForm({ ...classForm, code: e.target.value })}
            required
            fullWidth
          />
          <TextField
            label="Max Capacity"
            type="number"
            value={classForm.maxCapacity}
            onChange={(e) => setClassForm({ ...classForm, maxCapacity: e.target.value })}
            required
            fullWidth
          />
          <Autocomplete
            options={years}
            value={years.find((y) => String(y.id) === String(classForm.academicYearId)) || null}
            onChange={(_, val) => setClassForm({ ...classForm, academicYearId: val ? val.id : '' })}
            getOptionLabel={(opt) => opt.name || ''}
            isOptionEqualToValue={(opt, val) => opt.id === val.id}
            renderInput={(params) => <TextField {...params} label="Academic Year" required fullWidth />}
          />
          <Autocomplete
            options={wings}
            value={wings.find((w) => String(w.id) === String(classForm.wingId)) || null}
            onChange={(_, val) => setClassForm({ ...classForm, wingId: val ? val.id : '' })}
            getOptionLabel={(opt) => `${opt.name} (${opt.code})${opt.vp ? ` — VP: ${opt.vp.fullName}` : ''}`}
            isOptionEqualToValue={(opt, val) => opt.id === val.id}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Wing (Led by VP)"
                helperText="Assign this class to a Wing"
                fullWidth
              />
            )}
          />
          <Autocomplete
            options={sectionHeads}
            value={sectionHeads.find((sh) => String(sh.id) === String(classForm.sectionHeadId)) || null}
            onChange={(_, val) => setClassForm({ ...classForm, sectionHeadId: val ? val.id : '' })}
            getOptionLabel={(opt) => `${opt.title} — ${opt.fullName} (${opt.code})`}
            isOptionEqualToValue={(opt, val) => opt.id === val.id}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Section Head (Can oversee multiple classes)"
                helperText="Search by name, title, or code"
                fullWidth
              />
            )}
          />
          <Autocomplete
            options={teachers}
            value={teachers.find((t) => String(t.id) === String(classForm.classInchargeId)) || null}
            onChange={(_, val) => setClassForm({ ...classForm, classInchargeId: val ? val.id : '' })}
            getOptionLabel={(opt) => {
              const takenBy = inchargeClassMap[String(opt.id)];
              return `${opt.fullName} (${opt.teacherCode})${takenBy ? ` — Already Incharge of ${takenBy}` : ''}`;
            }}
            getOptionDisabled={(opt) => Boolean(inchargeClassMap[String(opt.id)])}
            isOptionEqualToValue={(opt, val) => opt.id === val.id}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Class Incharge (Teachers only · Single class)"
                helperText="Showing active Teachers only — type to filter by name or code"
                fullWidth
              />
            )}
          />
          {editingClass && (
            <Autocomplete
              options={STATUS_OPTIONS}
              value={STATUS_OPTIONS.find((s) => s.value === classForm.status) || STATUS_OPTIONS[0]}
              onChange={(_, val) => setClassForm({ ...classForm, status: val ? val.value : 'ACTIVE' })}
              getOptionLabel={(opt) => opt.label}
              isOptionEqualToValue={(opt, val) => opt.value === val.value}
              disableClearable
              renderInput={(params) => <TextField {...params} label="Status" fullWidth />}
            />
          )}
        </Stack>
      </FormDialog>

      {/* Add / Edit Section Dialog */}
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
            <Autocomplete
              options={classes}
              value={classes.find((c) => String(c.id) === String(sectionForm.classId)) || null}
              onChange={(_, val) => setSectionForm({ ...sectionForm, classId: val ? val.id : '' })}
              getOptionLabel={(opt) => `${opt.name} (${opt.code})`}
              isOptionEqualToValue={(opt, val) => opt.id === val.id}
              renderInput={(params) => <TextField {...params} label="Class" required fullWidth />}
            />
          )}
          <TextField
            label="Section Name"
            value={sectionForm.name}
            onChange={(e) => setSectionForm({ ...sectionForm, name: e.target.value })}
            required
            fullWidth
          />
          <TextField
            label="Capacity"
            type="number"
            value={sectionForm.capacity}
            onChange={(e) => setSectionForm({ ...sectionForm, capacity: e.target.value })}
            required
            fullWidth
          />
          <Autocomplete
            options={teachers}
            value={teachers.find((t) => String(t.id) === String(sectionForm.classTeacherId)) || null}
            onChange={(_, val) => setSectionForm({ ...sectionForm, classTeacherId: val ? val.id : '' })}
            getOptionLabel={(opt) => `${opt.fullName} (${opt.teacherCode})`}
            isOptionEqualToValue={(opt, val) => opt.id === val.id}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Class Incharge (Teachers only · Optional)"
                helperText="Showing active Teachers only — type to filter by name or code"
                fullWidth
              />
            )}
          />
        </Stack>
      </FormDialog>

      {/* Add Subject Dialog */}
      <FormDialog
        open={subjectDialog}
        onClose={() => setSubjectDialog(false)}
        title="Add Subject"
        onSubmit={() => submitForm('/api/subjects', 'POST', subjectForm, setSubjectDialog, 'Subject added')}
        loading={saving}
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Autocomplete
            options={classes}
            value={classes.find((c) => String(c.id) === String(subjectForm.classId)) || null}
            onChange={(_, val) => setSubjectForm({ ...subjectForm, classId: val ? val.id : '' })}
            getOptionLabel={(opt) => `${opt.name} (${opt.code})`}
            isOptionEqualToValue={(opt, val) => opt.id === val.id}
            renderInput={(params) => <TextField {...params} label="Class" required fullWidth />}
          />
          <TextField
            label="Subject Name"
            value={subjectForm.name}
            onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
            required
            fullWidth
          />
          <TextField
            label="Subject Code"
            value={subjectForm.code}
            onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value })}
            required
            fullWidth
          />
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
