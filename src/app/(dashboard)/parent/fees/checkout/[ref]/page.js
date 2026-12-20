'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Box, Card, CardContent, Typography, Stack, Button, Alert, Divider } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import ReceiptIcon from '@mui/icons-material/Receipt';
import PageHeader from '@/components/common/PageHeader';
import StatusChip from '@/components/common/StatusChip';
import { LoadingState, ErrorState } from '@/components/common/StateViews';
import { useParentChild } from '@/hooks/useParentChild';

export default function SandboxCheckoutPage() {
  const { ref } = useParams();
  const router = useRouter();
  const { refreshDashboard } = useParentChild();
  const [tx, setTx] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [resultMsg, setResultMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`/api/payments/${ref}`, { credentials: 'include' })
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setTx(json.data);
        else setError(json.message);
      })
      .finally(() => setLoading(false));
  }, [ref]);

  const handleSandboxOutcome = async (outcome) => {
    setProcessing(true);
    setError('');
    try {
      const res = await fetch('/api/payments/sandbox-complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ transactionRef: ref, outcome }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setResultMsg(json.data.message);
      // Reload transaction & refresh parent dashboard
      const reload = await fetch(`/api/payments/${ref}`, { credentials: 'include' });
      const reloadJson = await reload.json();
      if (reloadJson.success) setTx(reloadJson.data);
      refreshDashboard();
    } catch (err) {
      setError(err.message);
    } finally {
      setProcessing(false);
    }
  };

  if (loading) return <LoadingState rows={4} />;
  if (error && !tx) return <ErrorState message={error} />;

  return (
    <Box maxWidth={680} mx="auto">
      <PageHeader
        title="Secure Online Payment Checkout"
        subtitle="Server-verified webhook reconciliation (Sandbox Test Mode)"
        breadcrumbs={[
          { label: 'Parent', href: '/parent/dashboard' },
          { label: 'Fee Vouchers', href: '/parent/fees' },
          { label: 'Checkout' },
        ]}
      />

      <Card>
        <CardContent sx={{ p: 3 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
            <Typography variant="h6">{tx?.gateway?.name}</Typography>
            <StatusChip status={tx?.status} size="medium" />
          </Stack>

          <Divider sx={{ my: 2 }} />
          <Stack spacing={1} sx={{ mb: 2.5 }}>
            <Typography variant="body2">Transaction Ref: <strong>{tx?.transactionRef}</strong></Typography>
            <Typography variant="body2">Voucher ID: <strong>{tx?.voucher?.voucherNumber}</strong></Typography>
            <Typography variant="body2">Student: <strong>{tx?.voucher?.student?.fullName}</strong></Typography>
            <Typography variant="h5" color="primary" sx={{ pt: 1 }}>
              Total Payable: PKR {Number(tx?.amount || 0).toLocaleString()}
            </Typography>
          </Stack>

          {resultMsg && <Alert severity={tx?.status === 'VERIFIED' ? 'success' : 'warning'} sx={{ mb: 2 }}>{resultMsg}</Alert>}
          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

          {tx?.status === 'VERIFIED' ? (
            <Stack direction="row" spacing={1.5}>
              {tx?.payment?.receipt && (
                <Button variant="contained" startIcon={<ReceiptIcon />} href={`/api/fees/receipts/${tx.payment.receipt.id}/pdf`} target="_blank">
                  Download Digital Receipt
                </Button>
              )}
              <Button variant="outlined" onClick={() => router.push('/parent/fees')}>
                Back to Vouchers
              </Button>
            </Stack>
          ) : (
            <Stack spacing={1.5}>
              <Alert severity="info">
                Sandbox Mode: Completing this checkout triggers a signed HMAC-SHA256 server webhook to verify and reconcile the voucher.
              </Alert>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                <Button variant="contained" color="success" startIcon={<CheckCircleIcon />} onClick={() => handleSandboxOutcome('SUCCESS')} disabled={processing}>
                  Confirm & Pay Now
                </Button>
                <Button variant="outlined" color="error" startIcon={<CancelIcon />} onClick={() => handleSandboxOutcome('FAILED')} disabled={processing}>
                  Simulate Failure
                </Button>
                <Button variant="text" color="inherit" onClick={() => handleSandboxOutcome('CANCELLED')} disabled={processing}>
                  Cancel Payment
                </Button>
              </Stack>
            </Stack>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
