'use client';

import React from 'react';
import { Box, Card, CardContent, Typography, Table, TableHead, TableRow, TableCell, TableBody, Chip, Button, Stack } from '@mui/material';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import PageHeader from '@/components/common/PageHeader';
import { LoadingState, EmptyState } from '@/components/common/StateViews';
import { useParentChild } from '@/hooks/useParentChild';

export default function ParentResultsPage() {
  const { dashboardData, loading } = useParentChild();
  if (loading || !dashboardData) return <LoadingState rows={5} />;

  const results = dashboardData.examResults || [];
  const child = dashboardData.selectedChild;

  // Group results by examId
  const byExam = {};
  for (const r of results) {
    if (!byExam[r.examId]) {
      byExam[r.examId] = { exam: r.exam, items: [] };
    }
    byExam[r.examId].items.push(r);
  }
  const examGroups = Object.values(byExam);

  return (
    <Box>
      <PageHeader
        title="Published Examination Results"
        subtitle={`Subject-wise marks, grades, and official PDF report cards for ${child?.fullName || ''}`}
        breadcrumbs={[{ label: 'Parent', href: '/parent/dashboard' }, { label: 'Exam Results' }]}
      />

      {examGroups.length === 0 ? (
        <EmptyState title="No published results yet" description="Only published examination results become visible here." />
      ) : (
        <Stack spacing={2.5}>
          {examGroups.map(({ exam, items }) => (
            <Card key={exam.id}>
              <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                  <Box>
                    <Typography variant="h6">{exam.name}</Typography>
                    <Typography variant="caption" color="text.secondary">{exam.examType}</Typography>
                  </Box>
                  <Button
                    variant="contained"
                    size="small"
                    startIcon={<PictureAsPdfIcon />}
                    href={`/api/exams/${exam.id}/report-card?studentId=${child.id}`}
                    target="_blank"
                  >
                    Download Report Card PDF
                  </Button>
                </Stack>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Subject</TableCell>
                      <TableCell>Obtained</TableCell>
                      <TableCell>Total</TableCell>
                      <TableCell>Percentage</TableCell>
                      <TableCell>Grade</TableCell>
                      <TableCell>Status</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {items.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell sx={{ fontWeight: 600 }}>{r.examSubject?.subject?.name}</TableCell>
                        <TableCell>{Number(r.obtainedMarks)}</TableCell>
                        <TableCell>{Number(r.totalMarks)}</TableCell>
                        <TableCell>{Number(r.percentage).toFixed(1)}%</TableCell>
                        <TableCell><Chip label={r.grade} size="small" color={r.isPassed ? 'success' : 'error'} /></TableCell>
                        <TableCell>{r.isPassed ? 'PASS' : 'FAIL'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          ))}
        </Stack>
      )}
    </Box>
  );
}
