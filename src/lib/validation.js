import { z } from 'zod';

export function validateBody(schema, body) {
  const result = schema.safeParse(body);
  if (!result.success) {
    const errors = result.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return { data: null, errors, message: errors[0]?.message || 'Validation failed' };
  }
  return { data: result.data, errors: null, message: null };
}

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, 'Reset token is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
});

export const academicYearSchema = z.object({
  name: z.string().trim().min(3, 'Academic year name is required').max(50),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().min(1, 'End date is required'),
  isActive: z.boolean().optional(),
  status: z.enum(['ACTIVE', 'ARCHIVED', 'UPCOMING']).optional(),
});

export const wingSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, 'Wing code is required')
    .max(30)
    .regex(/^[A-Za-z0-9_-]+$/, 'Code can only contain letters, numbers, underscores, and hyphens'),
  name: z.string().trim().min(2, 'Wing name is required').max(120),
  description: z.string().max(255).optional().nullable(),
  vpId: z.coerce.number().int().positive().optional().or(z.literal('')).nullable(),
  campusId: z.coerce.number().int().positive().optional().or(z.literal('')).nullable(),
  status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
  classIds: z.array(z.coerce.number().int().positive()).optional().default([]),
});

export const classSchema = z.object({
  name: z.string().trim().min(1, 'Class name is required').max(80),
  code: z.string().trim().min(1, 'Class code is required').max(30),
  description: z.string().max(255).optional().nullable(),
  maxCapacity: z.coerce.number().int().min(1).max(1000).default(120),
  displayOrder: z.coerce.number().int().min(0).default(0),
  academicYearId: z.coerce.number().int().positive(),
  wingId: z.coerce.number().int().positive().optional().or(z.literal('')).nullable(),
  sectionHeadId: z.coerce.number().int().positive().optional().or(z.literal('')).nullable(),
  classInchargeId: z.coerce.number().int().positive().optional().or(z.literal('')).nullable(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});

export const sectionSchema = z.object({
  name: z.string().trim().min(1, 'Section name is required').max(50),
  classId: z.coerce.number().int().positive(),
  academicYearId: z.coerce.number().int().positive().optional(),
  capacity: z.coerce.number().int().min(1).max(200).default(35),
  classTeacherId: z.coerce.number().int().positive().optional().nullable(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});

export const studentCategorySchema = z
  .object({
    name: z.string().trim().min(2, 'Category name is required').max(100),
    description: z.string().max(255).optional().nullable(),
    discountType: z.enum(['PERCENTAGE', 'FIXED']),
    discountValue: z.coerce.number().min(0, 'Discount cannot be negative'),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  })
  .refine(
    (d) => (d.discountType === 'PERCENTAGE' ? d.discountValue <= 100 : true),
    { message: 'Percentage discount cannot exceed 100%', path: ['discountValue'] }
  );

export const staffCategorySchema = z.object({
  name: z.string().trim().min(2, 'Staff category name is required').max(100),
  code: z
    .string()
    .trim()
    .min(2, 'Category code is required')
    .max(30)
    .regex(/^[A-Za-z0-9_-]+$/, 'Code can only contain letters, numbers, underscores, and hyphens'),
  description: z.string().max(255).optional().nullable(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});

export const teacherSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(150),
  email: z.string().trim().email('Valid email is required'),
  mobile: z.string().trim().min(7, 'Mobile number is required').max(30),
  staffCategoryId: z.coerce.number().int().positive().optional().or(z.literal('')).nullable(),
  cnic: z.string().trim().max(30).optional().nullable(),
  address: z.string().max(500).optional().nullable(),
  qualification: z.string().max(200).optional().nullable(),
  joiningDate: z.string().optional(),
  password: z.string().min(8).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});

export const studentSchema = z.object({
  admissionNumber: z.string().trim().min(2, 'Admission number is required').max(40),
  studentType: z.enum(['SCHOOL', 'INTERMEDIATE']).default('SCHOOL'),
  fullName: z.string().trim().min(2, 'Student full name is required').max(150),
  fatherName: z.string().trim().min(2, 'Father name is required').max(150),
  dateOfBirth: z.string().min(1, 'Date of birth is required'),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']),
  placeOfBirth: z.string().max(120).optional().nullable(),
  religion: z.string().max(50).optional().nullable(),
  hobbies: z.string().max(500).optional().nullable(),
  siblingsAtSchool: z
    .array(z.object({ name: z.string().optional(), className: z.string().optional() }))
    .optional()
    .nullable(),
  bFormNumber: z.string().trim().max(40).optional().nullable(),
  bloodGroup: z.string().max(10).optional().nullable(),
  photoUrl: z.string().max(500).optional().nullable(),
  address: z.string().max(500).optional().nullable(),
  permanentAddress: z.string().max(500).optional().nullable(),

  // Father's Information
  fatherMobile: z.string().max(30).optional().nullable(),
  fatherQualification: z.string().max(120).optional().nullable(),
  fatherCnic: z.string().max(30).optional().nullable(),
  fatherOccupation: z.string().max(120).optional().nullable(),

  // Mother's Information
  motherName: z.string().max(150).optional().nullable(),
  motherMobile: z.string().max(30).optional().nullable(),
  motherQualification: z.string().max(120).optional().nullable(),
  motherCnic: z.string().max(30).optional().nullable(),
  motherOccupation: z.string().max(120).optional().nullable(),

  // Intermediate / College Section
  collegeProgram: z.enum(['PRE_MEDICAL', 'PRE_ENGINEERING', 'ICS']).optional().nullable(),
  matricBoard: z.string().max(120).optional().nullable(),
  matricRollNo: z.string().max(50).optional().nullable(),
  matricPassingYear: z.string().max(20).optional().nullable(),
  matricMarksObtained: z.string().max(40).optional().nullable(),

  // Undertaking & Office Use
  undertakingAccepted: z.boolean().optional(),
  undertakingDate: z.string().optional().nullable(),
  admissionFeeReceiptNo: z.string().max(80).optional().nullable(),
  officeSuperintendent: z.string().max(120).optional().nullable(),
  principalApproval: z.string().max(120).optional().nullable(),
  documentChecklist: z.record(z.boolean()).optional().nullable(),

  documents: z
    .array(
      z.object({
        title: z.string().min(1),
        documentType: z.string().min(1),
        fileUrl: z.string().min(1),
        fileName: z.string().min(1),
        fileSize: z.number().optional().nullable(),
        mimeType: z.string().optional().nullable(),
      })
    )
    .optional(),
  admissionDate: z.string().optional(),
  academicYearId: z.coerce.number().int().positive(),
  classId: z.coerce.number().int().positive(),
  sectionId: z.coerce.number().int().positive(),
  categoryId: z.coerce.number().int().positive(),
  previousSchool: z.string().max(200).optional().nullable(),
  admissionStatus: z.enum(['ACTIVE', 'INACTIVE', 'GRADUATED', 'WITHDRAWN', 'SUSPENDED']).optional(),
  emergencyContactName: z.string().max(150).optional().nullable(),
  emergencyContactPhone: z.string().max(30).optional().nullable(),
  emergencyContactRel: z.string().max(60).optional().nullable(),
  overrideCapacity: z.boolean().optional(),
  // Optional parent linking / creation
  parentId: z.coerce.number().int().positive().optional().nullable(),
  parentRelationship: z.string().max(50).optional(),
  newParent: z
    .object({
      fullName: z.string().trim().min(2),
      email: z.string().trim().email(),
      primaryMobile: z.string().trim().min(7),
      secondaryMobile: z.string().optional().nullable(),
      cnic: z.string().optional().nullable(),
      occupation: z.string().optional().nullable(),
      address: z.string().optional().nullable(),
      password: z.string().min(8).optional(),
    })
    .optional()
    .nullable(),
});

export const attendanceSubmitSchema = z.object({
  classId: z.coerce.number().int().positive(),
  sectionId: z.coerce.number().int().positive(),
  date: z.string().min(1, 'Date is required'),
  records: z
    .array(
      z.object({
        studentId: z.coerce.number().int().positive(),
        status: z.enum(['PRESENT', 'ABSENT', 'LEAVE', 'LATE']),
        remarks: z.string().max(255).optional().nullable(),
      })
    )
    .min(1, 'At least one attendance record is required'),
});

export const diarySchema = z.object({
  classId: z.coerce.number().int().positive(),
  sectionId: z.coerce.number().int().positive(),
  subjectId: z.coerce.number().int().positive(),
  date: z.string().min(1, 'Date is required'),
  classwork: z.string().optional().nullable(),
  homework: z.string().optional().nullable(),
  testSchedule: z.string().optional().nullable(),
  instructions: z.string().optional().nullable(),
  status: z.enum(['DRAFT', 'PUBLISHED']).default('PUBLISHED'),
});

export const complaintSchema = z.object({
  studentId: z.coerce.number().int().positive(),
  classId: z.coerce.number().int().positive(),
  subjectId: z.coerce.number().int().positive().optional().nullable(),
  categoryId: z.coerce.number().int().positive(),
  description: z.string().trim().min(5, 'Complaint description is required'),
  date: z.string().min(1, 'Date is required'),
  isPublished: z.boolean().default(true),
  status: z.enum(['OPEN', 'ACKNOWLEDGED', 'RESOLVED']).optional(),
});

export const examSchema = z.object({
  name: z.string().trim().min(2, 'Exam name is required').max(150),
  examType: z.enum(['MONTHLY', 'MID_TERM', 'FINAL', 'QUIZ', 'OTHER']),
  academicYearId: z.coerce.number().int().positive(),
  classId: z.coerce.number().int().positive(),
  sectionId: z.coerce.number().int().positive().optional().nullable(),
  startDate: z.string().min(1),
  endDate: z.string().optional().nullable(),
  subjects: z
    .array(
      z.object({
        subjectId: z.coerce.number().int().positive(),
        examDate: z.string().min(1),
        totalMarks: z.coerce.number().positive(),
        passingMarks: z.coerce.number().min(0),
      })
    )
    .optional(),
});

export const feeHeadSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(40),
  description: z.string().max(255).optional().nullable(),
  defaultAmount: z.coerce.number().min(0),
  feeType: z.enum(['TUITION', 'ADMISSION', 'ANNUAL', 'EXAM', 'LAB', 'LIBRARY', 'TRANSPORT', 'OTHER']),
  frequency: z.enum(['RECURRING', 'ONE_TIME']).default('RECURRING'),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});

