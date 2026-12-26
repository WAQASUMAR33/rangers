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
  Chip,
  IconButton,
  Tooltip,
  Alert,
  Snackbar,
  Autocomplete,
  Checkbox,
  InputAdornment,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import SearchIcon from '@mui/icons-material/Search';
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank';
import CheckBoxIcon from '@mui/icons-material/CheckBox';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import SupervisorAccountOutlinedIcon from '@mui/icons-material/SupervisorAccountOutlined';
import ClassOutlinedIcon from '@mui/icons-material/ClassOutlined';
import PeopleOutlineIcon from '@mui/icons-material/PeopleOutline';
import PageHeader from '@/components/common/PageHeader';
import StatisticsCard from '@/components/dashboard/StatisticsCard';
import StatusChip from '@/components/common/StatusChip';
import { FormDialog, ConfirmationDialog } from '@/components/dialogs/FormDialog';
import { LoadingState, ErrorState, EmptyState } from '@/components/common/StateViews';

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
];

const EMPTY_FORM = {
  code: '',
  name: '',
  description: '',
  vpId: '',
  status: 'ACTIVE',
  classIds: [],
};

function toWingCode(name) {
  const slug = name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!slug) return '';
  return (slug.startsWith('WING-') ? slug : `WING-${slug}`).slice(0, 30);
}

