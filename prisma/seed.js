require('dotenv/config');
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Rangers School Management Ecosystem database...');

  const rounds = parseInt(process.env.BCRYPT_ROUNDS || '10', 10);
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const teacherPassword = process.env.SEED_TEACHER_PASSWORD;
  const parentPassword = process.env.SEED_PARENT_PASSWORD;

  if (!adminPassword || !teacherPassword || !parentPassword) {
    throw new Error(
      'Missing SEED_ADMIN_PASSWORD, SEED_TEACHER_PASSWORD, or SEED_PARENT_PASSWORD in environment variables.'
    );
  }

  // 1. Roles
  const roleDefs = [
    { name: 'SUPER_ADMIN', displayName: 'Super Administrator', description: 'Full system-wide access', isSystem: true },
    { name: 'SCHOOL_ADMIN', displayName: 'School Administrator', description: 'Complete school operations & financial management', isSystem: true },
    { name: 'TEACHER', displayName: 'Teacher', description: 'Assigned classes attendance, diary, complaints, and exams', isSystem: true },
    { name: 'PARENT', displayName: 'Parent / Guardian', description: 'View linked children academics, attendance, and pay fees', isSystem: true },
  ];

  const roles = {};
  for (const r of roleDefs) {
    roles[r.name] = await prisma.role.upsert({
      where: { name: r.name },
      update: { displayName: r.displayName, description: r.description },
      create: r,
    });
  }

  // 2. Permissions
  const permDefs = [
    { code: 'dashboard.admin', module: 'dashboard', description: 'View admin dashboard' },
    { code: 'dashboard.teacher', module: 'dashboard', description: 'View teacher dashboard' },
    { code: 'dashboard.parent', module: 'dashboard', description: 'View parent dashboard' },
    { code: 'users.manage', module: 'users', description: 'Manage users and roles' },
    { code: 'academics.manage', module: 'academics', description: 'Manage academic years, classes, sections, subjects' },
    { code: 'categories.manage', module: 'categories', description: 'Manage student categories and discounts' },
    { code: 'teachers.manage', module: 'teachers', description: 'Manage teachers and assignments' },
    { code: 'students.manage', module: 'students', description: 'Register, edit, promote students' },
    { code: 'students.read', module: 'students', description: 'View students' },
    { code: 'attendance.manage', module: 'attendance', description: 'Mark and edit student attendance' },
    { code: 'attendance.read', module: 'attendance', description: 'View attendance records' },
    { code: 'diary.manage', module: 'diary', description: 'Create and publish daily class diary' },
    { code: 'diary.read', module: 'diary', description: 'View daily diary' },
    { code: 'complaints.manage', module: 'complaints', description: 'Create and update student complaints' },
    { code: 'complaints.read', module: 'complaints', description: 'View student complaints' },
    { code: 'exams.manage', module: 'exams', description: 'Create exams, enter marks, publish results' },
    { code: 'exams.read', module: 'exams', description: 'View exam results and report cards' },
    { code: 'fees.manage', module: 'fees', description: 'Manage fee structures, vouchers, and collections' },
    { code: 'fees.read', module: 'fees', description: 'View fee vouchers and payment history' },
    { code: 'payments.online', module: 'payments', description: 'Initiate online fee payments' },
    { code: 'circulars.manage', module: 'circulars', description: 'Publish school circulars' },
    { code: 'circulars.read', module: 'circulars', description: 'Read school circulars' },
    { code: 'reports.read', module: 'reports', description: 'Generate and export school reports' },
    { code: 'settings.manage', module: 'settings', description: 'Configure school settings' },
    { code: 'audit.read', module: 'audit', description: 'View audit logs' },
  ];

  const perms = {};
  for (const p of permDefs) {
    perms[p.code] = await prisma.permission.upsert({
      where: { code: p.code },
      update: { description: p.description },
      create: p,
    });
  }

  const rolePermMap = {
    SUPER_ADMIN: permDefs.map((p) => p.code),
    SCHOOL_ADMIN: permDefs.map((p) => p.code),
    TEACHER: [
      'dashboard.teacher',
      'students.read',
      'attendance.manage',
      'attendance.read',
      'diary.manage',
      'diary.read',
      'complaints.manage',
      'complaints.read',
      'exams.manage',
      'exams.read',
      'circulars.read',
    ],
    PARENT: [
      'dashboard.parent',
      'attendance.read',
      'diary.read',
      'complaints.read',
      'exams.read',
      'fees.read',
      'payments.online',
      'circulars.read',
    ],
  };

  for (const [roleName, codes] of Object.entries(rolePermMap)) {
    const roleId = roles[roleName].id;
    for (const code of codes) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId, permissionId: perms[code].id } },
        update: {},
        create: { roleId, permissionId: perms[code].id },
      });
    }
  }

  // 3. Initial Admin User
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@rangersschool.edu.pk';
  const adminHash = await bcrypt.hash(adminPassword, rounds);
  const adminUser = await prisma.user.upsert({
    where: { email: adminEmail },
    update: { fullName: 'Rangers School Administrator', roleId: roles.SUPER_ADMIN.id, isActive: true },
    create: {
      email: adminEmail,
      passwordHash: adminHash,
      fullName: 'Rangers School Administrator',
      phone: '+92-300-1110001',
      roleId: roles.SUPER_ADMIN.id,
      isActive: true,
    },
  });

  // 4. Academic Years
  const activeYear = await prisma.academicYear.upsert({
    where: { name: '2026-2027' },
    update: { isActive: true, status: 'ACTIVE' },
    create: {
      name: '2026-2027',
      startDate: new Date('2026-04-01'),
      endDate: new Date('2027-03-31'),
      isActive: true,
      status: 'ACTIVE',
    },
  });

  await prisma.academicYear.upsert({
    where: { name: '2027-2028' },
    update: {},
    create: {
      name: '2027-2028',
      startDate: new Date('2027-04-01'),
      endDate: new Date('2028-03-31'),
      isActive: false,
      status: 'UPCOMING',
    },
  });

  // 5. Classes & Sections
  const classDefs = [
    { name: 'Playgroup', code: 'PG', order: 1 },
    { name: 'Nursery', code: 'NUR', order: 2 },
    { name: 'Prep', code: 'PREP', order: 3 },
    { name: 'Grade 1', code: 'G1', order: 4 },
    { name: 'Grade 2', code: 'G2', order: 5 },
    { name: 'Grade 3', code: 'G3', order: 6 },
    { name: 'Grade 4', code: 'G4', order: 7 },
    { name: 'Grade 5', code: 'G5', order: 8 },
    { name: 'Grade 6', code: 'G6', order: 9 },
    { name: 'Grade 7', code: 'G7', order: 10 },
    { name: 'Grade 8', code: 'G8', order: 11 },
    { name: 'Grade 9', code: 'G9', order: 12 },
    { name: 'Grade 10', code: 'G10', order: 13 },
    { name: '1st Year (Intermediate Part-I)', code: 'INT1', order: 14 },
    { name: '2nd Year (Intermediate Part-II)', code: 'INT2', order: 15 },
  ];

  const createdClasses = {};
  const createdSections = {};

  for (const c of classDefs) {
    const cls = await prisma.class.upsert({
      where: { code_academicYearId: { code: c.code, academicYearId: activeYear.id } },
      update: { name: c.name, displayOrder: c.order },
      create: {
        name: c.name,
        code: c.code,
        description: `${c.name} – Rangers School`,
        maxCapacity: 80,
        displayOrder: c.order,
        academicYearId: activeYear.id,
        status: 'ACTIVE',
      },
    });
    createdClasses[c.code] = cls;

    for (const secName of ['A', 'B']) {
      const sec = await prisma.section.upsert({
        where: { name_classId_academicYearId: { name: secName, classId: cls.id, academicYearId: activeYear.id } },
        update: {},
        create: {
          name: secName,
          classId: cls.id,
          academicYearId: activeYear.id,
          capacity: 35,
          status: 'ACTIVE',
        },
      });
      createdSections[`${c.code}-${secName}`] = sec;
    }
  }

  // 6. Subjects for Grade 1..5
  const baseSubjects = [
    { name: 'English', code: 'ENG' },
    { name: 'Mathematics', code: 'MATH' },
    { name: 'General Science', code: 'SCI' },
    { name: 'Urdu', code: 'URDU' },
    { name: 'Islamiat', code: 'ISL' },
    { name: 'Computer Science', code: 'CS' },
  ];

  const createdSubjects = {};
  for (const classCode of ['G1', 'G2', 'G3', 'G4', 'G5']) {
    const cls = createdClasses[classCode];
    for (const sub of baseSubjects) {
      const s = await prisma.subject.upsert({
        where: { code_classId: { code: `${classCode}-${sub.code}`, classId: cls.id } },
        update: { name: sub.name },
        create: {
          name: sub.name,
          code: `${classCode}-${sub.code}`,
          classId: cls.id,
          status: 'ACTIVE',
        },
      });
      createdSubjects[`${classCode}-${sub.code}`] = s;
    }
  }

  // 7. Student Categories
  const catDefs = [
    { name: 'Regular Students', description: 'Standard tuition fee category', discountType: 'PERCENTAGE', discountValue: 0 },
    { name: 'Rangers Ward / Staff Quota', description: 'Children of Pakistan Rangers personnel & school staff', discountType: 'PERCENTAGE', discountValue: 50 },
    { name: 'Sibling Discount', description: 'Discount for second and subsequent siblings', discountType: 'PERCENTAGE', discountValue: 15 },
    { name: 'Merit Scholarship', description: 'Academic excellence scholarship', discountType: 'PERCENTAGE', discountValue: 25 },
    { name: 'Orphan / Financial Aid', description: 'Full tuition assistance for eligible students', discountType: 'PERCENTAGE', discountValue: 100 },
  ];

  const categories = {};
  for (const cat of catDefs) {
    categories[cat.name] = await prisma.studentCategory.upsert({
      where: { name: cat.name },
      update: { discountType: cat.discountType, discountValue: cat.discountValue },
      create: cat,
    });
  }

  // 8. Teachers
  const teacherHash = await bcrypt.hash(teacherPassword, rounds);
  const teacherDefs = [
    {
      code: 'TCH-001',
      fullName: 'Ayesha Siddiqui',
      email: 'ayesha.teacher@rangersschool.edu.pk',
      mobile: '+92-300-2220001',
      cnic: '42101-1234567-2',
      qualification: 'M.Sc Mathematics, B.Ed',
      classCode: 'G5',
      sectionName: 'A',
      subjects: ['G5-MATH', 'G5-SCI'],
    },
    {
      code: 'TCH-002',
      fullName: 'Muhammad Bilal',
      email: 'bilal.teacher@rangersschool.edu.pk',
      mobile: '+92-300-2220002',
      cnic: '42101-7654321-1',
      qualification: 'M.A English Literature',
      classCode: 'G3',
      sectionName: 'A',
      subjects: ['G3-ENG', 'G5-ENG'],
    },
  ];

  const teachers = {};
  for (const td of teacherDefs) {
    const u = await prisma.user.upsert({
      where: { email: td.email },
      update: { fullName: td.fullName, roleId: roles.TEACHER.id },
      create: {
        email: td.email,
        passwordHash: teacherHash,
        fullName: td.fullName,
        phone: td.mobile,
        roleId: roles.TEACHER.id,
        isActive: true,
      },
    });
    const t = await prisma.teacher.upsert({
      where: { teacherCode: td.code },
      update: { fullName: td.fullName, mobile: td.mobile },
      create: {
        teacherCode: td.code,
        userId: u.id,
        fullName: td.fullName,
        email: td.email,
        mobile: td.mobile,
        cnic: td.cnic,
        qualification: td.qualification,
        joiningDate: new Date('2024-08-01'),
        status: 'ACTIVE',
      },
    });
    teachers[td.code] = t;

    const sec = createdSections[`${td.classCode}-${td.sectionName}`];
    await prisma.section.update({
      where: { id: sec.id },
      data: { classTeacherId: t.id },
    });

    for (const subKey of td.subjects) {
      const sub = createdSubjects[subKey];
      if (!sub) continue;
      const targetClassCode = subKey.split('-')[0];
      const targetSec = createdSections[`${targetClassCode}-A`];
      await prisma.teacherAssignment.upsert({
        where: {
          teacherId_classId_sectionId_subjectId_academicYearId: {
            teacherId: t.id,
            classId: createdClasses[targetClassCode].id,
            sectionId: targetSec.id,
            subjectId: sub.id,
            academicYearId: activeYear.id,
          },
        },
        update: {},
        create: {
          teacherId: t.id,
          classId: createdClasses[targetClassCode].id,
          sectionId: targetSec.id,
          subjectId: sub.id,
          academicYearId: activeYear.id,
          isClassTeacher: targetClassCode === td.classCode,
        },
      });
    }
  }

  // 9. Parents & Students (Multi-child parent included!)
  const parentHash = await bcrypt.hash(parentPassword, rounds);
  const parentUser1 = await prisma.user.upsert({
    where: { email: 'imran.parent@rangersschool.edu.pk' },
    update: { fullName: 'Subedar Imran Ahmed' },
    create: {
      email: 'imran.parent@rangersschool.edu.pk',
      passwordHash: parentHash,
      fullName: 'Subedar Imran Ahmed',
      phone: '+92-301-3330001',
      roleId: roles.PARENT.id,
      isActive: true,
    },
  });

  const parent1 = await prisma.parent.upsert({
    where: { userId: parentUser1.id },
    update: {},
    create: {
      userId: parentUser1.id,
      fullName: 'Subedar Imran Ahmed',
      cnic: '42201-5551112-3',
      primaryMobile: '+92-301-3330001',
      email: 'imran.parent@rangersschool.edu.pk',
      occupation: 'Pakistan Rangers',
      address: 'Rangers Colony, Sector 4, Karachi',
      status: 'ACTIVE',
    },
  });

  const parentUser2 = await prisma.user.upsert({
    where: { email: 'kamran.parent@rangersschool.edu.pk' },
    update: { fullName: 'Kamran Mahmood' },
    create: {
      email: 'kamran.parent@rangersschool.edu.pk',
      passwordHash: parentHash,
      fullName: 'Kamran Mahmood',
      phone: '+92-301-3330002',
      roleId: roles.PARENT.id,
      isActive: true,
    },
  });

  const parent2 = await prisma.parent.upsert({
    where: { userId: parentUser2.id },
    update: {},
    create: {
      userId: parentUser2.id,
      fullName: 'Kamran Mahmood',
      cnic: '42201-8882221-5',
      primaryMobile: '+92-301-3330002',
      email: 'kamran.parent@rangersschool.edu.pk',
      occupation: 'Civil Engineer',
      address: 'Gulshan-e-Iqbal Block 7, Karachi',
      status: 'ACTIVE',
    },
  });

  const studentDefs = [
    {
      studentCode: 'RS-2026-0001',
      admissionNumber: 'ADM-2026-001',
      fullName: 'Hamza Imran',
      fatherName: 'Subedar Imran Ahmed',
      dateOfBirth: new Date('2015-05-14'),
      gender: 'MALE',
      bFormNumber: '42201-9900111-1',
      bloodGroup: 'O+',
      classCode: 'G5',
      sectionName: 'A',
      categoryName: 'Rangers Ward / Staff Quota',
      parentId: parent1.id,
    },
    {
      studentCode: 'RS-2026-0002',
      admissionNumber: 'ADM-2026-002',
      fullName: 'Fatima Imran',
      fatherName: 'Subedar Imran Ahmed',
      dateOfBirth: new Date('2017-09-22'),
      gender: 'FEMALE',
      bFormNumber: '42201-9900112-2',
      bloodGroup: 'O+',
      classCode: 'G3',
      sectionName: 'A',
      categoryName: 'Rangers Ward / Staff Quota',
      parentId: parent1.id,
    },
    {
      studentCode: 'RS-2026-0003',
      admissionNumber: 'ADM-2026-003',
      fullName: 'Zainab Kamran',
      fatherName: 'Kamran Mahmood',
      dateOfBirth: new Date('2015-02-10'),
      gender: 'FEMALE',
      bFormNumber: '42201-9900221-4',
      bloodGroup: 'A+',
      classCode: 'G5',
      sectionName: 'A',
      categoryName: 'Regular Students',
      parentId: parent2.id,
    },
    {
      studentCode: 'RS-2026-0004',
      admissionNumber: 'ADM-2026-004',
      fullName: 'Usman Tariq',
      fatherName: 'Tariq Javed',
      dateOfBirth: new Date('2015-11-03'),
      gender: 'MALE',
      bFormNumber: '42201-9900331-7',
      bloodGroup: 'B+',
      classCode: 'G5',
      sectionName: 'A',
      categoryName: 'Merit Scholarship',
      parentId: parent2.id,
    },
  ];

  const students = [];
  for (const sd of studentDefs) {
    const cls = createdClasses[sd.classCode];
    const sec = createdSections[`${sd.classCode}-${sd.sectionName}`];
    const cat = categories[sd.categoryName];
    const st = await prisma.student.upsert({
      where: { admissionNumber: sd.admissionNumber },
      update: {},
      create: {
        studentCode: sd.studentCode,
        admissionNumber: sd.admissionNumber,
        fullName: sd.fullName,
        fatherName: sd.fatherName,
        dateOfBirth: sd.dateOfBirth,
        gender: sd.gender,
        bFormNumber: sd.bFormNumber,
        bloodGroup: sd.bloodGroup,
        address: 'Karachi, Pakistan',
        academicYearId: activeYear.id,
        classId: cls.id,
        sectionId: sec.id,
        categoryId: cat.id,
        admissionStatus: 'ACTIVE',
        emergencyContactName: sd.fatherName,
        emergencyContactPhone: '+92-301-3330001',
        emergencyContactRel: 'Father',
      },
    });
    students.push(st);

    await prisma.studentEnrollment.upsert({
      where: { studentId_academicYearId: { studentId: st.id, academicYearId: activeYear.id } },
      update: {},
      create: {
        studentId: st.id,
        academicYearId: activeYear.id,
        classId: cls.id,
        sectionId: sec.id,
        status: 'ACTIVE',
      },
    });

    await prisma.studentParent.upsert({
      where: { studentId_parentId: { studentId: st.id, parentId: sd.parentId } },
      update: {},
      create: {
        studentId: st.id,
        parentId: sd.parentId,
        relationship: 'FATHER',
        isPrimary: true,
      },
    });
  }

  // 10. Complaint Categories
  const complaintCats = [
    'Incomplete Homework',
    'Poor Academic Performance',
    'Uniform Issues',
    'Punctuality Issues',
    'Classroom Behavior',
    'Discipline',
    'Other',
  ];
  for (const name of complaintCats) {
    await prisma.complaintCategory.upsert({
      where: { name },
      update: {},
      create: { name, status: 'ACTIVE' },
    });
  }

  // 11. Grade Rules
  const gradeRules = [
    { grade: 'A+', minPercentage: 90, maxPercentage: 100, gpa: 4.0, remarks: 'Outstanding', isPassing: true },
    { grade: 'A', minPercentage: 80, maxPercentage: 89.99, gpa: 3.7, remarks: 'Excellent', isPassing: true },
    { grade: 'B', minPercentage: 70, maxPercentage: 79.99, gpa: 3.0, remarks: 'Very Good', isPassing: true },
    { grade: 'C', minPercentage: 60, maxPercentage: 69.99, gpa: 2.3, remarks: 'Good', isPassing: true },
    { grade: 'D', minPercentage: 50, maxPercentage: 59.99, gpa: 1.7, remarks: 'Satisfactory', isPassing: true },
    { grade: 'F', minPercentage: 0, maxPercentage: 49.99, gpa: 0.0, remarks: 'Needs Improvement', isPassing: false },
  ];
  for (const gr of gradeRules) {
    await prisma.gradeRule.upsert({
      where: { grade: gr.grade },
      update: gr,
      create: gr,
    });
  }

  // 12. Fee Heads, Fee Structures, Late Fee Policy
  const feeHeadDefs = [
    { name: 'Monthly Tuition Fee', code: 'TUITION', defaultAmount: 6000, feeType: 'TUITION', frequency: 'RECURRING' },
    { name: 'Admission Fee', code: 'ADMISSION', defaultAmount: 15000, feeType: 'ADMISSION', frequency: 'ONE_TIME' },
    { name: 'Annual Charges', code: 'ANNUAL', defaultAmount: 8000, feeType: 'ANNUAL', frequency: 'ONE_TIME' },
    { name: 'Examination Fee', code: 'EXAM', defaultAmount: 1500, feeType: 'EXAM', frequency: 'ONE_TIME' },
    { name: 'Computer / Lab Fee', code: 'LAB', defaultAmount: 800, feeType: 'LAB', frequency: 'RECURRING' },
    { name: 'Library Fee', code: 'LIBRARY', defaultAmount: 400, feeType: 'LIBRARY', frequency: 'RECURRING' },
    { name: 'Transport Fee', code: 'TRANSPORT', defaultAmount: 3500, feeType: 'TRANSPORT', frequency: 'RECURRING' },
  ];
  const feeHeads = {};
  for (const fh of feeHeadDefs) {
    feeHeads[fh.code] = await prisma.feeHead.upsert({
      where: { code: fh.code },
      update: { defaultAmount: fh.defaultAmount },
      create: fh,
    });
  }

  const defaultLatePolicy = await prisma.lateFeePolicy.upsert({
    where: { name: 'Standard Monthly Late Fee' },
    update: {},
    create: {
      name: 'Standard Monthly Late Fee',
      graceDays: 5,
      fineType: 'FIXED',
      fineValue: 500,
      maxLateFee: 1500,
      isDefault: true,
      status: 'ACTIVE',
    },
  });

  // Fee structures for G3 & G5
  for (const [code, tuition] of [
    ['G1', 5000],
    ['G2', 5200],
    ['G3', 5500],
    ['G4', 5800],
    ['G5', 6000],
  ]) {
    const cls = createdClasses[code];
    const existing = await prisma.feeStructure.findFirst({
      where: { academicYearId: activeYear.id, classId: cls.id, categoryId: null },
    });
    if (!existing) {
      await prisma.feeStructure.create({
        data: {
          name: `${cls.name} Standard Monthly Fee (${activeYear.name})`,
          academicYearId: activeYear.id,
          classId: cls.id,
          effectiveDate: new Date('2026-04-01'),
          status: 'ACTIVE',
          items: {
            create: [
              { feeHeadId: feeHeads.TUITION.id, amount: tuition },
              { feeHeadId: feeHeads.LAB.id, amount: 800 },
              { feeHeadId: feeHeads.LIBRARY.id, amount: 400 },
            ],
          },
        },
      });
    }
  }

  // 13. Payment Gateways
  const gatewayDefs = [
    { code: 'SANDBOX', name: 'Rangers Sandbox Checkout (Test)', mode: 'SANDBOX', isEnabled: true },
    { code: 'JAZZCASH', name: 'JazzCash Mobile Wallet', mode: 'SANDBOX', isEnabled: true },
    { code: 'EASYPAISA', name: 'Easypaisa Mobile Account', mode: 'SANDBOX', isEnabled: true },
    { code: 'CARD', name: 'Debit / Credit Card (Visa / Mastercard)', mode: 'SANDBOX', isEnabled: true },
    { code: 'IBFT', name: 'Bank Transfer / IBFT (1Link)', mode: 'SANDBOX', isEnabled: true },
  ];
  for (const gw of gatewayDefs) {
    await prisma.paymentGateway.upsert({
      where: { code: gw.code },
      update: { name: gw.name, isEnabled: gw.isEnabled },
      create: gw,
    });
  }

  // 14. Notification Templates
  const templates = [
    { code: 'STUDENT_ABSENT', title: 'Attendance Alert', body: 'Your child was marked absent today. Please check the Rangers School portal for details.' },
    { code: 'NEW_HOMEWORK', title: 'New Daily Diary Published', body: 'New classwork and homework have been published for your child.' },
    { code: 'NEW_COMPLAINT', title: 'Teacher Remark Published', body: 'A new behavioral or academic remark has been logged for your child.' },
    { code: 'NEW_VOUCHER', title: 'New Fee Voucher Issued', body: 'A new monthly fee voucher is available in your portal.' },
    { code: 'PAYMENT_SUCCESS', title: 'Fee Payment Confirmed', body: 'Your fee payment has been verified and a digital receipt has been generated.' },
    { code: 'EXAM_PUBLISHED', title: 'Examination Result Published', body: 'Examination results and report card are now available in the portal.' },
    { code: 'NEW_CIRCULAR', title: 'New School Circular', body: 'Rangers School has published an important circular.' },
  ];
  for (const t of templates) {
    await prisma.notificationTemplate.upsert({
      where: { code: t.code },
      update: { title: t.title, body: t.body },
      create: t,
    });
  }

  // 15. School Settings
  const settings = [
    { key: 'school_name', value: 'Rangers Public School & College', group: 'SCHOOL', description: 'Official school name' },
    { key: 'school_address', value: 'Rangers Headquarters Road, Karachi, Pakistan', group: 'SCHOOL', description: 'Campus address' },
    { key: 'school_phone', value: '+92-21-99201234', group: 'SCHOOL', description: 'Primary contact number' },
    { key: 'school_email', value: 'info@rangersschool.edu.pk', group: 'SCHOOL', description: 'Official contact email' },
    { key: 'school_website', value: 'https://rangersschool.edu.pk', group: 'SCHOOL', description: 'School website' },
    { key: 'school_registration_no', value: 'RS-KHI-2026-001', group: 'SCHOOL', description: 'Board registration number' },
    { key: 'default_currency', value: 'PKR', group: 'FINANCIAL', description: 'Default currency code' },
    { key: 'voucher_prefix', value: 'RSV', group: 'FINANCIAL', description: 'Fee voucher number prefix' },
    { key: 'receipt_prefix', value: 'RSR', group: 'FINANCIAL', description: 'Fee receipt number prefix' },
    { key: 'allow_partial_payments', value: 'true', group: 'FINANCIAL', description: 'Allow partial fee payments' },
    { key: 'default_due_day', value: '10', group: 'FINANCIAL', description: 'Default monthly due day of month' },
    { key: 'payment_instructions', value: 'Payable at any National Bank / HBL branch or online via Rangers Parent Portal (JazzCash, Easypaisa, Card, IBFT).', group: 'FINANCIAL', description: 'Printed on fee vouchers' },
    { key: 'passing_percentage', value: '50', group: 'ACADEMIC', description: 'Minimum passing percentage' },
    { key: 'timezone', value: 'Asia/Karachi', group: 'GENERAL', description: 'School timezone' },
    { key: 'date_format', value: 'DD MMM YYYY', group: 'GENERAL', description: 'Display date format' },
  ];
  for (const s of settings) {
    await prisma.schoolSetting.upsert({
      where: { key: s.key },
      update: {},
      create: s,
    });
  }

  // 16. Initial School Circular
  const existingCircular = await prisma.schoolCircular.findFirst({
    where: { title: 'Welcome to Academic Session 2026-2027' },
  });
  if (!existingCircular) {
    await prisma.schoolCircular.create({
      data: {
        title: 'Welcome to Academic Session 2026-2027',
        category: 'GENERAL',
        content:
          'Dear Parents & Guardians, Welcome to the Rangers School Digital Ecosystem. You can now view daily attendance, homework diaries, exam report cards, and pay fee vouchers online via the web portal and Android app.',
        targetScope: 'ALL',
        isPublished: true,
        createdById: adminUser.id,
      },
    });
  }

  console.log('Seed completed successfully!');
  console.log(`Admin login: ${adminEmail}`);
  console.log('Teacher login: ayesha.teacher@rangersschool.edu.pk');
  console.log('Parent login (2 children): imran.parent@rangersschool.edu.pk');
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
