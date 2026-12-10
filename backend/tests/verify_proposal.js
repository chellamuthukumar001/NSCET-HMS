const assert = require('assert');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const db = require('../src/config/db');
const env = require('../src/config/env');
const { toDateStr } = require('../src/utils/helpers');

async function tokenForEmail(email) {
  const u = await db.one('SELECT id, token_version FROM users WHERE email = ? AND deleted_at IS NULL', [email]);
  assert.ok(u, `Expected demo user ${email} to exist`);
  return jwt.sign({ sub: u.id, tv: u.token_version }, env.jwt.secret, { expiresIn: '1h' });
}

async function run() {
  console.log('--- STARTING PROPOSAL FEATURES VERIFICATION ---');

  // 1. Verify all 9 roles exist and can access their respective endpoints
  console.log('[1/8] Verifying proposal user roles & RBAC...');
  const [tAdmin, tHostelAdmin, tAccounts, tMgmt, tWarden, tStudent, tOtherStudent, tParent] = await Promise.all([
    tokenForEmail('admin@demo.college.edu'),
    tokenForEmail('hostel.admin@demo.college.edu'),
    tokenForEmail('accounts@demo.college.edu'),
    tokenForEmail('management@demo.college.edu'),
    tokenForEmail('warden.boys@demo.college.edu'),
    tokenForEmail('arun.104001@demo.college.edu'),
    tokenForEmail('karthik.104001@demo.college.edu'),
    tokenForEmail('parent.711123104001@demo.college.edu'),
  ]);

  // Management is read-only: can view management dashboard & reports, cannot mutate fees or users
  const mgmtDash = await request(app).get('/api/dashboard/management').set('Authorization', `Bearer ${tMgmt}`);
  assert.strictEqual(mgmtDash.status, 200, 'Management dashboard should return 200');
  assert.ok(Array.isArray(mgmtDash.body.data.blockOccupancy), 'Management dashboard includes blockOccupancy');
  assert.ok(Array.isArray(mgmtDash.body.data.departmentStrength), 'Management dashboard includes departmentStrength');

  const mgmtMutate = await request(app)
    .post('/api/fees/structures')
    .set('Authorization', `Bearer ${tMgmt}`)
    .send({ name: 'Should Fail', academicYear: '2026-27', hostelFee: 100, messFee: 0, maintenanceFee: 0, securityDeposit: 0, otherFee: 0, dueDate: '2026-12-31' });
  assert.strictEqual(mgmtMutate.status, 403, 'Management must be blocked from mutating fee structures');

  // Accounts can access accounts dashboard and fees, cannot create users
  const accDash = await request(app).get('/api/dashboard/accounts').set('Authorization', `Bearer ${tAccounts}`);
  assert.strictEqual(accDash.status, 200, 'Accounts dashboard should return 200');
  assert.ok(accDash.body.data.summary, 'Accounts dashboard includes summary');

  const accUsers = await request(app).get('/api/users').set('Authorization', `Bearer ${tAccounts}`);
  assert.strictEqual(accUsers.status, 403, 'Accounts must be blocked from user administration');

  // Hostel admin can access command center & admissions across hostels, cannot access settings
  const haCmd = await request(app).get('/api/dashboard/command').set('Authorization', `Bearer ${tHostelAdmin}`);
  assert.strictEqual(haCmd.status, 200, 'Hostel Admin can access command center');
  const haSettings = await request(app).get('/api/settings').set('Authorization', `Bearer ${tHostelAdmin}`);
  assert.strictEqual(haSettings.status, 200);
  const haSettingsWrite = await request(app).put('/api/settings').set('Authorization', `Bearer ${tHostelAdmin}`).send({ values: {} });
  assert.strictEqual(haSettingsWrite.status, 403, 'Hostel Admin cannot change system settings');

  // 2. Verify Parent portal works for Arun (student 1)
  console.log('[2/8] Verifying parent portal...');
  const parentKids = await request(app).get('/api/parents/children').set('Authorization', `Bearer ${tParent}`);
  assert.strictEqual(parentKids.status, 200);
  assert.ok(parentKids.body.data.length >= 1, 'Parent should see linked child');

  // 3. Verify Fee Receipt PDF generation & access control
  console.log('[3/8] Verifying fee receipt PDF generation...');
  const arun = await db.one("SELECT id, user_id FROM students WHERE register_number = '711123104001'");
  let samplePayment = await db.one('SELECT id, receipt_number, student_id FROM payments WHERE student_id = ? LIMIT 1', [arun.id]);
  if (!samplePayment) {
    samplePayment = await db.one('SELECT id, receipt_number, student_id FROM payments LIMIT 1');
  }
  assert.ok(samplePayment, 'Expected at least one payment in DB to test receipt PDF');

  const rcptAccounts = await request(app)
    .get(`/api/payments/${samplePayment.id}/receipt`)
    .set('Authorization', `Bearer ${tAccounts}`);
  assert.strictEqual(rcptAccounts.status, 200);
  assert.strictEqual(rcptAccounts.headers['content-type'], 'application/pdf');

  if (samplePayment.student_id === arun.id) {
    const rcptStudent = await request(app)
      .get(`/api/payments/${samplePayment.id}/receipt`)
      .set('Authorization', `Bearer ${tStudent}`);
    assert.strictEqual(rcptStudent.status, 200, 'Student should download own receipt PDF');

    const rcptParent = await request(app)
      .get(`/api/payments/${samplePayment.id}/receipt`)
      .set('Authorization', `Bearer ${tParent}`);
    assert.strictEqual(rcptParent.status, 200, 'Linked parent should download child receipt PDF');

    const rcptOther = await request(app)
      .get(`/api/payments/${samplePayment.id}/receipt`)
      .set('Authorization', `Bearer ${tOtherStudent}`);
    assert.strictEqual(rcptOther.status, 403, 'Other student must be blocked from downloading receipt');
  }

  // 4. Verify Concession / Scholarship Approval Workflow
  console.log('[4/8] Verifying fee concession request & institutional approval...');
  const fsV2 = await db.one("SELECT id, total_amount FROM fee_structures_v2 WHERE status = 'active' AND deleted_at IS NULL LIMIT 1");
  let testFeeId = null;
  if (fsV2) {
    // Create a clean temporary fee structure V2 or pick an unpaid student fee
    const [insV2] = await db.pool.query(
      `INSERT INTO fee_structures_v2 (name, student_type, room_category, academic_year, room_rent, total_amount, due_date, status)
       VALUES (?, 'NSCET', 'Normal Room', '2026-27', 10000, 10000, '2026-12-31', 'active')`,
      [`Proposal Test Fee ${Date.now()}`]
    );
    const assignRes = await request(app)
      .post('/api/fees/assign')
      .set('Authorization', `Bearer ${tAccounts}`)
      .send({ feeStructureV2Id: insV2.insertId, allResidents: false, studentIds: [arun.id], discount: 0 });
    assert.strictEqual(assignRes.status, 200);
    assert.strictEqual(assignRes.body.data.assigned, 1);

    const sfRow = await db.one('SELECT id FROM student_fees WHERE student_id = ? AND fee_structure_v2_id = ?', [arun.id, insV2.insertId]);
    testFeeId = sfRow.id;

    // Accounts submits concession request
    const concCreate = await request(app)
      .post(`/api/fees/${testFeeId}/concessions`)
      .set('Authorization', `Bearer ${tAccounts}`)
      .send({ concessionType: 'scholarship', requestedDiscount: 2500, waiveFee: false, reason: 'Merit scholarship test verification' });
    assert.strictEqual(concCreate.status, 201);
    const reqId = concCreate.body.data.id;

    // Accounts cannot approve their own concession (requires institutional approval permission)
    const concApproveForbidden = await request(app)
      .patch(`/api/fees/concessions/${reqId}/approve`)
      .set('Authorization', `Bearer ${tAccounts}`)
      .send({ reviewRemarks: 'Self-approve should fail' });
    assert.strictEqual(concApproveForbidden.status, 403);

    // Hostel Admin approves the concession
    const concApprove = await request(app)
      .patch(`/api/fees/concessions/${reqId}/approve`)
      .set('Authorization', `Bearer ${tHostelAdmin}`)
      .send({ reviewRemarks: 'Approved by Hostel Admin' });
    assert.strictEqual(concApprove.status, 200);
    assert.strictEqual(concApprove.body.data.discount, 2500);

    const sfAfter = await db.one('SELECT discount FROM student_fees WHERE id = ?', [testFeeId]);
    assert.strictEqual(Number(sfAfter.discount), 2500);

    // Clean up temporary test fee & structure
    await db.query('DELETE FROM fee_concession_requests WHERE id = ?', [reqId]);
    await db.query('DELETE FROM student_fees WHERE id = ?', [testFeeId]);
    await db.query('DELETE FROM fee_structures_v2 WHERE id = ?', [insV2.insertId]);
  }

  // 5. Verify Sanitation & Room Complaint Categories + Suggestions
  console.log('[5/8] Verifying sanitation and room complaint categories...');
  const suggestRes = await request(app)
    .post('/api/complaints/suggest')
    .set('Authorization', `Bearer ${tStudent}`)
    .send({ text: 'Washroom sanitation drainage odor issue' });
  assert.strictEqual(suggestRes.status, 200);
  assert.strictEqual(suggestRes.body.data.category, 'sanitation');

  const cmpRes = await request(app)
    .post('/api/complaints')
    .set('Authorization', `Bearer ${tStudent}`)
    .send({
      category: 'sanitation',
      priority: 'medium',
      title: `Sanitation check ${Date.now()}`,
      description: 'Drainage and washroom sanitation requires immediate cleaning.',
    });
  assert.strictEqual(cmpRes.status, 201);
  const cmpId = cmpRes.body.data.id;
  await db.query('DELETE FROM complaints WHERE id = ?', [cmpId]);

  // 6. Verify Absence Alerts & Parent Communication Log
  console.log('[6/8] Verifying attendance absence alerts and parent channel log...');
  const arunAlloc = await db.one("SELECT hostel_id, room_id FROM room_allocations WHERE student_id = ? AND status = 'active'", [arun.id]);
  if (arunAlloc) {
    const testDate = '2026-12-01';
    await db.query("DELETE FROM notifications WHERE dedupe_key = ?", [`abs:${arun.id}:${testDate}:Morning`]);
    const saveRes = await request(app)
      .post('/api/attendance/sessions/save')
      .set('Authorization', `Bearer ${tWarden}`)
      .send({
        hostelId: arunAlloc.hostel_id,
        date: testDate,
        session: 'Morning',
        records: [{ studentId: arun.id, roomId: arunAlloc.room_id, status: 'Absent', absentReason: 'Uninformed absence test' }],
      });
    assert.strictEqual(saveRes.status, 200);

    const notifStu = await db.one("SELECT id FROM notifications WHERE user_id = ? AND dedupe_key = ?", [arun.user_id, `abs:${arun.id}:${testDate}:Morning`]);
    assert.ok(notifStu, 'Student should receive absence alert notification');

    const parentLog = await request(app)
      .get('/api/notifications/parent-communications')
      .set('Authorization', `Bearer ${tAdmin}`);
    assert.strictEqual(parentLog.status, 200);
    assert.ok(parentLog.body.data.some((p) => p.student_id === arun.id && p.event_type === 'attendance_absent'), 'Parent communication log should record absence alert');

    // Clean up test attendance row & notifications
    await db.query('DELETE FROM attendance_sessions WHERE student_id = ? AND attendance_date = ? AND session = ?', [arun.id, testDate, 'Morning']);
    await db.query('DELETE FROM notifications WHERE dedupe_key = ?', [`abs:${arun.id}:${testDate}:Morning`]);
    await db.query("DELETE FROM parent_communications WHERE student_id = ? AND event_type = 'attendance_absent' AND message LIKE '%2026-12-01%'", [arun.id]);
  }

  // 7. Verify Monthly, Semester, Pending Complaints & Complaints Reports
  console.log('[7/8] Verifying proposal reports (monthly, semester, pending-complaints, PDF)...');
  for (const rep of ['monthly-collections', 'semester-collections', 'pending-complaints', 'complaints', 'occupancy']) {
    const r = await request(app).get(`/api/reports/${rep}`).set('Authorization', `Bearer ${tMgmt}`);
    assert.strictEqual(r.status, 200, `Report ${rep} should return 200`);
    assert.ok(Array.isArray(r.body.data.rows), `Report ${rep} should return rows array`);
  }
  const pdfRep = await request(app).get('/api/reports/monthly-collections?format=pdf').set('Authorization', `Bearer ${tAccounts}`);
  assert.strictEqual(pdfRep.status, 200);
  assert.strictEqual(pdfRep.headers['content-type'], 'application/pdf');

  // 8. Verify Configurable Attendance Cutoffs & Parent Channel Settings
  console.log('[8/9] Verifying configurable settings...');
  const setRes = await request(app).get('/api/settings').set('Authorization', `Bearer ${tAdmin}`);
  assert.strictEqual(setRes.status, 200);
  const keys = setRes.body.data.map((s) => s.key);
  for (const k of ['attendance_morning_cutoff', 'attendance_evening_cutoff', 'attendance_absence_alerts', 'parent_notification_channel']) {
    assert.ok(keys.includes(k), `Settings should include ${k}`);
  }

  // 9. Verify NSCET Fee Format (Term I / Term II / Grand Total) & Food Price List
  console.log('[9/9] Verifying NSCET Term I & II fee calculation & food price list...');
  const v2List = await request(app).get('/api/fees/structures-v2?studentType=NSCET&academicYear=2026-27').set('Authorization', `Bearer ${tAccounts}`);
  assert.strictEqual(v2List.status, 200);
  const budget = v2List.body.data.find((x) => x.room_category === 'Normal Room');
  const elite = v2List.body.data.find((x) => x.room_category === 'Attached Toilet');
  const premium = v2List.body.data.find((x) => x.room_category === 'AC Room');
  assert.ok(budget && elite && premium, 'All 3 NSCET 2026-27 categories exist');
  assert.strictEqual(Number(budget.term1_total), 36800);
  assert.strictEqual(Number(budget.term2_total), 33000);
  assert.strictEqual(Number(budget.total_amount), 69800);
  assert.strictEqual(Number(elite.term1_total), 47300);
  assert.strictEqual(Number(elite.term2_total), 41000);
  assert.strictEqual(Number(elite.total_amount), 88300);
  assert.strictEqual(Number(premium.term1_total), 72300);
  assert.strictEqual(Number(premium.term2_total), 60000);
  assert.strictEqual(Number(premium.total_amount), 132300);

  // Test creating a Term I & II V2 structure and assigning Term I vs Renewal Term I vs Term II
  const createV2 = await request(app)
    .post('/api/fees/structures-v2')
    .set('Authorization', `Bearer ${tAccounts}`)
    .send({
      name: `Budget Test ${Date.now()}`,
      studentType: 'NSCET',
      roomCategory: 'Normal Room',
      categoryTier: 'Budget Category',
      sharingCapacity: 3,
      academicYear: '2026-27',
      admissionFee: 300,
      cautionDeposit: 2500,
      term1Establishment: 7000,
      term1EbWater: 1000,
      term1MessDeposit: 25000,
      otherCharges: 1000,
      term2Establishment: 7000,
      term2EbWater: 1000,
      term2MessDeposit: 25000,
      perDayMessRate: 150,
    });
  assert.strictEqual(createV2.status, 201);
  assert.strictEqual(createV2.body.data.term1Total, 36800);
  assert.strictEqual(createV2.body.data.term2Total, 33000);
  assert.strictEqual(createV2.body.data.totalAmount, 69800);
  const testV2Id = createV2.body.data.id;

  const assignT1 = await request(app)
    .post('/api/fees/assign')
    .set('Authorization', `Bearer ${tAccounts}`)
    .send({ feeStructureV2Id: testV2Id, billingTerm: 'term1', allResidents: false, studentIds: [arun.id], discount: 0 });
  assert.strictEqual(assignT1.status, 200);
  assert.strictEqual(assignT1.body.data.assignedAmount, 36800);

  const assignRenewalT1 = await request(app)
    .post('/api/fees/assign')
    .set('Authorization', `Bearer ${tAccounts}`)
    .send({ feeStructureV2Id: testV2Id, billingTerm: 'renewal_term1', allResidents: false, studentIds: [arun.id], discount: 0 });
  assert.strictEqual(assignRenewalT1.status, 200);
  assert.strictEqual(assignRenewalT1.body.data.assignedAmount, 34000); // 36800 - 300 (App) - 2500 (Caution)

  const assignT2 = await request(app)
    .post('/api/fees/assign')
    .set('Authorization', `Bearer ${tAccounts}`)
    .send({ feeStructureV2Id: testV2Id, billingTerm: 'term2', allResidents: false, studentIds: [arun.id], discount: 0 });
  assert.strictEqual(assignT2.status, 200);
  assert.strictEqual(assignT2.body.data.assignedAmount, 33000);

  await db.query('DELETE FROM student_fees WHERE fee_structure_v2_id = ?', [testV2Id]);
  await db.query('DELETE FROM fee_structures_v2 WHERE id = ?', [testV2Id]);

  const priceRes = await request(app).get('/api/mess/price-list').set('Authorization', `Bearer ${tStudent}`);
  assert.strictEqual(priceRes.status, 200);
  assert.ok(priceRes.body.data.length >= 16, 'Expected seeded food price list items');
  const roomAndFood = priceRes.body.data.find((p) => p.item_name === 'Room, Food & Accommodation');
  assert.strictEqual(Number(roomAndFood?.revised_price), 300);

  console.log('--- ALL PROPOSAL FEATURE CHECKS PASSED ---');
  process.exit(0);
}

run().catch((err) => {
  console.error('PROPOSAL VERIFICATION FAILED:', err);
  process.exit(1);
});