export default function WingsManagementPage() {
  const [wings, setWings] = useState([]);
  const [classes, setClasses] = useState([]);
  const [vps, setVps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [codeTouched, setCodeTouched] = useState(false);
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
      if (statusFilter?.value) qs.set('status', statusFilter.value);

      const [wRes, cRes, vpRes] = await Promise.all([
        fetch(`/api/wings?${qs.toString()}`, { credentials: 'include' }),
        fetch('/api/classes', { credentials: 'include' }),
        // Fetch ONLY Vice Principals (VP) for Wing leadership
        fetch('/api/teachers?status=ACTIVE&staffCategoryCode=VICE_PRINCIPAL', { credentials: 'include' }),
      ]);
      const [wJson, cJson, vpJson] = await Promise.all([wRes.json(), cRes.json(), vpRes.json()]);
      if (!wRes.ok) throw new Error(wJson.message || 'Failed to load wings');

      setWings(wJson.data || []);
      setClasses(cJson.data || []);
      setVps(vpJson.data || []);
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
    setCodeTouched(false);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  };

  const handleOpenEdit = (wing) => {
    setEditing(wing);
    setCodeTouched(true);
    setForm({
      code: wing.code || '',
      name: wing.name || '',
      description: wing.description || '',
      vpId: wing.vpId ? String(wing.vpId) : '',
      status: wing.status || 'ACTIVE',
      classIds: (wing.classes || []).map((c) => c.id),
    });
    setDialogOpen(true);
  };

  const handleNameChange = (value) => {
    setForm((prev) => ({
      ...prev,
      name: value,
      code: !editing && !codeTouched ? toWingCode(value) : prev.code,
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const url = editing ? `/api/wings/${editing.id}` : '/api/wings';
      const method = editing ? 'PUT' : 'POST';
      const payload = {
        ...form,
        vpId: form.vpId || null,
        classIds: form.classIds || [],
      };
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to save wing');
      setDialogOpen(false);
      setToast({
        open: true,
        message: editing ? 'Wing updated successfully.' : 'Wing created successfully.',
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
      const res = await fetch(`/api/wings/${deleteTarget.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to delete wing');
      setDeleteTarget(null);
      setToast({ open: true, message: 'Wing deleted successfully.', severity: 'success' });
      loadAll();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  const totalClassesAssigned = wings.reduce((sum, w) => sum + (w.totalClasses || 0), 0);
  const totalStudentsCovered = wings.reduce((sum, w) => sum + (w.totalStudents || 0), 0);
  const assignedVpsCount = new Set(wings.filter((w) => w.vpId).map((w) => w.vpId)).size;

  return (
    <Box>
      <PageHeader
        title="Wings Management"
        subtitle="Organize school wings led by Vice Principals (VP) and assign classes to each wing"
        breadcrumbs={[{ label: 'Admin', href: '/admin/dashboard' }, { label: 'Wings Management' }]}
        action={
          <Button variant="contained" startIcon={<AddIcon />} onClick={handleOpenAdd}>
            Add Wing
          </Button>
        }
      />

      {/* KPI Cards */}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatisticsCard
            title="Total Wings"
            value={wings.length}
            icon={<AccountTreeOutlinedIcon />}
            color="primary.main"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatisticsCard
            title="Assigned VPs"
            value={assignedVpsCount}
            icon={<SupervisorAccountOutlinedIcon />}
            color="secondary.main"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatisticsCard
            title="Classes in Wings"
            value={`${totalClassesAssigned} / ${classes.length}`}
            icon={<ClassOutlinedIcon />}
            color="info.main"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatisticsCard
            title="Students Covered"
            value={totalStudentsCovered.toLocaleString()}
            icon={<PeopleOutlineIcon />}
            color="success.main"
          />
        </Grid>
      </Grid>

      {/* Filter Bar */}
      <Card sx={{ mb: 2.5 }}>
        <CardContent sx={{ py: 1.75, '&:last-child': { pb: 1.75 } }}>
          <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap alignItems="center">
            <TextField
              size="small"
              placeholder="Search wing name, code, or VP..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              sx={{ minWidth: 260 }}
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
              options={STATUS_OPTIONS}
              value={statusFilter}
              onChange={(_, val) => setStatusFilter(val)}
              getOptionLabel={(opt) => opt.label}
              isOptionEqualToValue={(opt, val) => opt.value === val.value}
              sx={{ minWidth: 150 }}
              renderInput={(params) => <TextField {...params} label="Status" />}
            />

            {(search || statusFilter) && (
              <Button
                size="small"
                color="inherit"
                onClick={() => {
                  setSearch('');
                  setStatusFilter(null);
                }}
              >
                Clear
              </Button>
            )}
          </Stack>
        </CardContent>
      </Card>

      {/* Wings Table */}
      {loading ? (
        <LoadingState rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadAll} />
      ) : wings.length === 0 ? (
        <EmptyState
          title="No Wings Created Yet"
          description="Create your first Wing (e.g. Junior Wing, Middle Wing, Senior Wing, College Wing), assign a Vice Principal (VP), and map classes to it."
          action={
            <Button variant="contained" startIcon={<AddIcon />} onClick={handleOpenAdd}>
              Create First Wing
            </Button>
          }
        />
      ) : (
        <Card>
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: '#F8FAFC' }}>
                  <TableCell sx={{ fontWeight: 700 }}>Code</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Wing Name</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Vice Principal (VP)</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Assigned Classes</TableCell>
                  <TableCell sx={{ fontWeight: 700 }} align="right">Sections</TableCell>
                  <TableCell sx={{ fontWeight: 700 }} align="right">Students</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                  <TableCell sx={{ fontWeight: 700 }} align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {wings.map((wing) => (
                  <TableRow key={wing.id} hover>
                    <TableCell>
                      <Chip label={wing.code} size="small" variant="outlined" color="primary" />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={700}>
                        {wing.name}
                      </Typography>
                      {wing.description && (
                        <Typography variant="caption" color="text.secondary">
                          {wing.description}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      {wing.vp ? (
                        <Box>
                          <Typography variant="body2" fontWeight={600}>
                            {wing.vp.fullName}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {wing.vp.teacherCode} · {wing.vp.mobile}
                          </Typography>
                        </Box>
                      ) : (
                        <Chip label="VP Unassigned" size="small" variant="outlined" />
                      )}
                    </TableCell>
                    <TableCell sx={{ maxWidth: 360 }}>
                      <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                        {(wing.classes || []).length === 0 ? (
                          <Typography variant="caption" color="text.secondary">
                            No classes assigned
                          </Typography>
                        ) : (
                          wing.classes.map((c) => (
                            <Chip
                              key={c.id}
                              label={`${c.name} (${c._count?.students || 0})`}
                              size="small"
                              variant="outlined"
                              color="secondary"
                            />
                          ))
                        )}
                      </Stack>
                    </TableCell>
                    <TableCell align="right">{wing.totalSections || 0}</TableCell>
                    <TableCell align="right">
                      <strong>{(wing.totalStudents || 0).toLocaleString()}</strong>
                    </TableCell>
                    <TableCell>
                      <StatusChip status={wing.status} />
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                        <Tooltip title="Edit Wing">
                          <IconButton size="small" color="primary" onClick={() => handleOpenEdit(wing)}>
                            <EditOutlinedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete Wing">
                          <IconButton size="small" color="error" onClick={() => setDeleteTarget(wing)}>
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

      {/* Create / Edit Wing Dialog */}
      <FormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editing ? 'Edit Wing' : 'Create New Wing'}
        onSubmit={handleSave}
        submitLabel={editing ? 'Update Wing' : 'Create Wing'}
        loading={saving}
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            label="Wing Name"
            placeholder="e.g. Junior Wing, Middle Wing, Senior Wing, College Wing"
            value={form.name}
            onChange={(e) => handleNameChange(e.target.value)}
            required
            fullWidth
          />

          <TextField
            label="Wing Code"
            placeholder="e.g. WING-JUNIOR, WING-SENIOR"
            value={form.code}
            onChange={(e) => {
              setCodeTouched(true);
              setForm({ ...form, code: e.target.value.toUpperCase() });
            }}
            helperText="Unique uppercase identifier"
            required
            fullWidth
          />

          <Autocomplete
            options={vps}
            value={vps.find((vp) => String(vp.id) === String(form.vpId)) || null}
            onChange={(_, val) => setForm({ ...form, vpId: val ? String(val.id) : '' })}
            getOptionLabel={(opt) => `${opt.fullName} (${opt.teacherCode})`}
            isOptionEqualToValue={(opt, val) => opt.id === val.id}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Vice Principal (VP)"
                placeholder="Type to search VP..."
                helperText="Showing active staff in Vice Principal (VICE_PRINCIPAL) category"
                fullWidth
              />
            )}
          />

          <Autocomplete
            multiple
            disableCloseOnSelect
            options={classes}
            value={classes.filter((c) => (form.classIds || []).includes(c.id))}
            onChange={(_, val) => setForm({ ...form, classIds: val.map((c) => c.id) })}
            getOptionLabel={(opt) =>
              `${opt.name} (${opt.code})${opt.wing && (!editing || opt.wing.id !== editing.id) ? ` — Currently in ${opt.wing.name}` : ''}`
            }
            isOptionEqualToValue={(opt, val) => opt.id === val.id}
            renderOption={(props, option, { selected }) => {
              const { key, ...rest } = props;
              return (
                <li key={key} {...rest}>
                  <Checkbox
                    icon={<CheckBoxOutlineBlankIcon fontSize="small" />}
                    checkedIcon={<CheckBoxIcon fontSize="small" />}
                    checked={selected}
                    sx={{ mr: 1 }}
                  />
                  {option.name} ({option.code})
                  {option.wing && (!editing || option.wing.id !== editing.id)
                    ? ` — ${option.wing.name}`
                    : ''}
                </li>
              );
            }}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Assign Classes to this Wing"
                placeholder="Search and select classes..."
                helperText="Select one or more classes managed under this wing"
                fullWidth
              />
            )}
          />

          <TextField
            label="Description"
            placeholder="Optional notes about this wing"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            multiline
            rows={2}
            fullWidth
          />

          {editing && (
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

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Wing"
        message={`Delete wing "${deleteTarget?.name}"? Assigned classes will be unlinked from this wing but remain intact.`}
        confirmLabel="Delete"
        loading={deleting}
      />

      <Snackbar open={toast.open} autoHideDuration={4000} onClose={() => setToast({ ...toast, open: false })}>
        <Alert severity={toast.severity}>{toast.message}</Alert>
      </Snackbar>
    </Box>
  );
}
