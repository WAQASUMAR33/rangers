const ExcelJS = require('exceljs');
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const DEFAULT_EXCEL_PATH = 'c:\\Users\\theit\\Downloads\\PAY Bill  Dec 2026.xlsx';
const DEFAULT_PASSWORD = 'Staff@12345';
const DEFAULT_MOBILE = '0300-0000000';
const DEFAULT_CAMPUS_CODE = 'MBD-MAIN';

const CATEGORY_MAP = {
  teacher: { name: 'Teacher', code: 'TEACHER', description: 'Classroom & subject teaching faculty' },
  'sec head': { name: 'Section Head', code: 'SECTION_HEAD', description: 'Academic section / wing head' },
  vp: { name: 'Vice Principal', code: 'VICE_PRINCIPAL', description: 'Vice Principal / academic administration' },
  dpe: { name: 'DPE', code: 'DPE', description: 'Director of Physical Education' },
  librarian: { name: 'Librarian', code: 'LIBRARIAN', description: 'School library management staff' },
  principal: { name: 'Principal', code: 'PRINCIPAL', description: 'Campus principal / academic leadership' },
  'head clk': { name: 'Head Clerk', code: 'HEAD_CLERK', description: 'Senior clerical and office supervision staff' },
  clk: { name: 'Clerk', code: 'CLERK', description: 'Administrative and office clerical staff' },
  'it incharge': { name: 'IT Incharge', code: 'IT_INCHARGE', description: 'IT systems and lab incharge' },
  'cptr op': { name: 'Computer Operator', code: 'COMPUTER_OPERATOR', description: 'Computer data entry and office operator' },
  'photostate op': { name: 'Photostate Operator', code: 'PHOTOSTATE_OPERATOR', description: 'Photocopy and printing operator' },
  photographer: { name: 'Photographer', code: 'PHOTOGRAPHER', description: 'Campus photography and documentation staff' },
  'lab attendent': { name: 'Lab Attendant', code: 'LAB_ATTENDANT', description: 'Science / computer laboratory support staff' },
  'lab attendant': { name: 'Lab Attendant', code: 'LAB_ATTENDANT', description: 'Science / computer laboratory support staff' },
  pti: { name: 'PTI', code: 'PTI', description: 'Physical Training Instructor' },
  'office runner': { name: 'Office Runner', code: 'OFFICE_RUNNER', description: 'Office dispatch and runner support staff' },
  'security gd': { name: 'Security Guard', code: 'SECURITY_GUARD', description: 'Campus security staff' },
  dvr: { name: 'Driver', code: 'DRIVER', description: 'School transport driver' },
  aya: { name: 'Aya', code: 'AYA', description: 'School care and housekeeping attendant' },
  mali: { name: 'Mali', code: 'MALI', description: 'Grounds and gardening staff' },
  sw: { name: 'Sanitary Worker', code: 'SANITARY_WORKER', description: 'Campus sanitation and cleanliness staff' },
  mason: { name: 'Mason', code: 'MASON', description: 'Building maintenance mason' },
  elec: { name: 'Electrician', code: 'ELECTRICIAN', description: 'Electrical maintenance staff' },
  carp: { name: 'Carpenter', code: 'CARPENTER', description: 'Woodwork and furniture maintenance staff' },
  plumber: { name: 'Plumber', code: 'PLUMBER', description: 'Plumbing and water maintenance staff' },
};

function cleanCell(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'object') {
    if (val.text) return String(val.text).replace(/\s+/g, ' ').trim();
    if (val.result !== undefined) return String(val.result).replace(/\s+/g, ' ').trim();
    if (Array.isArray(val.richText)) {
      return val.richText.map((r) => r.text).join('').replace(/\s+/g, ' ').trim();
    }
  }
  return String(val).replace(/\s+/g, ' ').trim();
}

