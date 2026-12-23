'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Stepper,
  Step,
  StepLabel,
  Grid2 as Grid,
  TextField,
  MenuItem,
  Button,
  Stack,
  Avatar,
  Divider,
  Chip,
  Alert,
  Snackbar,
  ToggleButtonGroup,
  ToggleButton,
  InputAdornment,
  Switch,
  FormControlLabel,
  Checkbox,
  Autocomplete,
  IconButton,
  LinearProgress,
  Paper,
} from '@mui/material';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined';
import AccountBalanceOutlinedIcon from '@mui/icons-material/AccountBalanceOutlined';
import CloudUploadOutlinedIcon from '@mui/icons-material/CloudUploadOutlined';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import PhoneOutlinedIcon from '@mui/icons-material/PhoneOutlined';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';
import WorkOutlineIcon from '@mui/icons-material/WorkOutline';
import ContactEmergencyOutlinedIcon from '@mui/icons-material/ContactEmergencyOutlined';
import MaleIcon from '@mui/icons-material/Male';
import FemaleIcon from '@mui/icons-material/Female';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';
import GavelOutlinedIcon from '@mui/icons-material/GavelOutlined';
import VerifiedOutlinedIcon from '@mui/icons-material/VerifiedOutlined';
import ApartmentOutlinedIcon from '@mui/icons-material/ApartmentOutlined';
import FamilyRestroomOutlinedIcon from '@mui/icons-material/FamilyRestroomOutlined';
import DiscountOutlinedIcon from '@mui/icons-material/DiscountOutlined';
import CircularProgress from '@mui/material/CircularProgress';
import dayjs from 'dayjs';
import PageHeader from '@/components/common/PageHeader';
import { LoadingState } from '@/components/common/StateViews';
import { useCampus } from '@/hooks/useCampus';

const STEPS = [
  'Candidate & Siblings',
  'Father & Mother Info',
  'Academic & College',
  'Documents Checklist',
  'Undertaking & Office Use',
];

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const RELIGIONS = ['Islam', 'Christianity', 'Hinduism', 'Sikhism', 'Other'];
const RELATIONSHIPS = ['FATHER', 'MOTHER', 'GUARDIAN', 'BROTHER', 'SISTER', 'UNCLE', 'OTHER'];

const SCHOOL_DOC_CHECKLIST = [
  { key: 'application_form', label: 'Application Form', copies: '1 Copy', type: 'OTHER' },
  { key: 'school_leaving_cert', label: 'School Leaving Certificate (Previous School)', copies: '1 Copy', type: 'PREVIOUS_RESULT' },
  { key: 'birth_cert_bform', label: 'Computerized Birth Certificate / Form "B"', copies: '1 Copy', type: 'B_FORM' },
  {
    key: 'defence_dept_cert',
    label: 'Certificate from Department (Serving) / Discharge Certificate (Retired) Defence / Personnel',
    copies: '1 Copy',
    type: 'OTHER',
  },
  { key: 'parent_nic', label: 'Photocopy of Parent CNIC', copies: '1 Copy', type: 'CNIC' },
];

const COLLEGE_DOC_CHECKLIST = [
  { key: 'board_noc', label: 'NOC from Other Board (1x Original + Photocopy)', copies: '1 + 1', type: 'OTHER' },
  { key: 'result_character_cert', label: 'Photocopy of Result Card / Character Certificate (Duly Attested)', copies: '2 Copies', type: 'PREVIOUS_RESULT' },
];

