import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES, ROLES } from '@/lib/permissions';
import { resolveCampusScope, resolveWriteCampusId } from '@/lib/campus';
import { hashPassword } from '@/lib/auth';
import { ok, created, badRequest, serverError, parsePagination, logAudit } from '@/lib/helpers';
import { validateBody, studentSchema } from '@/lib/validation';

export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: [...ADMIN_ROLES, ROLES.TEACHER] });
    if (error) return error;

    const scope = await resolveCampusScope(request, user);
    const { searchParams } = new URL(request.url);
    const { page, limit, skip } = parsePagination(searchParams, 25, 200);
    const search = searchParams.get('search') || '';
    const classId = searchParams.get('classId');
    const sectionId = searchParams.get('sectionId');
    const categoryId = searchParams.get('categoryId');
    const academicYearId = searchParams.get('academicYearId');
    const status = searchParams.get('status');
    const studentType = searchParams.get('studentType');

    const where = {
      deletedAt: null,
      ...scope.whereCampus,
      ...(classId ? { classId: Number(classId) } : {}),
      ...(sectionId ? { sectionId: Number(sectionId) } : {}),
      ...(categoryId ? { categoryId: Number(categoryId) } : {}),
      ...(academicYearId ? { academicYearId: Number(academicYearId) } : {}),
      ...(status ? { admissionStatus: status } : {}),
      ...(studentType ? { studentType } : {}),
      ...(search
        ? {
            OR: [
              { fullName: { contains: search } },
              { admissionNumber: { contains: search } },
              { studentCode: { contains: search } },
              { bFormNumber: { contains: search } },
              { fatherName: { contains: search } },
            ],
          }
        : {}),
    };

    // If TEACHER, restrict to assigned sections
    if (user.role === ROLES.TEACHER && user.teacher) {
      const assignments = await prisma.teacherAssignment.findMany({
        where: { teacherId: user.teacher.id },
        select: { sectionId: true },
      });
      const classTeacherSecs = await prisma.section.findMany({
        where: { classTeacherId: user.teacher.id },
        select: { id: true },
      });
      const allowedSectionIds = [
        ...new Set([...assignments.map((a) => a.sectionId), ...classTeacherSecs.map((s) => s.id)]),
      ];
      where.sectionId = sectionId
        ? allowedSectionIds.includes(Number(sectionId))
          ? Number(sectionId)
          : -1
        : { in: allowedSectionIds.length > 0 ? allowedSectionIds : [-1] };
    }

    const [items, total] = await Promise.all([
      prisma.student.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          campus: { select: { id: true, name: true, code: true } },
          class: { select: { id: true, name: true, code: true } },
          section: { select: { id: true, name: true } },
          category: { select: { id: true, name: true, discountType: true, discountValue: true } },
          academicYear: { select: { id: true, name: true } },
          parents: {
            include: {
              parent: { select: { id: true, fullName: true, primaryMobile: true, email: true } },
            },
          },
        },
      }),
      prisma.student.count({ where }),
    ]);

    return ok(items, { page, limit, total });
  } catch (err) {
    return serverError(err, 'Failed to fetch students');
  }
}

