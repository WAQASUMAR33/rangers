import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, badRequest, notFound, serverError, logAudit, parseZodError, getClientIp } from '@/lib/helpers';

const sectionHeadUpdateSchema = z.object({
  code: z.string().trim().min(2).max(30).optional(),
  title: z.string().trim().min(2).max(120).optional(),
  fullName: z.string().trim().min(2).max(150).optional(),
  email: z.string().email().max(150).optional().or(z.literal('')).nullable(),
  phone: z.string().max(40).optional().nullable(),
  description: z.string().max(255).optional().nullable(),
  teacherId: z.coerce.number().int().positive().optional().or(z.literal('')).nullable(),
  campusId: z.coerce.number().int().positive().optional().or(z.literal('')).nullable(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  classIds: z.array(z.coerce.number().int().positive()).optional(),
});

export async function GET(request, { params }) {
  try {
    const { error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const headId = Number(id);
    if (!headId) return badRequest('Invalid Section Head ID');

    const head = await prisma.sectionHead.findFirst({
      where: { id: headId, deletedAt: null },
      include: {
        campus: { select: { id: true, name: true, code: true } },
        teacher: { select: { id: true, fullName: true, teacherCode: true } },
        classes: { select: { id: true, name: true, code: true } },
      },
    });
    if (!head) return notFound('Section Head not found');
    return ok(head);
  } catch (err) {
    return serverError(err, 'Failed to load section head');
  }
}

export async function PUT(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const headId = Number(id);
    if (!headId) return badRequest('Invalid Section Head ID');

    const existing = await prisma.sectionHead.findFirst({ where: { id: headId, deletedAt: null } });
    if (!existing) return notFound('Section Head not found');

    const body = await request.json();
    const parsed = sectionHeadUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest(parseZodError(parsed.error));
    }

    const updateData = {};
    if (parsed.data.code !== undefined) {
      const code = parsed.data.code.toUpperCase();
      if (code !== existing.code) {
        const dup = await prisma.sectionHead.findUnique({ where: { code } });
        if (dup) {
          return NextResponse.json({ success: false, message: `Section Head code "${code}" is already in use.` }, { status: 409 });
        }
      }
      updateData.code = code;
    }
    if (parsed.data.title !== undefined) updateData.title = parsed.data.title;
    if (parsed.data.fullName !== undefined) updateData.fullName = parsed.data.fullName;
    if (parsed.data.email !== undefined) updateData.email = parsed.data.email || null;
    if (parsed.data.phone !== undefined) updateData.phone = parsed.data.phone || null;
    if (parsed.data.description !== undefined) updateData.description = parsed.data.description || null;
    if (parsed.data.teacherId !== undefined) updateData.teacherId = parsed.data.teacherId ? Number(parsed.data.teacherId) : null;
    if (parsed.data.campusId !== undefined) updateData.campusId = parsed.data.campusId ? Number(parsed.data.campusId) : null;
    if (parsed.data.status !== undefined) updateData.status = parsed.data.status;

    const updated = await prisma.$transaction(async (tx) => {
      await tx.sectionHead.update({
        where: { id: headId },
        data: updateData,
      });

      if (Array.isArray(parsed.data.classIds)) {
        const nextClassIds = parsed.data.classIds.map(Number).filter((n) => Number.isFinite(n) && n > 0);
        // Unassign classes previously linked to this Section Head that are no longer selected
        await tx.class.updateMany({
          where: {
            sectionHeadId: headId,
            ...(nextClassIds.length > 0 ? { id: { notIn: nextClassIds } } : {}),
          },
          data: { sectionHeadId: null },
        });
        // Assign newly selected classes to this Section Head
        if (nextClassIds.length > 0) {
          await tx.class.updateMany({
            where: { id: { in: nextClassIds } },
            data: { sectionHeadId: headId },
          });
        }
      }

      return tx.sectionHead.findUnique({
        where: { id: headId },
        include: {
          campus: { select: { id: true, name: true, code: true } },
          teacher: { select: { id: true, fullName: true, teacherCode: true } },
          classes: { select: { id: true, name: true, code: true } },
        },
      });
    });

    await logAudit({
      userId: user.id,
      action: 'SECTION_HEAD_UPDATED',
      module: 'ACADEMICS',
      recordId: headId,
      details: { title: updated.title, fullName: updated.fullName, classCount: updated.classes.length },
      ipAddress: getClientIp(request),
    });

    return ok(updated);
  } catch (err) {
    return serverError(err, 'Failed to update section head');
  }
}

export async function DELETE(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const headId = Number(id);
    if (!headId) return badRequest('Invalid Section Head ID');

    const existing = await prisma.sectionHead.findFirst({ where: { id: headId, deletedAt: null } });
    if (!existing) return notFound('Section Head not found');

    await prisma.$transaction([
      prisma.class.updateMany({ where: { sectionHeadId: headId }, data: { sectionHeadId: null } }),
      prisma.sectionHead.update({ where: { id: headId }, data: { status: 'INACTIVE', deletedAt: new Date() } }),
    ]);

    await logAudit({
      userId: user.id,
      action: 'SECTION_HEAD_DELETED',
      module: 'ACADEMICS',
      recordId: headId,
      details: { code: existing.code, fullName: existing.fullName },
      ipAddress: getClientIp(request),
    });

    return ok({ deleted: true });
  } catch (err) {
    return serverError(err, 'Failed to delete section head');
  }
}
