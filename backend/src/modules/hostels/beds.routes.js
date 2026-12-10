const router = require('express').Router();
const { z } = require('zod');
const db = require('../../config/db');
const { authenticate, authorize } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const { notFound, conflict } = require('../../utils/AppError');
const { ok } = require('../../utils/respond');
const { Where } = require('../../utils/list');
const { audit } = require('../../services/audit');
const { scopeHostel, assertHostelAccess } = require('../../utils/scope');

router.use(authenticate);

/** GET /api/beds/available  ?hostelId&roomType&roomCategory&gender&roomId - free beds in active rooms of active hostels */
router.get('/available', authorize('allocations.manage', 'hostels.view'), async (req, res) => {
  const where = new Where().add("b.status = 'available'").add("r.status = 'active'").add("h.status = 'active'").add('r.deleted_at IS NULL')
    .addIf(req.query.hostelId, 'r.hostel_id = ?', req.query.hostelId)
    .addIf(req.query.roomId, 'r.id = ?', req.query.roomId)
    .addIf(req.query.roomType, 'r.room_type = ?', req.query.roomType)
    .addIf(req.query.roomCategory, 'r.room_category = ?', req.query.roomCategory)
    .addIf(req.query.gender, "h.gender IN (?, 'co-ed')", req.query.gender);
  scopeHostel(where, req.user, 'r.hostel_id');
  ok(res, await db.query(
    `SELECT b.id, b.bed_code, b.bed_number, r.id AS room_id, r.room_number, r.room_type, r.room_category, r.capacity, r.current_occupancy, r.is_ac, r.attached_bath, r.annual_fee,
            h.id AS hostel_id, h.name AS hostel_name, h.code AS hostel_code, h.gender, f.floor_number, f.label AS floor_label
       FROM beds b JOIN rooms r ON r.id = b.room_id JOIN hostels h ON h.id = r.hostel_id JOIN floors f ON f.id = r.floor_id
       ${where.sql} ORDER BY h.code, f.floor_number, r.room_number, b.bed_number LIMIT 500`, where.params));
});

/**
 * GET /api/beds/map  Live Bed Availability Map: hostel -> floor -> room -> bed.
 * Filters: hostelId, floor, roomType, roomCategory, gender, capacity, bedStatus, availableOnly=true, search
 */
router.get('/map', authorize('hostels.view', 'allocations.manage'), async (req, res) => {
  const where = new Where().add('r.deleted_at IS NULL').add('h.deleted_at IS NULL')
    .addIf(req.query.hostelId, 'h.id = ?', req.query.hostelId)
    .addIf(req.query.floor, 'f.floor_number = ?', req.query.floor)
    .addIf(req.query.roomType, 'r.room_type = ?', req.query.roomType)
    .addIf(req.query.roomCategory, 'r.room_category = ?', req.query.roomCategory)
    .addIf(req.query.gender, 'h.gender = ?', req.query.gender)
    .addIf(req.query.capacity, 'r.capacity = ?', req.query.capacity);
  if (req.query.availableOnly === 'true') {
    where.add("r.status = 'active' AND EXISTS (SELECT 1 FROM beds x WHERE x.room_id = r.id AND x.status = 'available')");
  }
  const bs = req.query.bedStatus;
  if (bs === 'available') {
    where.add("r.status = 'active' AND EXISTS (SELECT 1 FROM beds xb WHERE xb.room_id = r.id AND xb.status = 'available')");
  } else if (bs === 'maintenance') {
    where.add("EXISTS (SELECT 1 FROM beds xb WHERE xb.room_id = r.id AND (xb.status = 'maintenance' OR (xb.status = 'available' AND r.status <> 'active')))");
  } else if (['occupied', 'reserved', 'blocked'].includes(bs)) {
    where.add('EXISTS (SELECT 1 FROM beds xb WHERE xb.room_id = r.id AND xb.status = ?)', bs);
  }
  const qSearch = String(req.query.search || '').trim();
  if (qSearch) {
    const like = `%${qSearch}%`;
    where.add(
      `EXISTS (
         SELECT 1 FROM beds xb
         LEFT JOIN room_allocations xra ON xra.bed_id = xb.id AND xra.status = 'active'
         LEFT JOIN students xs ON xs.id = xra.student_id
         WHERE xb.room_id = r.id AND (r.room_number LIKE ? OR xb.bed_code LIKE ? OR xs.name LIKE ? OR xs.register_number LIKE ?)
       )`,
      like, like, like, like,
    );
  }
  scopeHostel(where, req.user, 'h.id');
  const rows = await db.query(
    `SELECT h.id AS hostel_id, h.code AS hostel_code, h.name AS hostel_name, h.gender,
            f.id AS floor_id, f.floor_number, f.label AS floor_label,
            r.id AS room_id, r.room_number, r.room_type, r.room_category, r.capacity, r.current_occupancy, r.status AS room_status, r.status_reason, r.is_ac, r.attached_bath, r.annual_fee,
            b.id AS bed_id, b.bed_number, b.bed_code, b.status AS bed_status,
            ra.id AS allocation_id, ra.allocated_at,
            s.id AS student_id, s.name AS student_name, s.register_number, s.photo_url, s.phone AS student_phone,
            d.short_name AS department, s.year_of_study
       FROM hostels h
       JOIN floors f ON f.hostel_id = h.id
       JOIN rooms r ON r.floor_id = f.id
       JOIN beds b ON b.room_id = r.id
       LEFT JOIN room_allocations ra ON ra.bed_id = b.id AND ra.status = 'active'
       LEFT JOIN students s ON s.id = ra.student_id
       LEFT JOIN departments d ON d.id = s.department_id
       ${where.sql}
      ORDER BY h.code, f.floor_number, r.room_number, b.bed_number`, where.params);

  const emptySummary = () => ({ total: 0, available: 0, occupied: 0, reserved: 0, maintenance: 0, blocked: 0 });
  const hostels = new Map();
  const summary = emptySummary();

  for (const row of rows) {
    if (!hostels.has(row.hostel_id)) {
      hostels.set(row.hostel_id, {
        id: row.hostel_id, code: row.hostel_code, name: row.hostel_name, gender: row.gender,
        summary: emptySummary(), floors: new Map(),
      });
    }
    const h = hostels.get(row.hostel_id);
    if (!h.floors.has(row.floor_id)) {
      h.floors.set(row.floor_id, {
        id: row.floor_id, number: row.floor_number, label: row.floor_label,
        summary: emptySummary(), rooms: new Map(),
      });
    }
    const f = h.floors.get(row.floor_id);
    if (!f.rooms.has(row.room_id)) {
      f.rooms.set(row.room_id, {
        id: row.room_id, number: row.room_number, type: row.room_type, category: row.room_category || (row.is_ac ? 'AC Room' : (row.attached_bath ? 'Attached Toilet' : 'Normal Room')),
        capacity: row.capacity, occupancy: row.current_occupancy, annualFee: row.annual_fee !== null && row.annual_fee !== undefined ? Number(row.annual_fee) : null,
        status: row.room_status, statusReason: row.status_reason, isAc: !!row.is_ac, attachedBath: !!row.attached_bath, beds: [],
      });
    }
    // A free bed in a non-active room is not allocatable, so present it with the room's status.
    const effective = row.bed_status === 'available' && row.room_status !== 'active' ? 'maintenance' : row.bed_status;
    f.rooms.get(row.room_id).beds.push({
      id: row.bed_id, number: row.bed_number, code: row.bed_code, status: effective,
      allocationId: row.allocation_id || null,
      allocatedAt: row.allocated_at || null,
      student: row.student_id ? {
        id: row.student_id, name: row.student_name, registerNumber: row.register_number,
        photoUrl: row.photo_url || null, phone: row.student_phone || null,
        department: row.department, year: row.year_of_study,
      } : null,
    });
    summary.total += 1;
    summary[effective] += 1;
    h.summary.total += 1;
    h.summary[effective] += 1;
    f.summary.total += 1;
    f.summary[effective] += 1;
  }
  const calcOcc = (s) => {
    const usable = s.occupied + s.available + s.reserved;
    return usable ? Math.round((s.occupied * 1000) / usable) / 10 : 0;
  };
  const data = [...hostels.values()].map((h) => ({
    ...h,
    occupancyPct: calcOcc(h.summary),
    floors: [...h.floors.values()].map((f) => ({
      ...f,
      occupancyPct: calcOcc(f.summary),
      rooms: [...f.rooms.values()],
    })),
  }));
  ok(res, { summary, occupancyPct: calcOcc(summary), hostels: data });
});

