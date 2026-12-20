import prisma from '@/lib/prisma';
import { addMoney, subMoney, pctMoney, clampMoney, toPaisa } from '@/lib/helpers';
import { notifyStudentParents } from './notificationService';

/**
 * Calculates applicable late fee based on policy & current date.
 * Does NOT mutate the original gross voucher amount.
 */
export function calculateLateFee(grossAfterDiscount, dueDate, policy, asOfDate = new Date()) {
  if (!policy || policy.status !== 'ACTIVE') return 0;
  const due = new Date(dueDate);
  due.setHours(23, 59, 59, 999);

  const graceEnd = new Date(due.getTime() + (policy.graceDays || 0) * 86400000);
  if (asOfDate <= graceEnd) return 0;

  let fine = 0;
  const val = Number(policy.fineValue || 0);
  if (policy.fineType === 'FIXED') {
    fine = val;
  } else if (policy.fineType === 'PERCENTAGE') {
    fine = pctMoney(grossAfterDiscount, val);
  } else if (policy.fineType === 'DAILY') {
    const overdueDays = Math.max(1, Math.ceil((asOfDate - graceEnd) / 86400000));
    fine = addMoney(...Array.from({ length: overdueDays }, () => val));
  }

  if (policy.maxLateFee != null && Number(policy.maxLateFee) > 0) {
    fine = Math.min(fine, Number(policy.maxLateFee));
  }

  return clampMoney(fine, 0);
}

/**
 * Computes itemized fee breakdown for a single student for a billing month.
 */
export async function computeStudentVoucherBreakdown({
  student,
  academicYearId,
  feeStructure = null,
}) {
  // 1. Resolve Fee Structure (student assignment -> category+class -> general class)
  let structure = feeStructure;
  let customAdjustment = 0;

  const assignment = await prisma.studentFeeAssignment.findUnique({
    where: { studentId_academicYearId: { studentId: student.id, academicYearId: Number(academicYearId) } },
    include: {
      feeStructure: { include: { items: { include: { feeHead: true } } } },
    },
  });

  if (assignment) {
    if (!structure) structure = assignment.feeStructure;
    customAdjustment = Number(assignment.customAdjustment || 0);
  }

  if (!structure) {
    structure = await prisma.feeStructure.findFirst({
      where: {
        academicYearId: Number(academicYearId),
        classId: student.classId,
        categoryId: student.categoryId,
        status: 'ACTIVE',
      },
      include: { items: { include: { feeHead: true } } },
    });
  }

  if (!structure) {
    structure = await prisma.feeStructure.findFirst({
      where: {
        academicYearId: Number(academicYearId),
        classId: student.classId,
        categoryId: null,
        status: 'ACTIVE',
      },
      include: { items: { include: { feeHead: true } } },
    });
  }

  if (!structure || !structure.items || structure.items.length === 0) {
    return null;
  }

  // 2. Category discount (applies once to TUITION or proportionally; prevents duplicate discounts)
  const category = student.category;
  const feeDiscounts = await prisma.feeDiscount.findMany({
    where: {
      status: 'ACTIVE',
      OR: [{ categoryId: student.categoryId }, { categoryId: null }],
    },
  });

  const items = [];
  let grossAmount = 0;
  let discountAmount = 0;
  let categoryDiscountApplied = false;

  for (const item of structure.items) {
    const baseAmt = Number(item.amount || 0);
    grossAmount = addMoney(grossAmount, baseAmt);

    let itemDiscount = 0;

    // Check explicit fee-head discount first
    const headDiscount = feeDiscounts.find(
      (d) => d.feeHeadId === item.feeHeadId && (d.categoryId === student.categoryId || d.categoryId === null)
    );

    if (headDiscount) {
      itemDiscount =
        headDiscount.discountType === 'PERCENTAGE'
          ? pctMoney(baseAmt, headDiscount.discountValue)
          : Number(headDiscount.discountValue);
      if (headDiscount.maxDiscount != null) {
        itemDiscount = Math.min(itemDiscount, Number(headDiscount.maxDiscount));
      }
    } else if (
      !categoryDiscountApplied &&
      category &&
      category.status === 'ACTIVE' &&
      Number(category.discountValue) > 0 &&
      (item.feeHead?.feeType === 'TUITION' || structure.items.length === 1)
    ) {
      itemDiscount =
        category.discountType === 'PERCENTAGE'
          ? pctMoney(baseAmt, category.discountValue)
          : Number(category.discountValue);
      categoryDiscountApplied = true;
    }

    itemDiscount = Math.min(clampMoney(itemDiscount, 0), baseAmt);
    const netAmount = subMoney(baseAmt, itemDiscount);
    discountAmount = addMoney(discountAmount, itemDiscount);

    items.push({
      feeHeadId: item.feeHeadId,
      description: item.feeHead?.name || 'School Fee',
      amount: baseAmt,
      discount: itemDiscount,
      netAmount,
    });
  }

  if (customAdjustment !== 0) {
    if (customAdjustment > 0) {
      grossAmount = addMoney(grossAmount, customAdjustment);
      items.push({
        feeHeadId: null,
        description: 'Student Custom Adjustment',
        amount: customAdjustment,
        discount: 0,
        netAmount: customAdjustment,
      });
    } else {
      const extraDisc = Math.min(Math.abs(customAdjustment), subMoney(grossAmount, discountAmount));
      discountAmount = addMoney(discountAmount, extraDisc);
    }
  }

  // 3. Previous arrears from earlier unpaid/partial vouchers in the same academic year
  const prevVouchers = await prisma.feeVoucher.findMany({
    where: {
      studentId: student.id,
      status: { in: ['UNPAID', 'PARTIAL', 'OVERDUE'] },
    },
    select: { balanceAmount: true },
  });
  const previousArrears = prevVouchers.reduce((acc, v) => addMoney(acc, Number(v.balanceAmount)), 0);

  const netCurrent = clampMoney(subMoney(grossAmount, discountAmount), 0);
  const netPayable = addMoney(netCurrent, previousArrears);

  return {
    studentId: student.id,
    studentName: student.fullName,
    admissionNumber: student.admissionNumber,
    className: student.class?.name || '',
    sectionName: student.section?.name || '',
    categoryName: category?.name || 'Regular',
    grossAmount,
    discountAmount,
    previousArrears,
    lateFeeAmount: 0,
    netPayable,
    items,
  };
}

