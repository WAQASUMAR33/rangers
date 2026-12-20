import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import dayjs from 'dayjs';

function money(v, currency = 'PKR') {
  return `${currency} ${Number(v || 0).toLocaleString('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Generates a print-ready 3-part landscape A4 Fee Voucher PDF
 * (Bank Copy | School Copy | Parent Copy)
 */
export async function generateThreePartVoucherPdf({ voucher, schoolInfo = {} }) {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([842, 595]); // A4 Landscape
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const schoolName = schoolInfo.school_name || 'RANGERS PUBLIC SCHOOL & COLLEGE';
  const schoolAddress = schoolInfo.school_address || 'Rangers Headquarters Road, Karachi';
  const currency = schoolInfo.default_currency || 'PKR';
  const instructions =
    voucher.instructions ||
    schoolInfo.payment_instructions ||
    'Payable at designated bank branches or online via Rangers Parent Portal.';

  const copies = ['BANK COPY', 'SCHOOL COPY', 'PARENT COPY'];
  const colWidth = 264;
  const startX = 16;
  const gap = 10;

  copies.forEach((copyTitle, idx) => {
    const x = startX + idx * (colWidth + gap);
    const topY = 575;

    // Outer border
    page.drawRectangle({
      x,
      y: 22,
      width: colWidth,
      height: 553,
      borderColor: rgb(0.15, 0.25, 0.45),
      borderWidth: 1,
    });

    // Header banner
    page.drawRectangle({
      x,
      y: topY - 48,
      width: colWidth,
      height: 48,
      color: rgb(0.09, 0.22, 0.42),
    });

    page.drawText(schoolName.slice(0, 34), {
      x: x + 8,
      y: topY - 18,
      size: 9.5,
      font: fontBold,
      color: rgb(1, 1, 1),
    });
    page.drawText(schoolAddress.slice(0, 44), {
      x: x + 8,
      y: topY - 30,
      size: 7,
      font: fontRegular,
      color: rgb(0.85, 0.9, 0.98),
    });
    page.drawText(`FEE VOUCHER — ${copyTitle}`, {
      x: x + 8,
      y: topY - 43,
      size: 8,
      font: fontBold,
      color: rgb(0.98, 0.85, 0.35),
    });

    let y = topY - 65;
    const drawKV = (label, val, boldVal = false) => {
      page.drawText(label, { x: x + 8, y, size: 7.5, font: fontRegular, color: rgb(0.35, 0.35, 0.35) });
      page.drawText(String(val || '-').slice(0, 28), {
        x: x + 98,
        y,
        size: 7.5,
        font: boldVal ? fontBold : fontRegular,
        color: rgb(0.1, 0.1, 0.1),
      });
      y -= 13;
    };

    drawKV('Voucher ID:', voucher.voucherNumber, true);
    drawKV('Billing Month:', voucher.billingMonth, true);
    drawKV('Academic Year:', voucher.academicYear?.name || '');
    drawKV('Issue Date:', dayjs(voucher.issueDate).format('DD MMM YYYY'));
    drawKV('Due Date:', dayjs(voucher.dueDate).format('DD MMM YYYY'), true);
    drawKV('Status:', voucher.status, true);

    y -= 4;
    page.drawLine({ start: { x: x + 6, y }, end: { x: x + colWidth - 6, y }, thickness: 0.5, color: rgb(0.75, 0.75, 0.75) });
    y -= 12;

    drawKV('Student Name:', voucher.student?.fullName, true);
    drawKV('Admission #:', voucher.student?.admissionNumber);
    drawKV('Father Name:', voucher.student?.fatherName);
    drawKV('Class / Sec:', `${voucher.student?.class?.name || ''} - ${voucher.student?.section?.name || ''}`);
    drawKV('Category:', voucher.student?.category?.name || 'Regular');

    y -= 6;
    // Fee breakdown table header
    page.drawRectangle({ x: x + 6, y: y - 4, width: colWidth - 12, height: 15, color: rgb(0.93, 0.95, 0.98) });
    page.drawText('Fee Head', { x: x + 10, y, size: 7.5, font: fontBold, color: rgb(0.1, 0.2, 0.35) });
    page.drawText('Amount', { x: x + colWidth - 66, y, size: 7.5, font: fontBold, color: rgb(0.1, 0.2, 0.35) });
    y -= 16;

    for (const item of voucher.items || []) {
      page.drawText(String(item.description).slice(0, 26), { x: x + 10, y, size: 7.5, font: fontRegular });
      page.drawText(money(item.amount, currency), { x: x + colWidth - 78, y, size: 7.5, font: fontRegular });
      y -= 13;
    }

    y -= 4;
    page.drawLine({ start: { x: x + 6, y }, end: { x: x + colWidth - 6, y }, thickness: 0.6, color: rgb(0.6, 0.6, 0.6) });
    y -= 14;

    const drawTotalRow = (label, val, bold = false) => {
      page.drawText(label, { x: x + 10, y, size: bold ? 8.5 : 7.5, font: bold ? fontBold : fontRegular });
      page.drawText(money(val, currency), {
        x: x + colWidth - 82,
        y,
        size: bold ? 8.5 : 7.5,
        font: bold ? fontBold : fontRegular,
      });
      y -= 14;
    };

    drawTotalRow('Gross Amount:', voucher.grossAmount);
    drawTotalRow('Category Discount:', -Number(voucher.discountAmount || 0));
    drawTotalRow('Previous Arrears:', voucher.previousArrears);
    drawTotalRow('Late Fee:', voucher.lateFeeAmount);
    drawTotalRow('Total Payable:', voucher.netPayable, true);
    drawTotalRow('Paid Amount:', voucher.paidAmount);
    drawTotalRow('Balance Due:', voucher.balanceAmount, true);

    // Payment instructions footer
    const footY = 95;
    page.drawLine({ start: { x: x + 6, y: footY + 12 }, end: { x: x + colWidth - 6, y: footY + 12 }, thickness: 0.5, color: rgb(0.8, 0.8, 0.8) });
    page.drawText('Payment Instructions:', { x: x + 8, y: footY, size: 7, font: fontBold, color: rgb(0.2, 0.2, 0.2) });

    const words = String(instructions).split(' ');
    let line = '';
    let ly = footY - 11;
    for (const w of words) {
      if ((line + ' ' + w).length > 44) {
        page.drawText(line.trim(), { x: x + 8, y: ly, size: 6.5, font: fontRegular, color: rgb(0.3, 0.3, 0.3) });
        line = w;
        ly -= 9;
        if (ly < 45) break;
      } else {
        line += ' ' + w;
      }
    }
    if (line.trim() && ly >= 45) {
      page.drawText(line.trim(), { x: x + 8, y: ly, size: 6.5, font: fontRegular, color: rgb(0.3, 0.3, 0.3) });
    }

    page.drawText('Bank / Cashier Signature: __________________', {
      x: x + 8,
      y: 30,
      size: 6.8,
      font: fontRegular,
      color: rgb(0.35, 0.35, 0.35),
    });
  });

  return pdfDoc.save();
}

/**
 * Generates a Digital Payment Receipt PDF
 */
export async function generateReceiptPdf({ receipt, payment, voucher, schoolInfo = {} }) {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595, 420]); // A5 Landscape
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const currency = schoolInfo.default_currency || 'PKR';

  page.drawRectangle({ x: 20, y: 20, width: 555, height: 380, borderColor: rgb(0.1, 0.25, 0.45), borderWidth: 1.2 });
  page.drawRectangle({ x: 20, y: 340, width: 555, height: 60, color: rgb(0.09, 0.22, 0.42) });

  page.drawText(schoolInfo.school_name || 'RANGERS PUBLIC SCHOOL & COLLEGE', {
    x: 36,
    y: 375,
    size: 14,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  page.drawText('OFFICIAL FEE PAYMENT RECEIPT', {
    x: 36,
    y: 354,
    size: 10,
    font: fontBold,
    color: rgb(0.98, 0.85, 0.35),
  });

  let y = 315;
  const row = (l, v, l2, v2) => {
    page.drawText(l, { x: 36, y, size: 9, font: fontRegular, color: rgb(0.35, 0.35, 0.35) });
    page.drawText(String(v || '-'), { x: 145, y, size: 9.5, font: fontBold });
    if (l2) {
      page.drawText(l2, { x: 320, y, size: 9, font: fontRegular, color: rgb(0.35, 0.35, 0.35) });
      page.drawText(String(v2 || '-'), { x: 430, y, size: 9.5, font: fontBold });
    }
    y -= 22;
  };

  row('Receipt Number:', receipt.receiptNumber, 'Payment Date:', dayjs(payment.paymentDate).format('DD MMM YYYY'));
  row('Voucher ID:', voucher.voucherNumber, 'Billing Month:', voucher.billingMonth);
  row('Student Name:', voucher.student?.fullName, 'Admission #:', voucher.student?.admissionNumber);
  row('Class / Section:', `${voucher.student?.class?.name || ''} - ${voucher.student?.section?.name || ''}`, 'Method:', payment.paymentMethod);
  row('Transaction Ref:', payment.transactionRef || 'N/A', 'Received By:', payment.recordedBy?.fullName || 'Online Gateway');

  y -= 8;
  page.drawRectangle({ x: 36, y: y - 55, width: 523, height: 68, color: rgb(0.95, 0.97, 1) });
  page.drawText('Amount Paid:', { x: 52, y: y - 12, size: 11, font: fontBold });
  page.drawText(money(payment.amount, currency), { x: 400, y: y - 12, size: 12, font: fontBold, color: rgb(0.05, 0.45, 0.2) });
  page.drawText('Remaining Voucher Balance:', { x: 52, y: y - 38, size: 10, font: fontRegular });
  page.drawText(money(receipt.balanceAfter, currency), { x: 400, y: y - 38, size: 10.5, font: fontBold });

  page.drawText('This is a system-generated digital receipt issued by Rangers School Management Ecosystem.', {
    x: 36,
    y: 36,
    size: 8,
    font: fontRegular,
    color: rgb(0.4, 0.4, 0.4),
  });

  return pdfDoc.save();
}

/**
 * Generates an Examination Report Card PDF for a student
 */
export async function generateReportCardPdf({ exam, student, results, attendanceSummary, schoolInfo = {} }) {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595, 842]); // A4 Portrait
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  page.drawRectangle({ x: 25, y: 25, width: 545, height: 792, borderColor: rgb(0.09, 0.22, 0.42), borderWidth: 1.5 });
  page.drawRectangle({ x: 25, y: 745, width: 545, height: 72, color: rgb(0.09, 0.22, 0.42) });

  page.drawText(schoolInfo.school_name || 'RANGERS PUBLIC SCHOOL & COLLEGE', {
    x: 45,
    y: 790,
    size: 16,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  page.drawText(`ACADEMIC REPORT CARD — ${exam.name}`, {
    x: 45,
    y: 765,
    size: 11,
    font: fontBold,
    color: rgb(0.98, 0.85, 0.35),
  });

  let y = 715;
  const infoRow = (l1, v1, l2, v2) => {
    page.drawText(l1, { x: 45, y, size: 9.5, font: fontRegular, color: rgb(0.35, 0.35, 0.35) });
    page.drawText(String(v1 || '-'), { x: 145, y, size: 9.5, font: fontBold });
    page.drawText(l2, { x: 325, y, size: 9.5, font: fontRegular, color: rgb(0.35, 0.35, 0.35) });
    page.drawText(String(v2 || '-'), { x: 425, y, size: 9.5, font: fontBold });
    y -= 20;
  };

  infoRow('Student Name:', student.fullName, 'Admission #:', student.admissionNumber);
  infoRow('Father Name:', student.fatherName, 'Academic Year:', exam.academicYear?.name || '');
  infoRow('Class / Section:', `${student.class?.name || ''} - ${student.section?.name || ''}`, 'Exam Type:', exam.examType);

  y -= 15;
  // Table header
  page.drawRectangle({ x: 45, y: y - 6, width: 505, height: 22, color: rgb(0.92, 0.94, 0.98) });
  page.drawText('Subject', { x: 55, y, size: 9.5, font: fontBold });
  page.drawText('Total', { x: 255, y, size: 9.5, font: fontBold });
  page.drawText('Obtained', { x: 315, y, size: 9.5, font: fontBold });
  page.drawText('%', { x: 385, y, size: 9.5, font: fontBold });
  page.drawText('Grade', { x: 440, y, size: 9.5, font: fontBold });
  page.drawText('Status', { x: 495, y, size: 9.5, font: fontBold });
  y -= 26;

  let grandTotal = 0;
  let grandObtained = 0;
  let allPassed = true;

  for (const r of results) {
    const t = Number(r.totalMarks || 0);
    const o = Number(r.obtainedMarks || 0);
    grandTotal += t;
    grandObtained += o;
    if (!r.isPassed) allPassed = false;

    page.drawText(r.examSubject?.subject?.name || 'Subject', { x: 55, y, size: 9.5, font: fontRegular });
    page.drawText(String(t), { x: 255, y, size: 9.5, font: fontRegular });
    page.drawText(r.isAbsent ? 'ABS' : String(o), { x: 315, y, size: 9.5, font: fontBold });
    page.drawText(`${Number(r.percentage).toFixed(1)}%`, { x: 385, y, size: 9.5, font: fontRegular });
    page.drawText(r.grade, { x: 440, y, size: 9.5, font: fontBold });
    page.drawText(r.isPassed ? 'PASS' : 'FAIL', {
      x: 495,
      y,
      size: 9,
      font: fontBold,
      color: r.isPassed ? rgb(0.05, 0.45, 0.2) : rgb(0.75, 0.1, 0.1),
    });
    y -= 22;
  }

  const overallPct = grandTotal > 0 ? ((grandObtained / grandTotal) * 100).toFixed(2) : '0.00';

  y -= 15;
  page.drawRectangle({ x: 45, y: y - 55, width: 505, height: 68, color: rgb(0.95, 0.97, 1) });
  page.drawText(`Total Marks: ${grandObtained} / ${grandTotal}`, { x: 60, y: y - 14, size: 11, font: fontBold });
  page.drawText(`Percentage: ${overallPct}%`, { x: 265, y: y - 14, size: 11, font: fontBold });
  page.drawText(`Overall Result: ${allPassed ? 'PASSED' : 'NEEDS IMPROVEMENT'}`, {
    x: 60,
    y: y - 40,
    size: 10.5,
    font: fontBold,
    color: allPassed ? rgb(0.05, 0.45, 0.2) : rgb(0.75, 0.1, 0.1),
  });

  if (attendanceSummary) {
    y -= 90;
    page.drawText(
      `Attendance Summary — Present: ${attendanceSummary.present} | Absent: ${attendanceSummary.absent} | Leave: ${attendanceSummary.leave} | Attendance: ${attendanceSummary.percentage}%`,
      { x: 45, y, size: 9.5, font: fontRegular }
    );
  }

  page.drawText('Class Teacher Signature: ___________________', { x: 45, y: 75, size: 9, font: fontRegular });
  page.drawText('Principal Signature: ___________________', { x: 340, y: 75, size: 9, font: fontRegular });

  return pdfDoc.save();
}
