'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Tabs,
  Tab,
  Grid2 as Grid,
  Stack,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Avatar,
  Chip,
  Button,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import dayjs from 'dayjs';
import PageHeader from '@/components/common/PageHeader';
import StatusChip from '@/components/common/StatusChip';
import { LoadingState, ErrorState } from '@/components/common/StateViews';

const TABS = [
  'General Info',
  'Parent Info',
  'Academic History',
  'Fee History',
  'Attendance',
  'Exam Results',
  'Daily Diary',
  'Complaints',
  'Documents',
];

export default function StudentProfilePage() {
  const { id } = useParams();
  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState(0);

  const loadStudent = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/students/${id}`, { credentials: 'include' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setStudent(json.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadStudent();
  }, [loadStudent]);

  if (loading) return <LoadingState rows={6} />;
  if (error || !student) return <ErrorState message={error || 'Student not found'} onRetry={loadStudent} />;

  return (
    <Box>
      <PageHeader
        title={student.fullName}
        subtitle={`Admission #: ${student.admissionNumber} · ${student.class?.name} - Section ${student.section?.name} · ${student.category?.name}`}
        breadcrumbs={[
          { label: 'Admin', href: '/admin/dashboard' },
          { label: 'Students', href: '/admin/students' },
          { label: student.fullName },
        ]}
        action={<StatusChip status={student.admissionStatus} size="medium" />}
      />

      <Card sx={{ mb: 2.5 }}>
        <Tabs
          value={tab}
          onChange={(_, v) => setTab(v)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ borderBottom: '1px solid', borderColor: 'divider', px: 1 }}
        >
          {TABS.map((label, i) => (
            <Tab key={i} label={label} />
          ))}
        </Tabs>

        <CardContent sx={{ p: 3 }}>
          {/* 1. General Information */}
          {tab === 0 && (
            <Grid container spacing={2.5}>
              <Grid size={{ xs: 12, md: 3 }} sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <Avatar src={student.photoUrl || undefined} sx={{ width: 96, height: 96, bgcolor: 'primary.main', fontSize: '2rem', mb: 1.5 }}>
                  {student.fullName?.charAt(0)}
                </Avatar>
                <Typography variant="subtitle1">{student.fullName}</Typography>
                <Typography variant="caption" color="text.secondary">{student.studentCode}</Typography>
              </Grid>
              <Grid size={{ xs: 12, md: 9 }}>
                <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
                  <Chip
                    label={student.studentType === 'INTERMEDIATE' ? 'Intermediate / College Wing' : 'School Wing (PG–10th)'}
                    color={student.studentType === 'INTERMEDIATE' ? 'secondary' : 'primary'}
                    size="small"
                  />
                  {student.collegeProgram && (
                    <Chip label={`Group: ${student.collegeProgram.replace('_', '-')}`} variant="outlined" color="secondary" size="small" />
                  )}
                </Stack>
                <Grid container spacing={2}>
                  {[
                    ['Father Name', student.fatherName],
                    ['Mother Name', student.motherName || 'N/A'],
                    ['Date of Birth', dayjs(student.dateOfBirth).format('DD MMM YYYY')],
                    ['Place of Birth', student.placeOfBirth || 'N/A'],
                    ['Gender / Religion', `${student.gender} · ${student.religion || 'Islam'}`],
                    ['B-Form Number', student.bFormNumber || 'N/A'],
                    ['Blood Group', student.bloodGroup || 'N/A'],
                    ['Hobbies / Interests', student.hobbies || 'N/A'],
                    ['Previous Institute', student.previousSchool || 'N/A'],
                    ['Admission Date', dayjs(student.admissionDate).format('DD MMM YYYY')],
                    ['Present Address', student.address || 'N/A'],
                    ['Permanent Address', student.permanentAddress || 'N/A'],
                    ['Emergency Contact', `${student.emergencyContactName || '-'} (${student.emergencyContactPhone || '-'})`],
                    ['Office Receipt / Approval', `${student.admissionFeeReceiptNo || '-'} · ${student.principalApproval || '-'}`],
                  ].map(([k, v]) => (
                    <Grid size={{ xs: 12, sm: 6 }} key={k}>
                      <Typography variant="caption" color="text.secondary">{k}</Typography>
                      <Typography variant="body1" fontWeight={500}>{v}</Typography>
                    </Grid>
                  ))}
                </Grid>

                {student.studentType === 'INTERMEDIATE' && (
                  <Box sx={{ mt: 3, p: 2, bgcolor: '#F0FDFA', border: '1px solid #99F6E4', borderRadius: 0 }}>
                    <Typography variant="subtitle2" color="secondary.main" gutterBottom>
                      Intermediate / College Admission Details
                    </Typography>
                    <Grid container spacing={2}>
                      {[
                        ['Subject Group', student.collegeProgram?.replace('_', '-') || 'N/A'],
                        ['Matric Board', student.matricBoard || 'N/A'],
                        ['Matric Roll No.', student.matricRollNo || 'N/A'],
                        ['Passing Year', student.matricPassingYear || 'N/A'],
                        ['Marks Obtained', student.matricMarksObtained || 'N/A'],
                      ].map(([k, v]) => (
                        <Grid size={{ xs: 6, sm: 4 }} key={k}>
                          <Typography variant="caption" color="text.secondary">{k}</Typography>
                          <Typography variant="body2" fontWeight={600}>{v}</Typography>
                        </Grid>
                      ))}
                    </Grid>
                  </Box>
                )}

                {Array.isArray(student.siblingsAtSchool) && student.siblingsAtSchool.length > 0 && (
                  <Box sx={{ mt: 2.5 }}>
                    <Typography variant="subtitle2" color="primary.main" gutterBottom>
                      Siblings Studying at RPS&amp;C
                    </Typography>
                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                      {student.siblingsAtSchool.map((sib, idx) => (
                        <Chip key={idx} label={`${sib.name || 'Sibling'} (${sib.className || 'Class'})`} size="small" variant="outlined" />
                      ))}
                    </Stack>
                  </Box>
                )}
              </Grid>
            </Grid>
          )}

          {/* 2. Parent Info */}
          {tab === 1 && (
            <Stack spacing={2}>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <Card variant="outlined">
                    <CardContent>
                      <Chip label="Father's Information" color="primary" size="small" sx={{ mb: 1.5 }} />
                      <Typography variant="subtitle1">{student.fatherName}</Typography>
                      <Typography variant="body2" color="text.secondary">Mobile: {student.fatherMobile || 'N/A'}</Typography>
                      <Typography variant="body2" color="text.secondary">CNIC: {student.fatherCnic || 'N/A'}</Typography>
                      <Typography variant="body2" color="text.secondary">Qualification: {student.fatherQualification || 'N/A'}</Typography>
                      <Typography variant="body2" color="text.secondary">Occupation: {student.fatherOccupation || 'N/A'}</Typography>
                    </CardContent>
                  </Card>
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <Card variant="outlined">
                    <CardContent>
                      <Chip label="Mother's Information" color="secondary" size="small" sx={{ mb: 1.5 }} />
                      <Typography variant="subtitle1">{student.motherName || 'Not provided'}</Typography>
                      <Typography variant="body2" color="text.secondary">Mobile: {student.motherMobile || 'N/A'}</Typography>
                      <Typography variant="body2" color="text.secondary">CNIC: {student.motherCnic || 'N/A'}</Typography>
                      <Typography variant="body2" color="text.secondary">Qualification: {student.motherQualification || 'N/A'}</Typography>
                      <Typography variant="body2" color="text.secondary">Occupation: {student.motherOccupation || 'N/A'}</Typography>
                    </CardContent>
                  </Card>
                </Grid>
              </Grid>
              {(student.parents || []).map((sp) => (
                <Card variant="outlined" key={sp.id}>
                  <CardContent>
                    <Typography variant="subtitle2" color="primary">Linked Portal Account ({sp.relationship})</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {sp.parent.fullName} · Mobile: {sp.parent.primaryMobile} · Email: {sp.parent.email || 'N/A'}
                    </Typography>
                  </CardContent>
                </Card>
              ))}
            </Stack>
          )}

          {/* 3. Academic History */}
          {tab === 2 && (
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Academic Year</TableCell>
                  <TableCell>Class</TableCell>
                  <TableCell>Section</TableCell>
                  <TableCell>Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(student.enrollments || []).map((en) => (
                  <TableRow key={en.id}>
                    <TableCell>{en.academicYear?.name}</TableCell>
                    <TableCell>{en.class?.name}</TableCell>
                    <TableCell>Section {en.section?.name}</TableCell>
                    <TableCell><StatusChip status={en.status} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {/* 4. Fee History */}
          {tab === 3 && (
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Voucher #</TableCell>
                  <TableCell>Month</TableCell>
                  <TableCell>Net Payable</TableCell>
                  <TableCell>Paid</TableCell>
                  <TableCell>Balance</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>PDF</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(student.feeVouchers || []).map((v) => (
                  <TableRow key={v.id}>
                    <TableCell>{v.voucherNumber}</TableCell>
                    <TableCell>{v.billingMonth}</TableCell>
                    <TableCell>PKR {Number(v.netPayable).toLocaleString()}</TableCell>
                    <TableCell>PKR {Number(v.paidAmount).toLocaleString()}</TableCell>
                    <TableCell>PKR {Number(v.balanceAmount).toLocaleString()}</TableCell>
                    <TableCell><StatusChip status={v.status} /></TableCell>
                    <TableCell>
                      <Button size="small" href={`/api/fees/vouchers/${v.id}/pdf`} target="_blank" startIcon={<DownloadIcon />}>
                        PDF
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {/* 5. Attendance */}
          {tab === 4 && (
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Date</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Remarks</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(student.attendanceRecords || []).map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>{dayjs(a.date).format('DD MMM YYYY')}</TableCell>
                    <TableCell><StatusChip status={a.status} /></TableCell>
                    <TableCell>{a.remarks || '-'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {/* 6. Exam Results */}
          {tab === 5 && (
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Exam</TableCell>
                  <TableCell>Subject</TableCell>
                  <TableCell>Marks</TableCell>
                  <TableCell>%</TableCell>
                  <TableCell>Grade</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(student.examResults || []).map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>{r.exam?.name}</TableCell>
                    <TableCell>{r.examSubject?.subject?.name}</TableCell>
                    <TableCell>{`${r.obtainedMarks} / ${r.totalMarks}`}</TableCell>
                    <TableCell>{`${Number(r.percentage).toFixed(1)}%`}</TableCell>
                    <TableCell><Chip label={r.grade} size="small" color={r.isPassed ? 'success' : 'error'} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {/* 7. Daily Diary */}
          {tab === 6 && (
            <Stack spacing={1.5}>
              {(student.diaryEntries || []).map((d) => (
                <Card variant="outlined" key={d.id}>
                  <CardContent>
                    <Typography variant="subtitle2">
                      {dayjs(d.date).format('DD MMM YYYY')} — {d.subject?.name} ({d.teacher?.fullName})
                    </Typography>
                    {d.classwork && <Typography variant="body2"><strong>Classwork:</strong> {d.classwork}</Typography>}
                    {d.homework && <Typography variant="body2"><strong>Homework:</strong> {d.homework}</Typography>}
                  </CardContent>
                </Card>
              ))}
            </Stack>
          )}

          {/* 8. Complaints */}
          {tab === 7 && (
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Date</TableCell>
                  <TableCell>Category</TableCell>
                  <TableCell>Description</TableCell>
                  <TableCell>Teacher</TableCell>
                  <TableCell>Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(student.complaints || []).map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>{dayjs(c.date).format('DD MMM YYYY')}</TableCell>
                    <TableCell>{c.category?.name}</TableCell>
                    <TableCell>{c.description}</TableCell>
                    <TableCell>{c.teacher?.fullName}</TableCell>
                    <TableCell><StatusChip status={c.status} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {/* 9. Documents */}
          {tab === 8 && (
            <Stack spacing={1}>
              {(student.documents || []).length === 0 ? (
                <Typography color="text.secondary">No admission documents uploaded yet.</Typography>
              ) : (
                student.documents.map((doc) => (
                  <Box key={doc.id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: 0 }}>
                    <Typography variant="body2">{doc.title} ({doc.documentType})</Typography>
                    <Button size="small" href={doc.fileUrl} target="_blank">Download</Button>
                  </Box>
                ))
              )}
            </Stack>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