/**
 * Generates unique sequential voucher number e.g. RSV-202612-0001
 */
export async function generateVoucherNumber(billingMonth) {
  const setting = await prisma.schoolSetting.findUnique({ where: { key: 'voucher_prefix' } });
  const prefix = setting?.value || 'RSV';
  const compactMonth = billingMonth.replace('-', '');
  const count = await prisma.feeVoucher.count({
    where: { billingMonth },
  });
  return `${prefix}-${compactMonth}-${String(count + 1).padStart(4, '0')}`;
}

/**
 * Generates unique sequential receipt number e.g. RSR-202612-0001
 */
export async function generateReceiptNumber() {
  const setting = await prisma.schoolSetting.findUnique({ where: { key: 'receipt_prefix' } });
  const prefix = setting?.value || 'RSR';
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
  const count = await prisma.feeReceipt.count();
  return `${prefix}-${ym}-${String(count + 1).padStart(4, '0')}`;
}

/**
 * Records a fee payment (manual or online) transactionally, updating voucher balances and generating a digital receipt.
 */
export async function recordVoucherPayment({
  voucherId,
  amount,
  paymentMethod,
  transactionRef = null,
  paymentDate = new Date(),
  remarks = null,
  recordedById = null,
  paymentTransactionId = null,
}) {
  const result = await prisma.$transaction(async (tx) => {
    const voucher = await tx.feeVoucher.findUnique({
      where: { id: Number(voucherId) },
      include: { student: true, lateFeePolicy: true },
    });

    if (!voucher) {
      throw new Error('Fee voucher not found');
    }
    if (voucher.status === 'CANCELLED') {
      throw new Error('Cannot record payment for a cancelled voucher');
    }
    if (voucher.status === 'PAID' || toPaisa(voucher.balanceAmount) <= 0) {
      throw new Error('Voucher is already fully paid');
    }

    const payAmt = Number(amount);
    if (payAmt <= 0) {
      throw new Error('Payment amount must be greater than zero');
    }

    // Re-evaluate late fee if overdue and not yet applied
    let currentLateFee = Number(voucher.lateFeeAmount);
    if (currentLateFee === 0 && voucher.lateFeePolicy) {
      const calcFine = calculateLateFee(
        subMoney(voucher.grossAmount, voucher.discountAmount),
        voucher.dueDate,
        voucher.lateFeePolicy,
        new Date(paymentDate)
      );
      if (calcFine > 0) {
        currentLateFee = calcFine;
      }
    }

    const totalNetPayable = addMoney(
      subMoney(voucher.grossAmount, voucher.discountAmount),
      voucher.previousArrears,
      currentLateFee
    );
    const currentBalance = clampMoney(subMoney(totalNetPayable, voucher.paidAmount), 0);

    if (toPaisa(payAmt) > toPaisa(currentBalance)) {
      throw new Error(`Payment amount (${payAmt}) exceeds remaining balance (${currentBalance})`);
    }

    // Check partial payment setting
    const allowPartialSetting = await tx.schoolSetting.findUnique({
      where: { key: 'allow_partial_payments' },
    });
    const allowPartial = allowPartialSetting ? allowPartialSetting.value !== 'false' : true;
    if (!allowPartial && toPaisa(payAmt) < toPaisa(currentBalance)) {
      throw new Error('Partial payments are disabled by school settings. Full balance must be paid.');
    }

    const newPaid = addMoney(voucher.paidAmount, payAmt);
    const newBalance = clampMoney(subMoney(totalNetPayable, newPaid), 0);
    const newStatus = toPaisa(newBalance) === 0 ? 'PAID' : 'PARTIAL';

    const payment = await tx.feePayment.create({
      data: {
        voucherId: voucher.id,
        studentId: voucher.studentId,
        amount: payAmt,
        paymentMethod,
        transactionRef: transactionRef || null,
        paymentDate: new Date(paymentDate),
        remarks: remarks || null,
        recordedById: recordedById ? Number(recordedById) : null,
        paymentTransactionId: paymentTransactionId ? Number(paymentTransactionId) : null,
      },
    });

    const receiptPrefixSetting = await tx.schoolSetting.findUnique({ where: { key: 'receipt_prefix' } });
    const prefix = receiptPrefixSetting?.value || 'RSR';
    const now = new Date();
    const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const receiptCount = await tx.feeReceipt.count();
    const receiptNumber = `${prefix}-${ym}-${String(receiptCount + 1).padStart(4, '0')}-${payment.id}`;

    const receipt = await tx.feeReceipt.create({
      data: {
        receiptNumber,
        paymentId: payment.id,
        balanceAfter: newBalance,
      },
    });

    const updatedVoucher = await tx.feeVoucher.update({
      where: { id: voucher.id },
      data: {
        lateFeeAmount: currentLateFee,
        netPayable: totalNetPayable,
        paidAmount: newPaid,
        balanceAmount: newBalance,
        status: newStatus,
      },
    });

    return { payment, receipt, voucher: updatedVoucher };
  });

  // Notify parent asynchronously
  notifyStudentParents(result.voucher.studentId, {
    type: 'PAYMENT_SUCCESS',
    title: 'Fee Payment Confirmed',
    message: `Payment received for voucher ${result.voucher.voucherNumber}. Receipt #${result.receipt.receiptNumber} is now available.`,
    targetType: 'VOUCHER',
    targetId: result.voucher.id,
    pushSafeBody: 'Your recent school fee payment has been confirmed. Tap to view receipt.',
  }).catch(() => {});

  return result;
}
