import prisma from '@/lib/prisma';
import { requireAuth, ROLES, verifyParentChildAccess } from '@/lib/permissions';
import { forbidden, notFound, serverError } from '@/lib/helpers';
import { generateThreePartVoucherPdf } from '@/services/pdfService';

export async function GET(request, { params }) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const { id } = await params;
    const voucher = await prisma.feeVoucher.findUnique({
      where: { id: Number(id) },
      include: {
        student: { include: { class: true, section: true, category: true } },
        academicYear: true,
        items: true,
      },
    });
    if (!voucher) return notFound('Voucher not found');

    if (user.role === ROLES.PARENT) {
      const allowed = await verifyParentChildAccess(user, voucher.studentId);
      if (!allowed) return forbidden('Not authorized to download this voucher');
    }

    const settings = await prisma.schoolSetting.findMany();
    const schoolInfo = Object.fromEntries(settings.map((s) => [s.key, s.value]));

    const pdfBytes = await generateThreePartVoucherPdf({ voucher, schoolInfo });

    return new Response(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="Voucher-${voucher.voucherNumber}.pdf"`,
      },
    });
  } catch (err) {
    return serverError(err, 'Failed to generate voucher PDF');
  }
}
