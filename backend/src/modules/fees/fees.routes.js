const router = require('express').Router();
const { z } = require('zod');
const db = require('../../config/db');
const { authenticate, authorize } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const { notFound, badRequest, conflict, forbidden } = require('../../utils/AppError');
const { ok, created, paged } = require('../../utils/respond');
const { parseList, Where, paginate } = require('../../utils/list');
const { audit } = require('../../services/audit');
const { notify, adminIds } = require('../../services/notify');
const { isAdmin, isStudent } = require('../../utils/scope');
const { getNumber } = require('../../services/settings');
const { FEE_STATUS_SQL } = require('./fees.service');

router.use(authenticate);

const money = z.coerce.number().min(0).max(10_000_000);
const structureBody = z.object({
  name: z.string().trim().min(3).max(120),
  academicYear: z.string().regex(/^\d{4}-\d{2}$/, 'Academic year must look like 2026-27'),
  hostelId: z.coerce.number().int().positive().optional().nullable(),
  roomType: z.enum(['single', 'double', 'triple', 'quad', 'dormitory']).optional().nullable(),
  hostelFee: money, messFee: money, maintenanceFee: money, securityDeposit: money, otherFee: money.default(0),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const structureV2Body = z.object({
  name: z.string().trim().min(3).max(120),
  studentType: z.enum(['NSCET', 'NS-CBSE']).default('NSCET'),
  roomCategory: z.string().trim().min(2).max(60),
  categoryTier: z.string().trim().max(60).optional().nullable(),
  sharingCapacity: z.coerce.number().int().min(1).max(12).default(3),
  academicYear: z.string().regex(/^\d{4}-\d{2}$/, 'Academic year must look like 2026-27'),
  admissionFee: money.default(0),
  cautionDeposit: money.default(0),
  roomRent: money.default(0),
  ebWaterCharges: money.default(0),
  messCharges: money.default(0),
  perDayMessRate: money.default(0),
  otherCharges: money.default(0),
  term1Establishment: money.optional(),
  term1EbWater: money.optional(),
  term1MessDeposit: money.optional(),
  term2Establishment: money.optional(),
  term2EbWater: money.optional(),
  term2MessDeposit: money.optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  status: z.enum(['active', 'inactive', 'archived']).default('active'),
  remarks: z.string().trim().max(255).optional().nullable(),
});

function computeStructureV2Totals(b) {
  const hasTerms = [b.term1Establishment, b.term1EbWater, b.term1MessDeposit, b.term2Establishment, b.term2EbWater, b.term2MessDeposit]
    .some((v) => v !== undefined && v !== null);
  const admissionFee = Number(b.admissionFee || 0);
  const cautionDeposit = Number(b.cautionDeposit || 0);
  const otherCharges = Number(b.otherCharges || 0);
  let term1Establishment; let term1EbWater; let term1MessDeposit;
  let term2Establishment; let term2EbWater; let term2MessDeposit;
  if (hasTerms) {
    term1Establishment = Number(b.term1Establishment || 0);
    term1EbWater = Number(b.term1EbWater || 0);
    term1MessDeposit = Number(b.term1MessDeposit || 0);
    term2Establishment = Number(b.term2Establishment || 0);
    term2EbWater = Number(b.term2EbWater || 0);
    term2MessDeposit = Number(b.term2MessDeposit || 0);
  } else {
    const r = Number(b.roomRent || 0);
    const e = Number(b.ebWaterCharges || 0);
    const m = Number(b.messCharges || 0);
    term1Establishment = Number((r / 2).toFixed(2));
    term2Establishment = Number((r - term1Establishment).toFixed(2));
    term1EbWater = Number((e / 2).toFixed(2));
    term2EbWater = Number((e - term1EbWater).toFixed(2));
    term1MessDeposit = Number((m / 2).toFixed(2));
    term2MessDeposit = Number((m - term1MessDeposit).toFixed(2));
  }
  const roomRent = Number((term1Establishment + term2Establishment).toFixed(2));
  const ebWaterCharges = Number((term1EbWater + term2EbWater).toFixed(2));
  const messCharges = Number((term1MessDeposit + term2MessDeposit).toFixed(2));
  const term1Total = Number((admissionFee + cautionDeposit + term1Establishment + term1EbWater + term1MessDeposit + otherCharges).toFixed(2));
  const term2Total = Number((term2Establishment + term2EbWater + term2MessDeposit).toFixed(2));
  const totalAmount = Number((term1Total + term2Total).toFixed(2));
  return {
    admissionFee, cautionDeposit, roomRent, ebWaterCharges, messCharges, otherCharges,
    term1Establishment, term1EbWater, term1MessDeposit, term1Total,
    term2Establishment, term2EbWater, term2MessDeposit, term2Total,
    totalAmount,
  };
}

const TERM_LABELS = {
  annual: 'Annual (Term I + Term II)',
  term1: 'Odd Semester (Term I - New Admission)',
  renewal_term1: 'Odd Semester (Term I - Renewal)',
  term2: 'Even Semester (Term II)',
};

function computeV2TermAmount(fs, billingTerm = 'annual') {
  const t1 = Number(fs.term1_total) || (
    Number(fs.admission_fee || 0) + Number(fs.caution_deposit || 0) +
    Number(fs.term1_establishment || 0) + Number(fs.term1_eb_water || 0) +
    Number(fs.term1_mess_deposit || 0) + Number(fs.other_charges || 0)
  );
  const t2 = Number(fs.term2_total) || (
    Number(fs.term2_establishment || 0) + Number(fs.term2_eb_water || 0) + Number(fs.term2_mess_deposit || 0)
  );
  if (billingTerm === 'term1') return t1 || Number(fs.total_amount || 0);
  if (billingTerm === 'renewal_term1') {
    const renewal = t1 - Number(fs.admission_fee || 0) - Number(fs.caution_deposit || 0);
    return Math.max(0, renewal);
  }
  if (billingTerm === 'term2') return t2 || Number(fs.total_amount || 0);
  return Number(fs.total_amount || (t1 + t2));
}

const LEDGER_FROM = `FROM student_fees sf
  JOIN students s ON s.id = sf.student_id
  JOIN departments d ON d.id = s.department_id
  LEFT JOIN fee_structures fs ON fs.id = sf.fee_structure_id
  LEFT JOIN fee_structures_v2 fs2 ON fs2.id = sf.fee_structure_v2_id
  LEFT JOIN room_allocations ra ON ra.student_id = s.id AND ra.status = 'active'
  LEFT JOIN hostels h ON h.id = ra.hostel_id
  LEFT JOIN rooms r ON r.id = ra.room_id`;

function scopeFees(where, user) {
  if (isStudent(user)) return where.add('sf.student_id = ?', user.studentId || 0);
  if (!isAdmin(user)) where.add('(ra.hostel_id IN (?) OR ra.id IS NULL)', user.hostelIds.length ? user.hostelIds : [0]);
  return where;
}

/** GET /api/fees/structures (Existing V1 structures) */
router.get('/structures', authorize('fees.view_all', 'fees.manage'), async (_req, res) => {
  ok(res, await db.query(
    `SELECT fs.*, h.name AS hostel_name, COUNT(sf.id) AS assigned_count, COALESCE(SUM(sf.amount_paid),0) AS collected
       FROM fee_structures fs LEFT JOIN hostels h ON h.id = fs.hostel_id LEFT JOIN student_fees sf ON sf.fee_structure_id = fs.id
      GROUP BY fs.id ORDER BY fs.academic_year DESC, fs.name`));
});

/** POST /api/fees/structures (Existing V1 structures) */
router.post('/structures', authorize('fees.manage'), validate(structureBody), async (req, res) => {
  const b = req.body;
  const [r] = await db.pool.query(
    `INSERT INTO fee_structures (name, academic_year, hostel_id, room_type, hostel_fee, mess_fee, maintenance_fee, security_deposit, other_fee, due_date, created_by)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    [b.name, b.academicYear, b.hostelId || null, b.roomType || null, b.hostelFee, b.messFee, b.maintenanceFee, b.securityDeposit, b.otherFee, b.dueDate, req.user.id]);
  await audit(req, { action: 'FEE_STRUCTURE_CREATED', module: 'fees', recordId: r.insertId, summary: `Created fee structure ${b.name} (${b.academicYear})`, newValue: b });
  created(res, { id: r.insertId });
});

/** PUT /api/fees/structures/:id (Existing V1 structures) */
router.put('/structures/:id', authorize('fees.manage'), validate(structureBody.extend({ status: z.enum(['active', 'archived']).default('active') })), async (req, res) => {
  const before = await db.one('SELECT * FROM fee_structures WHERE id = ?', [req.params.id]);
  if (!before) throw notFound('Fee structure');
  const b = req.body;
  const assigned = (await db.one('SELECT COUNT(*) AS n FROM student_fees WHERE fee_structure_id = ?', [before.id])).n;
  const amountsChanged = ['hostel_fee:hostelFee', 'mess_fee:messFee', 'maintenance_fee:maintenanceFee', 'security_deposit:securityDeposit', 'other_fee:otherFee']
    .some((pair) => { const [col, key] = pair.split(':'); return Number(before[col]) !== Number(b[key]); });
  if (assigned && amountsChanged) throw conflict('Amounts cannot change after the structure is assigned to students. Create a new structure instead.', 'FEE_STRUCTURE_LOCKED');
  await db.query(
    `UPDATE fee_structures SET name=?, academic_year=?, hostel_id=?, room_type=?, hostel_fee=?, mess_fee=?, maintenance_fee=?, security_deposit=?, other_fee=?, due_date=?, status=? WHERE id=?`,
    [b.name, b.academicYear, b.hostelId || null, b.roomType || null, b.hostelFee, b.messFee, b.maintenanceFee, b.securityDeposit, b.otherFee, b.dueDate, b.status, before.id]);
  await audit(req, { action: 'FEE_STRUCTURE_UPDATED', module: 'fees', recordId: before.id, summary: `Updated fee structure ${b.name}`, oldValue: before, newValue: b });
  ok(res, { id: before.id });
});

// ==================== FEE STRUCTURES V2 (Step 3 Additive) ====================

/** GET /api/fees/structures-v2 */
router.get('/structures-v2', authorize('fees.view_all', 'fees.manage'), async (req, res) => {
  const where = new Where().add('deleted_at IS NULL')
    .addIf(req.query.studentType, 'student_type = ?', req.query.studentType)
    .addIf(req.query.roomCategory, 'room_category = ?', req.query.roomCategory)
    .addIf(req.query.academicYear, 'academic_year = ?', req.query.academicYear)
    .addIf(req.query.status, 'status = ?', req.query.status);
  const rows = await db.query(
    `SELECT * FROM fee_structures_v2 ${where.sql} ORDER BY academic_year DESC, student_type, room_category`,
    where.params
  );
  ok(res, rows);
});

/** GET /api/fees/structures-v2/lookup */
router.get('/structures-v2/lookup', async (req, res) => {
  const { studentType, roomCategory, academicYear } = req.query;
  const where = new Where().add('deleted_at IS NULL').add("status = 'active'")
    .addIf(studentType, 'student_type = ?', studentType)
    .addIf(roomCategory, 'room_category = ?', roomCategory)
    .addIf(academicYear, 'academic_year = ?', academicYear);
  const row = await db.one(
    `SELECT * FROM fee_structures_v2 ${where.sql} ORDER BY created_at DESC LIMIT 1`,
    where.params
  );
  ok(res, row || null);
});

/** GET /api/fees/structures-v2/:id */
router.get('/structures-v2/:id', authorize('fees.view_all', 'fees.manage'), async (req, res) => {
  const row = await db.one('SELECT * FROM fee_structures_v2 WHERE id = ? AND deleted_at IS NULL', [req.params.id]);
  if (!row) throw notFound('Fee structure');
  ok(res, row);
});

/** POST /api/fees/structures-v2 */
router.post('/structures-v2', authorize('fees.manage'), validate(structureV2Body), async (req, res) => {
  const b = req.body;
  const calc = computeStructureV2Totals(b);
  const [r] = await db.pool.query(
    `INSERT INTO fee_structures_v2
     (name, student_type, room_category, category_tier, sharing_capacity, academic_year,
      admission_fee, caution_deposit, room_rent, eb_water_charges, mess_charges, per_day_mess_rate, other_charges,
      term1_establishment, term1_eb_water, term1_mess_deposit, term1_total,
      term2_establishment, term2_eb_water, term2_mess_deposit, term2_total,
      total_amount, due_date, status, remarks, created_by)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      b.name, b.studentType, b.roomCategory, b.categoryTier || null, b.sharingCapacity || 3, b.academicYear,
      calc.admissionFee, calc.cautionDeposit, calc.roomRent, calc.ebWaterCharges, calc.messCharges, b.perDayMessRate, calc.otherCharges,
      calc.term1Establishment, calc.term1EbWater, calc.term1MessDeposit, calc.term1Total,
      calc.term2Establishment, calc.term2EbWater, calc.term2MessDeposit, calc.term2Total,
      calc.totalAmount, b.dueDate || null, b.status || 'active', b.remarks || null, req.user.id,
    ]
  );
  await audit(req, {
    action: 'FEE_STRUCTURE_V2_CREATED', module: 'fees', recordId: r.insertId,
    summary: `Created Fee Structure V2 ${b.name} (${b.studentType} - ${b.roomCategory})`,
    newValue: { ...b, ...calc },
  });
  created(res, { id: r.insertId, term1Total: calc.term1Total, term2Total: calc.term2Total, totalAmount: calc.totalAmount });
});

/** PUT /api/fees/structures-v2/:id */
router.put('/structures-v2/:id', authorize('fees.manage'), validate(structureV2Body), async (req, res) => {
  const id = Number(req.params.id);
  const before = await db.one('SELECT * FROM fee_structures_v2 WHERE id = ? AND deleted_at IS NULL', [id]);
  if (!before) throw notFound('Fee structure');
  const b = req.body;
  const calc = computeStructureV2Totals(b);
  await db.query(
    `UPDATE fee_structures_v2
     SET name=?, student_type=?, room_category=?, category_tier=?, sharing_capacity=?, academic_year=?,
         admission_fee=?, caution_deposit=?, room_rent=?, eb_water_charges=?, mess_charges=?, per_day_mess_rate=?, other_charges=?,
         term1_establishment=?, term1_eb_water=?, term1_mess_deposit=?, term1_total=?,
         term2_establishment=?, term2_eb_water=?, term2_mess_deposit=?, term2_total=?,
         total_amount=?, due_date=?, status=?, remarks=?
     WHERE id=?`,
    [
      b.name, b.studentType, b.roomCategory, b.categoryTier || null, b.sharingCapacity || 3, b.academicYear,
      calc.admissionFee, calc.cautionDeposit, calc.roomRent, calc.ebWaterCharges, calc.messCharges, b.perDayMessRate, calc.otherCharges,
      calc.term1Establishment, calc.term1EbWater, calc.term1MessDeposit, calc.term1Total,
      calc.term2Establishment, calc.term2EbWater, calc.term2MessDeposit, calc.term2Total,
      calc.totalAmount, b.dueDate || null, b.status, b.remarks || null, id,
    ]
  );
  await audit(req, {
    action: 'FEE_STRUCTURE_V2_UPDATED', module: 'fees', recordId: id,
    summary: `Updated Fee Structure V2 ${b.name}`,
    oldValue: before,
    newValue: { ...b, ...calc },
  });
  ok(res, { id, term1Total: calc.term1Total, term2Total: calc.term2Total, totalAmount: calc.totalAmount });
});

/** DELETE /api/fees/structures-v2/:id */
router.delete('/structures-v2/:id', authorize('fees.manage'), async (req, res) => {
  const id = Number(req.params.id);
  const before = await db.one('SELECT * FROM fee_structures_v2 WHERE id = ? AND deleted_at IS NULL', [id]);
  if (!before) throw notFound('Fee structure');
  await db.query('UPDATE fee_structures_v2 SET deleted_at = NOW(), status = "archived" WHERE id = ?', [id]);
  await audit(req, {
    action: 'FEE_STRUCTURE_V2_ARCHIVED', module: 'fees', recordId: id,
    summary: `Archived Fee Structure V2 #${id} (${before.name})`,
  });
  ok(res, { id });
});

/**
 * GET /api/fees fee ledger rows with filtered totals.
 * Filters: search (student), departmentId, hostelId, status (paid|partial|pending|overdue|waived), academicYear, from/to (due date)
 */
router.get('/', async (req, res) => {
  if (!isStudent(req.user) && !req.user.permissions.has('fees.view_all')) throw forbidden();
  const q = parseList(req.query, {
    sortable: { due: 'sf.due_date', student: 's.name', balance: '(sf.total_amount - sf.discount - sf.amount_paid)', paid: 'sf.amount_paid' },
    defaultSort: 'due',
    defaultOrder: 'asc',
  });
  const where = new Where()
    .search(q.search, ['s.name', 's.register_number'])
    .addIf(q.departmentId, 's.department_id = ?', q.departmentId)
    .addIf(q.hostelId, 'ra.hostel_id = ?', q.hostelId)
    .addIf(q.status, `${FEE_STATUS_SQL} = ?`, q.status)
    .addIf(q.academicYear, 'sf.academic_year = ?', q.academicYear)
    .addIf(q.from, 'sf.due_date >= ?', q.from)
    .addIf(q.to, 'sf.due_date <= ?', q.to);
  scopeFees(where, req.user);
  const result = await paginate(db, {
    select: `sf.id, sf.student_id, sf.fee_structure_id, sf.fee_structure_v2_id, sf.academic_year, sf.billing_term, sf.total_amount, sf.discount, sf.amount_paid,
             (sf.total_amount - sf.discount - sf.amount_paid) AS balance, sf.due_date, sf.waived, sf.remarks,
             ${FEE_STATUS_SQL} AS status, GREATEST(DATEDIFF(CURDATE(), sf.due_date), 0) AS days_overdue,
             s.name AS student_name, s.register_number, s.phone AS student_phone,
             d.short_name AS department,
             COALESCE(fs2.name, fs.name) AS fee_name,
             h.code AS hostel_code, r.room_number`,
    from: LEDGER_FROM,
    where, ...q,
  });
  const totals = await db.one(
    `SELECT COALESCE(SUM(sf.total_amount - sf.discount),0) AS billed, COALESCE(SUM(sf.amount_paid),0) AS collected,
            COALESCE(SUM(IF(sf.waived = 0, sf.total_amount - sf.discount - sf.amount_paid, 0)),0) AS outstanding,
            COALESCE(SUM(IF(${FEE_STATUS_SQL} = 'overdue', sf.total_amount - sf.discount - sf.amount_paid, 0)),0) AS overdue_amount
       ${LEDGER_FROM} ${where.sql}`, where.params);
  ok(res, result.data, { ...result.meta, totals });
});

/** GET /api/fees/alerts  Fee Risk Alert: overdue, due soon, partial, repeat defaulters */
router.get('/alerts', authorize('fees.view_all'), async (req, res) => {
  const soonDays = await getNumber('fee_due_soon_days');
  const where = new Where().add('sf.waived = 0').add('sf.amount_paid < sf.total_amount - sf.discount');
  scopeFees(where, req.user);
  const rows = await db.query(
    `SELECT sf.id, sf.student_id, s.name AS student_name, s.register_number, d.short_name AS department, h.code AS hostel_code, r.room_number,
            COALESCE(fs2.name, fs.name) AS fee_name, sf.due_date, (sf.total_amount - sf.discount - sf.amount_paid) AS balance, sf.amount_paid,
            ${FEE_STATUS_SQL} AS status, DATEDIFF(sf.due_date, CURDATE()) AS days_to_due
       ${LEDGER_FROM} ${where.sql} ORDER BY sf.due_date`, where.params);
  const repeatWhere = scopeFees(new Where().add('sf.waived = 0').add('sf.due_date < CURDATE()')
    .add('(sf.amount_paid < sf.total_amount - sf.discount OR EXISTS (SELECT 1 FROM payments p WHERE p.student_fee_id = sf.id AND p.paid_at > sf.due_date))'), req.user);
  const repeat = await db.query(
    `SELECT s.id AS student_id, s.name AS student_name, s.register_number, COUNT(*) AS overdue_records
       FROM student_fees sf JOIN students s ON s.id = sf.student_id
       LEFT JOIN room_allocations ra ON ra.student_id = s.id AND ra.status = 'active'
      ${repeatWhere.sql} GROUP BY s.id HAVING COUNT(*) >= 2`, repeatWhere.params);
  ok(res, {
    overdue: rows.filter((r) => r.status === 'overdue'),
    dueSoon: rows.filter((r) => r.status !== 'overdue' && r.days_to_due <= soonDays),
    partial: rows.filter((r) => r.status === 'partial'),
    repeatDefaulters: repeat,
    dueSoonDays: soonDays,
  });
});

// ==================== CONCESSION / SCHOLARSHIP ADJUSTMENTS ====================

/** GET /api/fees/concessions  list concession / scholarship adjustment requests */
router.get('/concessions', authorize('fees.view_all'), async (req, res) => {
  const where = new Where().addIf(req.query.status, 'fcr.status = ?', req.query.status);
  if (!isAdmin(req.user)) {
    where.add('(ra.hostel_id IN (?) OR ra.id IS NULL)', req.user.hostelIds.length ? req.user.hostelIds : [0]);
  }
  const rows = await db.query(
    `SELECT fcr.*, s.name AS student_name, s.register_number, d.short_name AS department,
            sf.total_amount, sf.discount AS current_discount, sf.amount_paid, sf.due_date, sf.waived,
            COALESCE(fs2.name, fs.name) AS fee_name,
            reqU.name AS requested_by_name, revU.name AS reviewed_by_name
       FROM fee_concession_requests fcr
       JOIN student_fees sf ON sf.id = fcr.student_fee_id
       JOIN students s ON s.id = fcr.student_id
       JOIN departments d ON d.id = s.department_id
       LEFT JOIN fee_structures fs ON fs.id = sf.fee_structure_id
       LEFT JOIN fee_structures_v2 fs2 ON fs2.id = sf.fee_structure_v2_id
       LEFT JOIN room_allocations ra ON ra.student_id = s.id AND ra.status = 'active'
       JOIN users reqU ON reqU.id = fcr.requested_by
       LEFT JOIN users revU ON revU.id = fcr.reviewed_by
       ${where.sql}
      ORDER BY FIELD(fcr.status,'pending','approved','rejected'), fcr.created_at DESC`,
    where.params
  );
  ok(res, rows);
});

/** POST /api/fees/:id/concessions  submit a concession / scholarship adjustment request for institutional approval */
router.post('/:id/concessions', authorize('fees.manage'),
  validate(z.object({
    concessionType: z.enum(['scholarship', 'merit', 'financial_aid', 'waiver', 'other']).default('scholarship'),
    requestedDiscount: money.default(0),
    waiveFee: z.boolean().default(false),
    reason: z.string().trim().min(5, 'Please provide justification').max(500),
  }).refine((b) => b.waiveFee || b.requestedDiscount > 0, 'Specify a concession amount or choose full fee waiver')),
  async (req, res) => {
    const sf = await db.one('SELECT sf.*, s.name AS student_name, s.register_number FROM student_fees sf JOIN students s ON s.id = sf.student_id WHERE sf.id = ?', [req.params.id]);
    if (!sf) throw notFound('Student fee');
    const b = req.body;
    const targetDiscount = b.waiveFee ? sf.discount : b.requestedDiscount;
    if (Number(targetDiscount) + Number(sf.amount_paid) > Number(sf.total_amount)) {
      throw conflict('Concession plus amount already paid cannot exceed the fee total', 'INVALID_DISCOUNT');
    }
    const existing = await db.one("SELECT id FROM fee_concession_requests WHERE student_fee_id = ? AND status = 'pending'", [sf.id]);
    if (existing) throw conflict('A pending concession request already exists for this fee', 'CONCESSION_ALREADY_PENDING');

    const [r] = await db.pool.query(
      `INSERT INTO fee_concession_requests (student_fee_id, student_id, concession_type, requested_discount, waive_fee, reason, requested_by)
       VALUES (?,?,?,?,?,?,?)`,
      [sf.id, sf.student_id, b.concessionType, targetDiscount, b.waiveFee ? 1 : 0, b.reason, req.user.id]
    );
    await notify(await adminIds(), {
      type: 'concession_requested',
      title: `Concession approval needed: ${sf.student_name}`,
      message: `${b.concessionType} (${b.waiveFee ? 'Full Waiver' : `₹${targetDiscount}`}) requested by ${req.user.name}: ${b.reason}`,
      link: '/fees?tab=concessions',
    });
    await audit(req, {
      action: 'FEE_CONCESSION_REQUESTED', module: 'fees', recordId: r.insertId,
      summary: `Requested ${b.concessionType} for ${sf.register_number} (${b.waiveFee ? 'Waiver' : `₹${targetDiscount}`})`,
      newValue: b,
    });
    created(res, { id: r.insertId });
  });

/** PATCH /api/fees/concessions/:reqId/approve  institutional approval of a concession / scholarship adjustment */
router.patch('/concessions/:reqId/approve', authorize('fees.concession_approve'),
  validate(z.object({ reviewRemarks: z.string().trim().max(500).optional() })),
  async (req, res) => {
    const out = await db.transaction(async (conn) => {
      const cr = await db.one('SELECT * FROM fee_concession_requests WHERE id = ? FOR UPDATE', [req.params.reqId], conn);
      if (!cr) throw notFound('Concession request');
      if (cr.status !== 'pending') throw conflict(`Concession request is already ${cr.status}`, 'INVALID_TRANSITION');
      const sf = await db.one('SELECT sf.*, s.user_id, s.name AS student_name, s.register_number FROM student_fees sf JOIN students s ON s.id = sf.student_id WHERE sf.id = ? FOR UPDATE', [cr.student_fee_id], conn);
      if (!sf) throw notFound('Student fee');

      const newDiscount = cr.waive_fee ? sf.discount : Number(cr.requested_discount);
      const newWaived = cr.waive_fee ? 1 : sf.waived;
      if (newDiscount + Number(sf.amount_paid) > Number(sf.total_amount)) {
        throw conflict('Concession plus amount already paid exceeds the fee total', 'INVALID_DISCOUNT');
      }

      const note = `${cr.concession_type.toUpperCase()} approved: ${cr.reason}${req.body.reviewRemarks ? ` (${req.body.reviewRemarks})` : ''}`.slice(0, 255);
      await conn.query('UPDATE student_fees SET discount = ?, waived = ?, remarks = ? WHERE id = ?', [newDiscount, newWaived, note, sf.id]);
      await conn.query("UPDATE fee_concession_requests SET status = 'approved', reviewed_by = ?, review_remarks = ?, reviewed_at = NOW() WHERE id = ?",
        [req.user.id, req.body.reviewRemarks || 'Approved', cr.id]);

      await notify([sf.user_id, cr.requested_by], {
        type: 'concession_approved',
        title: `Fee concession approved (${sf.student_name})`,
        message: `${cr.concession_type}: ${cr.waive_fee ? 'Fee waived' : `₹${newDiscount} discount applied`}.`,
        link: '/my/fees',
      }, conn);
      await audit(req, {
        action: 'FEE_CONCESSION_APPROVED', module: 'fees', recordId: cr.id,
        summary: `Approved ${cr.concession_type} for ${sf.register_number} (${cr.waive_fee ? 'Waiver' : `₹${newDiscount}`})`,
        oldValue: { discount: sf.discount, waived: sf.waived },
        newValue: { discount: newDiscount, waived: newWaived, reviewRemarks: req.body.reviewRemarks },
      }, conn);
      return { id: cr.id, status: 'approved', discount: newDiscount, waived: Boolean(newWaived) };
    });
    ok(res, out);
  });

/** PATCH /api/fees/concessions/:reqId/reject */
router.patch('/concessions/:reqId/reject', authorize('fees.concession_approve'),
  validate(z.object({ reviewRemarks: z.string().trim().min(3, 'Provide rejection remarks').max(500) })),
  async (req, res) => {
    const cr = await db.one('SELECT * FROM fee_concession_requests WHERE id = ?', [req.params.reqId]);
    if (!cr) throw notFound('Concession request');
    if (cr.status !== 'pending') throw conflict(`Concession request is already ${cr.status}`, 'INVALID_TRANSITION');
    await db.query("UPDATE fee_concession_requests SET status = 'rejected', reviewed_by = ?, review_remarks = ?, reviewed_at = NOW() WHERE id = ?",
      [req.user.id, req.body.reviewRemarks, cr.id]);
    await notify(cr.requested_by, {
      type: 'concession_rejected',
      title: 'Fee concession request rejected',
      message: `${cr.concession_type} request #${cr.id} was rejected: ${req.body.reviewRemarks}`,
      link: '/fees?tab=concessions',
    });
    await audit(req, { action: 'FEE_CONCESSION_REJECTED', module: 'fees', recordId: cr.id, summary: `Rejected concession #${cr.id}: ${req.body.reviewRemarks}` });
    ok(res, { id: cr.id, status: 'rejected' });
  });

async function handleAssign(req, res) {
  const b = req.body;
  const isV2 = Boolean(b.feeStructureV2Id);
  const fs = isV2
    ? await db.one("SELECT * FROM fee_structures_v2 WHERE id = ? AND status = 'active' AND deleted_at IS NULL", [b.feeStructureV2Id])
    : await db.one("SELECT * FROM fee_structures WHERE id = ? AND status = 'active'", [b.feeStructureId]);
  if (!fs) throw notFound('Active fee structure');
  const billingTerm = isV2 ? (b.billingTerm || 'annual') : 'annual';
  const assignedAmount = isV2 ? computeV2TermAmount(fs, billingTerm) : Number(fs.total_amount);
  if (b.discount > assignedAmount) throw badRequest('Discount cannot exceed the fee total', 'INVALID_DISCOUNT');

  let students;
  if (b.allResidents) {
    if (isV2) {
      students = await db.query(
        `SELECT s.id, s.user_id FROM students s
           JOIN room_allocations ra ON ra.student_id = s.id AND ra.status = 'active'
           JOIN rooms r ON r.id = ra.room_id
          WHERE s.student_type = ? AND r.room_category = ? AND s.deleted_at IS NULL`,
        [fs.student_type, fs.room_category]
      );
    } else {
      students = await db.query(
        `SELECT s.id, s.user_id FROM students s JOIN room_allocations ra ON ra.student_id = s.id AND ra.status = 'active'
           JOIN rooms r ON r.id = ra.room_id
          WHERE (? IS NULL OR ra.hostel_id = ?) AND (? IS NULL OR r.room_type = ?)`,
        [fs.hostel_id, fs.hostel_id, fs.room_type, fs.room_type]
      );
    }
  } else {
    students = await db.query('SELECT id, user_id FROM students WHERE id IN (?) AND deleted_at IS NULL', [b.studentIds]);
    if (students.length !== new Set(b.studentIds).size) throw badRequest('One or more students do not exist', 'INVALID_STUDENT');
  }

  const dueDate = b.dueDate || fs.due_date || new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
  const termNote = isV2 ? `${TERM_LABELS[billingTerm] || billingTerm}` : null;
  const remarksText = [termNote, b.remarks].filter(Boolean).join(' · ').slice(0, 255) || null;
  const result = await db.transaction(async (conn) => {
    let assigned = 0;
    const assignedUsers = [];
    for (const s of students) {
      if (isV2) {
        const exists = await db.one(
          'SELECT id FROM student_fees WHERE student_id = ? AND fee_structure_v2_id = ? AND billing_term = ?',
          [s.id, fs.id, billingTerm],
          conn
        );
        if (exists) continue;
        const [r] = await conn.query(
          `INSERT INTO student_fees (student_id, fee_structure_id, fee_structure_v2_id, academic_year, billing_term, total_amount, discount, due_date, remarks, assigned_by)
           VALUES (?,NULL,?,?,?,?,?,?,?,?)`,
          [s.id, fs.id, fs.academic_year, billingTerm, assignedAmount, b.discount, dueDate, remarksText, req.user.id]
        );
        if (r.affectedRows) { assigned += 1; assignedUsers.push(s.user_id); }
      } else {
        const [r] = await conn.query(
          `INSERT IGNORE INTO student_fees (student_id, fee_structure_id, academic_year, billing_term, total_amount, discount, due_date, remarks, assigned_by)
           VALUES (?,?,?,?,?,?,?,?,?)`,
          [s.id, fs.id, fs.academic_year, 'annual', assignedAmount, b.discount, dueDate, remarksText, req.user.id]
        );
        if (r.affectedRows) { assigned += 1; assignedUsers.push(s.user_id); }
      }
    }
    if (assigned) {
      const ids = students.map((s) => s.id);
      const apps = await db.query(
        "SELECT id, status FROM hostel_applications WHERE student_id IN (?) AND status = 'approved' AND academic_year = ?", [ids, fs.academic_year], conn);
      for (const a of apps) {
        await conn.query("UPDATE hostel_applications SET status = 'fee_assigned' WHERE id = ?", [a.id]);
        await conn.query("INSERT INTO application_status_history (application_id, from_status, to_status, changed_by, remarks) VALUES (?,?,?,?,?)",
          [a.id, a.status, 'fee_assigned', req.user.id, `Fee ${fs.name} assigned`]);
      }
    }
    await notify(assignedUsers, {
      type: 'fee_assigned', title: 'Hostel fee assigned',
      message: `${fs.name}${isV2 ? ` (${TERM_LABELS[billingTerm]})` : ''} (₹${Number(assignedAmount - b.discount).toLocaleString('en-IN')}) is due by ${dueDate}.`, link: '/my/fees',
    }, conn);
    await audit(req, { action: 'FEE_ASSIGNED', module: 'fees', recordId: fs.id, summary: `Assigned ${fs.name} (${billingTerm}) to ${assigned} student(s)`, newValue: { ...b, billingTerm, assignedAmount, assigned } }, conn);
    return { assigned, skipped: students.length - assigned, billingTerm, assignedAmount };
  });
  ok(res, result);
}

const assignValidation = validate(z.object({
  feeStructureId: z.coerce.number().int().positive().optional(),
  feeStructureV2Id: z.coerce.number().int().positive().optional(),
  billingTerm: z.enum(['annual', 'term1', 'term2', 'renewal_term1']).default('annual'),
  allResidents: z.boolean().default(false),
  studentIds: z.array(z.coerce.number().int().positive()).optional(),
  discount: money.default(0),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  remarks: z.string().trim().max(255).optional(),
})
  .refine((b) => Boolean(b.feeStructureId) !== Boolean(b.feeStructureV2Id), 'Select either a V1 or V2 fee structure')
  .refine((b) => b.allResidents || (b.studentIds && b.studentIds.length), 'Select students or choose all residents'));

/** POST /api/fees/assign and POST /api/fees  Batch-assign or student-wise assign a fee structure */
router.post('/assign', authorize('fees.manage'), assignValidation, handleAssign);
router.post('/', authorize('fees.manage'), assignValidation, handleAssign);

/** POST /api/fees/:id/adjust  { discount?, waived?, dueDate?, remarks }  (direct adjustment by authorized approver) */
router.post('/:id/adjust', authorize('fees.concession_approve', 'fees.manage'),
  validate(z.object({ discount: money.optional(), waived: z.boolean().optional(), dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), remarks: z.string().trim().min(3).max(255) })),
  async (req, res) => {
    const before = await db.one('SELECT * FROM student_fees WHERE id = ?', [req.params.id]);
    if (!before) throw notFound('Student fee');
    const b = req.body;
    const discount = b.discount ?? before.discount;
    if (discount + before.amount_paid > before.total_amount) throw conflict('Discount plus amount already paid cannot exceed the fee total', 'INVALID_DISCOUNT');
    await db.query('UPDATE student_fees SET discount = ?, waived = ?, due_date = ?, remarks = ? WHERE id = ?',
      [discount, b.waived ?? before.waived, b.dueDate ?? before.due_date, b.remarks, before.id]);
    await audit(req, { action: 'FEE_ADJUSTED', module: 'fees', recordId: before.id, summary: b.remarks, oldValue: before, newValue: b });
    ok(res, { id: before.id });
  });

