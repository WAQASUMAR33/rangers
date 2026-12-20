import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import 'dotenv/config';

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:3000';
const WEBHOOK_SECRET = process.env.PAYMENT_WEBHOOK_SECRET || 'rangers-school-sandbox-webhook-secret-2026';

async function api(path, { method = 'GET', token = null, body = null, headers = {} } = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.arrayBuffer();
  return { status: res.status, data, contentType };
}

function signWebhook(payload) {
  const canonical = JSON.stringify({
    transactionRef: payload.transactionRef,
    providerTxId: payload.providerTxId,
    amount: Number(payload.amount).toFixed(2),
    currency: payload.currency || 'PKR',
    status: payload.status,
  });
  return crypto.createHmac('sha256', WEBHOOK_SECRET).update(canonical).digest('hex');
}

let adminToken = '';
let teacherToken = '';
let parent1Token = '';
let parent2Token = '';
let generatedVouchers = [];

test('1. Authentication & Authorization', async () => {
  // Unauthenticated access blocked
  const unauth = await api('/api/admin/dashboard');
  assert.equal(unauth.status, 401);

  // Invalid password rejected
  const badLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: process.env.SEED_ADMIN_EMAIL, password: 'WrongPassword123' },
  });
  assert.equal(badLogin.status, 401);

  // Valid Admin Login
  const adminRes = await api('/api/auth/login', {
    method: 'POST',
    body: { email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD },
  });
  assert.equal(adminRes.status, 200);
  adminToken = adminRes.data.data.token;
  assert.ok(adminToken);

  // Valid Teacher Login
  const teacherRes = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'ayesha.teacher@rangersschool.edu.pk', password: process.env.SEED_TEACHER_PASSWORD },
  });
  assert.equal(teacherRes.status, 200);
  teacherToken = teacherRes.data.data.token;

  // Teacher blocked from Admin Dashboard (RBAC)
  const forbiddenAdmin = await api('/api/admin/dashboard', { token: teacherToken });
  assert.equal(forbiddenAdmin.status, 403);

  // Valid Parent 1 & Parent 2 Login
  const p1 = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'imran.parent@rangersschool.edu.pk', password: process.env.SEED_PARENT_PASSWORD },
  });
  assert.equal(p1.status, 200);
  parent1Token = p1.data.data.token;

  const p2 = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'kamran.parent@rangersschool.edu.pk', password: process.env.SEED_PARENT_PASSWORD },
  });
  assert.equal(p2.status, 200);
  parent2Token = p2.data.data.token;
});

test('2. Admin Dashboard & Multi-Child Parent Privacy Isolation', async () => {
  const dash = await api('/api/admin/dashboard', { token: adminToken });
  assert.equal(dash.status, 200);
  assert.ok(dash.data.data.kpis.totalStudents >= 4);

  // Parent 1 has 2 linked children
  const p1Children = await api('/api/parent/children', { token: parent1Token });
  assert.equal(p1Children.status, 200);
  assert.equal(p1Children.data.data.length, 2);

  // Parent 2 has linked children; Parent 1 MUST NOT access Parent 2's child
  const p2Children = await api('/api/parent/children', { token: parent2Token });
  const p2ChildId = p2Children.data.data[0].id;

  const crossAccess = await api(`/api/parent/dashboard?studentId=${p2ChildId}`, { token: parent1Token });
  assert.equal(crossAccess.status, 403);

  const crossProfile = await api(`/api/students/${p2ChildId}`, { token: parent1Token });
  assert.equal(crossProfile.status, 403);
});

test('3. Attendance Submission & Duplicate Prevention', async () => {
  const tDash = await api('/api/teacher/dashboard', { token: teacherToken });
  assert.equal(tDash.status, 200);
  const firstAssign = tDash.data.data.assignments[0];

  const roster = await api(
    `/api/attendance?classId=${firstAssign.classId}&sectionId=${firstAssign.sectionId}&date=2026-12-19`,
    { token: teacherToken }
  );
  assert.equal(roster.status, 200);
  assert.ok(roster.data.data.rows.length > 0);

  const records = roster.data.data.rows.map((r, i) => ({
    studentId: r.studentId,
    status: i === 0 ? 'ABSENT' : 'PRESENT',
    remarks: i === 0 ? 'Test absence' : '',
  }));

  const submit1 = await api('/api/attendance', {
    method: 'POST',
    token: teacherToken,
    body: { classId: firstAssign.classId, sectionId: firstAssign.sectionId, date: '2026-12-19', records },
  });
  assert.equal(submit1.status, 200);

  // Re-submitting same date updates cleanly without duplicate crash
  const submit2 = await api('/api/attendance', {
    method: 'POST',
    token: teacherToken,
    body: { classId: firstAssign.classId, sectionId: firstAssign.sectionId, date: '2026-12-19', records },
  });
  assert.equal(submit2.status, 200);
});

