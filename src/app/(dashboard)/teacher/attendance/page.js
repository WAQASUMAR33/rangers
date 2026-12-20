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
  ToggleButtonGroup,
  ToggleButton,
  Alert,
  Snackbar,
  Typography,
} from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import dayjs from 'dayjs';
import PageHeader from '@/components/common/PageHeader';
import { LoadingState } from '@/components/common/StateViews';

export default function TeacherAttendancePage() {
  const [assignments, setAssignments] = useState([]);
  const [selectedKey, setSelectedKey] = useState('');
  const [date, setDate] = useState(dayjs().format('YYYY-MM-DD'));
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  useEffect(() => {
    fetch('/api/teacher/dashboard', { credentials: 'include' })
      .then((r) => r.json())
      .then((json) => {
        const list = json.data?.assignments || [];
        const unique = [];
        const seen = new Set();
        for (const a of list) {
          const k = `${a.classId}-${a.sectionId}`;
          if (!seen.has(k)) {
            seen.add(k);
            unique.push(a);
          }
        }
        setAssignments(unique);
        if (unique[0]) setSelectedKey(`${unique[0].classId}-${unique[0].sectionId}`);
      });
  }, []);

  const loadRoster = useCallback(async () => {
    if (!selectedKey) return;
    const [classId, sectionId] = selectedKey.split('-');
    setLoading(true);
    try {
      const res = await fetch(`/api/attendance?classId=${classId}&sectionId=${sectionId}&date=${date}`, {
        credentials: 'include',
      });
      const json = await res.json();
      if (res.ok) setRows(json.data?.rows || []);
    } finally {
      setLoading(false);
    }
  }, [selectedKey, date]);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  const markAllPresent = () => {
    setRows((prev) => prev.map((r) => ({ ...r, status: 'PRESENT' })));
  };

  const updateRow = (studentId, field, value) => {
    setRows((prev) => prev.map((r) => (r.studentId === studentId ? { ...r, [field]: value } : r)));
  };

  const handleSubmit = async () => {
    if (!selectedKey || rows.length === 0) return;
    const [classId, sectionId] = selectedKey.split('-');
    setSaving(true);
    try {
      const res = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          classId: Number(classId),
          sectionId: Number(sectionId),
          date,
          records: rows.map((r) => ({ studentId: r.studentId, status: r.status, remarks: r.remarks })),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setToast({ open: true, message: `Attendance saved for ${json.data.count} student(s)`, severity: 'success' });
      loadRoster();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box>
      <PageHeader
        title="Student Attendance"
        subtitle="Mark daily attendance for assigned classes. Parents are notified automatically for absences."
        breadcrumbs={[{ label: 'Teacher', href: '/teacher/dashboard' }, { label: 'Attendance' }]}
        action={
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" startIcon={<DoneAllIcon />} onClick={markAllPresent} disabled={rows.length === 0}>
              Bulk Mark Present
            </Button>
            <Button variant="contained" startIcon={<SaveIcon />} onClick={handleSubmit} disabled={saving || rows.length === 0}>
              {saving ? 'Submitting...' : 'Submit Attendance'}
            </Button>
          </Stack>
        }
      />

      <Card sx={{ mb: 2.5 }}>
        <CardContent>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              select
              label="Assigned Class & Section"
              value={selectedKey}
              onChange={(e) => setSelectedKey(e.target.value)}
              size="small"
              sx={{ minWidth: 260 }}
            >
              {assignments.map((a) => (
                <MenuItem key={`${a.classId}-${a.sectionId}`} value={`${a.classId}-${a.sectionId}`}>
                  {a.class?.name} – Section {a.section?.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Attendance Date"
              type="date"
              size="small"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
          </Stack>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState rows={5} />
      ) : (
        <Card>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Admission #</TableCell>
                <TableCell>Student Name</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Remarks / Absence Reason</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} align="center" sx={{ py: 4 }}>
                    <Typography color="text.secondary">No active students found for selected section.</Typography>
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((r) => (
                  <TableRow key={r.studentId} hover>
                    <TableCell>{r.admissionNumber}</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>{r.fullName}</TableCell>
                    <TableCell>
                      <ToggleButtonGroup
                        size="small"
                        exclusive
                        value={r.status}
                        onChange={(_, val) => val && updateRow(r.studentId, 'status', val)}
                      >
                        <ToggleButton value="PRESENT" color="success">Present</ToggleButton>
                        <ToggleButton value="ABSENT" color="error">Absent</ToggleButton>
                        <ToggleButton value="LEAVE" color="info">Leave</ToggleButton>
                        <ToggleButton value="LATE" color="warning">Late</ToggleButton>
                      </ToggleButtonGroup>
                    </TableCell>
                    <TableCell>
                      <TextField
                        size="small"
                        fullWidth
                        placeholder="Optional note..."
                        value={r.remarks}
                        onChange={(e) => updateRow(r.studentId, 'remarks', e.target.value)}
                      />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Card>
      )}

      <Snackbar open={toast.open} autoHideDuration={4000} onClose={() => setToast({ ...toast, open: false })}>
        <Alert severity={toast.severity}>{toast.message}</Alert>
      </Snackbar>
    </Box>
  );
}
