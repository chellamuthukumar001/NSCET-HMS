const router = require('express').Router();
const PDFDocument = require('pdfkit');
const { z } = require('zod');
const db = require('../../config/db');
const { authenticate, authorize } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const { forbidden, badRequest, notFound } = require('../../utils/AppError');
const { ok, created, paged } = require('../../utils/respond');
const { parseList, Where, paginate } = require('../../utils/list');
const { audit } = require('../../services/audit');
const { isStudent, isAdmin } = require('../../utils/scope');
const { recordPayment, FEE_STATUS_SQL } = require('./fees.service');

router.use(authenticate);

function buildReceiptPdf(p) {
  return new Promise((resolve) => {
    const doc = new PDFDocument({ size: 'A4', margin: 45 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));

    // Header banner
    doc.rect(45, 42, 505, 58).fill('#0f172a');
    doc.fillColor('#ffffff').fontSize(13).font('Helvetica-Bold')
      .text('NADAR SARASWATHI COLLEGE OF ENGINEERING & TECHNOLOGY', 58, 52, { width: 480 });
    doc.fontSize(9).font('Helvetica').fillColor('#cbd5e1')
      .text('Integrated Hostel Management System  |  Official Hostel Fee Payment Receipt', 58, 72);

    doc.moveDown(2.2);
    doc.fillColor('#0f172a').fontSize(14).font('Helvetica-Bold').text('FEE PAYMENT RECEIPT', { align: 'center' });
    doc.moveDown(0.5);

    // Receipt meta box
    const topY = doc.y;
    doc.rect(45, topY, 505, 52).fillAndStroke('#f8fafc', '#cbd5e1');
    doc.fillColor('#334155').fontSize(9).font('Helvetica-Bold')
      .text('Receipt No:', 58, topY + 11)
      .text('Payment Date:', 310, topY + 11)
      .text('Transaction ID:', 58, topY + 30)
      .text('Payment Mode:', 310, topY + 30);
    doc.fillColor('#0f172a').font('Helvetica')
      .text(p.receipt_number, 130, topY + 11)
      .text(String(p.paid_at), 390, topY + 11)
      .text(p.transaction_id, 130, topY + 30)
      .text(String(p.payment_mode).toUpperCase(), 390, topY + 30);

    doc.y = topY + 68;

    // Student Details
    doc.fontSize(10.5).font('Helvetica-Bold').fillColor('#1e3a8a').text('STUDENT & HOSTEL DETAILS');
    doc.moveTo(45, doc.y + 2).lineTo(550, doc.y + 2).stroke('#cbd5e1');
    doc.moveDown(0.5);
    const details = [
      ['Student Name', p.student_name],
      ['Register / Admission No', p.register_number],
      ['Department / Wing', p.department_name || p.department || '-'],
      ['Hostel & Room', p.hostel_name ? `${p.hostel_name} (${p.room_number ? `Room ${p.room_number}` : 'Assigned'})` : 'Not yet allocated'],
      ['Fee Head', `${p.fee_name} (${p.academic_year})`],
    ];
    doc.fontSize(9.5).font('Helvetica');
    details.forEach(([k, v]) => {
      const y = doc.y;
      doc.fillColor('#475569').text(k, 50, y, { width: 170 });
      doc.fillColor('#0f172a').font('Helvetica-Bold').text(String(v || '-'), 230, y, { width: 310 });
      doc.font('Helvetica').moveDown(0.35);
    });

    doc.moveDown(0.6);
    doc.fontSize(10.5).font('Helvetica-Bold').fillColor('#1e3a8a').text('PAYMENT SUMMARY');
    doc.moveTo(45, doc.y + 2).lineTo(550, doc.y + 2).stroke('#cbd5e1');
    doc.moveDown(0.5);

    const netFee = Number(p.total_amount || 0) - Number(p.discount || 0);
    const balanceAfter = Math.max(0, netFee - Number(p.amount_paid || 0));
    const rows = [
      ['Gross Fee Amount', `Rs. ${Number(p.total_amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`],
      ['Concession / Scholarship', `Rs. ${Number(p.discount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`],
      ['Net Payable Fee', `Rs. ${netFee.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`],
      ['Amount Paid (This Receipt)', `Rs. ${Number(p.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`],
      ['Total Paid to Date', `Rs. ${Number(p.amount_paid || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`],
      ['Outstanding Balance', `Rs. ${balanceAfter.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`],
      ['Current Fee Status', String(p.fee_status || '').toUpperCase()],
    ];

    rows.forEach(([k, v], idx) => {
      const y = doc.y;
      if (idx === 3) {
        doc.rect(45, y - 3, 505, 19).fill('#ecfdf5');
        doc.fillColor('#065f46').font('Helvetica-Bold');
      } else {
        doc.fillColor('#334155').font('Helvetica');
      }
      doc.fontSize(9.5).text(k, 52, y, { width: 260 });
      doc.font('Helvetica-Bold').text(v, 330, y, { width: 210, align: 'right' });
      doc.moveDown(0.45);
    });

    if (p.remarks) {
      doc.moveDown(0.5);
      doc.fontSize(9).font('Helvetica').fillColor('#475569').text(`Remarks: ${p.remarks}`);
    }

    doc.moveDown(2);
    const sigY = doc.y;
    doc.fontSize(9).fillColor('#334155')
      .text(`Recorded By: ${p.recorded_by || 'Accounts / System'}`, 50, sigY)
      .text('Authorised Signatory', 400, sigY, { width: 145, align: 'right' });

    doc.fontSize(8).fillColor('#94a3b8')
      .text('This is an electronically generated receipt from the NSCET Hostel Management System.', 45, 760, { width: 505, align: 'center' });
    doc.end();
  });
}

