import ExcelJS from 'exceljs';
import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, badRequest, serverError } from '@/lib/helpers';
import dayjs from 'dayjs';

export async function GET(request) {
  try {
    const { error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || 'STUDENT_REGISTRATION';
    const format = searchParams.get('format') || 'json'; // json | xlsx
    const classId = searchParams.get('classId');
    const billingMonth = searchParams.get('billingMonth');

    let title = '';
    let columns = [];
    let rows = [];

    if (type === 'STUDENT_REGISTRATION' || type === 'CLASS_WISE_STUDENTS') {
      title = type === 'STUDENT_REGISTRATION' ? 'Student Registration Report' : 'Class-Wise Student Report';
      const students = await prisma.student.findMany({
        where: { deletedAt: null, ...(classId ? { classId: Number(classId) } : {}) },
        include: { class: true, section: true, category: true },
        orderBy: [{ classId: 'asc' }, { fullName: 'asc' }],
      });
      columns = ['Admission #', 'Student Name', 'Father Name', 'Class', 'Section', 'Category', 'Status', 'Admission Date'];
      rows = students.map((s) => ({
        'Admission #': s.admissionNumber,
        'Student Name': s.fullName,
        'Father Name': s.fatherName,
        Class: s.class?.name || '',
        Section: s.section?.name || '',
        Category: s.category?.name || '',
        Status: s.admissionStatus,
        'Admission Date': dayjs(s.admissionDate).format('DD MMM YYYY'),
      }));
    } else if (type === 'FEE_COLLECTION' || type === 'ONLINE_PAYMENTS' || type === 'CASH_COLLECTION') {
      title =
        type === 'ONLINE_PAYMENTS'
          ? 'Online Fee Payment Report'
          : type === 'CASH_COLLECTION'
          ? 'Cash Fee Collection Report'
          : 'Fee Collection Report';
      const methodFilter =
        type === 'ONLINE_PAYMENTS'
          ? { in: ['ONLINE', 'JAZZCASH', 'EASYPAISA', 'CARD'] }
          : type === 'CASH_COLLECTION'
          ? 'CASH'
          : undefined;
      const payments = await prisma.feePayment.findMany({
        where: { ...(methodFilter ? { paymentMethod: methodFilter } : {}) },
        include: { student: { include: { class: true } }, voucher: true, receipt: true },
        orderBy: { paymentDate: 'desc' },
      });
      columns = ['Receipt #', 'Voucher #', 'Student', 'Class', 'Method', 'Amount (PKR)', 'Date'];
      rows = payments.map((p) => ({
        'Receipt #': p.receipt?.receiptNumber || '-',
        'Voucher #': p.voucher?.voucherNumber || '',
        Student: p.student?.fullName || '',
        Class: p.student?.class?.name || '',
        Method: p.paymentMethod,
        'Amount (PKR)': Number(p.amount),
        Date: dayjs(p.paymentDate).format('DD MMM YYYY'),
      }));
    } else if (type === 'OUTSTANDING_FEES' || type === 'FEE_DEFAULTERS') {
      title = type === 'FEE_DEFAULTERS' ? 'Fee Defaulters Report' : 'Outstanding Fee Report';
      const vouchers = await prisma.feeVoucher.findMany({
        where: {
          status: { in: ['UNPAID', 'PARTIAL', 'OVERDUE'] },
          ...(billingMonth ? { billingMonth } : {}),
          ...(type === 'FEE_DEFAULTERS' ? { dueDate: { lt: new Date() } } : {}),
        },
        include: { student: { include: { class: true, section: true } } },
        orderBy: { dueDate: 'asc' },
      });
      columns = ['Voucher #', 'Month', 'Student', 'Class', 'Payable (PKR)', 'Paid (PKR)', 'Balance (PKR)', 'Due Date', 'Status'];
      rows = vouchers.map((v) => ({
        'Voucher #': v.voucherNumber,
        Month: v.billingMonth,
        Student: v.student?.fullName || '',
        Class: `${v.student?.class?.name || ''}-${v.student?.section?.name || ''}`,
        'Payable (PKR)': Number(v.netPayable),
        'Paid (PKR)': Number(v.paidAmount),
        'Balance (PKR)': Number(v.balanceAmount),
        'Due Date': dayjs(v.dueDate).format('DD MMM YYYY'),
        Status: v.status,
      }));
    } else if (type === 'DAILY_ATTENDANCE') {
      title = 'Daily Attendance Report';
      const recs = await prisma.attendance.findMany({
        include: { student: true, class: true, section: true },
        orderBy: { date: 'desc' },
        take: 200,
      });
      columns = ['Date', 'Student', 'Admission #', 'Class', 'Section', 'Status', 'Remarks'];
      rows = recs.map((r) => ({
        Date: dayjs(r.date).format('DD MMM YYYY'),
        Student: r.student?.fullName || '',
        'Admission #': r.student?.admissionNumber || '',
        Class: r.class?.name || '',
        Section: r.section?.name || '',
        Status: r.status,
        Remarks: r.remarks || '',
      }));
    } else if (type === 'EXAM_RESULTS') {
      title = 'Examination Results Report';
      const results = await prisma.examResult.findMany({
        include: { exam: true, student: { include: { class: true } }, examSubject: { include: { subject: true } } },
        orderBy: { createdAt: 'desc' },
        take: 300,
      });
      columns = ['Exam', 'Student', 'Class', 'Subject', 'Obtained', 'Total', '%', 'Grade', 'Result'];
      rows = results.map((r) => ({
        Exam: r.exam?.name || '',
        Student: r.student?.fullName || '',
        Class: r.student?.class?.name || '',
        Subject: r.examSubject?.subject?.name || '',
        Obtained: Number(r.obtainedMarks),
        Total: Number(r.totalMarks),
        '%': `${Number(r.percentage).toFixed(1)}%`,
        Grade: r.grade,
        Result: r.isPassed ? 'PASS' : 'FAIL',
      }));
    } else {
      return badRequest('Unsupported report type');
    }

    if (format === 'xlsx') {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet(title.slice(0, 30));
      ws.addRow(columns);
      ws.getRow(1).font = { bold: true };
      for (const r of rows) {
        ws.addRow(columns.map((c) => r[c]));
      }
      const buffer = await wb.xlsx.writeBuffer();
      return new Response(buffer, {
        status: 200,
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="${type.toLowerCase()}-${dayjs().format('YYYYMMDD')}.xlsx"`,
        },
      });
    }

    return ok({ type, title, columns, rows, total: rows.length });
  } catch (err) {
    return serverError(err, 'Failed to generate report');
  }
}