export const feeStructureSchema = z.object({
  name: z.string().trim().min(2).max(150),
  academicYearId: z.coerce.number().int().positive(),
  classId: z.coerce.number().int().positive(),
  sectionId: z.coerce.number().int().positive().optional().nullable(),
  categoryId: z.coerce.number().int().positive().optional().nullable(),
  effectiveDate: z.string().optional(),
  items: z
    .array(
      z.object({
        feeHeadId: z.coerce.number().int().positive(),
        amount: z.coerce.number().min(0),
      })
    )
    .min(1, 'At least one fee head item is required'),
});

export const manualPaymentSchema = z.object({
  voucherId: z.coerce.number().int().positive(),
  amount: z.coerce.number().positive('Payment amount must be greater than 0'),
  paymentMethod: z.enum(['CASH', 'BANK_TRANSFER', 'ONLINE', 'JAZZCASH', 'EASYPAISA', 'CARD']),
  transactionRef: z.string().max(100).optional().nullable(),
  paymentDate: z.string().optional(),
  remarks: z.string().max(255).optional().nullable(),
});

export const circularSchema = z.object({
  title: z.string().trim().min(3).max(200),
  category: z.enum(['GENERAL', 'HOLIDAY', 'EXAM', 'EVENT', 'IMPORTANT']).default('GENERAL'),
  content: z.string().trim().min(5),
  targetScope: z.enum(['ALL', 'CLASSES']).default('ALL'),
  classIds: z.array(z.coerce.number().int().positive()).optional(),
  isPublished: z.boolean().default(true),
});