/**
 * POST /api/payments
 * { studentFeeId, amount, paymentMode, transactionId, paidAt?, remarks? }
 * Errors: OVERPAYMENT (422), DUPLICATE_TRANSACTION (409), FEE_ALREADY_PAID (409)
 */
router.post('/', authorize('payments.record'),
  validate(z.object({
    studentFeeId: z.coerce.number().int().positive(),
    amount: z.coerce.number().positive('Amount must be greater than zero').max(10_000_000).multipleOf(0.01),
    paymentMode: z.enum(['cash', 'upi', 'card', 'netbanking', 'dd', 'cheque']),
    transactionId: z.string().trim().min(4).max(60).regex(/^[A-Za-z0-9\-/_]+$/, 'Transaction ID may contain letters, digits, - / _'),
    paidAt: z.string().regex(/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}(:\d{2})?)?$/).optional(),
    remarks: z.string().trim().max(255).optional(),
  })),
  async (req, res) => {
    const b = req.body;
    if (b.paidAt && new Date(b.paidAt.replace(' ', 'T')) > new Date()) throw badRequest('Payment date cannot be in the future', 'INVALID_DATE');
    const out = await recordPayment(req, b, (conn, { paymentId, fee, balance, newBalance }) => audit(req, {
      action: 'PAYMENT_RECORDED', module: 'fees', recordId: paymentId,
      summary: `₹${b.amount} (${b.paymentMode}, ${b.transactionId}) from ${fee.register_number} - ${fee.student_name}`,
      oldValue: { balance }, newValue: { ...b, balance: newBalance },
    }, conn));
    created(res, out);
  });

