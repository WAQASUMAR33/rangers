'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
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
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  TableFooter,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import GridViewOutlinedIcon from '@mui/icons-material/GridViewOutlined';
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import PageHeader from '@/components/common/PageHeader';
import DataTable from '@/components/tables/DataTable';
import StatusChip from '@/components/common/StatusChip';
import { LoadingState } from '@/components/common/StateViews';
import { FormDialog, ConfirmationDialog } from '@/components/dialogs/FormDialog';

const DEFAULT_COL_KEY = 'DEFAULT';
const fmt = (v) => `PKR ${Number(v || 0).toLocaleString('en-PK')}`;
const colKeyOf = (categoryId) => (categoryId ? String(categoryId) : DEFAULT_COL_KEY);

export default function AdminFeesPage() {
  const [tab, setTab] = useState(0);
  const [heads, setHeads] = useState([]);
  const [structures, setStructures] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [classes, setClasses] = useState([]);
  const [years, setYears] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  // Fee structure filters
  const [filterYearId, setFilterYearId] = useState('');
  const [filterClassId, setFilterClassId] = useState('');
  const [filterCategoryKey, setFilterCategoryKey] = useState('');

  // Class x Category matrix editor
  const [matrixOpen, setMatrixOpen] = useState(false);
  const [matrixYearId, setMatrixYearId] = useState('');
  const [matrixClassId, setMatrixClassId] = useState('');
  const [matrixValues, setMatrixValues] = useState({});

  // Dialog states
  const [openHead, setOpenHead] = useState(false);
  const [editingHead, setEditingHead] = useState(null);
  const [headForm, setHeadForm] = useState({ name: '', code: '', description: '', defaultAmount: 0, feeType: 'TUITION', frequency: 'RECURRING', status: 'ACTIVE' });

  const [openStruct, setOpenStruct] = useState(false);
  const [editingStruct, setEditingStruct] = useState(null);
  const [structForm, setStructForm] = useState({ name: '', academicYearId: '', classId: '', categoryId: '', status: 'ACTIVE', items: [{ feeHeadId: '', amount: '' }] });

  const [openPolicy, setOpenPolicy] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState(null);
  const [policyForm, setPolicyForm] = useState({ name: '', graceDays: 5, fineType: 'FIXED', fineValue: 500, maxLateFee: 1500, isDefault: false, status: 'ACTIVE' });

  const [deleteTarget, setDeleteTarget] = useState(null); // { url, title, message }

  const loadAll = useCallback(async () => {
    setLoading(true);
    const [hRes, sRes, pRes, cRes, yRes, catRes] = await Promise.all([
      fetch('/api/fees/heads', { credentials: 'include' }),
      fetch('/api/fees/structures', { credentials: 'include' }),
      fetch('/api/fees/late-policies', { credentials: 'include' }),
      fetch('/api/classes', { credentials: 'include' }),
      fetch('/api/academic-years', { credentials: 'include' }),
      fetch('/api/categories', { credentials: 'include' }),
    ]);
    const [hJ, sJ, pJ, cJ, yJ, catJ] = await Promise.all([hRes.json(), sRes.json(), pRes.json(), cRes.json(), yRes.json(), catRes.json()]);
    setHeads(hJ.data || []);
    setStructures(sJ.data || []);
    setPolicies(pJ.data || []);
    setClasses(cJ.data || []);
    setYears(yJ.data || []);
    setCategories((catJ.data || []).filter((c) => c.status !== 'INACTIVE'));
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const activeYearId = (years.find((y) => y.isActive) || years[0])?.id || '';

  useEffect(() => {
    if (!filterYearId && activeYearId) setFilterYearId(String(activeYearId));
  }, [activeYearId, filterYearId]);

  // Matrix columns: Default (All Categories) + each active Student Category
  const matrixColumns = useMemo(
    () => [
      { key: DEFAULT_COL_KEY, categoryId: null, label: 'Default (All Categories)', category: null },
      ...categories.map((c) => ({ key: String(c.id), categoryId: c.id, label: c.name, category: c })),
    ],
    [categories]
  );

  const activeHeads = useMemo(() => heads.filter((h) => h.status !== 'INACTIVE'), [heads]);

  const structuresInYear = useMemo(
    () => structures.filter((s) => !filterYearId || String(s.academicYearId) === String(filterYearId)),
    [structures, filterYearId]
  );

  const visibleColumns = useMemo(
    () => (filterCategoryKey ? matrixColumns.filter((c) => c.key === filterCategoryKey) : matrixColumns),
    [matrixColumns, filterCategoryKey]
  );

  const visibleClasses = useMemo(
    () => classes.filter((c) => !filterClassId || String(c.id) === String(filterClassId)),
    [classes, filterClassId]
  );

  const configuredClassCount = useMemo(
    () => new Set(structuresInYear.map((s) => s.classId)).size,
    [structuresInYear]
  );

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
  const openCreateStruct = (defaults = {}) => {
    setEditingStruct(null);
    setStructForm({
      name: '',
      academicYearId: defaults.academicYearId || filterYearId || activeYearId,
      classId: defaults.classId || '',
      categoryId: defaults.categoryId || '',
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
      categoryId: st.categoryId || '',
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
      const cls = classes.find((c) => String(c.id) === String(structForm.classId));
      const cat = categories.find((c) => String(c.id) === String(structForm.categoryId));
      const yr = years.find((y) => String(y.id) === String(structForm.academicYearId));
      const autoName = `${cls?.name || 'Class'} — ${cat?.name || 'Default (All Categories)'} (${yr?.name || ''})`;
      const url = editingStruct ? `/api/fees/structures/${editingStruct.id}` : '/api/fees/structures';
      const method = editingStruct ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name: structForm.name.trim() || autoName,
          academicYearId: Number(structForm.academicYearId),
          classId: Number(structForm.classId),
          categoryId: structForm.categoryId ? Number(structForm.categoryId) : null,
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

  // --- CLASS x CATEGORY MATRIX EDITOR ---
  const buildMatrixValues = useCallback(
    (classId, yearId) => {
      const values = {};
      structures
        .filter((s) => String(s.classId) === String(classId) && String(s.academicYearId) === String(yearId))
        .forEach((s) => {
          const key = colKeyOf(s.categoryId);
          values[key] = values[key] || {};
          (s.items || []).forEach((it) => {
            values[key][it.feeHeadId] = String(Number(it.amount));
          });
        });
      return values;
    },
    [structures]
  );

  const openMatrix = (classId = '', yearId = '') => {
    const y = yearId || filterYearId || activeYearId;
    setMatrixYearId(String(y || ''));
    setMatrixClassId(classId ? String(classId) : '');
    setMatrixValues(classId ? buildMatrixValues(classId, y) : {});
    setMatrixOpen(true);
  };

  const changeMatrixTarget = (classId, yearId) => {
    setMatrixClassId(classId);
    setMatrixYearId(yearId);
    setMatrixValues(classId && yearId ? buildMatrixValues(classId, yearId) : {});
  };

  const setMatrixCell = (colKey, headId, value) => {
    setMatrixValues((prev) => ({ ...prev, [colKey]: { ...(prev[colKey] || {}), [headId]: value } }));
  };

  const copyDefaultToColumn = (colKey) => {
    setMatrixValues((prev) => ({ ...prev, [colKey]: { ...(prev[DEFAULT_COL_KEY] || {}) } }));
  };

  // Fills each category column from the Default column, applying the category's discount to Tuition heads only
  const autoFillFromCategoryDiscounts = () => {
    setMatrixValues((prev) => {
      const base = prev[DEFAULT_COL_KEY] || {};
      const next = { ...prev };
      matrixColumns
        .filter((c) => c.categoryId)
        .forEach((col) => {
          const cat = col.category;
          const colVals = {};
          activeHeads.forEach((h) => {
            const raw = base[h.id];
            if (raw === undefined || raw === '') return;
            let amt = Number(raw);
            const isTuition = h.feeType === 'TUITION';
            if (isTuition && cat && Number(cat.discountValue) > 0) {
              amt =
                cat.discountType === 'PERCENTAGE'
                  ? amt - (amt * Number(cat.discountValue)) / 100
                  : amt - Number(cat.discountValue);
            }
            colVals[h.id] = String(Math.max(0, Math.round(amt * 100) / 100));
          });
          next[col.key] = colVals;
        });
      return next;
    });
    setToast({ open: true, message: 'Category columns filled from Default using each category discount on Tuition Fee. Review and adjust before saving.', severity: 'info' });
  };

  const columnTotal = (colKey) =>
    activeHeads.reduce((sum, h) => sum + Number(matrixValues[colKey]?.[h.id] || 0), 0);

  const saveMatrix = async () => {
    if (!matrixYearId || !matrixClassId) {
      setToast({ open: true, message: 'Select Academic Year and Class first.', severity: 'warning' });
      return;
    }
    const columns = matrixColumns
      .map((col) => ({
        categoryId: col.categoryId,
        items: activeHeads
          .filter((h) => matrixValues[col.key]?.[h.id] !== undefined && matrixValues[col.key]?.[h.id] !== '')
          .map((h) => ({ feeHeadId: h.id, amount: Number(matrixValues[col.key][h.id]) })),
      }))
      .filter((col) => col.items.some((i) => i.amount > 0));

    if (columns.length === 0) {
      setToast({ open: true, message: 'Enter at least one fee amount before saving.', severity: 'warning' });
      return;
    }
    if (columns.some((c) => c.items.some((i) => Number.isNaN(i.amount) || i.amount < 0))) {
      setToast({ open: true, message: 'Fee amounts must be valid non-negative numbers.', severity: 'warning' });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/fees/structures/matrix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ academicYearId: Number(matrixYearId), classId: Number(matrixClassId), columns }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setMatrixOpen(false);
      setToast({
        open: true,
        message: `Category fee structures saved — ${json.data.created} created, ${json.data.updated} updated.`,
        severity: 'success',
      });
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
        subtitle="Configure different fee structures for every class across all student categories, plus fee heads and late fee policies"
        breadcrumbs={[{ label: 'Admin', href: '/admin/dashboard' }, { label: 'Fee Management' }]}
        action={
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Button variant="outlined" startIcon={<AddIcon />} onClick={openCreateHead}>Fee Head</Button>
            <Button variant="outlined" startIcon={<AddIcon />} onClick={openCreatePolicy}>Late Policy</Button>
            <Button variant="outlined" startIcon={<AddIcon />} onClick={() => openCreateStruct()}>Single Structure</Button>
            <Button variant="contained" startIcon={<GridViewOutlinedIcon />} onClick={() => openMatrix()}>
              Class × Category Matrix
            </Button>
          </Stack>
        }
      />

      <Card sx={{ mb: 2.5 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ borderBottom: '1px solid', borderColor: 'divider', px: 1 }}>
          <Tab label={`Class × Category Structures (${structuresInYear.length})`} />
          <Tab label={`Fee Heads (${heads.length})`} />
          <Tab label={`Late Fee Policies (${policies.length})`} />
        </Tabs>
      </Card>

      {tab === 0 && (
        <Stack spacing={2.5}>
          {/* Filter Bar */}
          <Card sx={{ borderRadius: 0 }}>
            <CardContent sx={{ p: 2 }}>
              <Grid container spacing={2} alignItems="center">
                <Grid size={{ xs: 12, sm: 4 }}>
                  <TextField
                    select
                    size="small"
                    fullWidth
                    label="Academic Session"
                    value={filterYearId}
                    onChange={(e) => setFilterYearId(e.target.value)}
                  >
                    <MenuItem value="">All Sessions</MenuItem>
                    {years.map((y) => (
                      <MenuItem key={y.id} value={String(y.id)}>
                        {y.name} {y.isActive ? '(Active)' : ''}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>
                <Grid size={{ xs: 12, sm: 4 }}>
                  <TextField
                    select
                    size="small"
                    fullWidth
                    label="Filter by Class"
                    value={filterClassId}
                    onChange={(e) => setFilterClassId(e.target.value)}
                  >
                    <MenuItem value="">All Classes ({classes.length})</MenuItem>
                    {classes.map((c) => (
                      <MenuItem key={c.id} value={String(c.id)}>
                        {c.name} ({c.code})
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>
                <Grid size={{ xs: 12, sm: 4 }}>
                  <TextField
                    select
                    size="small"
                    fullWidth
                    label="Filter by Student Category"
                    value={filterCategoryKey}
                    onChange={(e) => setFilterCategoryKey(e.target.value)}
                  >
                    <MenuItem value="">All Categories ({matrixColumns.length})</MenuItem>
                    {matrixColumns.map((col) => (
                      <MenuItem key={col.key} value={col.key}>
                        {col.label}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>
              </Grid>
            </CardContent>
          </Card>

          <Alert severity="info" sx={{ borderRadius: 0 }}>
            <strong>Category-Wise Fee Pricing:</strong> Every class can have a distinct fee structure for each Student Category. When a category-specific structure is configured for a class, vouchers use those exact amounts directly (without double-applying the category discount). If a category has no custom structure for a class, vouchers fall back to that class&apos;s <strong>Default (All Categories)</strong> structure. Configured classes: <strong>{configuredClassCount} / {classes.length}</strong>.
          </Alert>

          {loading ? (
            <LoadingState rows={6} />
          ) : (
            <Card sx={{ borderRadius: 0 }}>
              <Box sx={{ overflowX: 'auto' }}>
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ bgcolor: '#F8FAFC' }}>
                      <TableCell sx={{ fontWeight: 700, minWidth: 170 }}>Class</TableCell>
                      {visibleColumns.map((col) => (
                        <TableCell key={col.key} align="right" sx={{ fontWeight: 700, minWidth: 165 }}>
                          <Typography variant="caption" fontWeight={700} display="block">
                            {col.label}
                          </Typography>
                          {col.category && Number(col.category.discountValue) > 0 && (
                            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
                              Ref:{' '}
                              {col.category.discountType === 'PERCENTAGE'
                                ? `${Number(col.category.discountValue)}%`
                                : fmt(col.category.discountValue)}
                            </Typography>
                          )}
                        </TableCell>
                      ))}
                      <TableCell align="right" sx={{ fontWeight: 700, minWidth: 130 }}>
                        Configure
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {visibleClasses.map((cls) => (
                      <TableRow key={cls.id} hover>
                        <TableCell>
                          <Typography variant="body2" fontWeight={700}>
                            {cls.name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {cls.code}
                          </Typography>
                        </TableCell>
                        {visibleColumns.map((col) => {
                          const st = structuresInYear.find(
                            (s) => s.classId === cls.id && colKeyOf(s.categoryId) === col.key
                          );
                          if (!st) {
                            return (
                              <TableCell key={col.key} align="right">
                                <Button
                                  size="small"
                                  variant="text"
                                  color="inherit"
                                  onClick={() =>
                                    openCreateStruct({
                                      classId: cls.id,
                                      categoryId: col.categoryId ? String(col.categoryId) : '',
                                      academicYearId: filterYearId || activeYearId,
                                    })
                                  }
                                  sx={{ fontSize: '0.74rem', color: 'text.secondary', borderRadius: 0 }}
                                >
                                  + Set
                                </Button>
                              </TableCell>
                            );
                          }
                          const total = (st.items || []).reduce((acc, i) => acc + Number(i.amount || 0), 0);
                          const breakdownTip = (st.items || [])
                            .map((i) => `${i.feeHead?.name || 'Fee'}: ${fmt(i.amount)}`)
                            .join(' | ');
                          return (
                            <TableCell key={col.key} align="right">
                              <Tooltip title={breakdownTip || st.name} arrow>
                                <Box>
                                  <Typography variant="body2" fontWeight={700} color={col.categoryId ? 'secondary.dark' : 'primary.main'}>
                                    {fmt(total)}
                                  </Typography>
                                  <Stack direction="row" spacing={0.25} justifyContent="flex-end" alignItems="center">
                                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem', mr: 0.5 }}>
                                      {(st.items || []).length} head(s)
                                    </Typography>
                                    <IconButton size="small" color="primary" onClick={() => openEditStruct(st)} sx={{ p: 0.25 }}>
                                      <EditOutlinedIcon sx={{ fontSize: 15 }} />
                                    </IconButton>
                                    <IconButton
                                      size="small"
                                      color="error"
                                      sx={{ p: 0.25 }}
                                      onClick={() =>
                                        setDeleteTarget({
                                          url: `/api/fees/structures/${st.id}`,
                                          title: 'Delete Fee Structure',
                                          message: `Delete "${st.name}"?`,
                                        })
                                      }
                                    >
                                      <DeleteOutlineIcon sx={{ fontSize: 15 }} />
                                    </IconButton>
                                  </Stack>
                                </Box>
                              </Tooltip>
                            </TableCell>
                          );
                        })}
                        <TableCell align="right">
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<GridViewOutlinedIcon sx={{ fontSize: '0.9rem !important' }} />}
                            onClick={() => openMatrix(cls.id, filterYearId || activeYearId)}
                            sx={{ borderRadius: 0, fontSize: '0.74rem' }}
                          >
                            Matrix
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Box>
            </Card>
          )}
        </Stack>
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

      {/* Fee Structure Create / Edit Dialog (Class + Student Category) */}
      <FormDialog
        open={openStruct}
        onClose={() => setOpenStruct(false)}
        title={editingStruct ? 'Edit Class × Category Fee Structure' : 'Create Class × Category Fee Structure'}
        onSubmit={saveStruct}
        submitLabel={editingStruct ? 'Update Structure' : 'Create Structure'}
        loading={saving}
        maxWidth="md"
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                size="small"
                select
                label="Academic Year"
                value={structForm.academicYearId}
                onChange={(e) => setStructForm({ ...structForm, academicYearId: e.target.value })}
                required
                fullWidth
              >
                {years.map((y) => <MenuItem key={y.id} value={y.id}>{y.name}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                size="small"
                select
                label="Class"
                value={structForm.classId}
                onChange={(e) => setStructForm({ ...structForm, classId: e.target.value })}
                required
                fullWidth
              >
                {classes.map((c) => <MenuItem key={c.id} value={c.id}>{c.name} ({c.code})</MenuItem>)}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                size="small"
                select
                label="Student Category"
                value={structForm.categoryId}
                onChange={(e) => setStructForm({ ...structForm, categoryId: e.target.value })}
                fullWidth
                helperText="Select a specific category for custom pricing, or Default for all categories"
              >
                <MenuItem value="">Default (All Categories)</MenuItem>
                {categories.map((cat) => (
                  <MenuItem key={cat.id} value={String(cat.id)}>
                    {cat.name}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                size="small"
                label="Structure Name (Optional — auto-generated if blank)"
                value={structForm.name}
                onChange={(e) => setStructForm({ ...structForm, name: e.target.value })}
                placeholder="e.g. Grade 1 — Merit Scholarship (2026-2027)"
                fullWidth
              />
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

      {/* Class x Student Category Matrix Editor Dialog */}
      <FormDialog
        open={matrixOpen}
        onClose={() => setMatrixOpen(false)}
        title="Configure Class × Student Category Fee Matrix"
        onSubmit={saveMatrix}
        submitLabel="Save All Category Structures"
        loading={saving}
        maxWidth="lg"
      >
        <Stack spacing={2.25} sx={{ pt: 1 }}>
          <Grid container spacing={2} alignItems="center">
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                select
                size="small"
                fullWidth
                label="Academic Session"
                value={matrixYearId}
                onChange={(e) => changeMatrixTarget(matrixClassId, e.target.value)}
                required
              >
                {years.map((y) => (
                  <MenuItem key={y.id} value={String(y.id)}>
                    {y.name} {y.isActive ? '(Active)' : ''}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                select
                size="small"
                fullWidth
                label="Select Class"
                value={matrixClassId}
                onChange={(e) => changeMatrixTarget(e.target.value, matrixYearId)}
                required
              >
                {classes.map((c) => (
                  <MenuItem key={c.id} value={String(c.id)}>
                    {c.name} ({c.code})
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Button
                fullWidth
                variant="outlined"
                color="secondary"
                startIcon={<AutoFixHighIcon />}
                onClick={autoFillFromCategoryDiscounts}
                disabled={!matrixClassId}
                sx={{ height: 40, borderRadius: 0 }}
              >
                Auto-Fill From Default
              </Button>
            </Grid>
          </Grid>

          {!matrixClassId ? (
            <Alert severity="info" sx={{ borderRadius: 0 }}>
              Select a Class above to enter fee amounts for each Student Category side by side.
            </Alert>
          ) : (
            <Box sx={{ overflowX: 'auto', border: '1px solid', borderColor: 'divider' }}>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: '#F8FAFC' }}>
                    <TableCell sx={{ fontWeight: 700, minWidth: 180 }}>Fee Head</TableCell>
                    {matrixColumns.map((col) => (
                      <TableCell key={col.key} sx={{ fontWeight: 700, minWidth: 150 }}>
                        <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={0.5}>
                          <Typography variant="caption" fontWeight={700} noWrap>
                            {col.label}
                          </Typography>
                          {col.categoryId && (
                            <Tooltip title="Copy Default column into this category">
                              <IconButton size="small" onClick={() => copyDefaultToColumn(col.key)} sx={{ p: 0.25 }}>
                                <ContentCopyOutlinedIcon sx={{ fontSize: 14 }} />
                              </IconButton>
                            </Tooltip>
                          )}
                        </Stack>
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {activeHeads.map((h) => (
                    <TableRow key={h.id} hover>
                      <TableCell>
                        <Typography variant="body2" fontWeight={600}>
                          {h.name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {h.feeType} · {h.frequency === 'RECURRING' ? 'Monthly' : 'One-Time'}
                        </Typography>
                      </TableCell>
                      {matrixColumns.map((col) => (
                        <TableCell key={col.key}>
                          <TextField
                            size="small"
                            type="number"
                            fullWidth
                            placeholder="0"
                            value={matrixValues[col.key]?.[h.id] ?? ''}
                            onChange={(e) => setMatrixCell(col.key, h.id, e.target.value)}
                            inputProps={{ min: 0 }}
                          />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow sx={{ bgcolor: '#F1F5F9' }}>
                    <TableCell sx={{ fontWeight: 800, color: 'text.primary' }}>Total Monthly / Package</TableCell>
                    {matrixColumns.map((col) => (
                      <TableCell key={col.key} sx={{ fontWeight: 800, color: 'primary.main' }}>
                        {fmt(columnTotal(col.key))}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableFooter>
              </Table>
            </Box>
          )}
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