/** GET /api/fees/ledger/:studentId  full fee ledger with payment history */
router.get('/ledger/:studentId', async (req, res) => {
  const studentId = Number(req.params.studentId);
  if (isStudent(req.user) ? req.user.studentId !== studentId : !req.user.permissions.has('fees.view_all')) throw forbidden();
  const student = await db.one(
    `SELECT s.id, s.name, s.register_number, d.short_name AS department, s.year_of_study FROM students s
       JOIN departments d ON d.id = s.department_id WHERE s.id = ?`, [studentId]);
  if (!student) throw notFound('Student');
  const [fees, payments] = await Promise.all([
    db.query(
      `SELECT sf.*, COALESCE(fs2.name, fs.name) AS fee_name,
              fs.hostel_fee, fs.mess_fee, fs.maintenance_fee, fs.security_deposit, fs.other_fee,
              fs2.category_tier, fs2.sharing_capacity, fs2.admission_fee, fs2.caution_deposit, fs2.room_rent, fs2.eb_water_charges, fs2.mess_charges, fs2.other_charges,
              fs2.term1_establishment, fs2.term1_eb_water, fs2.term1_mess_deposit, fs2.term1_total,
              fs2.term2_establishment, fs2.term2_eb_water, fs2.term2_mess_deposit, fs2.term2_total,
              (sf.total_amount - sf.discount - sf.amount_paid) AS balance, ${FEE_STATUS_SQL} AS status
         FROM student_fees sf
         LEFT JOIN fee_structures fs ON fs.id = sf.fee_structure_id
         LEFT JOIN fee_structures_v2 fs2 ON fs2.id = sf.fee_structure_v2_id
        WHERE sf.student_id = ? ORDER BY sf.due_date DESC`, [studentId]),
    db.query(
      `SELECT p.id, p.receipt_number, p.amount, p.payment_mode, p.transaction_id, p.paid_at, p.remarks,
              COALESCE(fs2.name, fs.name) AS fee_name, u.name AS recorded_by
         FROM payments p
         JOIN student_fees sf ON sf.id = p.student_fee_id
         LEFT JOIN fee_structures fs ON fs.id = sf.fee_structure_id
         LEFT JOIN fee_structures_v2 fs2 ON fs2.id = sf.fee_structure_v2_id
         LEFT JOIN users u ON u.id = p.recorded_by WHERE p.student_id = ? ORDER BY p.paid_at DESC`, [studentId]),
  ]);
  const totals = fees.reduce((a, f) => ({ billed: a.billed + f.total_amount - f.discount, paid: a.paid + f.amount_paid, due: a.due + (f.waived ? 0 : f.balance) }), { billed: 0, paid: 0, due: 0 });
  ok(res, { student, fees, payments, totals });
});

module.exports = router;
