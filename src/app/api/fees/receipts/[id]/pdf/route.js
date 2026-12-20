import prisma from '@/lib/prisma';
import { requireAuth, ROLES, verifyParentChildAccess } from '@/lib/permissions';
import { forbidden, notFound, serverError } from '@/lib/helpers';
import { generateReceiptPdf } from '@/services/pdfService';

export async function GET(request, { params }) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const { id } = await params;
    const receipt = await prisma.feeReceipt.findUnique({
      where: { id: Number(id) },
      include: {
        payment: {
          include: {
            recordedBy: { select: { fullName: true } },
            voucher: {
              include: {
                student: { include: { class: true, section: true } },
              },
            },
          },
        },
      },
    });

    if (!receipt) return notFound('Receipt not found');

    if (user.role === ROLES.PARENT) {
      const allowed = await verifyParentChildAccess(user, receipt.payment.studentId);
      if (!allowed) return forbidden('Not authorized to download this receipt');
    }

    const settings = await prisma.schoolSetting.findMany();
    const schoolInfo = Object.fromEntries(settings.map((s) => [s.key, s.value]));

    const pdfBytes = await generateReceiptPdf({
      receipt,
      payment: receipt.payment,
      voucher: receipt.payment.voucher,
      schoolInfo,
    });

    return new Response(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="Receipt-${receipt.receiptNumber}.pdf"`,
      },
    });
  } catch (err) {
    return serverError(err, 'Failed to generate receipt PDF');
  }
}
