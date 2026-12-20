import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES, verifyParentChildAccess, ROLES } from '@/lib/permissions';
import { ok, notFound, forbidden, serverError, logAudit } from '@/lib/helpers';

export async function GET(request, { params }) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const { id } = await params;
    const studentId = Number(id);

    if (user.role === ROLES.PARENT) {
      const allowed = await verifyParentChildAccess(user, studentId);
      if (!allowed) return forbidden('You are not authorized to view this student profile.');
    }

    const student = await prisma.student.findUnique({
      where: { id: studentId },
      include: {
        class: true,
        section: true,
        category: true,
        academicYear: true,
        parents: { include: { parent: true } },
        documents: { orderBy: { uploadedAt: 'desc' } },
        enrollments: {
          include: { academicYear: true, class: true, section: true },
          orderBy: { createdAt: 'desc' },
        },
        feeVouchers: {
          include: { items: true, payments: { include: { receipt: true } } },
          orderBy: { billingMonth: 'desc' },
        },
        attendanceRecords: {
          orderBy: { date: 'desc' },
          take: 60,
        },
        complaints: {
          where: user.role === ROLES.PARENT ? { isPublished: true } : {},
          include: { category: true, teacher: { select: { fullName: true } }, subject: { select: { name: true } } },
          orderBy: { date: 'desc' },
        },
        examResults: {
          where: user.role === ROLES.PARENT ? { exam: { status: 'PUBLISHED' } } : {},
          include: {
            exam: { select: { id: true, name: true, examType: true, status: true, startDate: true } },
            examSubject: { include: { subject: { select: { name: true } } } },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!student || student.deletedAt) return notFound('Student not found');

    // Also load recent published daily diary for this student's class/section
    const diaryEntries = await prisma.diaryEntry.findMany({
      where: {
        classId: student.classId,
        sectionId: student.sectionId,
        status: 'PUBLISHED',
      },
      include: {
        subject: { select: { name: true } },
        teacher: { select: { fullName: true } },
        attachments: true,
      },
      orderBy: { date: 'desc' },
      take: 20,
    });

    return ok({ ...student, diaryEntries });
  } catch (err) {
    return serverError(err, 'Failed to fetch student profile');
  }
}

export async function PUT(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const studentId = Number(id);
    const existing = await prisma.student.findUnique({ where: { id: studentId } });
    if (!existing) return notFound('Student not found');

    const body = await request.json();

    const updated = await prisma.student.update({
      where: { id: studentId },
      data: {
        ...(body.fullName ? { fullName: body.fullName } : {}),
        ...(body.fatherName ? { fatherName: body.fatherName } : {}),
        ...(body.dateOfBirth ? { dateOfBirth: new Date(body.dateOfBirth) } : {}),
        ...(body.gender ? { gender: body.gender } : {}),
        ...(body.bFormNumber !== undefined ? { bFormNumber: body.bFormNumber || null } : {}),
        ...(body.bloodGroup !== undefined ? { bloodGroup: body.bloodGroup || null } : {}),
        ...(body.address !== undefined ? { address: body.address || null } : {}),
        ...(body.photoUrl !== undefined ? { photoUrl: body.photoUrl || null } : {}),
        ...(body.classId ? { classId: Number(body.classId) } : {}),
        ...(body.sectionId ? { sectionId: Number(body.sectionId) } : {}),
        ...(body.categoryId ? { categoryId: Number(body.categoryId) } : {}),
        ...(body.admissionStatus ? { admissionStatus: body.admissionStatus } : {}),
        ...(body.emergencyContactName !== undefined ? { emergencyContactName: body.emergencyContactName } : {}),
        ...(body.emergencyContactPhone !== undefined ? { emergencyContactPhone: body.emergencyContactPhone } : {}),
        ...(body.emergencyContactRel !== undefined ? { emergencyContactRel: body.emergencyContactRel } : {}),
      },
      include: { class: true, section: true, category: true },
    });

    // Optional parent link
    if (body.linkParentId) {
      await prisma.studentParent.upsert({
        where: { studentId_parentId: { studentId, parentId: Number(body.linkParentId) } },
        update: { relationship: body.parentRelationship || 'FATHER' },
        create: { studentId, parentId: Number(body.linkParentId), relationship: body.parentRelationship || 'FATHER' },
      });
    }

    await logAudit({
      userId: user.id,
      action: 'STUDENT_UPDATED',
      module: 'STUDENTS',
      recordId: studentId,
      details: body,
    });

    return ok(updated);
  } catch (err) {
    return serverError(err, 'Failed to update student');
  }
}

export async function DELETE(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const studentId = Number(id);

    // Soft-delete to preserve all historical academic & financial records
    await prisma.student.update({
      where: { id: studentId },
      data: { deletedAt: new Date(), admissionStatus: 'WITHDRAWN' },
    });

    await logAudit({
      userId: user.id,
      action: 'STUDENT_SOFT_DELETED',
      module: 'STUDENTS',
      recordId: studentId,
    });

    return ok({ deleted: true });
  } catch (err) {
    return serverError(err, 'Failed to archive student');
  }
}
