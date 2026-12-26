const ExcelJS = require('exceljs');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const DEFAULT_EXCEL_PATH = 'c:\\Users\\theit\\Downloads\\final students details report.xlsx';
const DEFAULT_CAMPUS_CODE = 'MBD-MAIN';
const DEFAULT_DOB = new Date('2010-01-01T00:00:00.000Z');
const CHUNK_SIZE = 200;

const CLASS_CODE_MAP = {
  play: 'PG',
  playgroup: 'PG',
  nursery: 'NUR',
  prep: 'PREP',
  '1': 'G1',
  '2': 'G2',
  '3': 'G3',
  '4': 'G4',
  '5': 'G5',
  '6': 'G6',
  '7': 'G7',
  '8': 'G8',
  '9': 'G9',
  '10': 'G10',
  '11': 'INT1',
  '12': 'INT2',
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

function normalizeSectionName(raw) {
  const s = cleanCell(raw);
  if (!s) return 'A';
  const low = s.toLowerCase().replace(/\s+/g, ' ');

  if (low === 'red') return 'Red';
  if (low === 'green') return 'Green';
  if (low === 'blue') return 'Blue';
  if (low === 'pink') return 'Pink';
  if (low === 'yellow') return 'Yellow';
  if (low === 'purple') return 'Purple';
  if (low === 'orange' || low === 'orrange') return 'Orange';
  if (low === 'jinnah') return 'Jinnah';
  if (low === 'iqbal') return 'Iqbal';
  if (low === 'sir syed') return 'Sir Syed';
  if (low === 'sarwar') return 'Sarwar';
  if (low === 'fatima') return 'Fatima';

  // Normalize Fatima (A)/(B)/(C) variants
  const fatimaMatch = low.match(/^fatima\s*\(?\s*([abc])\s*\)?$/);
  if (fatimaMatch) {
    return `Fatima (${fatimaMatch[1].toUpperCase()})`;
  }

  return s
    .split(' ')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : ''))
    .join(' ');
}

function parseExcelDob(val) {
  if (val === null || val === undefined || val === '') return DEFAULT_DOB;
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const yr = val.getUTCFullYear();
    if (yr >= 1995 && yr <= 2026) return val;
    return DEFAULT_DOB;
  }
  if (typeof val === 'number' && val > 20000 && val < 60000) {
    const utcDays = Math.floor(val - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    if (!Number.isNaN(d.getTime()) && d.getUTCFullYear() >= 1995 && d.getUTCFullYear() <= 2026) {
      return d;
    }
  }
  const str = cleanCell(val);
  if (!str) return DEFAULT_DOB;
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime()) && parsed.getUTCFullYear() >= 1995 && parsed.getUTCFullYear() <= 2026) {
    return parsed;
  }
  return DEFAULT_DOB;
}

function normalizeGender(raw) {
  const g = cleanCell(raw).toUpperCase();
  if (g === 'MALE' || g === 'M') return 'MALE';
  if (g === 'FEMALE' || g === 'F') return 'FEMALE';
  return 'OTHER';
}

function normalizePhone(raw) {
  const s = cleanCell(raw);
  if (!s) return null;
  return s.slice(0, 30);
}

function normalizeCnic(raw) {
  const s = cleanCell(raw);
  if (!s) return null;
  return s.slice(0, 30);
}

