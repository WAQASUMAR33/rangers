'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Button,
  Stack,
  TextField,
  MenuItem,
  Alert,
  Snackbar,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import PaymentIcon from '@mui/icons-material/Payment';
import ReceiptIcon from '@mui/icons-material/Receipt';
import dayjs from 'dayjs';
import PageHeader from '@/components/common/PageHeader';
import StatusChip from '@/components/common/StatusChip';
import { LoadingState, EmptyState } from '@/components/common/StateViews';
import { FormDialog } from '@/components/dialogs/FormDialog';
import { useParentChild } from '@/hooks/useParentChild';

export default function ParentFeesPage() {
  const { dashboardData, loading } = useParentChild();
  const router = useRouter();
  const [gateways, setGateways] = useState([]);
  const [payVoucher, setPayVoucher] = useState(null);
  const [gatewayCode, setGatewayCode] = useState('SANDBOX');
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'error' });

  useEffect(() => {
    fetch('/api/payments/create', { credentials: 'include' })
      .then((r) => r.json())
      .then((json) => {
        const list = json.data || [];
        setGateways(list);
        if (list[0]) setGatewayCode(list[0].code);
      });
  }, []);

  const handleInitiateCheckout = async () => {
    if (!payVoucher) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/payments/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          voucherId: payVoucher.id,
          gatewayCode,
          amount: Number(payVoucher.balanceAmount),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setPayVoucher(null);
      router.push(`/parent/fees/checkout/${json.data.transactionRef}`);
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !dashboardData) return <LoadingState rows={5} />;
  const vouchers = dashboardData.vouchers || [];
  const payments = dashboardData.payments || [];

  return (
    <Box>
      <PageHeader
        title="Fee Vouchers & Online Payments"
        subtitle={`Download 3-part fee vouchers, pay online securely, and access digital payment receipts for ${dashboardData.selectedChild?.fullName || ''}`}
        breadcrumbs={[{ label: 'Parent', href: '/parent/dashboard' }, { label: 'Fee Vouchers' }]}
      />

      {vouchers.length === 0 ? (
        <EmptyState title="No fee vouchers issued yet" description="Generated monthly fee vouchers will appear here." />
      ) : (
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 1.5 }}>Fee Vouchers</Typography>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Voucher ID</TableCell>
                  <TableCell>Month</TableCell>
                  <TableCell>Due Date</TableCell>
                  <TableCell>Net Payable</TableCell>
                  <TableCell>Balance</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {vouchers.map((v) => (
                  <TableRow key={v.id} hover>
                    <TableCell sx={{ fontWeight: 600 }}>{v.voucherNumber}</TableCell>
                    <TableCell>{v.billingMonth}</TableCell>
                    <TableCell>{dayjs(v.dueDate).format('DD MMM YYYY')}</TableCell>
                    <TableCell>PKR {Number(v.netPayable).toLocaleString()}</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>PKR {Number(v.balanceAmount).toLocaleString()}</TableCell>
                    <TableCell><StatusChip status={v.status} /></TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={1}>
                        <Button size="small" variant="outlined" startIcon={<DownloadIcon />} href={`/api/fees/vouchers/${v.id}/pdf`} target="_blank">
                          PDF
                        </Button>
                        {v.status !== 'PAID' && v.status !== 'CANCELLED' && Number(v.balanceAmount) > 0 && (
                          <Button size="small" variant="contained" startIcon={<PaymentIcon />} onClick={() => setPayVoucher(v)}>
                            Pay Online
                          </Button>
                        )}
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {payments.length > 0 && (
        <Card>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 1.5 }}>Payment History & Digital Receipts</Typography>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Receipt #</TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell>Voucher</TableCell>
                  <TableCell>Method</TableCell>
                  <TableCell>Amount</TableCell>
                  <TableCell>Receipt PDF</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {payments.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell sx={{ fontWeight: 600 }}>{p.receipt?.receiptNumber || '-'}</TableCell>
                    <TableCell>{dayjs(p.paymentDate).format('DD MMM YYYY')}</TableCell>
                    <TableCell>{p.voucher?.voucherNumber}</TableCell>
                    <TableCell>{p.paymentMethod}</TableCell>
                    <TableCell>PKR {Number(p.amount).toLocaleString()}</TableCell>
                    <TableCell>
                      {p.receipt && (
                        <Button size="small" variant="outlined" startIcon={<ReceiptIcon />} href={`/api/fees/receipts/${p.receipt.id}/pdf`} target="_blank">
                          Download
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <FormDialog
        open={Boolean(payVoucher)}
        onClose={() => setPayVoucher(null)}
        title="Online Fee Payment"
        onSubmit={handleInitiateCheckout}
        submitLabel="Proceed to Secure Checkout"
        loading={submitting}
      >
        {payVoucher && (
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Alert severity="info">
              Voucher <strong>{payVoucher.voucherNumber}</strong> · Balance Due:{' '}
              <strong>PKR {Number(payVoucher.balanceAmount).toLocaleString()}</strong>
            </Alert>
            <TextField select label="Select Payment Method / Gateway" value={gatewayCode} onChange={(e) => setGatewayCode(e.target.value)} fullWidth>
              {gateways.map((gw) => (
                <MenuItem key={gw.code} value={gw.code}>
                  {gw.name} ({gw.mode})
                </MenuItem>
              ))}
            </TextField>
          </Stack>
        )}
      </FormDialog>

      <Snackbar open={toast.open} autoHideDuration={4000} onClose={() => setToast({ ...toast, open: false })}>
        <Alert severity={toast.severity}>{toast.message}</Alert>
      </Snackbar>
    </Box>
  );
}