function parseExcelDate(val) {
  if (!val) return new Date();
  if (val instanceof Date && !Number.isNaN(val.getTime())) return val;
  if (typeof val === 'number') {
    // Excel serial date
    const utcDays = Math.floor(val - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    if (!Number.isNaN(d.getTime())) return d;
  }
  const str = cleanCell(val);
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function resolveCategory(rawAppt) {
  const normalized = rawAppt.replace(/\s+/g, ' ').trim();
  const key = normalized.toLowerCase();
  if (CATEGORY_MAP[key]) return CATEGORY_MAP[key];
  const code = normalized
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 30);
  return {
    name: normalized,
    code: code || 'OTHER_STAFF',
    description: `${normalized} staff`,
  };
}

function buildEmailBase(fullName) {
  const cleaned = fullName
    .replace(/^(mr|mrs|ms|miss|dr|prof|syed|kh)\.?\s+/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '');
  return cleaned || 'staff';
}

async function main() {
  const excelPath = process.argv[2] || DEFAULT_EXCEL_PATH;
  console.log(`Reading Excel file: ${excelPath}`);

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(excelPath);

  const staffRows = [];

  // Sheet 1: Teaching Staff
  const sheet1 = workbook.getWorksheet('Amdt Pay Bill-Teachers') || workbook.worksheets[0];
  if (sheet1) {
    sheet1.eachRow((row, rowNumber) => {
      if (rowNumber < 4) return;
      const serRaw = cleanCell(row.getCell(1).value);
      const ser = Number(serRaw);
      const fullName = cleanCell(row.getCell(2).value);
      const appt = cleanCell(row.getCell(3).value);
      const qual = cleanCell(row.getCell(7).value);
      const joiningDate = parseExcelDate(row.getCell(8).value);

      if (!Number.isInteger(ser) || ser <= 0 || !fullName || !appt) return;
      staffRows.push({
        sheet: 'TEACHING',
        teacherCode: `STF-T${String(ser).padStart(3, '0')}`,
        fullName,
        rawCategory: appt,
        qualification: qual || null,
        joiningDate,
      });
    });
  }

  // Sheet 2: Admin Staff
  const sheet2 = workbook.getWorksheet('Amdt Pay Bill Adm Adm') || workbook.worksheets[1];
  if (sheet2) {
    sheet2.eachRow((row, rowNumber) => {
      if (rowNumber < 5) return;
      const serRaw = cleanCell(row.getCell(1).value);
      const ser = Number(serRaw);
      const fullName = cleanCell(row.getCell(2).value);
      const appt = cleanCell(row.getCell(3).value);
      const qual = cleanCell(row.getCell(5).value);
      const joiningDate = parseExcelDate(row.getCell(6).value);

      if (!Number.isInteger(ser) || ser <= 0 || !fullName || !appt) return;
      staffRows.push({
        sheet: 'ADMIN',
        teacherCode: `STF-A${String(ser).padStart(3, '0')}`,
        fullName,
        rawCategory: appt,
        qualification: qual || null,
        joiningDate,
      });
    });
  }

  console.log(`Parsed ${staffRows.length} staff rows from Excel.`);

  // Step 1: Upsert all unique Staff Categories first
  const uniqueCategoryDefs = new Map();
  for (const r of staffRows) {
    const def = resolveCategory(r.rawCategory);
    if (!uniqueCategoryDefs.has(def.code)) {
      uniqueCategoryDefs.set(def.code, def);
    }
  }

  const categoryIdByCode = new Map();
  for (const def of uniqueCategoryDefs.values()) {
    const existingByCode = await prisma.staffCategory.findUnique({ where: { code: def.code } });
    const existingByName = !existingByCode
      ? await prisma.staffCategory.findUnique({ where: { name: def.name } })
      : null;

    let cat;
    if (existingByCode) {
      cat = existingByCode;
    } else if (existingByName) {
      cat = existingByName;
    } else {
      cat = await prisma.staffCategory.create({
        data: {
          name: def.name,
          code: def.code,
          description: def.description,
          status: 'ACTIVE',
        },
      });
    }
    categoryIdByCode.set(def.code, cat.id);
  }

  console.log(`Synced ${categoryIdByCode.size} staff categories.`);

  // Resolve Role & Campus
  const teacherRole = await prisma.role.findUnique({ where: { name: 'TEACHER' } });
  if (!teacherRole) throw new Error('TEACHER role not found in database.');

  const campus =
    (await prisma.campus.findUnique({ where: { code: DEFAULT_CAMPUS_CODE } })) ||
    (await prisma.campus.findFirst({ where: { deletedAt: null }, orderBy: { id: 'asc' } }));

  const passwordHash = await bcrypt.hash(DEFAULT_PASSWORD, 10);

  // Track existing emails to guarantee uniqueness
  const existingUsers = await prisma.user.findMany({ select: { email: true } });
  const usedEmails = new Set(existingUsers.map((u) => u.email.toLowerCase()));

  const existingTeachers = await prisma.teacher.findMany({ select: { teacherCode: true } });
  const existingCodes = new Set(existingTeachers.map((t) => t.teacherCode));

  let createdCount = 0;
  let skippedCount = 0;

  for (const row of staffRows) {
    if (existingCodes.has(row.teacherCode)) {
      skippedCount += 1;
      continue;
    }

    const catDef = resolveCategory(row.rawCategory);
    const staffCategoryId = categoryIdByCode.get(catDef.code) || null;

    const base = buildEmailBase(row.fullName);
    let email = `${base}@rpscmbdin.edu.pk`;
    let suffix = 2;
    while (usedEmails.has(email)) {
      email = `${base}.${suffix}@rpscmbdin.edu.pk`;
      suffix += 1;
    }
    usedEmails.add(email);

    await prisma.user.create({
      data: {
        email,
        passwordHash,
        fullName: row.fullName,
        phone: DEFAULT_MOBILE,
        roleId: teacherRole.id,
        campusId: campus ? campus.id : null,
        isActive: true,
        teacher: {
          create: {
            teacherCode: row.teacherCode,
            campusId: campus ? campus.id : null,
            staffCategoryId,
            fullName: row.fullName,
            email,
            mobile: DEFAULT_MOBILE,
            cnic: null,
            address: null,
            qualification: row.qualification,
            joiningDate: row.joiningDate,
            status: 'ACTIVE',
          },
        },
      },
    });

    createdCount += 1;
  }

  // Final summary by category
  const summary = await prisma.staffCategory.findMany({
    orderBy: { name: 'asc' },
    include: { _count: { select: { staff: { where: { deletedAt: null } } } } },
  });

  console.log(`\nImport complete!`);
  console.log(`- Created staff: ${createdCount}`);
  console.log(`- Skipped (already existed): ${skippedCount}`);
  console.log(`- Campus assigned: ${campus ? `${campus.name} (${campus.code})` : 'None'}`);
  console.log(`\nStaff Categories in DB (${summary.length}):`);
  for (const s of summary) {
    console.log(`  - ${s.name} (${s.code}): ${s._count.staff} staff`);
  }
}

main()
  .catch((err) => {
    console.error('Import failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
