import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, created, badRequest, serverError, getActiveAcademicYear, addMoney, logAudit } from '@/lib/helpers';
import { computeStudentVoucherBreakdown } from '@/services/feeService';
import { notifyStudentParents } from '@/services/notificationService';

/**
 * Generates single or bulk fee vouchers.
 * Pass previewOnly: true to preview total students, total gross, total discounts, and net payable before confirming.
 * Automatically prevents accidental duplicate monthly vouchers for the same student/month/academicYear.
 */
export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const body = await request.json();
    const {
      academicYearId: reqYearId,
      billingMonth, // YYYY-MM
      dueDate,
      classId = null,
      sectionId = null,
      studentIds = null,
      lateFeePolicyId = null,
      previewOnly = false,
    } = body;

    if (!billingMonth || !/^\d{4}-\d{2}$/.test(billingMonth)) {
      return badRequest('Valid billingMonth (YYYY-MM) is required.');
    }
    if (!dueDate) {
      return badRequest('Due date is required.');
    }

    const activeYear = await getActiveAcademicYear();
    const academicYearId = reqYearId ? Number(reqYearId) : activeYear?.id;
    if (!academicYearId) return badRequest('No active academic year configured.');

    const studentWhere = {
      deletedAt: null,
      admissionStatus: 'ACTIVE',
      academicYearId,
      ...(classId ? { classId: Number(classId) } : {}),
      ...(sectionId ? { sectionId: Number(sectionId) } : {}),
      ...(Array.isArray(studentIds) && studentIds.length > 0 ? { id: { in: studentIds.map(Number) } } : {}),
    };

    const students = await prisma.student.findMany({
      where: studentWhere,
      include: { class: true, section: true, category: true },
      orderBy: [{ classId: 'asc' }, { fullName: 'asc' }],
    });

    if (students.length === 0) {
      return badRequest('No active students matched the selected criteria.');
    }

    // Check existing vouchers for this billingMonth to prevent duplicates
    const existingVouchers = await prisma.feeVoucher.findMany({
      where: {
        academicYearId,
        billingMonth,
        studentId: { in: students.map((s) => s.id) },
      },
      select: { studentId: true },
    });
    const alreadyGeneratedSet = new Set(existingVouchers.map((v) => v.studentId));

    const previews = [];
    const skippedDuplicates = [];
    const skippedNoStructure = [];

    for (const st of students) {
      if (alreadyGeneratedSet.has(st.id)) {
        skippedDuplicates.push({ studentId: st.id, fullName: st.fullName });
        continue;
      }
      const breakdown = await computeStudentVoucherBreakdown({ student: st, academicYearId });
      if (!breakdown) {
        skippedNoStructure.push({ studentId: st.id, fullName: st.fullName, className: st.class?.name });
        continue;
      }
      previews.push(breakdown);
    }

    const summary = {
      billingMonth,
      dueDate,
      eligibleCount: previews.length,
      skippedDuplicatesCount: skippedDuplicates.length,
      skippedNoStructureCount: skippedNoStructure.length,
      totalGross: previews.reduce((acc, p) => addMoney(acc, p.grossAmount), 0),
      totalDiscount: previews.reduce((acc, p) => addMoney(acc, p.discountAmount), 0),
      totalArrears: previews.reduce((acc, p) => addMoney(acc, p.previousArrears), 0),
      totalPayable: previews.reduce((acc, p) => addMoney(acc, p.netPayable), 0),
      items: previews,
      skippedDuplicates,
      skippedNoStructure,
    };

    if (previewOnly) {
      return ok(summary);
    }

    if (previews.length === 0) {
      return badRequest(
        skippedDuplicates.length > 0
          ? 'All selected students already have fee vouchers generated for this billing month.'
          : 'No active fee structure found for the selected students.'
      );
    }

    const [prefixSetting, instSetting, defaultPolicy] = await Promise.all([
      prisma.schoolSetting.findUnique({ where: { key: 'voucher_prefix' } }),
      prisma.schoolSetting.findUnique({ where: { key: 'payment_instructions' } }),
      lateFeePolicyId
        ? prisma.lateFeePolicy.findUnique({ where: { id: Number(lateFeePolicyId) } })
        : prisma.lateFeePolicy.findFirst({ where: { isDefault: true, status: 'ACTIVE' } }),
    ]);

    const prefix = prefixSetting?.value || 'RSV';
    const compactMonth = billingMonth.replace('-', '');
    const baseCount = await prisma.feeVoucher.count({ where: { billingMonth } });
    const issueDateObj = new Date();
    const dueDateObj = new Date(`${dueDate}T00:00:00.000Z`);

    const createdVouchers = await prisma.$transaction(async (tx) => {
      const list = [];
      for (let i = 0; i < previews.length; i++) {
        const p = previews[i];
        const voucherNumber = `${prefix}-${compactMonth}-${String(baseCount + i + 1).padStart(4, '0')}-${p.studentId}`;
        const v = await tx.feeVoucher.create({
          data: {
            voucherNumber,
            studentId: p.studentId,
            academicYearId,
            billingMonth,
            issueDate: issueDateObj,
            dueDate: dueDateObj,
            lateFeePolicyId: defaultPolicy?.id || null,
            grossAmount: p.grossAmount,
            discountAmount: p.discountAmount,
            previousArrears: p.previousArrears,
            lateFeeAmount: 0,
            netPayable: p.netPayable,
            paidAmount: 0,
            balanceAmount: p.netPayable,
            status: p.netPayable === 0 ? 'PAID' : 'UNPAID',
            instructions: instSetting?.value || null,
            createdById: user.id,
            items: {
              create: p.items.map((it) => ({
                feeHeadId: it.feeHeadId,
                description: it.description,
                amount: it.amount,
                discount: it.discount,
                netAmount: it.netAmount,
              })),
            },
          },
        });
        list.push(v);
      }
      return list;
    });

    // Notify parents asynchronously
    for (const v of createdVouchers) {
      notifyStudentParents(v.studentId, {
        type: 'NEW_VOUCHER',
        title: `New Fee Voucher (${v.billingMonth})`,
        message: `Fee voucher ${v.voucherNumber} has been issued. Due date: ${dueDate}.`,
        targetType: 'VOUCHER',
        targetId: v.id,
        pushSafeBody: 'A new monthly fee voucher is available in Rangers School Portal.',
      }).catch(() => {});
    }

    await logAudit({
      userId: user.id,
      action: 'VOUCHERS_GENERATED',
      module: 'FEES',
      details: { billingMonth, generatedCount: createdVouchers.length, totalPayable: summary.totalPayable },
    });

    return created(
      {
        generatedCount: createdVouchers.length,
        skippedDuplicatesCount: skippedDuplicates.length,
        totalPayable: summary.totalPayable,
        vouchers: createdVouchers,
      },
      `Successfully generated ${createdVouchers.length} fee voucher(s)`
    );
  } catch (err) {
    return serverError(err, 'Failed to generate fee vouchers');
  }
}
