'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Box,
  Card,
  CardContent,
  Stack,
  TextField,
  MenuItem,
  Button,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Typography,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import PrintIcon from '@mui/icons-material/Print';
import PageHeader from '@/components/common/PageHeader';
import { LoadingState } from '@/components/common/StateViews';

const REPORT_TYPES = [
  { value: 'STUDENT_REGISTRATION', label: 'Student Registration Report' },
  { value: 'CLASS_WISE_STUDENTS', label: 'Class-Wise Student Report' },
  { value: 'DAILY_ATTENDANCE', label: 'Daily Attendance Report' },
  { value: 'FEE_COLLECTION', label: 'Fee Collection Report (All Methods)' },
  { value: 'ONLINE_PAYMENTS', label: 'Online Payment Report' },
  { value: 'CASH_COLLECTION', label: 'Cash Collection Report' },
  { value: 'OUTSTANDING_FEES', label: 'Outstanding Fee Report' },
  { value: 'FEE_DEFAULTERS', label: 'Fee Defaulters Report' },
  { value: 'EXAM_RESULTS', label: 'Examination Results Report' },
];

export default function AdminReportsPage() {
  const [type, setType] = useState('FEE_COLLECTION');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`/api/reports?type=${type}`, { credentials: 'include' });
    const json = await res.json();
    if (res.ok) setReport(json.data);
    setLoading(false);
  }, [type]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  return (
    <Box>
      <PageHeader
        title="Centralized School & Financial Reports"
        subtitle="Real-time database-calculated reports with Excel (.xlsx) export and print support"
        breadcrumbs={[{ label: 'Admin', href: '/admin/dashboard' }, { label: 'Reports' }]}
        action={
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" startIcon={<PrintIcon />} onClick={() => window.print()}>
              Print
            </Button>
            <Button variant="contained" startIcon={<DownloadIcon />} href={`/api/reports?type=${type}&format=xlsx`}>
              Export Excel (.xlsx)
            </Button>
          </Stack>
        }
      />

      <Card sx={{ mb: 2.5 }}>
        <CardContent>
          <TextField select label="Select Report" value={type} onChange={(e) => setType(e.target.value)} size="small" sx={{ minWidth: 320 }}>
            {REPORT_TYPES.map((r) => (
              <MenuItem key={r.value} value={r.value}>{r.label}</MenuItem>
            ))}
          </TextField>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState rows={6} />
      ) : (
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              {report?.title} ({report?.total || 0} records)
            </Typography>
            <Box sx={{ overflowX: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    {(report?.columns || []).map((col) => (
                      <TableCell key={col}>{col}</TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {(report?.rows || []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={(report?.columns || []).length || 1} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                        No records match this report.
                      </TableCell>
                    </TableRow>
                  ) : (
                    report.rows.map((r, idx) => (
                      <TableRow key={idx} hover>
                        {report.columns.map((col) => (
                          <TableCell key={col}>{String(r[col] ?? '')}</TableCell>
                        ))}
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
