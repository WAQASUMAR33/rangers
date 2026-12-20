'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Box, Button, Stack, TextField, MenuItem, Alert, Snackbar, Grid2 as Grid } from '@mui/material';
import PaymentsIcon from '@mui/icons-material/Payments';
import ReceiptIcon from '@mui/icons-material/Receipt';
import dayjs from 'dayjs';
import PageHeader from '@/components/common/PageHeader';
import DataTable from '@/components/tables/DataTable';
import StatisticsCard from '@/components/dashboard/StatisticsCard';
import { FormDialog } from '@/components/dialogs/FormDialog';

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [unpaidVouchers, setUnpaidVouchers] = useState([]);
  const [ledgerSummary, setLedgerSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [openRecord, setOpenRecord] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  const [form, setForm] = useState({
    voucherId: '',
    amount: '',
    paymentMethod: 'CASH',
    transactionRef: '',
    paymentDate: dayjs().format('YYYY-MM-DD'),
    remarks: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    const [pRes, vRes, lRes] = await Promise.all([
      fetch('/api/fees/payments', { credentials: 'include' }),
      fetch('/api/fees/vouchers?limit=200', { credentials: 'include' }),
      fetch('/api/fees/ledger', { credentials: 'include' }),
    ]);
    const [pJ, vJ, lJ] = await Promise.all([pRes.json(), vRes.json(), lRes.json()]);
    setPayments(pJ.data || []);
    setUnpaidVouchers((vJ.data || []).filter((v) => v.status !== 'PAID' && v.status !== 'CANCELLED'));
    setLedgerSummary(lJ.data?.summary || null);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleVoucherSelect = (voucherId) => {
    const v = unpaidVouchers.find((x) => x.id === Number(voucherId));
    setForm((prev) => ({ ...prev, voucherId, amount: v ? String(v.balanceAmount) : '' }));
  };

  const handleRecordPayment = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/fees/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setOpenRecord(false);
      setForm({ voucherId: '', amount: '', paymentMethod: 'CASH', transactionRef: '', paymentDate: dayjs().format('YYYY-MM-DD'), remarks: '' });
      setToast({ open: true, message: json.message, severity: 'success' });
      loadData();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { field: 'receipt', headerName: 'Receipt #', width: 170, valueGetter: (_, r) => r.receipt?.receiptNumber || '-' },
    { field: 'paymentDate', headerName: 'Date', width: 120, valueFormatter: (v) => dayjs(v).format('DD MMM YYYY') },
    { field: 'student', headerName: 'Student', flex: 1, minWidth: 160, valueGetter: (_, r) => r.student?.fullName || '' },
    { field: 'voucher', headerName: 'Voucher #', width: 170, valueGetter: (_, r) => r.voucher?.voucherNumber || '' },
    { field: 'paymentMethod', headerName: 'Method', width: 130 },
    { field: 'amount', headerName: 'Amount Paid', width: 135, valueFormatter: (v) => `PKR ${Number(v).toLocaleString()}` },
    {
      field: 'actions',
      headerName: 'Receipt PDF',
      width: 130,
      sortable: false,
      renderCell: (p) =>
        p.row.receipt ? (
          <Button size="small" variant="outlined" startIcon={<ReceiptIcon />} href={`/api/fees/receipts/${p.row.receipt.id}/pdf`} target="_blank">
            Receipt
          </Button>
        ) : null,
    },
  ];

  return (
    <Box>
      <PageHeader
        title="Fee Collection & Financial Ledger"
        subtitle="Record cash/bank/partial fee payments, verify reconciled online transactions, and print digital receipts"
        breadcrumbs={[{ label: 'Admin', href: '/admin/dashboard' }, { label: 'Payments & Ledger' }]}
        action={
          <Button variant="contained" startIcon={<PaymentsIcon />} onClick={() => setOpenRecord(true)}>
            Record Payment
          </Button>
        }
      />

      {ledgerSummary && (
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid size={{ xs: 12, sm: 4 }}>
            <StatisticsCard title="Total Billed" value={`PKR ${Number(ledgerSummary.totalBilled).toLocaleString()}`} subtitle={`${ledgerSummary.totalVouchers} vouchers`} color="primary.main" />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <StatisticsCard title="Total Collected" value={`PKR ${Number(ledgerSummary.totalCollected).toLocaleString()}`} color="success.main" />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <StatisticsCard title="Outstanding Balance" value={`PKR ${Number(ledgerSummary.totalOutstanding).toLocaleString()}`} subtitle={`Overdue Defaulters: ${ledgerSummary.defaultersCount}`} color="warning.main" />
          </Grid>
        </Grid>
      )}

      <DataTable rows={payments} columns={columns} loading={loading} />

      <FormDialog open={openRecord} onClose={() => setOpenRecord(false)} title="Record Fee Payment (Full or Partial)" onSubmit={handleRecordPayment} submitLabel="Record & Issue Receipt" loading={saving}>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField select label="Select Unpaid / Partial Voucher" value={form.voucherId} onChange={(e) => handleVoucherSelect(e.target.value)} required fullWidth>
            {unpaidVouchers.map((v) => (
              <MenuItem key={v.id} value={v.id}>
                {v.voucherNumber} — {v.student?.fullName} (Balance: PKR {Number(v.balanceAmount).toLocaleString()})
              </MenuItem>
            ))}
          </TextField>
          <TextField label="Amount Received (PKR)" type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required fullWidth helperText="Enter partial or full remaining balance" />
          <TextField select label="Payment Method" value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })} fullWidth>
            <MenuItem value="CASH">Cash</MenuItem>
            <MenuItem value="BANK_TRANSFER">Bank Transfer / Challan</MenuItem>
            <MenuItem value="JAZZCASH">JazzCash</MenuItem>
            <MenuItem value="EASYPAISA">Easypaisa</MenuItem>
            <MenuItem value="CARD">Debit / Credit Card</MenuItem>
          </TextField>
          <TextField label="Transaction / Deposit Slip Reference" value={form.transactionRef} onChange={(e) => setForm({ ...form, transactionRef: e.target.value })} fullWidth />
          <TextField label="Payment Date" type="date" value={form.paymentDate} onChange={(e) => setForm({ ...form, paymentDate: e.target.value })} InputLabelProps={{ shrink: true }} required fullWidth />
          <TextField label="Remarks" value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} fullWidth />
        </Stack>
      </FormDialog>

      <Snackbar open={toast.open} autoHideDuration={4000} onClose={() => setToast({ ...toast, open: false })}>
        <Alert severity={toast.severity}>{toast.message}</Alert>
      </Snackbar>
    </Box>
  );
}