/** GET /api/payments  payment register (collection report). Filters: search, mode, from/to */
router.get('/', authorize('fees.view_all'), async (req, res) => {
  const q = parseList(req.query, { sortable: { date: 'p.paid_at', amount: 'p.amount' }, defaultSort: 'date' });
  const where = new Where()
    .search(q.search, ['s.name', 's.register_number', 'p.transaction_id', 'p.receipt_number'])
    .addIf(q.mode, 'p.payment_mode = ?', q.mode)
    .addIf(q.from, 'p.paid_at >= ?', q.from)
    .addIf(q.to, 'p.paid_at < DATE_ADD(?, INTERVAL 1 DAY)', q.to);
  if (!isAdmin(req.user)) where.add('(ra.hostel_id IN (?) OR ra.id IS NULL)', req.user.hostelIds.length ? req.user.hostelIds : [0]);
  paged(res, await paginate(db, {
    select: `p.id, p.receipt_number, p.amount, p.payment_mode, p.transaction_id, p.paid_at, s.id AS student_id, s.name AS student_name,
             s.register_number, COALESCE(fs2.name, fs.name) AS fee_name, u.name AS recorded_by`,
    from: `FROM payments p JOIN students s ON s.id = p.student_id JOIN student_fees sf ON sf.id = p.student_fee_id
           LEFT JOIN fee_structures fs ON fs.id = sf.fee_structure_id LEFT JOIN fee_structures_v2 fs2 ON fs2.id = sf.fee_structure_v2_id LEFT JOIN users u ON u.id = p.recorded_by
           LEFT JOIN room_allocations ra ON ra.student_id = s.id AND ra.status = 'active'`,
    where, ...q,
  }));
});

/** GET /api/payments/:id/receipt  downloadable PDF fee receipt */
router.get('/:id/receipt', async (req, res) => {
  const paymentId = Number(req.params.id);
  const p = await db.one(
    `SELECT p.*, sf.academic_year, sf.total_amount, sf.discount, sf.amount_paid, ${FEE_STATUS_SQL} AS fee_status,
            s.name AS student_name, s.register_number, d.short_name AS department, d.name AS department_name,
            COALESCE(fs2.name, fs.name) AS fee_name, h.name AS hostel_name, r.room_number, u.name AS recorded_by
       FROM payments p
       JOIN student_fees sf ON sf.id = p.student_fee_id
       JOIN students s ON s.id = p.student_id
       JOIN departments d ON d.id = s.department_id
       LEFT JOIN fee_structures fs ON fs.id = sf.fee_structure_id
       LEFT JOIN fee_structures_v2 fs2 ON fs2.id = sf.fee_structure_v2_id
       LEFT JOIN room_allocations ra ON ra.student_id = s.id AND ra.status = 'active'
       LEFT JOIN hostels h ON h.id = ra.hostel_id
       LEFT JOIN rooms r ON r.id = ra.room_id
       LEFT JOIN users u ON u.id = p.recorded_by
      WHERE p.id = ?`,
    [paymentId]
  );
  if (!p) throw notFound('Payment');

  const isOwnerStudent = isStudent(req.user) && req.user.studentId === p.student_id;
  const isLinkedParent = req.user.role === 'parent' && req.user.childIds?.includes(p.student_id);
  const hasStaffPerm = req.user.permissions.has('fees.view_all');
  if (!isOwnerStudent && !isLinkedParent && !hasStaffPerm) throw forbidden();

  const pdf = await buildReceiptPdf(p);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="receipt-${p.receipt_number}.pdf"`);
  res.send(pdf);
});

/** GET /api/payments/:studentId */
router.get('/:studentId', async (req, res) => {
  const studentId = Number(req.params.studentId);
  if (isStudent(req.user) ? req.user.studentId !== studentId : !req.user.permissions.has('fees.view_all')) throw forbidden();
  ok(res, await db.query(
    `SELECT p.id, p.receipt_number, p.amount, p.payment_mode, p.transaction_id, p.paid_at, p.remarks, COALESCE(fs2.name, fs.name) AS fee_name
       FROM payments p JOIN student_fees sf ON sf.id = p.student_fee_id LEFT JOIN fee_structures fs ON fs.id = sf.fee_structure_id LEFT JOIN fee_structures_v2 fs2 ON fs2.id = sf.fee_structure_v2_id
      WHERE p.student_id = ? ORDER BY p.paid_at DESC`, [studentId]));
});

module.exports = router;