/** GET /api/beds/:id/history  individual bed metadata & historical allocations */
router.get('/:id/history', authorize('hostels.view', 'allocations.manage'), async (req, res) => {
  const bed = await db.one(
    `SELECT b.id, b.bed_number, b.bed_code, b.status, r.id AS room_id, r.room_number, r.room_type, r.room_category, r.hostel_id, h.code AS hostel_code, h.name AS hostel_name
       FROM beds b JOIN rooms r ON r.id = b.room_id JOIN hostels h ON h.id = r.hostel_id WHERE b.id = ?`, [req.params.id]);
  if (!bed) throw notFound('Bed');
  assertHostelAccess(req.user, bed.hostel_id);
  const history = await db.query(
    `SELECT ra.id, ra.status, ra.allocated_at, ra.ended_at, ra.end_reason, ra.academic_year,
            s.id AS student_id, s.name AS student_name, s.register_number, d.short_name AS department, s.year_of_study
       FROM room_allocations ra JOIN students s ON s.id = ra.student_id JOIN departments d ON d.id = s.department_id
      WHERE ra.bed_id = ? ORDER BY ra.allocated_at DESC LIMIT 50`, [bed.id]);
  ok(res, { bed, history });
});

/** PATCH /api/beds/:id/status  { status: available|reserved|maintenance|blocked, reason } (occupied is set only by allocation) */
router.patch('/:id/status', authorize('hostels.manage'),
  validate(z.object({ status: z.enum(['available', 'reserved', 'maintenance', 'blocked']), reason: z.string().trim().min(3).max(255) })),
  async (req, res) => {
    const out = await db.transaction(async (conn) => {
      const bed = await db.one(
        'SELECT b.*, r.hostel_id, r.status AS room_status FROM beds b JOIN rooms r ON r.id = b.room_id WHERE b.id = ? FOR UPDATE', [req.params.id], conn);
      if (!bed) throw notFound('Bed');
      assertHostelAccess(req.user, bed.hostel_id);
      if (bed.status === 'occupied') throw conflict('Bed is occupied. Vacate or transfer the student first.', 'BED_ALREADY_OCCUPIED');
      if (req.body.status === 'available' && bed.room_status !== 'active') throw conflict('The room is not active; reactivate the room first', 'ROOM_NOT_ACTIVE');
      await conn.query('UPDATE beds SET status = ? WHERE id = ?', [req.body.status, bed.id]);
      await audit(req, { action: 'BED_STATUS_CHANGED', module: 'beds', recordId: bed.id, summary: `Bed ${bed.bed_code}: ${bed.status} → ${req.body.status} (${req.body.reason})`, oldValue: { status: bed.status }, newValue: req.body }, conn);
      return { id: bed.id, status: req.body.status };
    });
    ok(res, out);
  });

module.exports = router;