export default function NewStudentAdmissionPage() {
  const router = useRouter();
  const { campuses, activeCampusId, isHeadOffice } = useCampus();
  const [activeStep, setActiveStep] = useState(0);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingDocKey, setUploadingDocKey] = useState('');
  const [loadingAdmNo, setLoadingAdmNo] = useState(false);
  const [fetchingSiblings, setFetchingSiblings] = useState(false);
  const [siblingLookup, setSiblingLookup] = useState(null);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  const [classes, setClasses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [years, setYears] = useState([]);
  const [parents, setParents] = useState([]);

  const [form, setForm] = useState({
    // Student Wing & Campus
    studentType: 'SCHOOL', // SCHOOL | INTERMEDIATE
    campusId: '',

    // Step 1: Candidate & Siblings (Items 1-9)
    admissionNumber: '',
    fullName: '',
    dateOfBirth: '2015-05-15',
    gender: 'MALE',
    placeOfBirth: 'Mandi Bahauddin',
    religion: 'Islam',
    bFormNumber: '',
    bloodGroup: '',
    hobbies: '',
    photoUrl: '',
    siblingsAtSchool: [
      { name: '', className: '' },
      { name: '', className: '' },
      { name: '', className: '' },
      { name: '', className: '' },
    ],

    // Step 2: Father's Info (Items 10-15) & Mother's Info (Items 16-19)
    fatherName: '',
    fatherMobile: '',
    fatherQualification: '',
    fatherCnic: '',
    fatherOccupation: '',
    address: '', // Present Address
    permanentAddress: '',

    motherName: '',
    motherMobile: '',
    motherQualification: '',
    motherCnic: '',
    motherOccupation: '',

    // Parent Portal Account Linking
    parentMode: 'NEW', // NEW | EXISTING
    parentId: '',
    parentRelationship: 'FATHER',
    guardianEmail: '',
    guardianPassword: '',

    // Emergency Contact
    emergencyContactName: '',
    emergencyContactPhone: '',
    emergencyContactRel: 'Father',

    // Step 3: Academic Placement & College Section (Items 20-25)
    admissionDate: dayjs().format('YYYY-MM-DD'),
    academicYearId: '',
    classId: '',
    sectionId: '',
    categoryId: '',
    previousSchool: '',
    admissionStatus: 'ACTIVE',
    overrideCapacity: false,

    collegeProgram: 'PRE_MEDICAL', // PRE_MEDICAL | PRE_ENGINEERING | ICS
    matricBoard: '',
    matricRollNo: '',
    matricPassingYear: dayjs().format('YYYY'),
    matricMarksObtained: '',

    // Step 4: Documents Checklist & Uploads
    documentChecklist: {
      application_form: true,
      school_leaving_cert: false,
      birth_cert_bform: false,
      defence_dept_cert: false,
      parent_nic: false,
      board_noc: false,
      result_character_cert: false,
    },
    documents: [],

    // Step 5: Parent Undertaking & Office Use Only
    undertakingAccepted: true,
    undertakingDate: dayjs().format('YYYY-MM-DD'),
    admissionFeeReceiptNo: '',
    officeSuperintendent: '',
    principalApproval: '',
  });

  const loadMeta = useCallback(async () => {
    setLoadingMeta(true);
    try {
      const [cRes, catRes, yRes, pRes] = await Promise.all([
        fetch('/api/classes', { credentials: 'include' }),
        fetch('/api/categories', { credentials: 'include' }),
        fetch('/api/academic-years', { credentials: 'include' }),
        fetch('/api/parents', { credentials: 'include' }),
      ]);
      const [cJson, catJson, yJson, pJson] = await Promise.all([cRes.json(), catRes.json(), yRes.json(), pRes.json()]);
      setClasses(cJson.data || []);
      const catList = catJson.data || [];
      setCategories(catList);
      const yList = yJson.data || [];
      setYears(yList);
      setParents(pJson.data || []);

      const activeYear = yList.find((y) => y.isActive) || yList[0];
      const regularCat = catList.find((c) => c.name.toLowerCase().includes('regular')) || catList[0];
      setForm((prev) => ({
        ...prev,
        academicYearId: prev.academicYearId || (activeYear ? String(activeYear.id) : ''),
        categoryId: prev.categoryId || (regularCat ? String(regularCat.id) : ''),
      }));
    } finally {
      setLoadingMeta(false);
    }
  }, []);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  const fetchCampusAdmissionNo = useCallback(async (targetCampusId) => {
    setLoadingAdmNo(true);
    try {
      const qs = targetCampusId ? `?campusId=${encodeURIComponent(targetCampusId)}` : '';
      const res = await fetch(`/api/students/next-admission-no${qs}`, { credentials: 'include' });
      const json = await res.json();
      if (res.ok && json.data?.admissionNumber) {
        setForm((prev) => ({
          ...prev,
          campusId: prev.campusId || (json.data.campusId ? String(json.data.campusId) : ''),
          admissionNumber: json.data.admissionNumber,
        }));
      }
    } finally {
      setLoadingAdmNo(false);
    }
  }, []);

  // Initialize campusId from active campus context or first available campus, and fetch campus-wise admission number
  useEffect(() => {
    const defaultCampusId =
      activeCampusId && activeCampusId !== 'ALL'
        ? String(activeCampusId)
        : campuses[0]?.id
          ? String(campuses[0].id)
          : '';
    if (defaultCampusId && !form.campusId) {
      setForm((prev) => ({ ...prev, campusId: defaultCampusId }));
      fetchCampusAdmissionNo(defaultCampusId);
    } else if (!defaultCampusId && !form.admissionNumber) {
      fetchCampusAdmissionNo('');
    }
  }, [activeCampusId, campuses, form.campusId, form.admissionNumber, fetchCampusAdmissionNo]);

  // Auto-fetch siblings & matched parent whenever Father CNIC or Mother CNIC is entered
  useEffect(() => {
    const cnicToQuery = (form.fatherCnic || form.motherCnic || '').trim();
    const digits = cnicToQuery.replace(/\D/g, '');
    if (digits.length < 5) {
      setSiblingLookup(null);
      return;
    }

    const timer = setTimeout(async () => {
      setFetchingSiblings(true);
      try {
        const res = await fetch(`/api/students/siblings?cnic=${encodeURIComponent(cnicToQuery)}`, {
          credentials: 'include',
        });
        const json = await res.json();
        if (res.ok && json.data) {
          setSiblingLookup(json.data);
          const fetchedSiblings = json.data.siblings || [];
          const matchedParent = json.data.matchedParent;

          setForm((prev) => {
            const nextSibs = [0, 1, 2, 3].map((idx) =>
              fetchedSiblings[idx]
                ? { name: fetchedSiblings[idx].fullName, className: fetchedSiblings[idx].className }
                : { name: '', className: '' }
            );
            const nextState = {
              ...prev,
              siblingsAtSchool: fetchedSiblings.length > 0 ? nextSibs : prev.siblingsAtSchool,
            };
            if (matchedParent) {
              nextState.parentMode = 'EXISTING';
              nextState.parentId = String(matchedParent.id);
              if (!prev.fatherName && matchedParent.fullName) nextState.fatherName = matchedParent.fullName;
              if (!prev.fatherMobile && matchedParent.primaryMobile) nextState.fatherMobile = matchedParent.primaryMobile;
              if (!prev.fatherOccupation && matchedParent.occupation) nextState.fatherOccupation = matchedParent.occupation;
              if (!prev.address && matchedParent.address) nextState.address = matchedParent.address;
            }
            return nextState;
          });
        }
      } finally {
        setFetchingSiblings(false);
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [form.fatherCnic, form.motherCnic]);

  const handleCampusChange = (newCampusId) => {
    setForm((prev) => ({ ...prev, campusId: newCampusId, classId: '', sectionId: '' }));
    fetchCampusAdmissionNo(newCampusId);
  };

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const isIntermediate = form.studentType === 'INTERMEDIATE';

  // Filter classes intelligently by wing (School vs Intermediate) while keeping all available if needed
  const filteredClasses = classes.filter((c) => {
    const isCollegeClass = c.code?.startsWith('INT') || c.name?.toLowerCase().includes('year') || c.name?.toLowerCase().includes('inter');
    return isIntermediate ? isCollegeClass : !isCollegeClass;
  });
  const classOptions = filteredClasses.length > 0 ? filteredClasses : classes;

  const selectedClass = classes.find((c) => String(c.id) === String(form.classId));
  const selectedSection = (selectedClass?.sections || []).find((s) => String(s.id) === String(form.sectionId));
  const selectedCategory = categories.find((c) => String(c.id) === String(form.categoryId));
  const selectedYear = years.find((y) => String(y.id) === String(form.academicYearId));
  const selectedExistingParent = parents.find((p) => String(p.id) === String(form.parentId));
  const studentAge = form.dateOfBirth ? dayjs().diff(dayjs(form.dateOfBirth), 'year') : null;

  const updateSibling = (index, field, val) => {
    setForm((prev) => {
      const next = [...prev.siblingsAtSchool];
      next[index] = { ...next[index], [field]: val };
      return { ...prev, siblingsAtSchool: next };
    });
  };

  const toggleChecklist = (key) => {
    setForm((prev) => ({
      ...prev,
      documentChecklist: { ...prev.documentChecklist, [key]: !prev.documentChecklist[key] },
    }));
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('module', 'STUDENT_PHOTO');
      const res = await fetch('/api/uploads', { method: 'POST', credentials: 'include', body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Photo upload failed');
      setField('photoUrl', json.data.fileUrl);
      setToast({ open: true, message: 'Candidate photograph uploaded', severity: 'success' });
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleChecklistFileUpload = async (docItem, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingDocKey(docItem.key);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('module', 'STUDENT_DOCUMENT');
      const res = await fetch('/api/uploads', { method: 'POST', credentials: 'include', body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Document upload failed');

      setForm((prev) => ({
        ...prev,
        documentChecklist: { ...prev.documentChecklist, [docItem.key]: true },
        documents: [
          ...prev.documents,
          {
            title: docItem.label,
            documentType: docItem.type,
            fileUrl: json.data.fileUrl,
            fileName: json.data.originalName || file.name,
            fileSize: json.data.fileSize,
            mimeType: json.data.mimeType,
          },
        ],
      }));
      setToast({ open: true, message: `Attached: ${docItem.label}`, severity: 'success' });
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setUploadingDocKey('');
      e.target.value = '';
    }
  };

  const validateStep = (step) => {
    if (step === 0) {
      if (!form.admissionNumber.trim() || !form.fullName.trim() || !form.dateOfBirth) {
        setToast({ open: true, message: 'Admission Number, Candidate Name, and Date of Birth are required.', severity: 'warning' });
        return false;
      }
    } else if (step === 1) {
      if (!form.fatherName.trim()) {
        setToast({ open: true, message: "Father's Name is required.", severity: 'warning' });
        return false;
      }
      if (form.parentMode === 'NEW' && (!form.guardianEmail.trim() || !form.fatherMobile.trim())) {
        setToast({ open: true, message: "Father's Mobile Number and Parent Portal Email are required.", severity: 'warning' });
        return false;
      }
    } else if (step === 2) {
      if (!form.academicYearId || !form.classId || !form.sectionId || !form.categoryId) {
        setToast({ open: true, message: 'Please select Academic Year, Class, Section, and Student Category.', severity: 'warning' });
        return false;
      }
      if (isIntermediate && (!form.collegeProgram || !form.matricBoard.trim() || !form.matricRollNo.trim())) {
        setToast({ open: true, message: 'For Intermediate students, Subject Group, Board, and Roll No. are required.', severity: 'warning' });
        return false;
      }
    } else if (step === 4) {
      if (!form.undertakingAccepted) {
        setToast({ open: true, message: 'Parent/Guardian undertaking must be accepted before submitting.', severity: 'warning' });
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateStep(activeStep)) return;
    if (activeStep === 1 && !form.emergencyContactName) {
      setForm((prev) => ({
        ...prev,
        emergencyContactName: prev.fatherName,
        emergencyContactPhone: prev.emergencyContactPhone || prev.fatherMobile,
      }));
    }
    setActiveStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const handleSubmit = async () => {
    if (!validateStep(0) || !validateStep(1) || !validateStep(2) || !validateStep(4)) return;
    setSaving(true);
    try {
      const cleanedSiblings = form.siblingsAtSchool.filter((s) => s.name.trim() || s.className.trim());

      const payload = {
        campusId: form.campusId ? Number(form.campusId) : null,
        admissionNumber: form.admissionNumber.trim(),
        studentType: form.studentType,
        fullName: form.fullName.trim(),
        fatherName: form.fatherName.trim(),
        dateOfBirth: form.dateOfBirth,
        gender: form.gender,
        placeOfBirth: form.placeOfBirth.trim() || null,
        religion: form.religion || 'Islam',
        hobbies: form.hobbies.trim() || null,
        siblingsAtSchool: cleanedSiblings,
        bFormNumber: form.bFormNumber.trim() || null,
        bloodGroup: form.bloodGroup || null,
        photoUrl: form.photoUrl || null,
        address: form.address.trim() || null,
        permanentAddress: form.permanentAddress.trim() || null,

        fatherMobile: form.fatherMobile.trim() || null,
        fatherQualification: form.fatherQualification.trim() || null,
        fatherCnic: form.fatherCnic.trim() || null,
        fatherOccupation: form.fatherOccupation.trim() || null,

        motherName: form.motherName.trim() || null,
        motherMobile: form.motherMobile.trim() || null,
        motherQualification: form.motherQualification.trim() || null,
        motherCnic: form.motherCnic.trim() || null,
        motherOccupation: form.motherOccupation.trim() || null,

        collegeProgram: isIntermediate ? form.collegeProgram : null,
        matricBoard: isIntermediate ? form.matricBoard.trim() || null : null,
        matricRollNo: isIntermediate ? form.matricRollNo.trim() || null : null,
        matricPassingYear: isIntermediate ? form.matricPassingYear.trim() || null : null,
        matricMarksObtained: isIntermediate ? form.matricMarksObtained.trim() || null : null,

        admissionDate: form.admissionDate,
        academicYearId: Number(form.academicYearId),
        classId: Number(form.classId),
        sectionId: Number(form.sectionId),
        categoryId: Number(form.categoryId),
        previousSchool: form.previousSchool.trim() || null,
        admissionStatus: form.admissionStatus,
        overrideCapacity: form.overrideCapacity,

        undertakingAccepted: form.undertakingAccepted,
        undertakingDate: form.undertakingDate || null,
        admissionFeeReceiptNo: form.admissionFeeReceiptNo.trim() || null,
        officeSuperintendent: form.officeSuperintendent.trim() || null,
        principalApproval: form.principalApproval.trim() || null,
        documentChecklist: form.documentChecklist,

        emergencyContactName: form.emergencyContactName.trim() || null,
        emergencyContactPhone: form.emergencyContactPhone.trim() || null,
        emergencyContactRel: form.emergencyContactRel || null,

        parentRelationship: form.parentRelationship,
        parentId: form.parentMode === 'EXISTING' && form.parentId ? Number(form.parentId) : null,
        ...(form.parentMode === 'NEW'
          ? {
              newParent: {
                fullName: form.fatherName.trim(),
                email: form.guardianEmail.trim(),
                primaryMobile: form.fatherMobile.trim(),
                secondaryMobile: form.motherMobile.trim() || null,
                cnic: form.fatherCnic.trim() || null,
                occupation: form.fatherOccupation.trim() || null,
                address: form.address.trim() || null,
                password: form.guardianPassword || 'Parent@12345',
              },
            }
          : {}),
        documents: form.documents,
      };

      const res = await fetch('/api/students', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Student registration failed');

      setToast({ open: true, message: 'Student admitted successfully! Opening profile...', severity: 'success' });
      setTimeout(() => router.push(`/admin/students/${json.data.id}`), 800);
    } catch (err) {
      setToast({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (loadingMeta) return <LoadingState rows={6} />;

  const completionPct = Math.round(((activeStep + 1) / STEPS.length) * 100);
  const activeChecklist = isIntermediate ? [...SCHOOL_DOC_CHECKLIST, ...COLLEGE_DOC_CHECKLIST] : SCHOOL_DOC_CHECKLIST;
  const checkedDocsCount = activeChecklist.filter((d) => form.documentChecklist[d.key]).length;

  return (
    <Box>
      <PageHeader
        title="Rangers Public School & College — Admission Form"
        subtitle="Official admission dossier supporting both School Wing (PlayGroup–10th) and Intermediate College Wing (Pre-Medical, Pre-Engineering, I.C.S)"
        breadcrumbs={[
          { label: 'Admin', href: '/admin/dashboard' },
          { label: 'Students', href: '/admin/students' },
          { label: 'New Admission' },
        ]}
        action={
          <Button component={Link} href="/admin/students" variant="outlined" startIcon={<ArrowBackIcon />}>
            Back to Directory
          </Button>
        }
      />

      {/* Wing Selector Banner */}
      <Card sx={{ mb: 2.5, border: '1.5px solid', borderColor: isIntermediate ? 'secondary.main' : 'primary.main' }}>
        <CardContent sx={{ py: 2, px: 3 }}>
          <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', md: 'center' }} spacing={2}>
            <Box>
              <Typography variant="subtitle1" fontWeight={800} color="primary.main">
                Select Student Wing / Admission Type
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Switches between School Section (PlayGroup to 10th) and College / Intermediate Section (1st Year & 2nd Year with Group & Board details).
              </Typography>
            </Box>
            <ToggleButtonGroup
              exclusive
              value={form.studentType}
              onChange={(_, val) => {
                if (val) {
                  setForm((prev) => ({ ...prev, studentType: val, classId: '', sectionId: '' }));
                }
              }}
              sx={{ flexShrink: 0 }}
            >
              <ToggleButton
                value="SCHOOL"
                sx={{
                  px: 2.5,
                  fontWeight: 700,
                  '&.Mui-selected': { bgcolor: 'primary.main', color: '#fff', '&:hover': { bgcolor: 'primary.dark' } },
                }}
              >
                <SchoolOutlinedIcon fontSize="small" sx={{ mr: 1 }} />
                School Student (PG – 10th)
              </ToggleButton>
              <ToggleButton
                value="INTERMEDIATE"
                sx={{
                  px: 2.5,
                  fontWeight: 700,
                  '&.Mui-selected': { bgcolor: 'secondary.main', color: '#fff', '&:hover': { bgcolor: 'secondary.dark' } },
                }}
              >
                <AccountBalanceOutlinedIcon fontSize="small" sx={{ mr: 1 }} />
                Intermediate / College Student
              </ToggleButton>
            </ToggleButtonGroup>
          </Stack>
        </CardContent>
      </Card>

      {/* Stepper */}
      <Card sx={{ mb: 3 }}>
        <CardContent sx={{ py: 2.25, px: { xs: 1.5, sm: 3 } }}>
          <Stepper activeStep={activeStep} alternativeLabel>
            {STEPS.map((label, idx) => (
              <Step key={label} completed={activeStep > idx}>
                <StepLabel onClick={() => idx <= activeStep && setActiveStep(idx)} sx={{ cursor: idx <= activeStep ? 'pointer' : 'default' }}>
                  {label}
                </StepLabel>
              </Step>
            ))}
          </Stepper>
        </CardContent>
      </Card>

      <Grid container spacing={3} alignItems="flex-start">
        {/* Main Wizard Card */}
        <Grid size={{ xs: 12, lg: 8 }}>
          <Card>
            <CardContent sx={{ p: { xs: 2.5, sm: 3.5 } }}>
              {/* STEP 0: CANDIDATE & SIBLINGS (Items 1-9) */}
              {activeStep === 0 && (
                <Stack spacing={3}>
                  <Box>
                    <Typography variant="h6" color="primary.main">
                      1. Candidate Information & Siblings at RPS&amp;C (Items 1–9)
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Complete candidate bio, passport photograph, place of birth, religion, hobbies, and siblings currently studying at Rangers Public School &amp; College.
                    </Typography>
                  </Box>

                  {/* Photo Upload Strip */}
                  <Paper variant="outlined" sx={{ p: 2.25, bgcolor: '#F8FAFC', display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: 'center', gap: 2.5 }}>
                    <Avatar
                      src={form.photoUrl || undefined}
                      sx={{ width: 84, height: 84, bgcolor: isIntermediate ? 'secondary.main' : 'primary.main', fontSize: '1.85rem', fontWeight: 700, border: '3px solid #fff', boxShadow: 2 }}
                    >
                      {form.fullName ? form.fullName.charAt(0).toUpperCase() : <PersonOutlineIcon fontSize="large" />}
                    </Avatar>
                    <Box sx={{ flex: 1, textAlign: { xs: 'center', sm: 'left' } }}>
                      <Typography variant="subtitle2">Candidate Photograph (PIC)</Typography>
                      <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.25 }}>
                        Recent passport-size photo (JPG / PNG / WEBP). Printed on student profile, ID card &amp; report cards.
                      </Typography>
                      <Stack direction="row" spacing={1} justifyContent={{ xs: 'center', sm: 'flex-start' }}>
                        <Button component="label" variant="outlined" size="small" startIcon={<CloudUploadOutlinedIcon />} disabled={uploadingPhoto}>
                          {uploadingPhoto ? 'Uploading...' : form.photoUrl ? 'Change Photo' : 'Upload Photo'}
                          <input type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={handlePhotoUpload} />
                        </Button>
                        {form.photoUrl && (
                          <Button size="small" color="error" onClick={() => setField('photoUrl', '')}>Remove</Button>
                        )}
                      </Stack>
                    </Box>
                  </Paper>

                  <Grid container spacing={2}>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <TextField
                        select
                        size="small"
                        label="Campus (Admission No. Prefix)"
                        value={form.campusId}
                        onChange={(e) => handleCampusChange(e.target.value)}
                        disabled={!isHeadOffice && campuses.length <= 1}
                        required
                        fullWidth
                        slotProps={{
                          input: {
                            startAdornment: (
                              <InputAdornment position="start">
                                <ApartmentOutlinedIcon fontSize="small" color="action" />
                              </InputAdornment>
                            ),
                          },
                        }}
                      >
                        {campuses.map((c) => (
                          <MenuItem key={c.id} value={String(c.id)}>
                            {c.code} — {c.name}
                          </MenuItem>
                        ))}
                      </TextField>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <TextField
                        size="small"
                        label="Admission Number (Campus-Wise)"
                        value={form.admissionNumber}
                        onChange={(e) => setField('admissionNumber', e.target.value)}
                        required
                        fullWidth
                        slotProps={{
                          input: {
                            startAdornment: (
                              <InputAdornment position="start">
                                <BadgeOutlinedIcon fontSize="small" color="action" />
                              </InputAdornment>
                            ),
                            endAdornment: (
                              <InputAdornment position="end">
                                <IconButton
                                  size="small"
                                  title="Generate Next Campus Admission Number"
                                  disabled={loadingAdmNo}
                                  onClick={() => fetchCampusAdmissionNo(form.campusId)}
                                >
                                  {loadingAdmNo ? <CircularProgress size={16} /> : <AutoFixHighIcon fontSize="small" />}
                                </IconButton>
                              </InputAdornment>
                            ),
                          },
                        }}
                      />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <TextField
                        size="small"
                        label="1. Name of Candidate"
                        placeholder="Full name as per B-Form / Matric Certificate"
                        value={form.fullName}
                        onChange={(e) => setField('fullName', e.target.value)}
                        required
                        fullWidth
                      />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <TextField
                        size="small"
                        label="3. Date of Birth"
                        type="date"
                        value={form.dateOfBirth}
                        onChange={(e) => setField('dateOfBirth', e.target.value)}
                        InputLabelProps={{ shrink: true }}
                        helperText={studentAge !== null && studentAge >= 0 ? `Age: ${studentAge} years` : ''}
                        required
                        fullWidth
                      />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <TextField
                        select
                        size="small"
                        label="5. Gender"
                        value={form.gender}
                        onChange={(e) => setField('gender', e.target.value)}
                        required
                        fullWidth
                      >
                        <MenuItem value="MALE">Male</MenuItem>
                        <MenuItem value="FEMALE">Female</MenuItem>
                        <MenuItem value="OTHER">Other</MenuItem>
                      </TextField>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <TextField
                        size="small"
                        label="6. Place of Birth (P.O. Birth)"
                        placeholder="e.g. Mandi Bahauddin"
                        value={form.placeOfBirth}
                        onChange={(e) => setField('placeOfBirth', e.target.value)}
                        fullWidth
                      />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <TextField size="small" select label="7. Religion" value={form.religion} onChange={(e) => setField('religion', e.target.value)} fullWidth>
                        {RELIGIONS.map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}
                      </TextField>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <TextField size="small" label="B-Form / CRC Number" placeholder="34402-1234567-1" value={form.bFormNumber} onChange={(e) => setField('bFormNumber', e.target.value)} fullWidth />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <TextField size="small" select label="Blood Group" value={form.bloodGroup} onChange={(e) => setField('bloodGroup', e.target.value)} fullWidth>
                        <MenuItem value="">Unknown</MenuItem>
                        {BLOOD_GROUPS.map((bg) => <MenuItem key={bg} value={bg}>{bg}</MenuItem>)}
                      </TextField>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <TextField
                        size="small"
                        label="8. Hobbies / Any Other Special Interest"
                        placeholder="e.g. Cricket, Calligraphy, Debate, Reading"
                        value={form.hobbies}
                        onChange={(e) => setField('hobbies', e.target.value)}
                        fullWidth
                      />
                    </Grid>
                  </Grid>

                  <Divider />

                  {/* Item 9: Parent CNIC Auto-Sibling Lookup & Siblings studying at RPS&C */}
                  <Box>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 1.5 }}>
                      <Typography variant="subtitle2" color="primary.main">
                        9. Parent CNIC Lookup &amp; Siblings Studying at RPS&amp;C
                      </Typography>
                      {fetchingSiblings && (
                        <Chip
                          size="small"
                          icon={<CircularProgress size={12} />}
                          label="Checking siblings..."
                          sx={{ borderRadius: 0 }}
                        />
                      )}
                    </Stack>

                    <Grid container spacing={2} sx={{ mb: 2 }}>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField
                          size="small"
                          label="Parent / Father CNIC (Auto-Fetch Siblings)"
                          placeholder="e.g. 42201-5551112-3"
                          value={form.fatherCnic}
                          onChange={(e) => setField('fatherCnic', e.target.value)}
                          fullWidth
                          helperText="Enter Parent CNIC to automatically fetch enrolled siblings and link parent account"
                          slotProps={{
                            input: {
                              startAdornment: (
                                <InputAdornment position="start">
                                  <FamilyRestroomOutlinedIcon fontSize="small" color="action" />
                                </InputAdornment>
                              ),
                            },
                          }}
                        />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <Paper
                          variant="outlined"
                          sx={{
                            p: 1.25,
                            height: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 1.25,
                            bgcolor: siblingLookup?.eligibleForSiblingConcession ? '#F0FDF4' : '#F8FAFC',
                            borderColor: siblingLookup?.eligibleForSiblingConcession ? 'success.main' : 'divider',
                          }}
                        >
                          <DiscountOutlinedIcon
                            color={siblingLookup?.eligibleForSiblingConcession ? 'success' : 'action'}
                            fontSize="small"
                          />
                          <Box>
                            <Typography variant="caption" fontWeight={700} display="block" color={siblingLookup?.eligibleForSiblingConcession ? 'success.dark' : 'text.primary'}>
                              {siblingLookup?.eligibleForSiblingConcession
                                ? `10% Tuition Concession Eligible (Child #${siblingLookup.nextChildRank})`
                                : 'Sibling Tuition Concession Policy'}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {siblingLookup?.eligibleForSiblingConcession
                                ? `${siblingLookup.siblingCount} active sibling(s) found — 10% tuition fee discount applies automatically.`
                                : '2nd and onward children automatically receive a 10% concession on monthly tuition fee.'}
                            </Typography>
                          </Box>
                        </Paper>
                      </Grid>
                    </Grid>

                    {siblingLookup?.matchedParent && (
                      <Alert severity="success" sx={{ mb: 2, borderRadius: 0 }}>
                        Existing Parent found: <strong>{siblingLookup.matchedParent.fullName}</strong> ({siblingLookup.matchedParent.primaryMobile}) — Parent Portal account auto-linked &amp; {siblingLookup.siblingCount} sibling(s) populated below.
                      </Alert>
                    )}

                    <Grid container spacing={2}>
                      {form.siblingsAtSchool.map((sib, idx) => (
                        <Grid size={{ xs: 12, sm: 6 }} key={idx}>
                          <Paper variant="outlined" sx={{ p: 1.5, bgcolor: '#FAFCFF' }}>
                            <Typography variant="caption" color="text.secondary" fontWeight={700} display="block" sx={{ mb: 1 }}>
                              Sibling ({['i', 'ii', 'iii', 'iv'][idx]})
                            </Typography>
                            <Grid container spacing={1.5}>
                              <Grid size={{ xs: 12, sm: 6 }}>
                                <TextField
                                  size="small"
                                  label="Sibling Name"
                                  value={sib.name}
                                  onChange={(e) => updateSibling(idx, 'name', e.target.value)}
                                  fullWidth
                                />
                              </Grid>
                              <Grid size={{ xs: 12, sm: 6 }}>
                                <TextField
                                  size="small"
                                  label="Class"
                                  value={sib.className}
                                  onChange={(e) => updateSibling(idx, 'className', e.target.value)}
                                  fullWidth
                                />
                              </Grid>
                            </Grid>
                          </Paper>
                        </Grid>
                      ))}
                    </Grid>
                  </Box>
                </Stack>
              )}

              {/* STEP 1: FATHER'S INFO (10-15) & MOTHER'S INFO (16-19) */}
              {activeStep === 1 && (
                <Stack spacing={3}>
                  {/* Father's Information */}
                  <Box>
                    <Chip label="FATHER'S INFORMATION (Items 10–15)" color="primary" size="small" sx={{ mb: 1.5 }} />
                    <Grid container spacing={2}>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField size="small" label="10. Father's Full Name" value={form.fatherName} onChange={(e) => setField('fatherName', e.target.value)} required fullWidth />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField
                          size="small"
                          label="11. Father's Mobile No."
                          placeholder="+92-300-1234567"
                          value={form.fatherMobile}
                          onChange={(e) => setField('fatherMobile', e.target.value)}
                          required={form.parentMode === 'NEW'}
                          fullWidth
                          slotProps={{ input: { startAdornment: <InputAdornment position="start"><PhoneOutlinedIcon fontSize="small" color="action" /></InputAdornment> } }}
                        />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField size="small" label="12. Father's CNIC No." placeholder="42201-5551112-3" value={form.fatherCnic} onChange={(e) => setField('fatherCnic', e.target.value)} fullWidth />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField size="small" label="11b. Father's Qualification" placeholder="e.g. B.Sc, M.A, Matric" value={form.fatherQualification} onChange={(e) => setField('fatherQualification', e.target.value)} fullWidth />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField
                          size="small"
                          label="13. Father's Occupation"
                          placeholder="e.g. Govt Servant, Business, Engineer"
                          value={form.fatherOccupation}
                          onChange={(e) => setField('fatherOccupation', e.target.value)}
                          fullWidth
                          slotProps={{ input: { startAdornment: <InputAdornment position="start"><WorkOutlineIcon fontSize="small" color="action" /></InputAdornment> } }}
                        />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField
                          size="small"
                          label="14. Present Address"
                          value={form.address}
                          onChange={(e) => setField('address', e.target.value)}
                          fullWidth
                          slotProps={{ input: { startAdornment: <InputAdornment position="start"><HomeOutlinedIcon fontSize="small" color="action" /></InputAdornment> } }}
                        />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField
                          size="small"
                          label="15. Permanent Address"
                          value={form.permanentAddress}
                          onChange={(e) => setField('permanentAddress', e.target.value)}
                          fullWidth
                        />
                      </Grid>
                    </Grid>
                  </Box>

                  <Divider />

                  {/* Mother's Information */}
                  <Box>
                    <Chip label="MOTHER'S INFORMATION (Items 16–19)" color="secondary" size="small" sx={{ mb: 1.5 }} />
                    <Grid container spacing={2}>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField size="small" label="16. Mother's Full Name" value={form.motherName} onChange={(e) => setField('motherName', e.target.value)} fullWidth />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField size="small" label="17. Mother's Mobile No." placeholder="+92-300-0000000" value={form.motherMobile} onChange={(e) => setField('motherMobile', e.target.value)} fullWidth />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField size="small" label="18. Mother's CNIC No." placeholder="34402-5551112-4" value={form.motherCnic} onChange={(e) => setField('motherCnic', e.target.value)} fullWidth />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField size="small" label="17b. Mother's Qualification" value={form.motherQualification} onChange={(e) => setField('motherQualification', e.target.value)} fullWidth />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField size="small" label="19. Mother's Occupation" placeholder="e.g. Housewife, Teacher, Doctor" value={form.motherOccupation} onChange={(e) => setField('motherOccupation', e.target.value)} fullWidth />
                      </Grid>
                    </Grid>
                  </Box>

                  <Divider />

                  {/* Parent Portal Login Account */}
                  <Box>
                    <Typography variant="subtitle2" color="primary.main" sx={{ mb: 1.5 }}>
                      Parent Web &amp; Android Portal Account
                    </Typography>
                    <ToggleButtonGroup exclusive fullWidth size="small" value={form.parentMode} onChange={(_, v) => v && setField('parentMode', v)} sx={{ mb: 2 }}>
                      <ToggleButton value="NEW">Create New Parent Portal Login</ToggleButton>
                      <ToggleButton value="EXISTING">Link Existing Parent Account (Siblings)</ToggleButton>
                    </ToggleButtonGroup>

                    {form.parentMode === 'EXISTING' ? (
                      <Grid container spacing={2}>
                        <Grid size={{ xs: 12, sm: 6 }}>
                          <Autocomplete
                            options={parents}
                            getOptionLabel={(p) => `${p.fullName} — ${p.primaryMobile} (${p.email || 'No email'})`}
                            value={selectedExistingParent || null}
                            onChange={(_, val) => setField('parentId', val ? String(val.id) : '')}
                            renderInput={(params) => <TextField {...params} label="Search Existing Parent Account" size="small" fullWidth />}
                          />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6 }}>
                          <TextField select size="small" label="Relationship" value={form.parentRelationship} onChange={(e) => setField('parentRelationship', e.target.value)} fullWidth>
                            {RELATIONSHIPS.map((rel) => <MenuItem key={rel} value={rel}>{rel}</MenuItem>)}
                          </TextField>
                        </Grid>
                      </Grid>
                    ) : (
                      <Grid container spacing={2}>
                        <Grid size={{ xs: 12, sm: 6 }}>
                          <TextField
                            size="small"
                            label="Parent Portal Email Address"
                            type="email"
                            value={form.guardianEmail}
                            onChange={(e) => setField('guardianEmail', e.target.value)}
                            required
                            fullWidth
                            slotProps={{ input: { startAdornment: <InputAdornment position="start"><EmailOutlinedIcon fontSize="small" color="action" /></InputAdornment> } }}
                          />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6 }}>
                          <TextField
                            size="small"
                            label="Portal Password"
                            type="password"
                            value={form.guardianPassword}
                            onChange={(e) => setField('guardianPassword', e.target.value)}
                            placeholder="Default: Parent@12345"
                            fullWidth
                          />
                        </Grid>
                      </Grid>
                    )}
                  </Box>

                  {/* Emergency Contact */}
                  <Paper variant="outlined" sx={{ p: 2, bgcolor: '#FFFBEB', borderColor: '#FDE68A' }}>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
                      <ContactEmergencyOutlinedIcon color="warning" fontSize="small" />
                      <Typography variant="subtitle2" color="warning.dark">Emergency Contact</Typography>
                    </Stack>
                    <Grid container spacing={2}>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField size="small" label="Contact Name" value={form.emergencyContactName} onChange={(e) => setField('emergencyContactName', e.target.value)} fullWidth />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField size="small" label="Contact Phone" value={form.emergencyContactPhone} onChange={(e) => setField('emergencyContactPhone', e.target.value)} fullWidth />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField size="small" label="Relationship" value={form.emergencyContactRel} onChange={(e) => setField('emergencyContactRel', e.target.value)} fullWidth />
                      </Grid>
                    </Grid>
                  </Paper>
                </Stack>
              )}

              {/* STEP 2: ACADEMIC PLACEMENT & COLLEGE SECTION (Items 2, 4, 20-25) */}
              {activeStep === 2 && (
                <Stack spacing={3}>
                  <Box>
                    <Typography variant="h6" color="primary.main">
                      3. Academic Placement {isIntermediate ? '& College Section (Items 20–25)' : '(School Wing)'}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Select target class, section, fee category, and previous institute attended.
                    </Typography>
                  </Box>

                  <Grid container spacing={2}>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <TextField size="small" select label="Academic Session" value={form.academicYearId} onChange={(e) => setField('academicYearId', e.target.value)} required fullWidth>
                        {years.map((y) => <MenuItem key={y.id} value={String(y.id)}>{y.name} {y.isActive ? '(Active)' : ''}</MenuItem>)}
                      </TextField>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <TextField size="small" label="Admission Date" type="date" value={form.admissionDate} onChange={(e) => setField('admissionDate', e.target.value)} InputLabelProps={{ shrink: true }} required fullWidth />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <TextField
                        size="small"
                        select
                        label="2. Class in Which Admission Sought"
                        value={form.classId}
                        onChange={(e) => setForm((prev) => ({ ...prev, classId: e.target.value, sectionId: '' }))}
                        required
                        fullWidth
                      >
                        {classOptions.map((c) => (
                          <MenuItem key={c.id} value={String(c.id)}>
                            {c.name} ({c.code}) — {c._count?.students || 0} enrolled
                          </MenuItem>
                        ))}
                      </TextField>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <TextField
                        size="small"
                        select
                        label="Section"
                        value={form.sectionId}
                        onChange={(e) => setField('sectionId', e.target.value)}
                        required
                        fullWidth
                        disabled={!selectedClass}
                        helperText={selectedSection ? `Seats: ${selectedSection._count?.students || 0} / ${selectedSection.capacity}` : 'Select class first'}
                      >
                        {(selectedClass?.sections || []).map((s) => (
                          <MenuItem key={s.id} value={String(s.id)}>Section {s.name} ({s._count?.students || 0}/{s.capacity})</MenuItem>
                        ))}
                      </TextField>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <TextField size="small" select label="Student Fee Category / Quota" value={form.categoryId} onChange={(e) => setField('categoryId', e.target.value)} required fullWidth>
                        {categories.map((cat) => (
                          <MenuItem key={cat.id} value={String(cat.id)}>
                            {cat.name} ({cat.discountType === 'PERCENTAGE' ? `${Number(cat.discountValue)}% off` : `PKR ${Number(cat.discountValue)} off`})
                          </MenuItem>
                        ))}
                      </TextField>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <TextField size="small" label="4. Last Institute Attended" placeholder="Previous school / college name" value={form.previousSchool} onChange={(e) => setField('previousSchool', e.target.value)} fullWidth />
                    </Grid>
                  </Grid>

                  {selectedSection && (selectedSection._count?.students || 0) >= selectedSection.capacity && (
                    <Alert severity="warning">
                      Section {selectedSection.name} is at full capacity ({selectedSection.capacity} seats).
                      <Box sx={{ mt: 0.5 }}>
                        <FormControlLabel
                          control={<Switch checked={form.overrideCapacity} onChange={(e) => setField('overrideCapacity', e.target.checked)} />}
                          label="Authorize Admin Capacity Override"
                        />
                      </Box>
                    </Alert>
                  )}

                  {/* ONLY FOR COLLEGE / INTERMEDIATE SECTION (Items 20-25) */}
                  {isIntermediate && (
                    <Paper variant="outlined" sx={{ p: 3, bgcolor: '#F0FDFA', borderColor: 'secondary.main', borderWidth: 1.5 }}>
                      <Chip label="ONLY FOR COLLEGE / INTERMEDIATE SECTION (Items 20–25)" color="secondary" size="small" sx={{ mb: 2 }} />
                      <Stack spacing={2.5}>
                        <Box>
                          <Typography variant="subtitle2" sx={{ mb: 1 }}>
                            20. Subject Group in Which Admission is Required *
                          </Typography>
                          <ToggleButtonGroup
                            exclusive
                            fullWidth
                            value={form.collegeProgram}
                            onChange={(_, val) => val && setField('collegeProgram', val)}
                          >
                            <ToggleButton value="PRE_MEDICAL" sx={{ fontWeight: 700 }}>a. Pre-Medical</ToggleButton>
                            <ToggleButton value="PRE_ENGINEERING" sx={{ fontWeight: 700 }}>b. Pre-Engineering</ToggleButton>
                            <ToggleButton value="ICS" sx={{ fontWeight: 700 }}>c. I.C.S</ToggleButton>
                          </ToggleButtonGroup>
                        </Box>

                        <Grid container spacing={2}>
                          <Grid size={{ xs: 12, sm: 6 }}>
                            <TextField
                              size="small"
                              label="21. Board (Matric / SSC Board)"
                              placeholder="e.g. BISE Gujranwala, FBISE, BISE Lahore"
                              value={form.matricBoard}
                              onChange={(e) => setField('matricBoard', e.target.value)}
                              required
                              fullWidth
                            />
                          </Grid>
                          <Grid size={{ xs: 12, sm: 6 }}>
                            <TextField
                              size="small"
                              label="22. Matric Roll No."
                              placeholder="e.g. 542891"
                              value={form.matricRollNo}
                              onChange={(e) => setField('matricRollNo', e.target.value)}
                              required
                              fullWidth
                            />
                          </Grid>
                          <Grid size={{ xs: 12, sm: 6 }}>
                            <TextField
                              size="small"
                              label="23. Previous Passing Year"
                              placeholder="e.g. 2026"
                              value={form.matricPassingYear}
                              onChange={(e) => setField('matricPassingYear', e.target.value)}
                              fullWidth
                            />
                          </Grid>
                          <Grid size={{ xs: 12, sm: 6 }}>
                            <TextField
                              size="small"
                              label="24. Marks Obtained (e.g. 985 / 1100)"
                              placeholder="e.g. 985 / 1100"
                              value={form.matricMarksObtained}
                              onChange={(e) => setField('matricMarksObtained', e.target.value)}
                              fullWidth
                            />
                          </Grid>
                        </Grid>
                      </Stack>
                    </Paper>
                  )}
                </Stack>
              )}

              {/* STEP 3: OFFICIAL DOCUMENTS CHECKLIST */}
              {activeStep === 3 && (
                <Stack spacing={2.5}>
                  <Box>
                    <Typography variant="h6" color="primary.main">
                      4. Required Documents Checklist ({isIntermediate ? 'School + College Documents' : 'PlayGroup to 10th Documents'})
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Check off physical copies submitted in the admission file cover and optionally upload scanned PDFs / images.
                    </Typography>
                  </Box>

                  <Stack spacing={1.25}>
                    {activeChecklist.map((docItem, idx) => {
                      const isCollegeOnly = idx >= SCHOOL_DOC_CHECKLIST.length;
                      return (
                        <Paper
                          key={docItem.key}
                          variant="outlined"
                          sx={{
                            p: 1.75,
                            bgcolor: form.documentChecklist[docItem.key] ? '#F0FDF4' : '#FFFFFF',
                            borderColor: form.documentChecklist[docItem.key] ? '#86EFAC' : 'divider',
                            display: 'flex',
                            flexDirection: { xs: 'column', sm: 'row' },
                            justifyContent: 'space-between',
                            alignItems: { xs: 'flex-start', sm: 'center' },
                            gap: 1.5,
                          }}
                        >
                          <FormControlLabel
                            control={
                              <Checkbox
                                checked={Boolean(form.documentChecklist[docItem.key])}
                                onChange={() => toggleChecklist(docItem.key)}
                                color="success"
                              />
                            }
                            label={
                              <Box>
                                <Typography variant="body2" fontWeight={600}>
                                  ({idx + 1}) {docItem.label}
                                </Typography>
                                <Stack direction="row" spacing={1} sx={{ mt: 0.25 }}>
                                  <Chip label={`Required: ${docItem.copies}`} size="small" variant="outlined" sx={{ height: 20, fontSize: '0.7rem' }} />
                                  {isCollegeOnly && <Chip label="College Only" size="small" color="secondary" sx={{ height: 20, fontSize: '0.7rem' }} />}
                                </Stack>
                              </Box>
                            }
                          />
                          <Button
                            component="label"
                            size="small"
                            variant="outlined"
                            startIcon={<CloudUploadOutlinedIcon />}
                            disabled={uploadingDocKey === docItem.key}
                            sx={{ flexShrink: 0 }}
                          >
                            {uploadingDocKey === docItem.key ? 'Uploading...' : 'Upload Scan'}
                            <input type="file" hidden accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={(e) => handleChecklistFileUpload(docItem, e)} />
                          </Button>
                        </Paper>
                      );
                    })}
                  </Stack>

                  {form.documents.length > 0 && (
                    <Box>
                      <Typography variant="subtitle2" sx={{ mb: 1 }}>
                        Uploaded Digital Files ({form.documents.length})
                      </Typography>
                      <Stack spacing={1}>
                        {form.documents.map((d, i) => (
                          <Box key={i} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1, bgcolor: '#F8FAFC', borderRadius: 0, border: '1px solid', borderColor: 'divider' }}>
                            <Typography variant="caption" fontWeight={600}>{d.title} ({d.fileName})</Typography>
                            <IconButton size="small" color="error" onClick={() => setForm((p) => ({ ...p, documents: p.documents.filter((_, idx) => idx !== i) }))}>
                              <DeleteOutlineIcon fontSize="small" />
                            </IconButton>
                          </Box>
                        ))}
                      </Stack>
                    </Box>
                  )}

                  <Alert severity="info">
                    <strong>Note:</strong> Incomplete application forms will not be acceptable. Admission in any class is subject to availability of seats.
                  </Alert>
                </Stack>
              )}

              {/* STEP 4: PARENT UNDERTAKING & FOR OFFICE USE ONLY */}
              {activeStep === 4 && (
                <Stack spacing={3}>
                  {/* Parent Undertaking */}
                  <Paper variant="outlined" sx={{ p: 2.5, bgcolor: '#FAFCFF', borderColor: 'primary.light' }}>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
                      <GavelOutlinedIcon color="primary" fontSize="small" />
                      <Typography variant="subtitle1" color="primary.main" fontWeight={700}>
                        Undertaking by the Parents / Guardian
                      </Typography>
                    </Stack>
                    <Typography variant="body2" sx={{ fontStyle: 'italic', color: 'text.secondary', mb: 2, lineHeight: 1.65 }}>
                      &ldquo;I have read the prospectus of Rangers Public School &amp; College Mandi Bahauddin and hereby undertake that my son/daughter will conform to the rules and regulations at present in force or any made/promulgated hereafter by the authorities concerned and I also undertake that so long as my son/daughter is a student of RPS&amp;C he/she will do nothing inside or outside the school/college premises that will interfere with the administration and discipline of the school/college and that I/he/she will abide by the decision of Principal in case he/she is found guilty of indiscipline, defamation and disrespect to teaching staff and other anti-institutional activities.&rdquo;
                    </Typography>
                    <Grid container spacing={2} alignItems="center">
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <FormControlLabel
                          control={
                            <Checkbox
                              checked={form.undertakingAccepted}
                              onChange={(e) => setField('undertakingAccepted', e.target.checked)}
                              color="primary"
                            />
                          }
                          label={<Typography variant="body2" fontWeight={700}>Parent / Guardian Undertaking Signed &amp; Accepted *</Typography>}
                        />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField
                          label="Undertaking Date"
                          type="date"
                          size="small"
                          value={form.undertakingDate}
                          onChange={(e) => setField('undertakingDate', e.target.value)}
                          InputLabelProps={{ shrink: true }}
                          fullWidth
                        />
                      </Grid>
                    </Grid>
                  </Paper>

                  {/* FOR OFFICE USE ONLY */}
                  <Paper variant="outlined" sx={{ p: 2.5, bgcolor: '#F8FAFC' }}>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
                      <VerifiedOutlinedIcon color="secondary" fontSize="small" />
                      <Typography variant="subtitle1" fontWeight={700}>
                        FOR OFFICE USE ONLY
                      </Typography>
                    </Stack>
                    <Grid container spacing={2}>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField
                          size="small"
                          label="Fee Received Vide Receipt #"
                          placeholder="e.g. RSR-202612-001"
                          value={form.admissionFeeReceiptNo}
                          onChange={(e) => setField('admissionFeeReceiptNo', e.target.value)}
                          fullWidth
                        />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField
                          size="small"
                          label="Office Superintendent"
                          value={form.officeSuperintendent}
                          onChange={(e) => setField('officeSuperintendent', e.target.value)}
                          fullWidth
                        />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField
                          size="small"
                          label="Principal Approval / Remarks"
                          value={form.principalApproval}
                          onChange={(e) => setField('principalApproval', e.target.value)}
                          fullWidth
                        />
                      </Grid>
                    </Grid>
                  </Paper>

                  <Divider />

                  {/* Final Verification Summary */}
                  <Typography variant="subtitle1" color="primary.main" fontWeight={700}>
                    Final Admission Dossier Summary
                  </Typography>
                  <Grid container spacing={2}>
                    {[
                      ['Wing / Type', isIntermediate ? 'Intermediate / College Student' : 'School Student (PG–10th)'],
                      ['Admission #', form.admissionNumber],
                      ['Candidate Name', form.fullName],
                      ['Father Name & Mobile', `${form.fatherName} (${form.fatherMobile || '-'})`],
                      ['Mother Name', form.motherName || 'N/A'],
                      ['Class & Section', `${selectedClass?.name || '-'} – Section ${selectedSection?.name || '-'}`],
                      ['Fee Category', selectedCategory?.name || '-'],
                      ...(isIntermediate
                        ? [
                            ['College Group', form.collegeProgram?.replace('_', '-') || '-'],
                            ['Board / Roll # / Marks', `${form.matricBoard || '-'} · ${form.matricRollNo || '-'} (${form.matricMarksObtained || '-'})`],
                          ]
                        : []),
                      ['Documents Checked', `${checkedDocsCount} / ${activeChecklist.length} items (${form.documents.length} scans)`],
                    ].map(([k, v]) => (
                      <Grid size={{ xs: 12, sm: 6 }} key={k}>
                        <Typography variant="caption" color="text.secondary">{k}</Typography>
                        <Typography variant="body2" fontWeight={600}>{v}</Typography>
                      </Grid>
                    ))}
                  </Grid>
                </Stack>
              )}

              {/* Footer Buttons */}
              <Divider sx={{ my: 3.5 }} />
              <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Button variant="outlined" startIcon={<ArrowBackIcon />} disabled={activeStep === 0 || saving} onClick={() => setActiveStep((s) => Math.max(0, s - 1))}>
                  Previous
                </Button>
                {activeStep < STEPS.length - 1 ? (
                  <Button variant="contained" endIcon={<ArrowForwardIcon />} onClick={handleNext}>
                    Next: {STEPS[activeStep + 1]}
                  </Button>
                ) : (
                  <Button variant="contained" color="secondary" size="large" startIcon={<CheckCircleOutlineIcon />} onClick={handleSubmit} disabled={saving}>
                    {saving ? 'Submitting Admission...' : 'Complete Student Registration'}
                  </Button>
                )}
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        {/* Right Live Preview Card */}
        <Grid size={{ xs: 12, lg: 4 }}>
          <Card sx={{ position: { lg: 'sticky' }, top: 88 }}>
            <Box sx={{ p: 2.5, bgcolor: isIntermediate ? 'secondary.main' : 'primary.main', color: '#fff' }}>
              <Stack direction="row" spacing={1.75} alignItems="center">
                <Avatar src={form.photoUrl || undefined} sx={{ width: 58, height: 58, bgcolor: 'rgba(255,255,255,0.2)', fontWeight: 800, border: '2px solid rgba(255,255,255,0.5)' }}>
                  {form.fullName ? form.fullName.charAt(0).toUpperCase() : 'RS'}
                </Avatar>
                <Box sx={{ minWidth: 0 }}>
                  <Chip
                    label={isIntermediate ? 'INTERMEDIATE / COLLEGE' : 'SCHOOL WING (PG–10TH)'}
                    size="small"
                    sx={{ height: 20, bgcolor: 'rgba(255,255,255,0.18)', color: '#fff', fontSize: '0.66rem', fontWeight: 700, mb: 0.5 }}
                  />
                  <Typography variant="subtitle1" noWrap sx={{ color: '#fff', fontWeight: 700 }}>
                    {form.fullName || 'New Candidate'}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.8)', display: 'block' }}>
                    {form.admissionNumber}
                  </Typography>
                </Box>
              </Stack>
            </Box>

            <CardContent sx={{ p: 2.5 }}>
              <Stack direction="row" justifyContent="space-between" sx={{ mb: 1 }}>
                <Typography variant="caption" fontWeight={700} color="text.secondary">DOSSIER PROGRESS</Typography>
                <Typography variant="caption" fontWeight={700} color="primary.main">Step {activeStep + 1} / {STEPS.length}</Typography>
              </Stack>
              <LinearProgress variant="determinate" value={completionPct} sx={{ height: 7, borderRadius: 0, mb: 2.5 }} />

              <Stack spacing={1.35} divider={<Divider />}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="caption" color="text.secondary">Session</Typography>
                  <Typography variant="caption" fontWeight={600}>{selectedYear?.name || '-'}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="caption" color="text.secondary">Class / Section</Typography>
                  <Typography variant="caption" fontWeight={600}>
                    {selectedClass ? `${selectedClass.name}${selectedSection ? ` (${selectedSection.name})` : ''}` : 'Not selected'}
                  </Typography>
                </Box>
                {isIntermediate && (
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="caption" color="text.secondary">College Group</Typography>
                    <Chip label={form.collegeProgram?.replace('_', '-')} size="small" color="secondary" sx={{ height: 20, fontSize: '0.7rem' }} />
                  </Box>
                )}
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="caption" color="text.secondary">Fee Category</Typography>
                  <Typography variant="caption" fontWeight={600}>{selectedCategory?.name || '-'}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="caption" color="text.secondary">Sibling Concession</Typography>
                  <Chip
                    size="small"
                    color={siblingLookup?.eligibleForSiblingConcession ? 'success' : 'default'}
                    label={
                      siblingLookup?.eligibleForSiblingConcession
                        ? `10% Tuition Off (Child #${siblingLookup.nextChildRank})`
                        : '1st Child (Standard)'
                    }
                    sx={{ height: 20, fontSize: '0.68rem', borderRadius: 0 }}
                  />
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="caption" color="text.secondary">Documents Checked</Typography>
                  <Typography variant="caption" fontWeight={600}>{checkedDocsCount} / {activeChecklist.length}</Typography>
                </Box>
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Snackbar open={toast.open} autoHideDuration={4500} onClose={() => setToast({ ...toast, open: false })}>
        <Alert severity={toast.severity} variant="filled">{toast.message}</Alert>
      </Snackbar>
    </Box>
  );
}
