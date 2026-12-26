import ExcelJS from 'exceljs';
import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { resolveCampusScope } from '@/lib/campus';
import { ok, badRequest, serverError } from '@/lib/helpers';
import dayjs from 'dayjs';

function parseDateStart(str) {
  if (!str) return null;
  const d = new Date(`${str}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function parseDateEnd(str) {
  if (!str) return null;
  const d = new Date(`${str}T23:59:59.999Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const scope = await resolveCampusScope(request, user);
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || 'TOTAL_NO_OF_STUDENT_CLASS_WISE';
    const format = searchParams.get('format') || 'json'; // json | xlsx
    const classId = searchParams.get('classId') ? Number(searchParams.get('classId')) : null;
    const sectionId = searchParams.get('sectionId') ? Number(searchParams.get('sectionId')) : null;
    const categoryId = searchParams.get('categoryId') ? Number(searchParams.get('categoryId')) : null;
    const billingMonth = searchParams.get('billingMonth') || '';
    const fromDate = parseDateStart(searchParams.get('fromDate'));
    const toDate = parseDateEnd(searchParams.get('toDate'));
    const search = (searchParams.get('search') || '').trim();
    const status = searchParams.get('status') || '';

    const studentWhere = {
      deletedAt: null,
      ...scope.whereCampus,
      ...(classId ? { classId } : {}),
      ...(sectionId ? { sectionId } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(status ? { admissionStatus: status } : {}),
      ...(search
        ? {
            OR: [
              { fullName: { contains: search } },
              { fatherName: { contains: search } },
              { admissionNumber: { contains: search } },
              { fatherMobile: { contains: search } },
              { fatherCnic: { contains: search } },
            ],
          }
        : {}),
    };

    const voucherWhere = {
      ...scope.whereCampus,
      ...(billingMonth ? { billingMonth } : {}),
      ...(status ? { status } : {}),
      ...(classId || sectionId || categoryId || search
        ? {
            student: {
              deletedAt: null,
              ...(classId ? { classId } : {}),
              ...(sectionId ? { sectionId } : {}),
              ...(categoryId ? { categoryId } : {}),
              ...(search
                ? {
                    OR: [
                      { fullName: { contains: search } },
                      { admissionNumber: { contains: search } },
                    ],
                  }
                : {}),
            },
          }
        : {}),
    };

    let title = '';
    let columns = [];
    let rows = [];
    let summary = [];

    // ------------------------------------------------------------
    // 1. DAILY RECEIVING LIST
    // ------------------------------------------------------------
    if (type === 'DAILY_RECEIVING_LIST' || type === 'FEE_COLLECTION' || type === 'ONLINE_PAYMENTS' || type === 'CASH_COLLECTION') {
      title =
        type === 'ONLINE_PAYMENTS'
          ? 'Online Fee Payment Report'
          : type === 'CASH_COLLECTION'
          ? 'Cash Fee Collection Report'
          : type === 'FEE_COLLECTION'
          ? 'Fee Collection Report'
          : 'Daily Receiving List';

      const methodFilter =
        type === 'ONLINE_PAYMENTS'
          ? { in: ['ONLINE', 'JAZZCASH', 'EASYPAISA', 'CARD'] }
          : type === 'CASH_COLLECTION'
          ? 'CASH'
          : undefined;

      const payments = await prisma.feePayment.findMany({
        where: {
          ...(methodFilter ? { paymentMethod: methodFilter } : {}),
          ...(fromDate || toDate
            ? {
                paymentDate: {
                  ...(fromDate ? { gte: fromDate } : {}),
                  ...(toDate ? { lte: toDate } : {}),
                },
              }
            : {}),
          student: studentWhere,
        },
        include: {
          student: { include: { class: true, section: true } },
          voucher: true,
          receipt: true,
        },
        orderBy: { paymentDate: 'desc' },
      });

      const totalAmount = payments.reduce((sum, p) => sum + Number(p.amount), 0);
      columns = ['Sr #', 'Receipt #', 'Voucher #', 'Adm #', 'Student Name', 'Father Name', 'Class', 'Section', 'Method', 'Ref #', 'Amount (PKR)', 'Date'];
      rows = payments.map((p, idx) => ({
        'Sr #': idx + 1,
        'Receipt #': p.receipt?.receiptNumber || '-',
        'Voucher #': p.voucher?.voucherNumber || '-',
        'Adm #': p.student?.admissionNumber || '-',
        'Student Name': p.student?.fullName || '',
        'Father Name': p.student?.fatherName || '',
        Class: p.student?.class?.name || '',
        Section: p.student?.section?.name || '',
        Method: p.paymentMethod,
        'Ref #': p.transactionRef || '-',
        'Amount (PKR)': Number(p.amount),
        Date: dayjs(p.paymentDate).format('DD MMM YYYY'),
      }));
      summary = [
        { label: 'Total Receipts', value: payments.length },
        { label: 'Total Received (PKR)', value: totalAmount.toLocaleString() },
      ];
    }

    // ------------------------------------------------------------
    // 2. CLASS WISE REPORT (Students + Fee Billing/Collection)
    // ------------------------------------------------------------
    else if (type === 'CLASS_WISE_REPORT' || type === 'CLASS_WISE_STUDENTS') {
      title = 'Class Wise Report';
      const classes = await prisma.class.findMany({
        where: {
          ...scope.whereCampus,
          ...(classId ? { id: classId } : {}),
        },
        orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
        include: {
          sections: {
            where: sectionId ? { id: sectionId } : undefined,
            orderBy: { name: 'asc' },
          },
        },
      });

      const [students, vouchers] = await Promise.all([
        prisma.student.findMany({
          where: studentWhere,
          select: { id: true, classId: true, sectionId: true, gender: true, admissionStatus: true },
        }),
        prisma.feeVoucher.findMany({
          where: voucherWhere,
          select: {
            grossAmount: true,
            discountAmount: true,
            netPayable: true,
            paidAmount: true,
            balanceAmount: true,
            student: { select: { classId: true, sectionId: true } },
          },
        }),
      ]);

      const stBySec = new Map();
      for (const s of students) {
        const key = `${s.classId}:${s.sectionId}`;
        if (!stBySec.has(key)) stBySec.set(key, { total: 0, male: 0, female: 0, active: 0 });
        const acc = stBySec.get(key);
        acc.total += 1;
        if (s.gender === 'MALE') acc.male += 1;
        else if (s.gender === 'FEMALE') acc.female += 1;
        if (s.admissionStatus === 'ACTIVE') acc.active += 1;
      }

      const feeBySec = new Map();
      for (const v of vouchers) {
        const key = `${v.student?.classId}:${v.student?.sectionId}`;
        if (!feeBySec.has(key)) feeBySec.set(key, { billed: 0, discount: 0, paid: 0, balance: 0 });
        const acc = feeBySec.get(key);
        acc.billed += Number(v.netPayable);
        acc.discount += Number(v.discountAmount);
        acc.paid += Number(v.paidAmount);
        acc.balance += Number(v.balanceAmount);
      }

      columns = ['Class', 'Section', 'Total Students', 'Active', 'Male', 'Female', 'Net Billed (PKR)', 'Discount (PKR)', 'Collected (PKR)', 'Pending (PKR)'];
      let totStudents = 0, totBilled = 0, totPaid = 0, totBalance = 0;

      for (const c of classes) {
        for (const sec of c.sections) {
          const key = `${c.id}:${sec.id}`;
          const st = stBySec.get(key) || { total: 0, male: 0, female: 0, active: 0 };
          const fe = feeBySec.get(key) || { billed: 0, discount: 0, paid: 0, balance: 0 };
          if (st.total === 0 && fe.billed === 0) continue;
          totStudents += st.total;
          totBilled += fe.billed;
          totPaid += fe.paid;
          totBalance += fe.balance;
          rows.push({
            Class: c.name,
            Section: sec.name,
            'Total Students': st.total,
            Active: st.active,
            Male: st.male,
            Female: st.female,
            'Net Billed (PKR)': fe.billed,
            'Discount (PKR)': fe.discount,
            'Collected (PKR)': fe.paid,
            'Pending (PKR)': fe.balance,
          });
        }
      }

      summary = [
        { label: 'Class-Sections', value: rows.length },
        { label: 'Total Students', value: totStudents.toLocaleString() },
        { label: 'Collected (PKR)', value: totPaid.toLocaleString() },
        { label: 'Pending (PKR)', value: totBalance.toLocaleString() },
      ];
    }

    // ------------------------------------------------------------
    // 3. STRENGTH OF STUDENTS (Class × Section × Gender × Category)
    // ------------------------------------------------------------
    else if (type === 'STRENGTH_OF_STUDENTS') {
      title = 'Strength of Students';
      const students = await prisma.student.findMany({
        where: studentWhere,
        include: { class: true, section: true, category: true },
        orderBy: [{ class: { displayOrder: 'asc' } }, { section: { name: 'asc' } }],
      });

      const catNames = [...new Set(students.map((s) => s.category?.name || 'Uncategorized'))].sort();
      const map = new Map();
      let totMale = 0, totFemale = 0, totOther = 0;

      for (const s of students) {
        const key = `${s.classId}:${s.sectionId}`;
        if (!map.has(key)) {
          map.set(key, {
            order: s.class?.displayOrder ?? 0,
            Class: s.class?.name || '',
            Section: s.section?.name || '',
            Male: 0,
            Female: 0,
            Other: 0,
            Total: 0,
            cats: {},
          });
        }
        const acc = map.get(key);
        acc.Total += 1;
        if (s.gender === 'MALE') { acc.Male += 1; totMale += 1; }
        else if (s.gender === 'FEMALE') { acc.Female += 1; totFemale += 1; }
        else { acc.Other += 1; totOther += 1; }
        const cn = s.category?.name || 'Uncategorized';
        acc.cats[cn] = (acc.cats[cn] || 0) + 1;
      }

      columns = ['Class', 'Section', 'Male', 'Female', 'Other', 'Total', ...catNames];
      rows = [...map.values()]
        .sort((a, b) => a.order - b.order || a.Class.localeCompare(b.Class) || a.Section.localeCompare(b.Section))
        .map((r) => {
          const obj = {
            Class: r.Class,
            Section: r.Section,
            Male: r.Male,
            Female: r.Female,
            Other: r.Other,
            Total: r.Total,
          };
          for (const cn of catNames) obj[cn] = r.cats[cn] || 0;
          return obj;
        });

      summary = [
        { label: 'Total Strength', value: students.length.toLocaleString() },
        { label: 'Male', value: totMale.toLocaleString() },
        { label: 'Female', value: totFemale.toLocaleString() },
        { label: 'Other / Unspecified', value: totOther.toLocaleString() },
      ];
    }

    // ------------------------------------------------------------
    // 4. TOTAL NO OF STUDENT CLASS WISE
    // ------------------------------------------------------------
    else if (type === 'TOTAL_NO_OF_STUDENT_CLASS_WISE') {
      title = 'Total No of Student Class Wise';
      const classes = await prisma.class.findMany({
        where: { ...scope.whereCampus, ...(classId ? { id: classId } : {}) },
        orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
        include: {
          _count: { select: { sections: true } },
          students: {
            where: { deletedAt: null, ...(categoryId ? { categoryId } : {}) },
            select: { gender: true, admissionStatus: true },
          },
        },
      });

      columns = ['Sr #', 'Class', 'Code', 'Sections', 'Male', 'Female', 'Other', 'Active', 'Inactive/Other', 'Total Students', 'Max Capacity'];
      let grandTotal = 0, grandActive = 0, grandSections = 0;

      rows = classes.map((c, idx) => {
        const male = c.students.filter((s) => s.gender === 'MALE').length;
        const female = c.students.filter((s) => s.gender === 'FEMALE').length;
        const other = c.students.length - male - female;
        const active = c.students.filter((s) => s.admissionStatus === 'ACTIVE').length;
        const inactive = c.students.length - active;
        grandTotal += c.students.length;
        grandActive += active;
        grandSections += c._count.sections;
        return {
          'Sr #': idx + 1,
          Class: c.name,
          Code: c.code,
          Sections: c._count.sections,
          Male: male,
          Female: female,
          Other: other,
          Active: active,
          'Inactive/Other': inactive,
          'Total Students': c.students.length,
          'Max Capacity': c.maxCapacity,
        };
      });

      summary = [
        { label: 'Total Classes', value: classes.length },
        { label: 'Total Sections', value: grandSections },
        { label: 'Active Students', value: grandActive.toLocaleString() },
        { label: 'Grand Total Students', value: grandTotal.toLocaleString() },
      ];
    }

    // ------------------------------------------------------------
    // 5. DATE WISE ADMISSION REPORT
    // ------------------------------------------------------------
    else if (type === 'DATE_WISE_ADMISSION_REPORT' || type === 'STUDENT_REGISTRATION') {
      title = 'Date Wise Admission Report';
      const students = await prisma.student.findMany({
        where: {
          ...studentWhere,
          ...(fromDate || toDate
            ? {
                admissionDate: {
                  ...(fromDate ? { gte: fromDate } : {}),
                  ...(toDate ? { lte: toDate } : {}),
                },
              }
            : {}),
        },
        include: { class: true, section: true, category: true },
        orderBy: [{ admissionDate: 'desc' }, { id: 'desc' }],
      });

      columns = ['Sr #', 'Admission Date', 'Adm #', 'Student Name', 'Father Name', 'Class', 'Section', 'Category', 'Gender', 'Father Mobile', 'Status'];
      rows = students.map((s, idx) => ({
        'Sr #': idx + 1,
        'Admission Date': dayjs(s.admissionDate).format('DD MMM YYYY'),
        'Adm #': s.admissionNumber,
        'Student Name': s.fullName,
        'Father Name': s.fatherName,
        Class: s.class?.name || '',
        Section: s.section?.name || '',
        Category: s.category?.name || '',
        Gender: s.gender,
        'Father Mobile': s.fatherMobile || '-',
        Status: s.admissionStatus,
      }));
      summary = [
        { label: 'Total Admissions', value: students.length.toLocaleString() },
        { label: 'School Wing', value: students.filter((s) => s.studentType === 'SCHOOL').length.toLocaleString() },
        { label: 'Intermediate Wing', value: students.filter((s) => s.studentType === 'INTERMEDIATE').length.toLocaleString() },
      ];
    }

    // ------------------------------------------------------------
    // 6. BANK VOUCHER CLASS WISE
    // ------------------------------------------------------------
    else if (type === 'BANK_VOUCHER_CLASS_WISE') {
      title = 'Bank Voucher Class Wise';
      const vouchers = await prisma.feeVoucher.findMany({
        where: voucherWhere,
        include: {
          student: { include: { class: true, section: true, category: true } },
        },
        orderBy: [{ student: { class: { displayOrder: 'asc' } } }, { billingMonth: 'desc' }, { voucherNumber: 'asc' }],
      });

      const totNet = vouchers.reduce((s, v) => s + Number(v.netPayable), 0);
      const totPaid = vouchers.reduce((s, v) => s + Number(v.paidAmount), 0);
      columns = ['Voucher #', 'Month', 'Adm #', 'Student Name', 'Father Name', 'Class', 'Section', 'Category', 'Gross (PKR)', 'Discount (PKR)', 'Arrears (PKR)', 'Late Fee (PKR)', 'Net Payable (PKR)', 'Due Date', 'Status'];
      rows = vouchers.map((v) => ({
        'Voucher #': v.voucherNumber,
        Month: v.billingMonth,
        'Adm #': v.student?.admissionNumber || '',
        'Student Name': v.student?.fullName || '',
        'Father Name': v.student?.fatherName || '',
        Class: v.student?.class?.name || '',
        Section: v.student?.section?.name || '',
        Category: v.student?.category?.name || '',
        'Gross (PKR)': Number(v.grossAmount),
        'Discount (PKR)': Number(v.discountAmount),
        'Arrears (PKR)': Number(v.previousArrears),
        'Late Fee (PKR)': Number(v.lateFeeAmount),
        'Net Payable (PKR)': Number(v.netPayable),
        'Due Date': dayjs(v.dueDate).format('DD MMM YYYY'),
        Status: v.status,
      }));
      summary = [
        { label: 'Total Bank Vouchers', value: vouchers.length.toLocaleString() },
        { label: 'Net Payable (PKR)', value: totNet.toLocaleString() },
        { label: 'Collected (PKR)', value: totPaid.toLocaleString() },
      ];
    }

    // ------------------------------------------------------------
    // 7. STUDENT'S LEDGER
    // ------------------------------------------------------------
    else if (type === 'STUDENTS_LEDGER') {
      title = "Student's Ledger";
      const [vouchers, payments] = await Promise.all([
        prisma.feeVoucher.findMany({
          where: voucherWhere,
          include: { student: { include: { class: true, section: true } } },
          orderBy: { issueDate: 'asc' },
          take: 500,
        }),
        prisma.feePayment.findMany({
          where: { student: studentWhere },
          include: { student: { include: { class: true, section: true } }, voucher: true, receipt: true },
          orderBy: { paymentDate: 'asc' },
          take: 500,
        }),
      ]);

      const entries = [];
      for (const v of vouchers) {
        entries.push({
          sortDate: new Date(v.issueDate).getTime(),
          studentId: v.studentId,
          Date: dayjs(v.issueDate).format('DD MMM YYYY'),
          'Adm #': v.student?.admissionNumber || '',
          'Student Name': v.student?.fullName || '',
          Class: `${v.student?.class?.name || ''}-${v.student?.section?.name || ''}`,
          Type: 'VOUCHER',
          'Ref #': v.voucherNumber,
          Description: `Fee Voucher (${v.billingMonth})`,
          'Debit (PKR)': Number(v.netPayable),
          'Credit (PKR)': 0,
        });
      }
      for (const p of payments) {
        entries.push({
          sortDate: new Date(p.paymentDate).getTime(),
          studentId: p.studentId,
          Date: dayjs(p.paymentDate).format('DD MMM YYYY'),
          'Adm #': p.student?.admissionNumber || '',
          'Student Name': p.student?.fullName || '',
          Class: `${p.student?.class?.name || ''}-${p.student?.section?.name || ''}`,
          Type: 'PAYMENT',
          'Ref #': p.receipt?.receiptNumber || p.transactionRef || '-',
          Description: `${p.paymentMethod} payment (${p.voucher?.voucherNumber || ''})`,
          'Debit (PKR)': 0,
          'Credit (PKR)': Number(p.amount),
        });
      }

      entries.sort((a, b) => a.studentId - b.studentId || a.sortDate - b.sortDate);
      const runningByStudent = new Map();
      let totDebit = 0, totCredit = 0;

      columns = ['Date', 'Adm #', 'Student Name', 'Class', 'Type', 'Ref #', 'Description', 'Debit (PKR)', 'Credit (PKR)', 'Running Balance (PKR)'];
      rows = entries.map((e) => {
        const prev = runningByStudent.get(e.studentId) || 0;
        const next = prev + e['Debit (PKR)'] - e['Credit (PKR)'];
        runningByStudent.set(e.studentId, next);
        totDebit += e['Debit (PKR)'];
        totCredit += e['Credit (PKR)'];
        return {
          Date: e.Date,
          'Adm #': e['Adm #'],
          'Student Name': e['Student Name'],
          Class: e.Class,
          Type: e.Type,
          'Ref #': e['Ref #'],
          Description: e.Description,
          'Debit (PKR)': e['Debit (PKR)'],
          'Credit (PKR)': e['Credit (PKR)'],
          'Running Balance (PKR)': next,
        };
      });

      summary = [
        { label: 'Ledger Entries', value: rows.length.toLocaleString() },
        { label: 'Total Billed (PKR)', value: totDebit.toLocaleString() },
        { label: 'Total Paid (PKR)', value: totCredit.toLocaleString() },
        { label: 'Net Balance (PKR)', value: (totDebit - totCredit).toLocaleString() },
      ];
    }

    // ------------------------------------------------------------
    // 8. FEE SUMMARY CATEGORY WISE
    // ------------------------------------------------------------
    else if (type === 'FEE_SUMMARY_CATEGORY_WISE') {
      title = 'Fee Summary Category Wise';
      const [categories, students, vouchers] = await Promise.all([
        prisma.studentCategory.findMany({ orderBy: { name: 'asc' } }),
        prisma.student.findMany({ where: studentWhere, select: { categoryId: true } }),
        prisma.feeVoucher.findMany({
          where: voucherWhere,
          select: {
            grossAmount: true,
            discountAmount: true,
            netPayable: true,
            paidAmount: true,
            balanceAmount: true,
            student: { select: { categoryId: true } },
          },
        }),
      ]);

      const stCount = new Map();
      for (const s of students) stCount.set(s.categoryId, (stCount.get(s.categoryId) || 0) + 1);

      const vAgg = new Map();
      for (const v of vouchers) {
        const cid = v.student?.categoryId;
        if (!vAgg.has(cid)) vAgg.set(cid, { count: 0, gross: 0, discount: 0, net: 0, paid: 0, balance: 0 });
        const a = vAgg.get(cid);
        a.count += 1;
        a.gross += Number(v.grossAmount);
        a.discount += Number(v.discountAmount);
        a.net += Number(v.netPayable);
        a.paid += Number(v.paidAmount);
        a.balance += Number(v.balanceAmount);
      }

      columns = ['Category', 'Discount Policy', 'Students', 'Vouchers', 'Gross (PKR)', 'Discount (PKR)', 'Net Payable (PKR)', 'Collected (PKR)', 'Pending (PKR)'];
      let totNet = 0, totPaid = 0, totBal = 0;

      rows = categories.map((cat) => {
        const a = vAgg.get(cat.id) || { count: 0, gross: 0, discount: 0, net: 0, paid: 0, balance: 0 };
        totNet += a.net;
        totPaid += a.paid;
        totBal += a.balance;
        return {
          Category: cat.name,
          'Discount Policy': cat.discountType === 'PERCENTAGE' ? `${Number(cat.discountValue)}%` : `PKR ${Number(cat.discountValue)}`,
          Students: stCount.get(cat.id) || 0,
          Vouchers: a.count,
          'Gross (PKR)': a.gross,
          'Discount (PKR)': a.discount,
          'Net Payable (PKR)': a.net,
          'Collected (PKR)': a.paid,
          'Pending (PKR)': a.balance,
        };
      });

      summary = [
        { label: 'Categories', value: categories.length },
        { label: 'Net Payable (PKR)', value: totNet.toLocaleString() },
        { label: 'Collected (PKR)', value: totPaid.toLocaleString() },
        { label: 'Pending (PKR)', value: totBal.toLocaleString() },
      ];
    }

    // ------------------------------------------------------------
    // 9. FEE DEFAULTER STUDENT
    // ------------------------------------------------------------
    else if (type === 'FEE_DEFAULTER_STUDENT' || type === 'FEE_DEFAULTERS' || type === 'OUTSTANDING_FEES') {
      title = type === 'OUTSTANDING_FEES' ? 'Outstanding Fee Report' : 'Fee Defaulter Student Report';
      const vouchers = await prisma.feeVoucher.findMany({
        where: {
          ...voucherWhere,
          status: { in: ['UNPAID', 'PARTIAL', 'OVERDUE'] },
          ...(type === 'FEE_DEFAULTERS' ? { dueDate: { lt: new Date() } } : {}),
        },
        include: {
          student: { include: { class: true, section: true, category: true } },
        },
        orderBy: { dueDate: 'asc' },
      });

      const byStudent = new Map();
      for (const v of vouchers) {
        if (!byStudent.has(v.studentId)) {
          byStudent.set(v.studentId, {
            adm: v.student?.admissionNumber || '',
            name: v.student?.fullName || '',
            father: v.student?.fatherName || '',
            mobile: v.student?.fatherMobile || '-',
            cls: v.student?.class?.name || '',
            sec: v.student?.section?.name || '',
            cat: v.student?.category?.name || '',
            vouchers: 0,
            payable: 0,
            paid: 0,
            balance: 0,
            earliestDue: v.dueDate,
          });
        }
        const a = byStudent.get(v.studentId);
        a.vouchers += 1;
        a.payable += Number(v.netPayable);
        a.paid += Number(v.paidAmount);
        a.balance += Number(v.balanceAmount);
      }

      const list = [...byStudent.values()].sort((a, b) => b.balance - a.balance);
      const totOutstanding = list.reduce((s, x) => s + x.balance, 0);

      columns = ['Sr #', 'Adm #', 'Student Name', 'Father Name', 'Father Mobile', 'Class', 'Section', 'Category', 'Unpaid Vouchers', 'Payable (PKR)', 'Paid (PKR)', 'Outstanding (PKR)', 'Earliest Due'];
      rows = list.map((x, idx) => ({
        'Sr #': idx + 1,
        'Adm #': x.adm,
        'Student Name': x.name,
        'Father Name': x.father,
        'Father Mobile': x.mobile,
        Class: x.cls,
        Section: x.sec,
        Category: x.cat,
        'Unpaid Vouchers': x.vouchers,
        'Payable (PKR)': x.payable,
        'Paid (PKR)': x.paid,
        'Outstanding (PKR)': x.balance,
        'Earliest Due': dayjs(x.earliestDue).format('DD MMM YYYY'),
      }));

      summary = [
        { label: 'Defaulter Students', value: list.length.toLocaleString() },
        { label: 'Total Outstanding (PKR)', value: totOutstanding.toLocaleString() },
      ];
    }

    // ------------------------------------------------------------
    // 10. FEE SUMMARY DATE WISE
    // ------------------------------------------------------------
    else if (type === 'FEE_SUMMARY_DATE_WISE') {
      title = 'Fee Summary Date Wise';
      const payments = await prisma.feePayment.findMany({
        where: {
          ...(fromDate || toDate
            ? {
                paymentDate: {
                  ...(fromDate ? { gte: fromDate } : {}),
                  ...(toDate ? { lte: toDate } : {}),
                },
              }
            : {}),
          student: studentWhere,
        },
        orderBy: { paymentDate: 'desc' },
      });

      const byDate = new Map();
      for (const p of payments) {
        const dKey = dayjs(p.paymentDate).format('YYYY-MM-DD');
        if (!byDate.has(dKey)) byDate.set(dKey, { date: dKey, count: 0, cash: 0, bank: 0, online: 0, total: 0 });
        const a = byDate.get(dKey);
        const amt = Number(p.amount);
        a.count += 1;
        a.total += amt;
        if (p.paymentMethod === 'CASH') a.cash += amt;
        else if (p.paymentMethod === 'BANK_TRANSFER') a.bank += amt;
        else a.online += amt;
      }

      const list = [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
      const grand = list.reduce((s, x) => s + x.total, 0);

      columns = ['Date', 'Receipts', 'Cash (PKR)', 'Bank Transfer (PKR)', 'Online / Card (PKR)', 'Total Received (PKR)'];
      rows = list.map((x) => ({
        Date: dayjs(x.date).format('DD MMM YYYY'),
        Receipts: x.count,
        'Cash (PKR)': x.cash,
        'Bank Transfer (PKR)': x.bank,
        'Online / Card (PKR)': x.online,
        'Total Received (PKR)': x.total,
      }));

      summary = [
        { label: 'Collection Days', value: list.length },
        { label: 'Total Receipts', value: payments.length.toLocaleString() },
        { label: 'Total Received (PKR)', value: grand.toLocaleString() },
      ];
    }

    // ------------------------------------------------------------
    // 11. MONTHLY SUMMARY REPORT
    // ------------------------------------------------------------
    else if (type === 'MONTHLY_SUMMARY_REPORT') {
      title = 'Monthly Summary Report';
      const vouchers = await prisma.feeVoucher.findMany({
        where: voucherWhere,
        orderBy: { billingMonth: 'desc' },
      });

      const byMonth = new Map();
      for (const v of vouchers) {
        const m = v.billingMonth;
        if (!byMonth.has(m)) byMonth.set(m, { month: m, count: 0, gross: 0, discount: 0, arrears: 0, late: 0, net: 0, paid: 0, balance: 0 });
        const a = byMonth.get(m);
        a.count += 1;
        a.gross += Number(v.grossAmount);
        a.discount += Number(v.discountAmount);
        a.arrears += Number(v.previousArrears);
        a.late += Number(v.lateFeeAmount);
        a.net += Number(v.netPayable);
        a.paid += Number(v.paidAmount);
        a.balance += Number(v.balanceAmount);
      }

      const list = [...byMonth.values()].sort((a, b) => b.month.localeCompare(a.month));
      const totNet = list.reduce((s, x) => s + x.net, 0);
      const totPaid = list.reduce((s, x) => s + x.paid, 0);

      columns = ['Billing Month', 'Vouchers', 'Gross (PKR)', 'Discount (PKR)', 'Arrears (PKR)', 'Late Fee (PKR)', 'Net Payable (PKR)', 'Collected (PKR)', 'Pending (PKR)', 'Collection %'];
      rows = list.map((x) => ({
        'Billing Month': x.month,
        Vouchers: x.count,
        'Gross (PKR)': x.gross,
        'Discount (PKR)': x.discount,
        'Arrears (PKR)': x.arrears,
        'Late Fee (PKR)': x.late,
        'Net Payable (PKR)': x.net,
        'Collected (PKR)': x.paid,
        'Pending (PKR)': x.balance,
        'Collection %': x.net > 0 ? `${((x.paid / x.net) * 100).toFixed(1)}%` : '0.0%',
      }));

      summary = [
        { label: 'Months', value: list.length },
        { label: 'Total Payable (PKR)', value: totNet.toLocaleString() },
        { label: 'Total Collected (PKR)', value: totPaid.toLocaleString() },
      ];
    }

    // ------------------------------------------------------------
    // 12. PRESENT & WAITING STUDENT
    // ------------------------------------------------------------
    else if (type === 'PRESENT_WAITING_STUDENT') {
      title = 'Present & Waiting Student Report';
      const classes = await prisma.class.findMany({
        where: { ...scope.whereCampus, ...(classId ? { id: classId } : {}) },
        orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
        include: {
          students: {
            where: { deletedAt: null, ...(categoryId ? { categoryId } : {}) },
            select: { admissionStatus: true },
          },
        },
      });

      let totPresent = 0, totWaiting = 0, totWithdrawn = 0, totGrad = 0;
      columns = ['Sr #', 'Class', 'Present (Active)', 'Waiting / Inactive', 'Suspended', 'Withdrawn', 'Graduated', 'Total'];
      rows = classes.map((c, idx) => {
        const active = c.students.filter((s) => s.admissionStatus === 'ACTIVE').length;
        const inactive = c.students.filter((s) => s.admissionStatus === 'INACTIVE').length;
        const suspended = c.students.filter((s) => s.admissionStatus === 'SUSPENDED').length;
        const withdrawn = c.students.filter((s) => s.admissionStatus === 'WITHDRAWN').length;
        const graduated = c.students.filter((s) => s.admissionStatus === 'GRADUATED').length;
        totPresent += active;
        totWaiting += inactive + suspended;
        totWithdrawn += withdrawn;
        totGrad += graduated;
        return {
          'Sr #': idx + 1,
          Class: c.name,
          'Present (Active)': active,
          'Waiting / Inactive': inactive,
          Suspended: suspended,
          Withdrawn: withdrawn,
          Graduated: graduated,
          Total: c.students.length,
        };
      });

      summary = [
        { label: 'Present (Active)', value: totPresent.toLocaleString() },
        { label: 'Waiting / Inactive', value: totWaiting.toLocaleString() },
        { label: 'Withdrawn', value: totWithdrawn.toLocaleString() },
        { label: 'Graduated', value: totGrad.toLocaleString() },
      ];
    }

    // ------------------------------------------------------------
    // 13. STUDENTS CONTACTS
    // ------------------------------------------------------------
    else if (type === 'STUDENTS_CONTACTS') {
      title = 'Students Contacts Directory';
      const students = await prisma.student.findMany({
        where: studentWhere,
        include: { class: true, section: true },
        orderBy: [{ class: { displayOrder: 'asc' } }, { section: { name: 'asc' } }, { fullName: 'asc' }],
      });

      columns = ['Sr #', 'Adm #', 'Student Name', 'Father Name', 'Class', 'Section', 'Father Mobile', 'Mother Mobile', 'Emergency Contact', 'Emergency Phone'];
      rows = students.map((s, idx) => ({
        'Sr #': idx + 1,
        'Adm #': s.admissionNumber,
        'Student Name': s.fullName,
        'Father Name': s.fatherName,
        Class: s.class?.name || '',
        Section: s.section?.name || '',
        'Father Mobile': s.fatherMobile || '-',
        'Mother Mobile': s.motherMobile || '-',
        'Emergency Contact': s.emergencyContactName || '-',
        'Emergency Phone': s.emergencyContactPhone || '-',
      }));
      summary = [
        { label: 'Total Students', value: students.length.toLocaleString() },
        { label: 'With Father Mobile', value: students.filter((s) => s.fatherMobile).length.toLocaleString() },
        { label: 'With Mother Mobile', value: students.filter((s) => s.motherMobile).length.toLocaleString() },
      ];
    }

    // ------------------------------------------------------------
    // 14. VOUCHER WISE REPORT
    // ------------------------------------------------------------
    else if (type === 'VOUCHER_WISE_REPORT') {
      title = 'Voucher Wise Report';
      const vouchers = await prisma.feeVoucher.findMany({
        where: voucherWhere,
        include: { student: { include: { class: true, section: true } } },
        orderBy: [{ billingMonth: 'desc' }, { voucherNumber: 'desc' }],
      });

      const totNet = vouchers.reduce((s, v) => s + Number(v.netPayable), 0);
      const totPaid = vouchers.reduce((s, v) => s + Number(v.paidAmount), 0);
      const totBal = vouchers.reduce((s, v) => s + Number(v.balanceAmount), 0);

      columns = ['Voucher #', 'Month', 'Issue Date', 'Due Date', 'Adm #', 'Student Name', 'Class', 'Section', 'Gross (PKR)', 'Discount (PKR)', 'Net Payable (PKR)', 'Paid (PKR)', 'Balance (PKR)', 'Status'];
      rows = vouchers.map((v) => ({
        'Voucher #': v.voucherNumber,
        Month: v.billingMonth,
        'Issue Date': dayjs(v.issueDate).format('DD MMM YYYY'),
        'Due Date': dayjs(v.dueDate).format('DD MMM YYYY'),
        'Adm #': v.student?.admissionNumber || '',
        'Student Name': v.student?.fullName || '',
        Class: v.student?.class?.name || '',
        Section: v.student?.section?.name || '',
        'Gross (PKR)': Number(v.grossAmount),
        'Discount (PKR)': Number(v.discountAmount),
        'Net Payable (PKR)': Number(v.netPayable),
        'Paid (PKR)': Number(v.paidAmount),
        'Balance (PKR)': Number(v.balanceAmount),
        Status: v.status,
      }));

      summary = [
        { label: 'Total Vouchers', value: vouchers.length.toLocaleString() },
        { label: 'Net Payable (PKR)', value: totNet.toLocaleString() },
        { label: 'Collected (PKR)', value: totPaid.toLocaleString() },
        { label: 'Pending (PKR)', value: totBal.toLocaleString() },
      ];
    }

    // ------------------------------------------------------------
    // 15. CLASS TUITION FEE
    // ------------------------------------------------------------
    else if (type === 'CLASS_TUITION_FEE') {
      title = 'Class Tuition Fee Structure';
      const structures = await prisma.feeStructure.findMany({
        where: {
          ...scope.whereCampus,
          ...(classId ? { classId } : {}),
          ...(categoryId ? { categoryId } : {}),
        },
        include: {
          class: true,
          category: true,
          academicYear: true,
          items: { include: { feeHead: true } },
        },
        orderBy: [{ class: { displayOrder: 'asc' } }, { name: 'asc' }],
      });

      columns = ['Class', 'Academic Year', 'Category', 'Structure Name', 'Tuition Fee (PKR)', 'Other Heads (PKR)', 'Total Fee (PKR)', 'Effective Date', 'Status'];
      rows = structures.map((fs) => {
        const tuition = fs.items
          .filter((i) => i.feeHead?.feeType === 'TUITION' || i.feeHead?.name?.toLowerCase().includes('tuition'))
          .reduce((s, i) => s + Number(i.amount), 0);
        const total = fs.items.reduce((s, i) => s + Number(i.amount), 0);
        return {
          Class: fs.class?.name || '',
          'Academic Year': fs.academicYear?.name || '',
          Category: fs.category?.name || 'All Categories',
          'Structure Name': fs.name,
          'Tuition Fee (PKR)': tuition,
          'Other Heads (PKR)': total - tuition,
          'Total Fee (PKR)': total,
          'Effective Date': dayjs(fs.effectiveDate).format('DD MMM YYYY'),
          Status: fs.status,
        };
      });

      summary = [
        { label: 'Fee Structures', value: structures.length },
      ];
    }

    // ------------------------------------------------------------
    // 16. STUDENT DETAIL REPORT
    // ------------------------------------------------------------
    else if (type === 'STUDENT_DETAIL_REPORT') {
      title = 'Student Detail Report';
      const students = await prisma.student.findMany({
        where: studentWhere,
        include: { class: true, section: true, category: true },
        orderBy: [{ class: { displayOrder: 'asc' } }, { section: { name: 'asc' } }, { fullName: 'asc' }],
      });

      columns = ['Sr #', 'Adm #', 'Student Code', 'Class', 'Section', 'Category', 'Student Name', 'Father Name', 'Father CNIC', 'Father Mobile', 'Mother Mobile', 'Gender', 'Date of Birth', 'Wing', 'Status'];
      rows = students.map((s, idx) => ({
        'Sr #': idx + 1,
        'Adm #': s.admissionNumber,
        'Student Code': s.studentCode,
        Class: s.class?.name || '',
        Section: s.section?.name || '',
        Category: s.category?.name || '',
        'Student Name': s.fullName,
        'Father Name': s.fatherName,
        'Father CNIC': s.fatherCnic || '-',
        'Father Mobile': s.fatherMobile || '-',
        'Mother Mobile': s.motherMobile || '-',
        Gender: s.gender,
        'Date of Birth': dayjs(s.dateOfBirth).format('DD MMM YYYY'),
        Wing: s.studentType,
        Status: s.admissionStatus,
      }));
      summary = [
        { label: 'Total Students', value: students.length.toLocaleString() },
        { label: 'Male', value: students.filter((s) => s.gender === 'MALE').length.toLocaleString() },
        { label: 'Female', value: students.filter((s) => s.gender === 'FEMALE').length.toLocaleString() },
      ];
    }

    // ------------------------------------------------------------
    // 17. STUDENT SECURITY FEE REPORT
    // ------------------------------------------------------------
    else if (type === 'STUDENT_SECURITY_FEE_REPORT') {
      title = 'Student Security Fee Report';
      const items = await prisma.feeVoucherItem.findMany({
        where: {
          OR: [
            { description: { contains: 'Security' } },
            { feeHead: { name: { contains: 'Security' } } },
            { feeHead: { code: { contains: 'SEC' } } },
          ],
          voucher: voucherWhere,
        },
        include: {
          feeHead: true,
          voucher: {
            include: {
              student: { include: { class: true, section: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      const totalNet = items.reduce((s, i) => s + Number(i.netAmount), 0);
      columns = ['Sr #', 'Voucher #', 'Month', 'Adm #', 'Student Name', 'Father Name', 'Class', 'Section', 'Fee Head', 'Amount (PKR)', 'Discount (PKR)', 'Net (PKR)', 'Voucher Status'];
      rows = items.map((i, idx) => ({
        'Sr #': idx + 1,
        'Voucher #': i.voucher?.voucherNumber || '',
        Month: i.voucher?.billingMonth || '',
        'Adm #': i.voucher?.student?.admissionNumber || '',
        'Student Name': i.voucher?.student?.fullName || '',
        'Father Name': i.voucher?.student?.fatherName || '',
        Class: i.voucher?.student?.class?.name || '',
        Section: i.voucher?.student?.section?.name || '',
        'Fee Head': i.feeHead?.name || i.description,
        'Amount (PKR)': Number(i.amount),
        'Discount (PKR)': Number(i.discount),
        'Net (PKR)': Number(i.netAmount),
        'Voucher Status': i.voucher?.status || '',
      }));

      summary = [
        { label: 'Security Fee Records', value: items.length.toLocaleString() },
        { label: 'Total Security Fee (PKR)', value: totalNet.toLocaleString() },
      ];
    }

    // ------------------------------------------------------------
    // 18. FREE SHIP CLASS WISE
    // ------------------------------------------------------------
    else if (type === 'FREE_SHIP_CLASS_WISE') {
      title = 'Free Ship / Concession Class Wise';
      const students = await prisma.student.findMany({
        where: {
          ...studentWhere,
          OR: [
            { category: { discountValue: { gt: 0 } } },
            { feeAssignments: { some: { customAdjustment: { lt: 0 } } } },
            { feeVouchers: { some: { discountAmount: { gt: 0 } } } },
          ],
        },
        include: {
          class: true,
          section: true,
          category: true,
          feeAssignments: { where: { status: 'ACTIVE' }, take: 1 },
          feeVouchers: { select: { discountAmount: true } },
        },
        orderBy: [{ class: { displayOrder: 'asc' } }, { section: { name: 'asc' } }, { fullName: 'asc' }],
      });

      columns = ['Sr #', 'Adm #', 'Student Name', 'Father Name', 'Class', 'Section', 'Category', 'Category Concession', 'Custom Adjustment (PKR)', 'Total Voucher Discounts (PKR)', 'Reason'];
      let totDiscount = 0;

      rows = students.map((s, idx) => {
        const catDisc =
          s.category?.discountType === 'PERCENTAGE'
            ? `${Number(s.category.discountValue)}%`
            : `PKR ${Number(s.category?.discountValue || 0)}`;
        const customAdj = Number(s.feeAssignments?.[0]?.customAdjustment || 0);
        const vDisc = s.feeVouchers.reduce((sum, v) => sum + Number(v.discountAmount), 0);
        totDiscount += vDisc;
        return {
          'Sr #': idx + 1,
          'Adm #': s.admissionNumber,
          'Student Name': s.fullName,
          'Father Name': s.fatherName,
          Class: s.class?.name || '',
          Section: s.section?.name || '',
          Category: s.category?.name || '',
          'Category Concession': catDisc,
          'Custom Adjustment (PKR)': customAdj,
          'Total Voucher Discounts (PKR)': vDisc,
          Reason: s.feeAssignments?.[0]?.adjustmentReason || '-',
        };
      });

      summary = [
        { label: 'Free Ship / Concessioned Students', value: students.length.toLocaleString() },
        { label: 'Total Discounts Granted (PKR)', value: totDiscount.toLocaleString() },
      ];
    }

    // ------------------------------------------------------------
    // Legacy reports preserved for compatibility
    // ------------------------------------------------------------
    else if (type === 'DAILY_ATTENDANCE') {
      title = 'Daily Attendance Report';
      const recs = await prisma.attendance.findMany({
        where: {
          ...(classId ? { classId } : {}),
          ...(sectionId ? { sectionId } : {}),
          ...(fromDate || toDate
            ? {
                date: {
                  ...(fromDate ? { gte: fromDate } : {}),
                  ...(toDate ? { lte: toDate } : {}),
                },
              }
            : {}),
        },
        include: { student: true, class: true, section: true },
        orderBy: { date: 'desc' },
        take: 500,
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
        take: 500,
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
      return badRequest(`Unsupported report type: ${type}`);
    }

    if (format === 'xlsx') {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet(title.replace(/[\\/?*[\]:]/g, '').slice(0, 30) || 'Report');
      ws.addRow(columns);
      ws.getRow(1).font = { bold: true };
      for (const r of rows) {
        ws.addRow(columns.map((c) => r[c]));
      }
      ws.columns.forEach((col) => {
        col.width = 18;
      });
      const buffer = await wb.xlsx.writeBuffer();
      return new Response(buffer, {
        status: 200,
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="${type.toLowerCase()}-${dayjs().format('YYYYMMDD')}.xlsx"`,
        },
      });
    }

    return ok({ type, title, columns, rows, summary, total: rows.length });
  } catch (err) {
    return serverError(err, 'Failed to generate report');
  }
}
