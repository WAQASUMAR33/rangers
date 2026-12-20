import prisma from '@/lib/prisma';
import { requireAuth, ROLES, verifyParentChildAccess } from '@/lib/permissions';
import { badRequest, forbidden, notFound, serverError } from '@/lib/helpers';
import { generateReportCardPdf } from '@/services/pdfService';

export async function GET(request, { params }) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const { id } = await params;
    const examId = Number(id);
    const { searchParams } = new URL(request.url);
    const studentId = Number(searchParams.get('studentId'));
    if (!studentId) return badRequest('studentId query parameter is required');

    if (user.role === ROLES.PARENT) {
      const allowed = await verifyParentChildAccess(user, studentId);
      if (!allowed) return forbidden('Not authorized to download this report card');
    }

    const [exam, student, results, attendance, settings] = await Promise.all([
      prisma.exam.findUnique({ where: { id: examId }, include: { academicYear: true } }),
      prisma.student.findUnique({ where: { id: studentId }, include: { class: true, section: true } }),
      prisma.examResult.findMany({
        where: { examId, studentId },
        include: { examSubject: { include: { subject: true } } },
      }),
      prisma.attendance.findMany({ where: { studentId } }),
      prisma.schoolSetting.findMany(),
    ]);

    if (!exam || !student) return notFound('Exam or student not found');
    if (user.role === ROLES.PARENT && exam.status !== 'PUBLISHED') {
      return forbidden('Report card is not published yet.');
    }

    const schoolInfo = Object.fromEntries(settings.map((s) => [s.key, s.value]));
    const present = attendance.filter((a) => a.status === 'PRESENT' || a.status === 'LATE').length;
    const absent = attendance.filter((a) => a.status === 'ABSENT').length;
    const leave = attendance.filter((a) => a.status === 'LEAVE').length;
    const total = attendance.length;
    const attendanceSummary = {
      present,
      absent,
      leave,
      percentage: total > 0 ? ((present / total) * 100).toFixed(1) : '100.0',
    };

    const pdfBytes = await generateReportCardPdf({ exam, student, results, attendanceSummary, schoolInfo });

    return new Response(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="ReportCard-${student.admissionNumber}-${exam.id}.pdf"`,
      },
    });
  } catch (err) {
    return serverError(err, 'Failed to generate report card PDF');
  }
}