async function main() {
  const excelPath = process.argv[2] || DEFAULT_EXCEL_PATH;
  console.log(`Reading Excel file: ${excelPath}`);

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(excelPath);

  const sheet = workbook.getWorksheet('Table 1') || workbook.worksheets[0];
  if (!sheet) throw new Error('Worksheet "Table 1" not found.');

  // Resolve Academic Year & Campus
  const academicYear =
    (await prisma.academicYear.findFirst({ where: { isActive: true } })) ||
    (await prisma.academicYear.findFirst({ orderBy: { id: 'asc' } }));
  if (!academicYear) throw new Error('No AcademicYear found in database.');

  const campus =
    (await prisma.campus.findUnique({ where: { code: DEFAULT_CAMPUS_CODE } })) ||
    (await prisma.campus.findFirst({ where: { deletedAt: null }, orderBy: { id: 'asc' } }));
  if (!campus) throw new Error('No Campus found in database.');

  // Load existing classes for this academic year & campus
  const existingClasses = await prisma.class.findMany({
    where: { academicYearId: academicYear.id, campusId: campus.id },
  });
  const classByCode = new Map(existingClasses.map((c) => [c.code.toUpperCase(), c]));

  // Parse all rows from Table 1
  const parsedRows = [];
  const sectionCounts = new Map(); // `${classCode}::${sectionName}` -> count
  const excelCategories = new Set();

  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const admNo = cleanCell(row.getCell(2).value);
    const rawClass = cleanCell(row.getCell(3).value);
    const rawSection = cleanCell(row.getCell(4).value);
    const rawCat = cleanCell(row.getCell(5).value);
    const fullName = cleanCell(row.getCell(6).value);
    const fatherName = cleanCell(row.getCell(7).value) || 'Not Provided';
    const fatherCnic = normalizeCnic(row.getCell(8).value);
    const fatherMobile = normalizePhone(row.getCell(9).value);
    const motherMobile = normalizePhone(row.getCell(10).value);
    const gender = normalizeGender(row.getCell(11).value);
    const dateOfBirth = parseExcelDob(row.getCell(12).value);

    if (!admNo || !fullName || !rawClass) return;

    const classCode = CLASS_CODE_MAP[rawClass.toLowerCase()];
    if (!classCode) {
      throw new Error(`Unmapped class "${rawClass}" at row ${rowNumber}`);
    }
    const sectionName = normalizeSectionName(rawSection);
    const catKey = rawCat.toUpperCase() || 'CIV';

    excelCategories.add(catKey);
    const secKey = `${classCode}::${sectionName}`;
    sectionCounts.set(secKey, (sectionCounts.get(secKey) || 0) + 1);

    parsedRows.push({
      admissionNumber: admNo.slice(0, 40),
      classCode,
      sectionName,
      catKey,
      fullName: fullName.slice(0, 150),
      fatherName: fatherName.slice(0, 150),
      fatherCnic,
      fatherMobile,
      motherMobile,
      gender,
      dateOfBirth,
      studentType: classCode === 'INT1' || classCode === 'INT2' ? 'INTERMEDIATE' : 'SCHOOL',
    });
  });

  console.log(`Parsed ${parsedRows.length} student rows from Table 1.`);

  // Step 1: Sync Student Categories (case-insensitive match against DB)
  const dbCategories = await prisma.studentCategory.findMany();
  const catIdByUpper = new Map(dbCategories.map((c) => [c.name.trim().toUpperCase(), c.id]));

  let createdCats = 0;
  for (const catKey of excelCategories) {
    if (!catIdByUpper.has(catKey)) {
      const created = await prisma.studentCategory.create({
        data: {
          name: catKey,
          description: `${catKey} student category`,
          discountType: 'PERCENTAGE',
          discountValue: 0,
          status: 'ACTIVE',
        },
      });
      catIdByUpper.set(catKey, created.id);
      createdCats += 1;
    }
  }
  console.log(`Student categories ready (created ${createdCats} new).`);

  // Step 2: Sync Sections per Class
  const existingSections = await prisma.section.findMany({
    where: { academicYearId: academicYear.id },
  });
  const sectionByKey = new Map();
  for (const s of existingSections) {
    const cls = existingClasses.find((c) => c.id === s.classId);
    if (cls) {
      sectionByKey.set(`${cls.code.toUpperCase()}::${s.name.toLowerCase()}`, s);
    }
  }

  let createdSections = 0;
  for (const [secKey, count] of sectionCounts.entries()) {
    const [classCode, sectionName] = secKey.split('::');
    const cls = classByCode.get(classCode);
    if (!cls) throw new Error(`Class code "${classCode}" not found in DB.`);

    const lookupKey = `${classCode}::${sectionName.toLowerCase()}`;
    const existing = sectionByKey.get(lookupKey);
    const neededCapacity = Math.max(45, count + 5);

    if (existing) {
      if (existing.capacity < neededCapacity) {
        await prisma.section.update({
          where: { id: existing.id },
          data: { capacity: neededCapacity },
        });
      }
    } else {
      const created = await prisma.section.create({
        data: {
          name: sectionName,
          classId: cls.id,
          academicYearId: academicYear.id,
          capacity: neededCapacity,
          status: 'ACTIVE',
        },
      });
      sectionByKey.set(lookupKey, created);
      createdSections += 1;
    }
  }
  console.log(`Sections ready (created ${createdSections} new sections).`);

  // Step 3: Filter out already-existing admission numbers
  const existingStudents = await prisma.student.findMany({
    select: { admissionNumber: true, studentCode: true },
  });
  const existingAdmSet = new Set(existingStudents.map((s) => s.admissionNumber));
  const existingCodeSet = new Set(existingStudents.map((s) => s.studentCode));

  let codeCounter = existingStudents.length + 1;
  const toInsert = [];
  let skippedCount = 0;

  for (const r of parsedRows) {
    if (existingAdmSet.has(r.admissionNumber)) {
      skippedCount += 1;
      continue;
    }
    existingAdmSet.add(r.admissionNumber);

    let studentCode = `RS-2026-${String(codeCounter).padStart(5, '0')}`;
    while (existingCodeSet.has(studentCode)) {
      codeCounter += 1;
      studentCode = `RS-2026-${String(codeCounter).padStart(5, '0')}`;
    }
    existingCodeSet.add(studentCode);
    codeCounter += 1;

    const cls = classByCode.get(r.classCode);
    const sec = sectionByKey.get(`${r.classCode}::${r.sectionName.toLowerCase()}`);
    const categoryId = catIdByUpper.get(r.catKey);

    toInsert.push({
      studentCode,
      admissionNumber: r.admissionNumber,
      studentType: r.studentType,
      fullName: r.fullName,
      fatherName: r.fatherName,
      dateOfBirth: r.dateOfBirth,
      gender: r.gender,
      religion: 'Islam',
      fatherCnic: r.fatherCnic,
      fatherMobile: r.fatherMobile,
      motherMobile: r.motherMobile,
      academicYearId: academicYear.id,
      campusId: campus.id,
      classId: cls.id,
      sectionId: sec.id,
      categoryId,
      admissionStatus: 'ACTIVE',
    });
  }

  console.log(`Inserting ${toInsert.length} students in chunks of ${CHUNK_SIZE} (skipping ${skippedCount} already existing)...`);

  let insertedStudents = 0;
  for (let i = 0; i < toInsert.length; i += CHUNK_SIZE) {
    const chunk = toInsert.slice(i, i + CHUNK_SIZE);
    const res = await prisma.student.createMany({
      data: chunk,
      skipDuplicates: true,
    });
    insertedStudents += res.count;
    console.log(`  Students inserted: ${insertedStudents}/${toInsert.length}`);
  }

  // Step 4: Create StudentEnrollment records for all active students missing an enrollment in this academic year
  const allStudentsInYear = await prisma.student.findMany({
    where: { academicYearId: academicYear.id, deletedAt: null },
    select: { id: true, classId: true, sectionId: true },
  });
  const existingEnrollments = await prisma.studentEnrollment.findMany({
    where: { academicYearId: academicYear.id },
    select: { studentId: true },
  });
  const enrolledIds = new Set(existingEnrollments.map((e) => e.studentId));

  const enrollmentsToInsert = allStudentsInYear
    .filter((s) => !enrolledIds.has(s.id))
    .map((s) => ({
      studentId: s.id,
      academicYearId: academicYear.id,
      classId: s.classId,
      sectionId: s.sectionId,
      status: 'ACTIVE',
    }));

  let insertedEnrollments = 0;
  for (let i = 0; i < enrollmentsToInsert.length; i += CHUNK_SIZE) {
    const chunk = enrollmentsToInsert.slice(i, i + CHUNK_SIZE);
    const res = await prisma.studentEnrollment.createMany({
      data: chunk,
      skipDuplicates: true,
    });
    insertedEnrollments += res.count;
  }

  // Summary by class
  const classSummary = await prisma.class.findMany({
    where: { academicYearId: academicYear.id, campusId: campus.id },
    orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
    include: {
      _count: { select: { sections: true, students: { where: { deletedAt: null } } } },
    },
  });

  console.log('\n=== IMPORT COMPLETE ===');
  console.log(`- New Student Categories created: ${createdCats}`);
  console.log(`- New Sections created: ${createdSections}`);
  console.log(`- Students inserted: ${insertedStudents} (skipped: ${skippedCount})`);
  console.log(`- Student Enrollments created: ${insertedEnrollments}`);
  console.log('\nClass Breakdown:');
  for (const c of classSummary) {
    console.log(`  - ${c.name} (${c.code}): ${c._count.sections} sections, ${c._count.students} students`);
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