export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const body = await request.json();
    const { data, errors, message } = validateBody(studentSchema, body);
    if (errors) return badRequest(message, errors);

    // Check section capacity unless admin explicitly overrides
    const section = await prisma.section.findUnique({
      where: { id: data.sectionId },
      include: {
        class: { select: { campusId: true } },
        _count: { select: { students: { where: { deletedAt: null, admissionStatus: 'ACTIVE' } } } },
      },
    });
    if (!section) return badRequest('Selected section does not exist.');
    if (!data.overrideCapacity && section._count.students >= section.capacity) {
      return badRequest(
        `Section ${section.name} has reached its configured capacity (${section.capacity}). Enable capacity override to proceed.`
      );
    }

    const effectiveCampusId = await resolveWriteCampusId(request, user, body.campusId, section.class?.campusId || null);

    const count = await prisma.student.count();
    const yearStr = new Date().getFullYear();
    const studentCode = `RS-${yearStr}-${String(count + 1).padStart(4, '0')}-${Date.now().toString().slice(-3)}`;

    const student = await prisma.$transaction(async (tx) => {
      let linkedParentId = data.parentId || null;

      if (!linkedParentId && data.newParent) {
        const parentRole = await tx.role.findUnique({ where: { name: 'PARENT' } });
        const existingUser = await tx.user.findUnique({
          where: { email: data.newParent.email.toLowerCase() },
          include: { parent: true },
        });

        if (existingUser?.parent) {
          linkedParentId = existingUser.parent.id;
        } else {
          const passwordHash = await hashPassword(data.newParent.password || 'Parent@12345');
          const pUser = await tx.user.create({
            data: {
              email: data.newParent.email.toLowerCase(),
              passwordHash,
              fullName: data.newParent.fullName,
              phone: data.newParent.primaryMobile,
              roleId: parentRole.id,
              isActive: true,
            },
          });
          const p = await tx.parent.create({
            data: {
              userId: pUser.id,
              fullName: data.newParent.fullName,
              primaryMobile: data.newParent.primaryMobile,
              secondaryMobile: data.newParent.secondaryMobile || null,
              email: data.newParent.email.toLowerCase(),
              cnic: data.newParent.cnic || null,
              occupation: data.newParent.occupation || null,
              address: data.newParent.address || null,
            },
          });
          linkedParentId = p.id;
        }
      }

      const createdStudent = await tx.student.create({
        data: {
          studentCode,
          admissionNumber: data.admissionNumber,
          studentType: data.studentType || 'SCHOOL',
          fullName: data.fullName,
          fatherName: data.fatherName,
          dateOfBirth: new Date(data.dateOfBirth),
          gender: data.gender,
          placeOfBirth: data.placeOfBirth || null,
          religion: data.religion || 'Islam',
          hobbies: data.hobbies || null,
          siblingsAtSchool: data.siblingsAtSchool?.length ? data.siblingsAtSchool : undefined,
          bFormNumber: data.bFormNumber || null,
          photoUrl: data.photoUrl || null,
          bloodGroup: data.bloodGroup || null,
          address: data.address || null,
          permanentAddress: data.permanentAddress || null,
          fatherMobile: data.fatherMobile || null,
          fatherQualification: data.fatherQualification || null,
          fatherCnic: data.fatherCnic || null,
          fatherOccupation: data.fatherOccupation || null,
          motherName: data.motherName || null,
          motherMobile: data.motherMobile || null,
          motherQualification: data.motherQualification || null,
          motherCnic: data.motherCnic || null,
          motherOccupation: data.motherOccupation || null,
          collegeProgram: data.studentType === 'INTERMEDIATE' ? data.collegeProgram || null : null,
          matricBoard: data.studentType === 'INTERMEDIATE' ? data.matricBoard || null : null,
          matricRollNo: data.studentType === 'INTERMEDIATE' ? data.matricRollNo || null : null,
          matricPassingYear: data.studentType === 'INTERMEDIATE' ? data.matricPassingYear || null : null,
          matricMarksObtained: data.studentType === 'INTERMEDIATE' ? data.matricMarksObtained || null : null,
          admissionDate: data.admissionDate ? new Date(data.admissionDate) : new Date(),
          academicYearId: data.academicYearId,
          campusId: effectiveCampusId,
          classId: data.classId,
          sectionId: data.sectionId,
          categoryId: data.categoryId,
          previousSchool: data.previousSchool || null,
          admissionStatus: data.admissionStatus || 'ACTIVE',
          undertakingAccepted: Boolean(data.undertakingAccepted),
          undertakingDate: data.undertakingDate ? new Date(data.undertakingDate) : null,
          admissionFeeReceiptNo: data.admissionFeeReceiptNo || null,
          officeSuperintendent: data.officeSuperintendent || null,
          principalApproval: data.principalApproval || null,
          documentChecklist: data.documentChecklist || undefined,
          emergencyContactName: data.emergencyContactName || null,
          emergencyContactPhone: data.emergencyContactPhone || null,
          emergencyContactRel: data.emergencyContactRel || null,
        },
        include: { class: true, section: true, category: true, academicYear: true },
      });

      await tx.studentEnrollment.create({
        data: {
          studentId: createdStudent.id,
          academicYearId: data.academicYearId,
          classId: data.classId,
          sectionId: data.sectionId,
          status: 'ACTIVE',
        },
      });

      if (linkedParentId) {
        await tx.studentParent.create({
          data: {
            studentId: createdStudent.id,
            parentId: linkedParentId,
            relationship: data.parentRelationship || 'FATHER',
            isPrimary: true,
          },
        });
      }

      if (Array.isArray(data.documents) && data.documents.length > 0) {
        await tx.studentDocument.createMany({
          data: data.documents.map((doc) => ({
            studentId: createdStudent.id,
            title: doc.title,
            documentType: doc.documentType,
            fileUrl: doc.fileUrl,
            fileName: doc.fileName,
            fileSize: doc.fileSize || null,
            mimeType: doc.mimeType || null,
          })),
        });
      }

      return createdStudent;
    });

    await logAudit({
      userId: user.id,
      action: 'STUDENT_REGISTERED',
      module: 'STUDENTS',
      recordId: student.id,
      details: { admissionNumber: student.admissionNumber, fullName: student.fullName },
    });

    return created(student, 'Student registered successfully');
  } catch (err) {
    return serverError(err, 'Failed to register student');
  }
}
