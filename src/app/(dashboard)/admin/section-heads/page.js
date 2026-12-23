'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Stack,
  Button,
  Grid2 as Grid,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  TextField,
  MenuItem,
  Chip,
  IconButton,
  Tooltip,
  Alert,
  Snackbar,
  Autocomplete,
  Checkbox,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import SearchIcon from '@mui/icons-material/Search';
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank';
import CheckBoxIcon from '@mui/icons-material/CheckBox';
import SupervisorAccountOutlinedIcon from '@mui/icons-material/SupervisorAccountOutlined';
import ClassOutlinedIcon from '@mui/icons-material/ClassOutlined';
import PeopleOutlineIcon from '@mui/icons-material/PeopleOutline';
import PageHeader from '@/components/common/PageHeader';
import StatisticsCard from '@/components/dashboard/StatisticsCard';
import StatusChip from '@/components/common/StatusChip';
import { FormDialog, ConfirmationDialog } from '@/components/dialogs/FormDialog';
import { LoadingState, ErrorState, EmptyState } from '@/components/common/StateViews';

const EMPTY_FORM = {
  code: '',
  title: '',
  fullName: '',
  email: '',
  phone: '',
  description: '',
  teacherId: '',
  status: 'ACTIVE',
  classIds: [],
};

export default function SectionHeadsPage() {
  const [sectionHeads, setSectionHeads] = useState([]);
  const [classes, setClasses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter) qs.set('status', statusFilter);

      const [shRes, cRes, tRes] = await Promise.all([
        fetch(`/api/section-heads?${qs.toString()}`, { credentials: 'include' }),
        fetch('/api/classes', { credentials: 'include' }),
        fetch('/api/teachers', { credentials: 'include' }),
      ]);
      const [shJson, cJson, tJson] = await Promise.all([shRes.json(), cRes.json(), tRes.json()]);
      if (!shRes.ok) throw new Error(shJson.message || 'Failed to load section heads');

      setSectionHeads(shJson.data || []);
      setClasses(cJson.data || []);
      setTeachers(tJson.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleOpenAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  };

  const handleOpenEdit = (head) => {
    setEditing(head);
    setForm({
      code: head.code || '',
      title: head.title || '',
      fullName: head.fullName || '',
      email: head.email || '',
      phone: head.phone || '',
      description: head.description || '',
      teacherId: head.teacherId || '',
      status: head.status || 'ACTIVE',
      classIds: (head.classes || []).map((c) => c.id),
    });
    setDialogOpen(true);
  };

  const handleTeacherPick = (teacherId) => {
    const teacher = teachers.find((t) => String(t.id) === String(teacherId));
    setForm((prev) => ({
      ...prev,
      teacherId,
      fullName: teacher ? teacher.fullName : prev.fullName,
      email: teacher ? teacher.email || prev.email : prev.email,
      phone: teacher ? teacher.mobile || prev.phone : prev.phone,
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const url = editing ? `/api/section-heads/${editing.id}` : '/api/section-heads';
      const method = editing ? 'PUT' : 'POST';
      const payload = {
        ...form,
        teacherId: form.teacherId || null,
        classIds: form.classIds || [],
      };
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to save section head');
      setDialogOpen(false);
      setToast({
        open: true,
        message: editing ? 'Section Head updated successfully.' : 'Section Head created successfully.',
        severity: 'success',
      });
      loadAll();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/section-heads/${deleteTarget.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to delete section head');
      setDeleteTarget(null);
      setToast({ open: true, message: 'Section Head archived and unassigned from classes.', severity: 'success' });
      loadAll();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  const totalAssignedClasses = sectionHeads.reduce((sum, s) => sum + (s.totalClasses || 0), 0);
  const totalStudentsManaged = sectionHeads.reduce((sum, s) => sum + (s.totalStudents || 0), 0);
  const selectedClassObjects = classes.filter((c) => form.classIds.includes(c.id));

  return (
    <Box>
      <PageHeader
        title="Section Head Management"
        subtitle="Manage wing & section heads overseeing multiple classes across the school and college"
        breadcrumbs={[{ label: 'Admin', href: '/admin/dashboard' }, { label: 'Academics' }, { label: 'Section Heads' }]}
        action={
          <Button variant="contained" startIcon={<AddIcon />} onClick={handleOpenAdd}>
            Add Section Head
          </Button>
        }
      />

      {/* Summary KPIs */}
      <Grid container spacing={2.25} sx={{ mb: 2.5 }}>
        <Grid size={{ xs: 12, sm: 4 }}>
          <StatisticsCard
            title="Active Section Heads"
            value={sectionHeads.filter((s) => s.status === 'ACTIVE').length}
            subtitle={`Total Configured: ${sectionHeads.length}`}
            icon={<SupervisorAccountOutlinedIcon />}
            color="primary.main"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <StatisticsCard
            title="Classes Covered"
            value={totalAssignedClasses}
            subtitle={`Out of ${classes.length} total classes`}
            icon={<ClassOutlinedIcon />}
            color="secondary.main"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <StatisticsCard
            title="Students Under Wings"
            value={totalStudentsManaged}
            subtitle="Active students in assigned classes"
            icon={<PeopleOutlineIcon />}
            color="info.main"
          />
        </Grid>
      </Grid>

      {/* Filter Bar */}
      <Card sx={{ mb: 2.5, borderRadius: 0 }}>
        <CardContent sx={{ p: 2 }}>
          <Grid container spacing={2} alignItems="center">
            <Grid size={{ xs: 12, sm: 8 }}>
              <TextField
                size="small"
                fullWidth
                placeholder="Search by Section Head name, wing title, code, email, or phone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                slotProps={{
                  input: {
                    startAdornment: <SearchIcon fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />,
                  },
                }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                select
                size="small"
                fullWidth
                label="Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <MenuItem value="">All Statuses</MenuItem>
                <MenuItem value="ACTIVE">Active</MenuItem>
                <MenuItem value="INACTIVE">Inactive</MenuItem>
              </TextField>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* Section Heads Table */}
      {loading ? (
        <LoadingState rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadAll} />
      ) : sectionHeads.length === 0 ? (
        <EmptyState
          title="No Section Heads Configured"
          description="Create a Section Head (e.g., Junior Wing Head, Senior Wing Head, Intermediate Head) and assign multiple classes to them."
        />
      ) : (
        <Card sx={{ borderRadius: 0 }}>
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Code</TableCell>
                  <TableCell>Wing / Section Title</TableCell>
                  <TableCell>Section Head</TableCell>
                  <TableCell>Assigned Classes</TableCell>
                  <TableCell align="right">Students</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {sectionHeads.map((sh) => (
                  <TableRow key={sh.id} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight={700} color="primary.main">
                        {sh.code}
                      </Typography>
                      {sh.campus && (
                        <Typography variant="caption" color="text.secondary" display="block">
                          {sh.campus.code}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={700}>
                        {sh.title}
                      </Typography>
                      {sh.description && (
                        <Typography variant="caption" color="text.secondary" display="block">
                          {sh.description}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>
                        {sh.fullName}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" display="block">
                        {sh.phone || '—'} {sh.email ? `· ${sh.email}` : ''}
                      </Typography>
                    </TableCell>
                    <TableCell sx={{ maxWidth: 360 }}>
                      {sh.classes && sh.classes.length > 0 ? (
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                          {sh.classes.map((c) => (
                            <Chip
                              key={c.id}
                              label={`${c.name} (${c.code})`}
                              size="small"
                              color="primary"
                              variant="outlined"
                              sx={{ borderRadius: 0, fontWeight: 600, fontSize: '0.72rem' }}
                            />
                          ))}
                        </Box>
                      ) : (
                        <Typography variant="caption" color="text.secondary">
                          No classes assigned yet
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" fontWeight={700}>
                        {sh.totalStudents || 0}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {sh.totalClasses || 0} class(es)
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <StatusChip status={sh.status} />
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                        <Tooltip title="Edit Section Head & Assigned Classes">
                          <IconButton size="small" color="primary" onClick={() => handleOpenEdit(sh)}>
                            <EditOutlinedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Archive / Delete Section Head">
                          <IconButton size="small" color="error" onClick={() => setDeleteTarget(sh)}>
                            <DeleteOutlineIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        </Card>
      )}

      {/* Add / Edit Section Head Dialog */}
      <FormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editing ? `Edit Section Head — ${editing.code}` : 'Add Section Head'}
        onSubmit={handleSave}
        loading={saving}
        submitLabel={editing ? 'Save Changes' : 'Create Section Head'}
        maxWidth="md"
      >
        <Grid container spacing={2} sx={{ mt: 0.5 }}>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField
              label="Section Head Code"
              fullWidth
              required
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              placeholder="e.g. SH-JUNIOR"
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 8 }}>
            <TextField
              label="Wing / Section Title"
              fullWidth
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Junior Wing Section Head (Playgroup - Grade 5)"
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              select
              label="Link Existing Faculty Member (Optional)"
              fullWidth
              value={form.teacherId}
              onChange={(e) => handleTeacherPick(e.target.value)}
            >
              <MenuItem value="">None (Enter details manually)</MenuItem>
              {teachers.map((t) => (
                <MenuItem key={t.id} value={t.id}>
                  {t.fullName} ({t.teacherCode})
                </MenuItem>
              ))}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              label="Section Head Full Name"
              fullWidth
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField
              label="Phone Number"
              fullWidth
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField
              label="Email Address"
              type="email"
              fullWidth
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField
              select
              label="Status"
              fullWidth
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <MenuItem value="ACTIVE">Active</MenuItem>
              <MenuItem value="INACTIVE">Inactive</MenuItem>
            </TextField>
          </Grid>
          <Grid size={{ xs: 12 }}>
            <Autocomplete
              multiple
              disableCloseOnSelect
              options={classes}
              value={selectedClassObjects}
              onChange={(_, newValue) => setForm({ ...form, classIds: newValue.map((c) => c.id) })}
              getOptionLabel={(opt) => `${opt.name} (${opt.code})`}
              isOptionEqualToValue={(opt, val) => opt.id === val.id}
              renderOption={(props, option, { selected }) => {
                const { key, ...rest } = props;
                return (
                  <li key={key} {...rest}>
                    <Checkbox
                      icon={<CheckBoxOutlineBlankIcon fontSize="small" />}
                      checkedIcon={<CheckBoxIcon fontSize="small" />}
                      style={{ marginRight: 8 }}
                      checked={selected}
                    />
                    <Box>
                      <Typography variant="body2" fontWeight={600}>
                        {option.name} ({option.code})
                      </Typography>
                      {option.sectionHead && option.sectionHead.id !== editing?.id && (
                        <Typography variant="caption" color="warning.main">
                          Currently assigned to: {option.sectionHead.title} ({option.sectionHead.fullName})
                        </Typography>
                      )}
                    </Box>
                  </li>
                );
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Assign Classes Managed by this Section Head"
                  placeholder="Select one or more classes..."
                  helperText="A Section Head can oversee multiple classes. Selecting a class reassigns it to this Section Head."
                />
              )}
            />
          </Grid>
          <Grid size={{ xs: 12 }}>
            <TextField
              label="Description / Responsibilities"
              fullWidth
              multiline
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Grid>
        </Grid>
      </FormDialog>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Archive Section Head"
        message={`Archive "${deleteTarget?.title}" (${deleteTarget?.fullName})? Any classes currently assigned to this Section Head will be unassigned cleanly.`}
        confirmLabel="Archive"
        loading={deleting}
      />

      <Snackbar
        open={toast.open}
        autoHideDuration={4000}
        onClose={() => setToast({ ...toast, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert severity={toast.severity} onClose={() => setToast({ ...toast, open: false })} sx={{ borderRadius: 0 }}>
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
