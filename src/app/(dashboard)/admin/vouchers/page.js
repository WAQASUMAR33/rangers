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
  Alert,
  Snackbar,
  Card,
  CardContent,
  Typography,
  Divider,
} from '@mui/material';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import PrintIcon from '@mui/icons-material/Print';
import PreviewIcon from '@mui/icons-material/Preview';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import dayjs from 'dayjs';
import PageHeader from '@/components/common/PageHeader';
import DataTable from '@/components/tables/DataTable';
import StatusChip from '@/components/common/StatusChip';
import { FormDialog, ConfirmationDialog } from '@/components/dialogs/FormDialog';

export default function AdminVouchersPage() {
  const [vouchers, setVouchers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [openGen, setOpenGen] = useState(false);
  const [preview, setPreview] = useState(null);
  const [editingVoucher, setEditingVoucher] = useState(null);
  const [editForm, setEditForm] = useState({ dueDate: '', status: 'UNPAID', instructions: '' });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  const [genForm, setGenForm] = useState({
    billingMonth: dayjs().format('YYYY-MM'),
    dueDate: dayjs().date(10).isBefore(dayjs()) ? dayjs().add(10, 'day').format('YYYY-MM-DD') : dayjs().date(10).format('YYYY-MM-DD'),
    classId: '',
  });

  const loadVouchers = useCallback(async () => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (search) qs.set('search', search);
    if (statusFilter) qs.set('status', statusFilter);
    const [vRes, cRes] = await Promise.all([
      fetch(`/api/fees/vouchers?${qs.toString()}`, { credentials: 'include' }),
      fetch('/api/classes', { credentials: 'include' }),
    ]);
    const [vJson, cJson] = await Promise.all([vRes.json(), cRes.json()]);
    setVouchers(vJson.data || []);
    setClasses(cJson.data || []);
    setLoading(false);
  }, [search, statusFilter]);

  useEffect(() => {
    loadVouchers();
  }, [loadVouchers]);

  const handlePreview = async () => {
    setSaving(true);
    setPreview(null);
    try {
      const res = await fetch('/api/fees/vouchers/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          billingMonth: genForm.billingMonth,
          dueDate: genForm.dueDate,
          classId: genForm.classId ? Number(genForm.classId) : null,
          previewOnly: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setPreview(json.data);
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmGenerate = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/fees/vouchers/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          billingMonth: genForm.billingMonth,
          dueDate: genForm.dueDate,
          classId: genForm.classId ? Number(genForm.classId) : null,
          previewOnly: false,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setOpenGen(false);
      setPreview(null);
      setToast({ open: true, message: json.message, severity: 'success' });
      loadVouchers();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (v) => {
    setEditingVoucher(v);
    setEditForm({
      dueDate: dayjs(v.dueDate).format('YYYY-MM-DD'),
      status: v.status,
      instructions: v.instructions || '',
    });
  };

  const handleUpdateVoucher = async () => {
    if (!editingVoucher) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/fees/vouchers/${editingVoucher.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(editForm),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setEditingVoucher(null);
      setToast({ open: true, message: 'Voucher updated', severity: 'success' });
      loadVouchers();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteVoucher = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/fees/vouchers/${deleteTarget.id}`, { method: 'DELETE', credentials: 'include' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setDeleteTarget(null);
      setToast({ open: true, message: 'Voucher deleted', severity: 'success' });
      loadVouchers();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { field: 'voucherNumber', headerName: 'Voucher ID', width: 170 },
    { field: 'student', headerName: 'Student', flex: 1, minWidth: 160, valueGetter: (_, r) => `${r.student?.fullName || ''} (${r.student?.admissionNumber || ''})` },
    { field: 'classSec', headerName: 'Class', width: 115, valueGetter: (_, r) => `${r.student?.class?.name || ''}-${r.student?.section?.name || ''}` },
    { field: 'billingMonth', headerName: 'Month', width: 95 },
    { field: 'netPayable', headerName: 'Payable', width: 115, valueFormatter: (v) => `PKR ${Number(v).toLocaleString()}` },
    { field: 'balanceAmount', headerName: 'Balance', width: 115, valueFormatter: (v) => `PKR ${Number(v).toLocaleString()}` },
    { field: 'dueDate', headerName: 'Due Date', width: 110, valueFormatter: (v) => dayjs(v).format('DD MMM YY') },
    { field: 'status', headerName: 'Status', width: 105, renderCell: (p) => <StatusChip status={p.value} /> },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 175,
      sortable: false,
      renderCell: (p) => (
        <Stack direction="row" spacing={0.5} alignItems="center">
          <Tooltip title="Print 3-Part PDF">
            <IconButton size="small" color="primary" component="a" href={`/api/fees/vouchers/${p.row.id}/pdf`} target="_blank">
              <PrintIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Edit Voucher">
            <IconButton size="small" color="primary" onClick={() => openEdit(p.row)}>
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete Unpaid Voucher">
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
        title="Fee Vouchers & 3-Part Printing"
        subtitle="Generate single or bulk monthly fee vouchers, edit due dates/status, delete unpaid vouchers, and print 3-part PDFs"
        breadcrumbs={[{ label: 'Admin', href: '/admin/dashboard' }, { label: 'Fee Vouchers' }]}
        action={
          <Button variant="contained" startIcon={<ReceiptLongIcon />} onClick={() => { setPreview(null); setOpenGen(true); }}>
            Generate Vouchers
          </Button>
        }
      />

      <DataTable
        rows={vouchers}
        columns={columns}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by voucher #, student name, admission #..."
        filterSlot={
          <TextField select size="small" label="Status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} sx={{ minWidth: 140 }}>
            <MenuItem value="">All</MenuItem>
            <MenuItem value="UNPAID">Unpaid</MenuItem>
            <MenuItem value="PARTIAL">Partial</MenuItem>
            <MenuItem value="PAID">Paid</MenuItem>
            <MenuItem value="OVERDUE">Overdue</MenuItem>
            <MenuItem value="CANCELLED">Cancelled</MenuItem>
          </TextField>
        }
      />

      <FormDialog
        open={openGen}
        onClose={() => setOpenGen(false)}
        title="Bulk / Class Fee Voucher Generation"
        onSubmit={preview ? handleConfirmGenerate : handlePreview}
        submitLabel={preview ? `Confirm & Generate ${preview.eligibleCount} Voucher(s)` : 'Preview Summary'}
        loading={saving}
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField label="Billing Month (YYYY-MM)" type="month" value={genForm.billingMonth} onChange={(e) => { setGenForm({ ...genForm, billingMonth: e.target.value }); setPreview(null); }} InputLabelProps={{ shrink: true }} required fullWidth />
          <TextField label="Due Date" type="date" value={genForm.dueDate} onChange={(e) => { setGenForm({ ...genForm, dueDate: e.target.value }); setPreview(null); }} InputLabelProps={{ shrink: true }} required fullWidth />
          <TextField select label="Target Scope (Class)" value={genForm.classId} onChange={(e) => { setGenForm({ ...genForm, classId: e.target.value }); setPreview(null); }} fullWidth>
            <MenuItem value="">Entire School (All Active Classes)</MenuItem>
            {classes.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
          </TextField>
          {preview && (
            <Card variant="outlined" sx={{ bgcolor: '#F8FAFC' }}>
              <CardContent>
                <Typography variant="subtitle2" color="primary" gutterBottom>
                  <PreviewIcon fontSize="small" sx={{ verticalAlign: 'middle', mr: 0.5 }} />
                  Generation Preview Summary
                </Typography>
                <Divider sx={{ my: 1 }} />
                <Typography variant="body2">Eligible Students: <strong>{preview.eligibleCount}</strong></Typography>
                <Typography variant="body2">Skipped (Already Generated): <strong>{preview.skippedDuplicatesCount}</strong></Typography>
                <Typography variant="body2">Total Gross Fee: <strong>PKR {Number(preview.totalGross).toLocaleString()}</strong></Typography>
                <Typography variant="body2">Total Category Discounts: <strong>- PKR {Number(preview.totalDiscount).toLocaleString()}</strong></Typography>
                <Typography variant="subtitle1" sx={{ mt: 1 }}>Total Net Payable: <strong>PKR {Number(preview.totalPayable).toLocaleString()}</strong></Typography>
              </CardContent>
            </Card>
          )}
        </Stack>
      </FormDialog>

      <FormDialog
        open={Boolean(editingVoucher)}
        onClose={() => setEditingVoucher(null)}
        title={`Edit Voucher — ${editingVoucher?.voucherNumber || ''}`}
        onSubmit={handleUpdateVoucher}
        submitLabel="Update Voucher"
        loading={saving}
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField label="Due Date" type="date" value={editForm.dueDate} onChange={(e) => setEditForm({ ...editForm, dueDate: e.target.value })} InputLabelProps={{ shrink: true }} required fullWidth />
          <TextField select label="Status" value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })} fullWidth>
            <MenuItem value="UNPAID">Unpaid</MenuItem>
            <MenuItem value="PARTIAL">Partial</MenuItem>
            <MenuItem value="PAID">Paid</MenuItem>
            <MenuItem value="OVERDUE">Overdue</MenuItem>
            <MenuItem value="CANCELLED">Cancelled</MenuItem>
          </TextField>
          <TextField label="Payment Instructions" multiline rows={2} value={editForm.instructions} onChange={(e) => setEditForm({ ...editForm, instructions: e.target.value })} fullWidth />
        </Stack>
      </FormDialog>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteVoucher}
        title="Delete Fee Voucher"
        message={`Delete voucher ${deleteTarget?.voucherNumber}? Only unpaid vouchers with zero payments can be deleted.`}
        confirmLabel="Delete Voucher"
        loading={saving}
      />

      <Snackbar open={toast.open} autoHideDuration={4000} onClose={() => setToast({ ...toast, open: false })}>
        <Alert severity={toast.severity}>{toast.message}</Alert>
      </Snackbar>
    </Box>
  );
}
