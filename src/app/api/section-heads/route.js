import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { resolveCampusScope, resolveWriteCampusId } from '@/lib/campus';
import { ok, created, badRequest, serverError, logAudit, parseZodError, getClientIp } from '@/lib/helpers';

const sectionHeadSchema = z.object({
  code: z.string().trim().min(2, 'Code is required').max(30),
  title: z.string().trim().min(2, 'Section / Wing title is required').max(120),
  fullName: z.string().trim().min(2, 'Full name is required').max(150),
  email: z.string().email().max(150).optional().or(z.literal('')).nullable(),
  phone: z.string().max(40).optional().nullable(),
  description: z.string().max(255).optional().nullable(),
  teacherId: z.coerce.number().int().positive().optional().or(z.literal('')).nullable(),
  campusId: z.coerce.number().int().positive().optional().or(z.literal('')).nullable(),
  status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
  classIds: z.array(z.coerce.number().int().positive()).optional().default([]),
});

export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const scope = await resolveCampusScope(request, user);
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search')?.trim() || '';
    const status = searchParams.get('status') || '';

    const where = {
      deletedAt: null,
      ...scope.whereCampus,
      ...(status ? { status } : {}),
      ...(search
        ? {
            OR: [
              { fullName: { contains: search } },
              { title: { contains: search } },
              { code: { contains: search } },
              { email: { contains: search } },
              { phone: { contains: search } },
            ],
          }
        : {}),
    };

    const sectionHeads = await prisma.sectionHead.findMany({
      where,
      orderBy: [{ status: 'asc' }, { title: 'asc' }],
      include: {
        campus: { select: { id: true, name: true, code: true } },
        teacher: { select: { id: true, fullName: true, teacherCode: true, email: true, mobile: true } },
        classes: {
          orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
          select: {
            id: true,
            name: true,
            code: true,
            status: true,
            _count: { select: { students: { where: { deletedAt: null, admissionStatus: 'ACTIVE' } }, sections: true } },
          },
        },
      },
    });

    const enriched = sectionHeads.map((sh) => ({
      ...sh,
      totalClasses: sh.classes.length,
      totalStudents: sh.classes.reduce((sum, c) => sum + (c._count?.students || 0), 0),
    }));

    return ok(enriched);
  } catch (err) {
    return serverError(err, 'Failed to load section heads');
  }
}

export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const body = await request.json();
    const parsed = sectionHeadSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest(parseZodError(parsed.error));
    }

    const code = parsed.data.code.toUpperCase();
    const dup = await prisma.sectionHead.findUnique({ where: { code } });
    if (dup) {
      return NextResponse.json({ success: false, message: `Section Head code "${code}" already exists.` }, { status: 409 });
    }

    const effectiveCampusId = await resolveWriteCampusId(request, user, parsed.data.campusId || null);
    const teacherId = parsed.data.teacherId ? Number(parsed.data.teacherId) : null;
    const classIds = (parsed.data.classIds || []).map(Number).filter((n) => Number.isFinite(n) && n > 0);

    const createdHead = await prisma.$transaction(async (tx) => {
      const sh = await tx.sectionHead.create({
        data: {
          code,
          title: parsed.data.title,
          fullName: parsed.data.fullName,
          email: parsed.data.email || null,
          phone: parsed.data.phone || null,
          description: parsed.data.description || null,
          teacherId,
          campusId: effectiveCampusId,
          status: parsed.data.status || 'ACTIVE',
        },
      });

      if (classIds.length > 0) {
        await tx.class.updateMany({
          where: { id: { in: classIds } },
          data: { sectionHeadId: sh.id },
        });
      }

      return tx.sectionHead.findUnique({
        where: { id: sh.id },
        include: {
          campus: { select: { id: true, name: true, code: true } },
          teacher: { select: { id: true, fullName: true, teacherCode: true } },
          classes: { select: { id: true, name: true, code: true } },
        },
      });
    });

    await logAudit({
      userId: user.id,
      action: 'SECTION_HEAD_CREATED',
      module: 'ACADEMICS',
      recordId: createdHead.id,
      details: { code: createdHead.code, title: createdHead.title, fullName: createdHead.fullName, classIds },
      ipAddress: getClientIp(request),
    });

    return created(createdHead, 'Section Head created successfully');
  } catch (err) {
    return serverError(err, 'Failed to create section head');
  }
}
