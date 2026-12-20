import path from 'path';
import fs from 'fs/promises';
import crypto from 'crypto';
import prisma from '@/lib/prisma';
import { requireAuth } from '@/lib/permissions';
import { created, badRequest, serverError } from '@/lib/helpers';

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const formData = await request.formData();
    const file = formData.get('file');
    const moduleName = String(formData.get('module') || 'GENERAL').toUpperCase();

    if (!file || typeof file.arrayBuffer !== 'function') {
      return badRequest('File is required');
    }

    const maxMb = parseInt(process.env.UPLOAD_MAX_SIZE_MB || '10', 10);
    if (file.size > maxMb * 1024 * 1024) {
      return badRequest(`File size exceeds maximum limit of ${maxMb} MB`);
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return badRequest('Unsupported file type. Allowed: JPG, PNG, WEBP, PDF, DOC, DOCX.');
    }

    const ext = path.extname(file.name || '').replace(/[^a-zA-Z0-9.]/g, '') || '.bin';
    const safeName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    const uploadDir = path.join(process.cwd(), 'public', 'uploads');
    await fs.mkdir(uploadDir, { recursive: true });

    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(path.join(uploadDir, safeName), buffer);

    const fileUrl = `/uploads/${safeName}`;
    const attachment = await prisma.fileAttachment.create({
      data: {
        fileName: safeName,
        originalName: file.name || safeName,
        fileUrl,
        mimeType: file.type,
        fileSize: file.size,
        module: moduleName,
        uploadedById: user.id,
      },
    });

    return created(attachment, 'File uploaded successfully');
  } catch (err) {
    return serverError(err, 'File upload failed');
  }
}
