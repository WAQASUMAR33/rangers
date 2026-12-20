'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Box,
  Button,
  IconButton,
  Tabs,
  Tab,
  Card,
  CardContent,
  Stack,
  TextField,
  MenuItem,
  Chip,
  Alert,
  Snackbar,
  Typography,
  Grid2 as Grid,
  Divider,
  Tooltip,
  FormControlLabel,
  Switch,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import PageHeader from '@/components/common/PageHeader';
import DataTable from '@/components/tables/DataTable';
import StatusChip from '@/components/common/StatusChip';
import { FormDialog, ConfirmationDialog } from '@/components/dialogs/FormDialog';

export default function AdminFeesPage() {
  const [tab, setTab] = useState(0);
  const [heads, setHeads] = useState([]);
  const [structures, setStructures] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [classes, setClasses] = useState([]);
  const [years, setYears] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  // Dialog states
  const [openHead, setOpenHead] = useState(false);
  const [editingHead, setEditingHead] = useState(null);
  const [headForm, setHeadForm] = useState({ name: '', code: '', description: '', defaultAmount: 0, feeType: 'TUITION', frequency: 'RECURRING', status: 'ACTIVE' });

  const [openStruct, setOpenStruct] = useState(false);
  const [editingStruct, setEditingStruct] = useState(null);
  const [structForm, setStructForm] = useState({ name: '', academicYearId: '', classId: '', status: 'ACTIVE', items: [{ feeHeadId: '', amount: '' }] });

  const [openPolicy, setOpenPolicy] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState(null);
  const [policyForm, setPolicyForm] = useState({ name: '', graceDays: 5, fineType: 'FIXED', fineValue: 500, maxLateFee: 1500, isDefault: false, status: 'ACTIVE' });

  const [deleteTarget, setDeleteTarget] = useState(null); // { url, title, message }

  const loadAll = useCallback(async () => {
    setLoading(true);
    const [hRes, sRes, pRes, cRes, yRes] = await Promise.all([
      fetch('/api/fees/heads', { credentials: 'include' }),
      fetch('/api/fees/structures', { credentials: 'include' }),
      fetch('/api/fees/late-policies', { credentials: 'include' }),
      fetch('/api/classes', { credentials: 'include' }),
      fetch('/api/academic-years', { credentials: 'include' }),
    ]);
    const [hJ, sJ, pJ, cJ, yJ] = await Promise.all([hRes.json(), sRes.json(), pRes.json(), cRes.json(), yRes.json()]);
    setHeads(hJ.data || []);
    setStructures(sJ.data || []);
    setPolicies(pJ.data || []);
    setClasses(cJ.data || []);
    setYears(yJ.data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const activeYearId = (years.find((y) => y.isActive) || years[0])?.id || '';

  // --- FEE HEAD CRUD ---
  const openCreateHead = () => {
    setEditingHead(null);
    setHeadForm({ name: '', code: '', description: '', defaultAmount: 0, feeType: 'TUITION', frequency: 'RECURRING', status: 'ACTIVE' });
    setOpenHead(true);
  };
  const openEditHead = (row) => {
    setEditingHead(row);
    setHeadForm({
      name: row.name,
      code: row.code,
      description: row.description || '',
      defaultAmount: Number(row.defaultAmount),
      feeType: row.feeType,
      frequency: row.frequency,
      status: row.status,
    });
    setOpenHead(true);
  };
  const saveHead = async () => {
    setSaving(true);
    try {
      const url = editingHead ? `/api/fees/heads/${editingHead.id}` : '/api/fees/heads';
      const method = editingHead ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(headForm),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setOpenHead(false);
      setToast({ open: true, message: editingHead ? 'Fee head updated' : 'Fee head created', severity: 'success' });
      loadAll();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  // --- FEE STRUCTURE CRUD ---
  const openCreateStruct = () => {
    setEditingStruct(null);
    setStructForm({
      name: '',
      academicYearId: activeYearId,
      classId: '',
      status: 'ACTIVE',
      items: [{ feeHeadId: heads[0]?.id || '', amount: heads[0]?.defaultAmount || 0 }],
    });
    setOpenStruct(true);
  };
  const openEditStruct = (st) => {
    setEditingStruct(st);
    setStructForm({
      name: st.name,
      academicYearId: st.academicYearId,
      classId: st.classId,
      status: st.status,
      items: (st.items || []).map((i) => ({ feeHeadId: i.feeHeadId, amount: Number(i.amount) })),
    });
    setOpenStruct(true);
  };
  const saveStruct = async () => {
    setSaving(true);
    try {
      const validItems = structForm.items
        .filter((it) => it.feeHeadId)
        .map((it) => ({ feeHeadId: Number(it.feeHeadId), amount: Number(it.amount || 0) }));
      const url = editingStruct ? `/api/fees/structures/${editingStruct.id}` : '/api/fees/structures';
      const method = editingStruct ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name: structForm.name,
          academicYearId: Number(structForm.academicYearId),
          classId: Number(structForm.classId),
          status: structForm.status,
          items: validItems,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setOpenStruct(false);
      setToast({ open: true, message: editingStruct ? 'Fee structure updated' : 'Fee structure created', severity: 'success' });
      loadAll();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  // --- LATE FEE POLICY CRUD ---
  const openCreatePolicy = () => {
    setEditingPolicy(null);
    setPolicyForm({ name: '', graceDays: 5, fineType: 'FIXED', fineValue: 500, maxLateFee: 1500, isDefault: false, status: 'ACTIVE' });
    setOpenPolicy(true);
  };
  const openEditPolicy = (row) => {
    setEditingPolicy(row);
    setPolicyForm({
      name: row.name,
      graceDays: row.graceDays,
      fineType: row.fineType,
      fineValue: Number(row.fineValue),
      maxLateFee: row.maxLateFee != null ? Number(row.maxLateFee) : '',
      isDefault: Boolean(row.isDefault),
      status: row.status,
    });
    setOpenPolicy(true);
  };
  const savePolicy = async () => {
    setSaving(true);
    try {
      const url = editingPolicy ? `/api/fees/late-policies/${editingPolicy.id}` : '/api/fees/late-policies';
      const method = editingPolicy ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(policyForm),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setOpenPolicy(false);
      setToast({ open: true, message: editingPolicy ? 'Late fee policy updated' : 'Late fee policy created', severity: 'success' });
      loadAll();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  // --- UNIVERSAL DELETE HANDLER ---
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await fetch(deleteTarget.url, { method: 'DELETE', credentials: 'include' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setDeleteTarget(null);
      setToast({ open: true, message: 'Record deleted successfully', severity: 'success' });
      loadAll();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const headCols = [
    { field: 'code', headerName: 'Code', width: 120 },
    { field: 'name', headerName: 'Fee Head Name', flex: 1, minWidth: 180 },
    { field: 'feeType', headerName: 'Type', width: 120 },
    { field: 'frequency', headerName: 'Frequency', width: 120 },
    { field: 'defaultAmount', headerName: 'Default Amount', width: 145, valueFormatter: (v) => `PKR ${Number(v).toLocaleString()}` },
    { field: 'status', headerName: 'Status', width: 110, renderCell: (p) => <StatusChip status={p.value} /> },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 110,
      sortable: false,
      renderCell: (p) => (
        <Stack direction="row" spacing={0.5}>
          <Tooltip title="Edit Fee Head">
            <IconButton size="small" color="primary" onClick={() => openEditHead(p.row)}>
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete Fee Head">
            <IconButton
              size="small"
              color="error"
              onClick={() =>
                setDeleteTarget({
                  url: `/api/fees/heads/${p.row.id}`,
                  title: 'Delete Fee Head',
                  message: `Are you sure you want to delete "${p.row.name}"?`,
                })
              }
            >
              <DeleteOutlineIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>
      ),
    },
  ];

  const policyCols = [
    { field: 'name', headerName: 'Policy Name', flex: 1, minWidth: 200 },
    { field: 'graceDays', headerName: 'Grace Days', width: 110 },
    { field: 'fineType', headerName: 'Fine Type', width: 115 },
    { field: 'fineValue', headerName: 'Fine Value', width: 125, valueFormatter: (v, r) => (r.fineType === 'PERCENTAGE' ? `${Number(v)}%` : `PKR ${Number(v)}`) },
    { field: 'maxLateFee', headerName: 'Max Cap', width: 120, valueFormatter: (v) => (v ? `PKR ${Number(v)}` : 'No Cap') },
    { field: 'status', headerName: 'Status', width: 110, renderCell: (p) => <StatusChip status={p.value} /> },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 110,
      sortable: false,
      renderCell: (p) => (
        <Stack direction="row" spacing={0.5}>
          <Tooltip title="Edit Policy">
            <IconButton size="small" color="primary" onClick={() => openEditPolicy(p.row)}>
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete Policy">
            <IconButton
              size="small"
              color="error"
              onClick={() =>
                setDeleteTarget({
                  url: `/api/fees/late-policies/${p.row.id}`,
                  title: 'Delete Late Fee Policy',
                  message: `Are you sure you want to delete "${p.row.name}"?`,
                })
              }
            >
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
        title="Fee Configuration Engine"
        subtitle="Create, edit, and manage fee heads, class-wise fee structures, and late fee policies"
        breadcrumbs={[{ label: 'Admin', href: '/admin/dashboard' }, { label: 'Fee Management' }]}
        action={
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" startIcon={<AddIcon />} onClick={openCreateHead}>Fee Head</Button>
            <Button variant="outlined" startIcon={<AddIcon />} onClick={openCreatePolicy}>Late Policy</Button>
            <Button variant="contained" startIcon={<AddIcon />} onClick={openCreateStruct}>Fee Structure</Button>
          </Stack>
        }
      />

      <Card sx={{ mb: 2.5 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ borderBottom: '1px solid', borderColor: 'divider', px: 1 }}>
          <Tab label={`Fee Structures (${structures.length})`} />
          <Tab label={`Fee Heads (${heads.length})`} />
          <Tab label={`Late Fee Policies (${policies.length})`} />
        </Tabs>
      </Card>

      {tab === 0 && (
        <Grid container spacing={2}>
          {structures.map((st) => {
            const total = (st.items || []).reduce((acc, i) => acc + Number(i.amount || 0), 0);
            return (
              <Grid size={{ xs: 12, md: 6 }} key={st.id}>
                <Card>
                  <CardContent>
                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" sx={{ mb: 1 }}>
                      <Box>
                        <Typography variant="h6">{st.name}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          Class: {st.class?.name} · Session: {st.academicYear?.name} · Total: <strong>PKR {total.toLocaleString()}</strong>
                        </Typography>
                      </Box>
                      <Stack direction="row" spacing={0.5} alignItems="center">
                        <StatusChip status={st.status} />
                        <Tooltip title="Edit Fee Structure">
                          <IconButton size="small" color="primary" onClick={() => openEditStruct(st)}>
                            <EditOutlinedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete Fee Structure">
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() =>
                              setDeleteTarget({
                                url: `/api/fees/structures/${st.id}`,
                                title: 'Delete Fee Structure',
                                message: `Delete "${st.name}"?`,
                              })
                            }
                          >
                            <DeleteOutlineIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    </Stack>
                    <Divider sx={{ my: 1.25 }} />
                    <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                      {(st.items || []).map((it) => (
                        <Chip key={it.id} label={`${it.feeHead?.name}: PKR ${Number(it.amount).toLocaleString()}`} size="small" variant="outlined" />
                      ))}
                    </Stack>
                  </CardContent>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      )}

      {tab === 1 && <DataTable rows={heads} columns={headCols} loading={loading} />}
      {tab === 2 && <DataTable rows={policies} columns={policyCols} loading={loading} />}

      {/* Fee Head Create / Edit Dialog */}
      <FormDialog
        open={openHead}
        onClose={() => setOpenHead(false)}
        title={editingHead ? 'Edit Fee Head' : 'Create Fee Head'}
        onSubmit={saveHead}
        submitLabel={editingHead ? 'Update Fee Head' : 'Create Fee Head'}
        loading={saving}
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField label="Fee Head Name" value={headForm.name} onChange={(e) => setHeadForm({ ...headForm, name: e.target.value })} required fullWidth />
          <TextField label="Code" value={headForm.code} onChange={(e) => setHeadForm({ ...headForm, code: e.target.value })} required fullWidth />
          <TextField label="Default Amount (PKR)" type="number" value={headForm.defaultAmount} onChange={(e) => setHeadForm({ ...headForm, defaultAmount: e.target.value })} required fullWidth />
          <TextField select label="Fee Type" value={headForm.feeType} onChange={(e) => setHeadForm({ ...headForm, feeType: e.target.value })} fullWidth>
            {['TUITION', 'ADMISSION', 'ANNUAL', 'EXAM', 'LAB', 'LIBRARY', 'TRANSPORT', 'OTHER'].map((t) => (
              <MenuItem key={t} value={t}>{t}</MenuItem>
            ))}
          </TextField>
          <TextField select label="Frequency" value={headForm.frequency} onChange={(e) => setHeadForm({ ...headForm, frequency: e.target.value })} fullWidth>
            <MenuItem value="RECURRING">Recurring (Monthly)</MenuItem>
            <MenuItem value="ONE_TIME">One-Time</MenuItem>
          </TextField>
          {editingHead && (
            <TextField select label="Status" value={headForm.status} onChange={(e) => setHeadForm({ ...headForm, status: e.target.value })} fullWidth>
              <MenuItem value="ACTIVE">Active</MenuItem>
              <MenuItem value="INACTIVE">Inactive</MenuItem>
            </TextField>
          )}
        </Stack>
      </FormDialog>

      {/* Fee Structure Create / Edit Dialog (Multi-item!) */}
      <FormDialog
        open={openStruct}
        onClose={() => setOpenStruct(false)}
        title={editingStruct ? 'Edit Class Fee Structure' : 'Create Class Fee Structure'}
        onSubmit={saveStruct}
        submitLabel={editingStruct ? 'Update Structure' : 'Create Structure'}
        loading={saving}
        maxWidth="md"
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField label="Structure Name" value={structForm.name} onChange={(e) => setStructForm({ ...structForm, name: e.target.value })} required fullWidth />
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField select label="Academic Year" value={structForm.academicYearId} onChange={(e) => setStructForm({ ...structForm, academicYearId: e.target.value })} required fullWidth>
                {years.map((y) => <MenuItem key={y.id} value={y.id}>{y.name}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField select label="Class" value={structForm.classId} onChange={(e) => setStructForm({ ...structForm, classId: e.target.value })} required fullWidth>
                {classes.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
              </TextField>
            </Grid>
          </Grid>

          <Divider />
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography variant="subtitle2">Fee Head Breakdown</Typography>
            <Button
              size="small"
              startIcon={<AddIcon />}
              onClick={() => setStructForm((p) => ({ ...p, items: [...p.items, { feeHeadId: '', amount: 0 }] }))}
            >
              Add Fee Head
            </Button>
          </Stack>

          {structForm.items.map((item, idx) => (
            <Stack direction="row" spacing={1.5} key={idx} alignItems="center">
              <TextField
                select
                size="small"
                label="Fee Head"
                value={item.feeHeadId}
                onChange={(e) => {
                  const next = [...structForm.items];
                  const selected = heads.find((h) => h.id === Number(e.target.value));
                  next[idx] = { feeHeadId: e.target.value, amount: next[idx].amount || selected?.defaultAmount || 0 };
                  setStructForm({ ...structForm, items: next });
                }}
                fullWidth
                required
              >
                {heads.map((h) => <MenuItem key={h.id} value={h.id}>{h.name}</MenuItem>)}
              </TextField>
              <TextField
                size="small"
                label="Amount (PKR)"
                type="number"
                value={item.amount}
                onChange={(e) => {
                  const next = [...structForm.items];
                  next[idx] = { ...next[idx], amount: e.target.value };
                  setStructForm({ ...structForm, items: next });
                }}
                sx={{ width: 180 }}
                required
              />
              {structForm.items.length > 1 && (
                <IconButton
                  size="small"
                  color="error"
                  onClick={() => setStructForm({ ...structForm, items: structForm.items.filter((_, i) => i !== idx) })}
                >
                  <DeleteOutlineIcon fontSize="small" />
                </IconButton>
              )}
            </Stack>
          ))}
        </Stack>
      </FormDialog>

      {/* Late Policy Create / Edit Dialog */}
      <FormDialog
        open={openPolicy}
        onClose={() => setOpenPolicy(false)}
        title={editingPolicy ? 'Edit Late Fee Policy' : 'Create Late Fee Policy'}
        onSubmit={savePolicy}
        submitLabel={editingPolicy ? 'Update Policy' : 'Create Policy'}
        loading={saving}
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField label="Policy Name" value={policyForm.name} onChange={(e) => setPolicyForm({ ...policyForm, name: e.target.value })} required fullWidth />
          <TextField label="Grace Period (Days)" type="number" value={policyForm.graceDays} onChange={(e) => setPolicyForm({ ...policyForm, graceDays: e.target.value })} required fullWidth />
          <TextField select label="Fine Type" value={policyForm.fineType} onChange={(e) => setPolicyForm({ ...policyForm, fineType: e.target.value })} fullWidth>
            <MenuItem value="FIXED">Fixed Amount (PKR)</MenuItem>
            <MenuItem value="PERCENTAGE">Percentage (%)</MenuItem>
            <MenuItem value="DAILY">Daily Fine (PKR / day)</MenuItem>
          </TextField>
          <TextField label="Fine Value" type="number" value={policyForm.fineValue} onChange={(e) => setPolicyForm({ ...policyForm, fineValue: e.target.value })} required fullWidth />
          <TextField label="Maximum Late Fee Cap (PKR)" type="number" value={policyForm.maxLateFee} onChange={(e) => setPolicyForm({ ...policyForm, maxLateFee: e.target.value })} fullWidth />
          <FormControlLabel
            control={<Switch checked={policyForm.isDefault} onChange={(e) => setPolicyForm({ ...policyForm, isDefault: e.target.checked })} />}
            label="Set as Default Policy"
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