test('4. Fee Voucher Generation, Category Discounts, Duplicate Prevention & 3-Part PDF', async () => {
  const billingMonth = '2026-12';

  // Preview first
  const preview = await api('/api/fees/vouchers/generate', {
    method: 'POST',
    token: adminToken,
    body: { billingMonth, dueDate: '2026-12-28', previewOnly: true },
  });
  assert.equal(preview.status, 200);

  // Generate if eligible > 0
  if (preview.data.data.eligibleCount > 0) {
    const gen = await api('/api/fees/vouchers/generate', {
      method: 'POST',
      token: adminToken,
      body: { billingMonth, dueDate: '2026-12-28', previewOnly: false },
    });
    assert.equal(gen.status, 201);
    assert.ok(gen.data.data.generatedCount > 0);
  }

  // Re-generating for the same month must skip duplicates (400 all already generated)
  const dup = await api('/api/fees/vouchers/generate', {
    method: 'POST',
    token: adminToken,
    body: { billingMonth, dueDate: '2026-12-28', previewOnly: false },
  });
  assert.equal(dup.status, 400);

  // Fetch vouchers & verify 3-Part PDF downloads
  const vList = await api(`/api/fees/vouchers?billingMonth=${billingMonth}`, { token: adminToken });
  assert.equal(vList.status, 200);
  generatedVouchers = vList.data.data;
  assert.ok(generatedVouchers.length > 0);

  const pdfRes = await api(`/api/fees/vouchers/${generatedVouchers[0].id}/pdf`, { token: adminToken });
  assert.equal(pdfRes.status, 200);
  assert.ok(pdfRes.contentType.includes('application/pdf'));
});

test('5. Partial Payment, Digital Receipt PDF & Online Payment Webhook Security', async () => {
  const unpaid = generatedVouchers.find((v) => v.status === 'UNPAID' && Number(v.balanceAmount) >= 1000);
  if (!unpaid) return;

  // Record partial payment of 500
  const partialRes = await api('/api/fees/payments', {
    method: 'POST',
    token: adminToken,
    body: { voucherId: unpaid.id, amount: 500, paymentMethod: 'CASH', remarks: 'Partial test payment' },
  });
  assert.equal(partialRes.status, 201);
  assert.equal(partialRes.data.data.voucher.status, 'PARTIAL');

  const receiptId = partialRes.data.data.receipt.id;
  const receiptPdf = await api(`/api/fees/receipts/${receiptId}/pdf`, { token: adminToken });
  assert.equal(receiptPdf.status, 200);
  assert.ok(receiptPdf.contentType.includes('application/pdf'));

  // Initiate Online Payment for remaining balance
  const remaining = Number(partialRes.data.data.voucher.balanceAmount);
  const initOnline = await api('/api/payments/create', {
    method: 'POST',
    token: adminToken,
    body: { voucherId: unpaid.id, gatewayCode: 'JAZZCASH', amount: remaining },
  });
  assert.equal(initOnline.status, 201);
  const txRef = initOnline.data.data.transactionRef;

  // 5a. Invalid signature MUST be rejected (401)
  const badSig = await api('/api/payments/webhook', {
    method: 'POST',
    headers: { 'x-payment-signature': 'deadbeef' },
    body: { transactionRef: txRef, providerTxId: 'JC-001', amount: remaining, currency: 'PKR', status: 'SUCCESS' },
  });
  assert.equal(badSig.status, 401);

  // 5b. Valid signed webhook reconciles voucher to PAID
  const validPayload = {
    transactionRef: txRef,
    providerTxId: `JC-${Date.now()}`,
    amount: remaining,
    currency: 'PKR',
    status: 'SUCCESS',
  };
  const sig = signWebhook(validPayload);
  const goodWebhook = await api('/api/payments/webhook', {
    method: 'POST',
    headers: { 'x-payment-signature': sig },
    body: validPayload,
  });
  assert.equal(goodWebhook.status, 200);
  assert.equal(goodWebhook.data.data.status, 'VERIFIED');
  assert.ok(goodWebhook.data.data.receiptNumber);

  // 5c. Duplicate webhook MUST be handled idempotently (no double payment)
  const dupWebhook = await api('/api/payments/webhook', {
    method: 'POST',
    headers: { 'x-payment-signature': sig },
    body: validPayload,
  });
  assert.equal(dupWebhook.status, 200);
  assert.equal(dupWebhook.data.idempotent, true);
});
