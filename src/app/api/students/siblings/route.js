import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, serverError } from '@/lib/helpers';

function normalizeCnicDigits(val) {
  return String(val || '').replace(/\D/g, '');
}

function formatCnic(digits) {
  if (digits.length === 13) {
    return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
  }
  return digits;
}

export async function GET(request) {
  try {
    const { error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const rawCnic = (searchParams.get('cnic') || '').trim();
    const excludeStudentId = searchParams.get('excludeStudentId') ? Number(searchParams.get('excludeStudentId')) : null;

    const digits = normalizeCnicDigits(rawCnic);
    if (digits.length < 5) {
      return ok({
        siblings: [],
        siblingCount: 0,
        nextChildRank: 1,
        eligibleForSiblingConcession: false,
        concessionPercent: 0,
        matchedParent: null,
      });
    }

    const formatted = formatCnic(digits);
    const candidates = Array.from(new Set([rawCnic, digits, formatted].filter(Boolean)));

    // 1. Find matching Parent account by CNIC
    const matchedParent = await prisma.parent.findFirst({
      where: {
        deletedAt: null,
        cnic: { in: candidates },
      },
      select: {
        id: true,
        fullName: true,
        cnic: true,
        primaryMobile: true,
        secondaryMobile: true,
        email: true,
        occupation: true,
        address: true,
      },
    });

    // 2. Find all active sibling students matching Father CNIC, Mother CNIC, or linked Parent CNIC
    const students = await prisma.student.findMany({
      where: {
        deletedAt: null,
        admissionStatus: 'ACTIVE',
        ...(excludeStudentId ? { id: { not: excludeStudentId } } : {}),
        OR: [
          { fatherCnic: { in: candidates } },
          { motherCnic: { in: candidates } },
          {
            parents: {
              some: {
                parent: {
                  cnic: { in: candidates },
                },
              },
            },
          },
        ],
      },
      orderBy: [{ admissionDate: 'asc' }, { id: 'asc' }],
      include: {
        class: { select: { id: true, name: true, code: true } },
        section: { select: { id: true, name: true } },
        campus: { select: { id: true, name: true, code: true } },
      },
    });

    const siblings = students.map((s) => ({
      id: s.id,
      fullName: s.fullName,
      admissionNumber: s.admissionNumber,
      className: s.class ? `${s.class.name}${s.section ? ` (${s.section.name})` : ''}` : '',
      campusCode: s.campus?.code || '',
      admissionDate: s.admissionDate,
    }));

    const siblingCount = siblings.length;
    const nextChildRank = siblingCount + 1;
    const eligibleForSiblingConcession = siblingCount >= 1;

    return ok({
      siblings,
      siblingCount,
      nextChildRank,
      eligibleForSiblingConcession,
      concessionPercent: eligibleForSiblingConcession ? 10 : 0,
      matchedParent: matchedParent || null,
    });
  } catch (err) {
    return serverError(err, 'Failed to fetch siblings by CNIC');
  }
}
