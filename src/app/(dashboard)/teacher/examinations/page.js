'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Box,
  Button,
  Stack,
  TextField,
  MenuItem,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Alert,
  Snackbar,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import PublishIcon from '@mui/icons-material/Publish';
import EditNoteIcon from '@mui/icons-material/EditNote';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import dayjs from 'dayjs';
import PageHeader from '@/components/common/PageHeader';
import DataTable from '@/components/tables/DataTable';
import StatusChip from '@/components/common/StatusChip';
import { FormDialog } from '@/components/dialogs/FormDialog';

export default function TeacherExaminationsPage() {
  const [exams, setExams] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [openCreate, setOpenCreate] = useState(false);
  const [marksModal, setMarksModal] = useState(null); // { exam, students, selectedSubjectId, marksMap }
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  const [form, setForm] = useState({
    name: '',
    examType: 'MID_TERM',
    classId: '',
    startDate: dayjs().format('YYYY-MM-DD'),
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    const [eRes, cRes] = await Promise.all([
      fetch('/api/exams', { credentials: 'include' }),
      fetch('/api/classes', { credentials: 'include' }),
    ]);
    const [eJson, cJson] = await Promise.all([eRes.json(), cRes.json()]);
    setExams(eJson.data || []);
    setClasses(cJson.data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateExam = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/exams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setOpenCreate(false);
      setForm({ name: '', examType: 'MID_TERM', classId: '', startDate: dayjs().format('YYYY-MM-DD') });
      setToast({ open: true, message: 'Exam created in Draft mode', severity: 'success' });
      loadData();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const openMarksEntry = async (exam) => {
    const res = await fetch(`/api/exams/${exam.id}/results`, { credentials: 'include' });
    const json = await res.json();
    if (!res.ok) return;
    const ex = json.data.exam;
    const students = json.data.students || [];
    const firstSubId = ex.examSubjects?.[0]?.id || '';
    const map = {};
    for (const r of ex.results || []) {
      map[`${r.examSubjectId}-${r.studentId}`] = String(r.obtainedMarks);
    }
    setMarksModal({ exam: ex, students, selectedSubjectId: firstSubId, marksMap: map });
  };

  const handleSaveMarks = async () => {
    if (!marksModal || !marksModal.selectedSubjectId) return;
    setSaving(true);
    try {
      const entries = marksModal.students.map((st) => ({
        studentId: st.id,
        obtainedMarks: Number(marksModal.marksMap[`${marksModal.selectedSubjectId}-${st.id}`] || 0),
        isAbsent: false,
      }));
      const res = await fetch(`/api/exams/${marksModal.exam.id}/results`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ examSubjectId: marksModal.selectedSubjectId, entries }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setToast({ open: true, message: `Saved marks for ${json.data.savedCount} student(s)`, severity: 'success' });
      loadData();
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async (examId) => {
    const res = await fetch(`/api/exams/${examId}/publish`, { method: 'POST', credentials: 'include' });
    if (res.ok) {
      setToast({ open: true, message: 'Results published to parents', severity: 'success' });
      loadData();
    }
  };

  const columns = [
    { field: 'name', headerName: 'Examination', flex: 1.2, minWidth: 200 },
    { field: 'examType', headerName: 'Type', width: 120 },
    { field: 'class', headerName: 'Class', width: 120, valueGetter: (_, r) => r.class?.name || '' },
    { field: 'startDate', headerName: 'Date', width: 120, valueFormatter: (v) => dayjs(v).format('DD MMM YYYY') },
    { field: 'status', headerName: 'Status', width: 115, renderCell: (p) => <StatusChip status={p.value} /> },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 240,
      sortable: false,
      renderCell: (params) => (
        <Stack direction="row" spacing={1}>
          <Button size="small" variant="outlined" startIcon={<EditNoteIcon />} onClick={() => openMarksEntry(params.row)}>
            Marks
          </Button>
          {params.row.status === 'DRAFT' && (
            <Button size="small" variant="contained" color="secondary" startIcon={<PublishIcon />} onClick={() => handlePublish(params.row.id)}>
              Publish
            </Button>
          )}
        </Stack>
      ),
    },
  ];

  return (
    <Box>
      <PageHeader
        title="Examinations, Marks & Report Cards"
        subtitle="Create assessments, enter subject-wise marks with automatic grading, publish results, and generate PDF report cards"
        breadcrumbs={[{ label: 'Teacher', href: '/teacher/dashboard' }, { label: 'Examinations' }]}
        action={
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpenCreate(true)}>
            Create Exam
          </Button>
        }
      />

      <DataTable rows={exams} columns={columns} loading={loading} />

      <FormDialog open={openCreate} onClose={() => setOpenCreate(false)} title="Create Examination" onSubmit={handleCreateExam} loading={saving}>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField label="Exam Name" placeholder="e.g. Mid-Term Assessment 2026" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required fullWidth />
          <TextField select label="Exam Type" value={form.examType} onChange={(e) => setForm({ ...form, examType: e.target.value })} fullWidth>
            <MenuItem value="MONTHLY">Monthly Assessment</MenuItem>
            <MenuItem value="MID_TERM">Mid-Term</MenuItem>
            <MenuItem value="FINAL">Final Examination</MenuItem>
            <MenuItem value="QUIZ">Quiz</MenuItem>
          </TextField>
          <TextField select label="Class" value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })} required fullWidth>
            {classes.map((c) => (
              <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
            ))}
          </TextField>
          <TextField label="Start Date" type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} InputLabelProps={{ shrink: true }} required fullWidth />
        </Stack>
      </FormDialog>

      <FormDialog
        open={Boolean(marksModal)}
        onClose={() => setMarksModal(null)}
        title={`Marks Entry — ${marksModal?.exam?.name || ''}`}
        onSubmit={handleSaveMarks}
        submitLabel="Save Subject Marks"
        loading={saving}
        maxWidth="md"
      >
        {marksModal && (
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              select
              label="Select Subject"
              value={marksModal.selectedSubjectId}
              onChange={(e) => setMarksModal({ ...marksModal, selectedSubjectId: Number(e.target.value) })}
              size="small"
              fullWidth
            >
              {(marksModal.exam.examSubjects || []).map((es) => (
                <MenuItem key={es.id} value={es.id}>
                  {es.subject?.name} (Max: {Number(es.totalMarks)} | Pass: {Number(es.passingMarks)})
                </MenuItem>
              ))}
            </TextField>

            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Admission #</TableCell>
                  <TableCell>Student</TableCell>
                  <TableCell width={140}>Obtained Marks</TableCell>
                  <TableCell width={140}>Report Card</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {marksModal.students.map((st) => {
                  const key = `${marksModal.selectedSubjectId}-${st.id}`;
                  return (
                    <TableRow key={st.id}>
                      <TableCell>{st.admissionNumber}</TableCell>
                      <TableCell>{st.fullName}</TableCell>
                      <TableCell>
                        <TextField
                          type="number"
                          size="small"
                          value={marksModal.marksMap[key] ?? ''}
                          onChange={(e) =>
                            setMarksModal({
                              ...marksModal,
                              marksMap: { ...marksModal.marksMap, [key]: e.target.value },
                            })
                          }
                        />
                      </TableCell>
                      <TableCell>
                        <Button
                          size="small"
                          href={`/api/exams/${marksModal.exam.id}/report-card?studentId=${st.id}`}
                          target="_blank"
                          startIcon={<PictureAsPdfIcon />}
                        >
                          PDF
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Stack>
        )}
      </FormDialog>

      <Snackbar open={toast.open} autoHideDuration={4000} onClose={() => setToast({ ...toast, open: false })}>
        <Alert severity={toast.severity}>{toast.message}</Alert>
      </Snackbar>
    </Box>
  );
}
