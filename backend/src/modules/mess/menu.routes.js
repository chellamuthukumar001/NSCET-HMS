const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../config/db');
const { authenticate } = require('../../middleware/auth');
const { ok, created } = require('../../utils/respond');
const { notFound, forbidden } = require('../../utils/AppError');
const { audit } = require('../../services/audit');
const { toDateStr } = require('../../utils/helpers');

router.use(authenticate);

// Step 7: Mess Billing Routes
router.use('/billing', require('./billing.routes'));

const MEALS = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function isStaffOrAdmin(user) {
  return ['super_admin', 'hostel_admin', 'warden', 'staff'].includes(user.role);
}

const menuRouter = express.Router();

/**
 * GET /api/mess/menu/today (and /api/mess/today)
 * Returns today's meals combining default weekly menu with date overrides created by hostel admin/staff.
 */
menuRouter.get('/today', async (req, res) => {
  const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().parse(req.query.date);
  const today = dateStr || toDateStr();
  const [y, m, d] = today.split('-').map(Number);
  const dayName = DAYS[new Date(y, m - 1, d).getDay()];

  const [weekly, overrides] = await Promise.all([
    db.query('SELECT day_of_week, meal_type, items FROM mess_menu_weekly WHERE day_of_week = ?', [dayName]),
    db.query(
      `SELECT mmo.id, mmo.override_date, mmo.meal_type, mmo.items, mmo.reason, u.name AS created_by_name
         FROM mess_menu_overrides mmo
         LEFT JOIN users u ON u.id = mmo.created_by
        WHERE mmo.override_date = ?`,
      [today],
    ),
  ]);

  const overrideMap = new Map();
  overrides.forEach((o) => overrideMap.set(o.meal_type, o));

  const weeklyMap = new Map();
  weekly.forEach((w) => weeklyMap.set(w.meal_type, w.items));

  const meals = MEALS.map((mealType) => {
    const override = overrideMap.get(mealType);
    if (override) {
      return {
        mealType,
        items: override.items,
        isOverride: true,
        overrideId: override.id,
        reason: override.reason,
        createdByName: override.created_by_name || 'Hostel Admin',
      };
    }
    return {
      mealType,
      items: weeklyMap.get(mealType) || 'Not specified',
      isOverride: false,
      reason: null,
      createdByName: null,
    };
  });

  ok(res, {
    date: today,
    dayOfWeek: dayName,
    meals,
  });
});

/**
 * POST /api/mess/menu/today (and /api/mess/today)
 * Hostel admin / warden publishes or updates all meals for a specific date (defaults to today).
 */
menuRouter.post('/today', async (req, res) => {
  if (!isStaffOrAdmin(req.user)) throw forbidden('Only hostel admins, wardens, and staff can update mess menus');
  const b = z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).default(toDateStr()),
    reason: z.string().trim().max(255).optional().nullable(),
    meals: z.array(z.object({
      mealType: z.enum(MEALS),
      items: z.string().trim().min(3).max(1000),
    })).min(1).max(4),
  }).parse(req.body);

  await db.transaction(async (conn) => {
    for (const m of b.meals) {
      await conn.query(
        `INSERT INTO mess_menu_overrides (override_date, meal_type, items, reason, created_by)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE items = VALUES(items), reason = VALUES(reason), created_by = VALUES(created_by)`,
        [b.date, m.mealType, m.items, b.reason || "Today's Hostel Menu", req.user.id],
      );
    }
    await audit(req, {
      action: 'MESS_TODAY_MENU_SAVED',
      module: 'mess',
      summary: `Published today's menu for ${b.date} (${b.meals.map((m) => m.mealType).join(', ')})`,
      newValue: b,
    }, conn);
  });

  created(res, { date: b.date, updated: b.meals.length });
});

/**
 * GET /api/mess/menu/weekly (and /api/mess/weekly)
 * Returns full weekly default master menu.
 */
menuRouter.get('/weekly', async (_req, res) => {
  const rows = await db.query('SELECT * FROM mess_menu_weekly ORDER BY FIELD(day_of_week, "Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"), FIELD(meal_type, "Breakfast","Lunch","Snacks","Dinner")');
  ok(res, rows);
});

/**
 * PUT /api/mess/menu/weekly
 * Update a default weekly meal.
 */
menuRouter.put('/weekly', async (req, res) => {
  if (!isStaffOrAdmin(req.user)) throw forbidden('Only hostel staff and wardens can update mess menus');
  const b = z.object({
    dayOfWeek: z.enum(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']),
    mealType: z.enum(['Breakfast', 'Lunch', 'Snacks', 'Dinner']),
    items: z.string().trim().min(3).max(1000),
  }).parse(req.body);

  await db.query(
    `INSERT INTO mess_menu_weekly (day_of_week, meal_type, items)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE items = VALUES(items)`,
    [b.dayOfWeek, b.mealType, b.items],
  );

  await audit(req, {
    action: 'MESS_WEEKLY_MENU_UPDATED',
    module: 'mess',
    summary: `Updated weekly menu for ${b.dayOfWeek} ${b.mealType}`,
    newValue: b,
  });

  ok(res, { success: true, ...b });
});

/**
 * GET /api/mess/menu/overrides
 * Returns active/upcoming date overrides.
 */
menuRouter.get('/overrides', async (req, res) => {
  const fromDate = req.query.from || toDateStr();
  const rows = await db.query(
    `SELECT mmo.*, u.name AS created_by_name
       FROM mess_menu_overrides mmo
       LEFT JOIN users u ON u.id = mmo.created_by
      WHERE mmo.override_date >= ?
      ORDER BY mmo.override_date ASC, FIELD(mmo.meal_type, "Breakfast","Lunch","Snacks","Dinner")`,
    [fromDate],
  );
  ok(res, rows);
});

/**
 * POST /api/mess/menu/override
 * Hostel staff/admin creates or updates a specific date/meal override.
 */
menuRouter.post('/override', async (req, res) => {
  if (!isStaffOrAdmin(req.user)) throw forbidden('Only hostel staff and wardens can override mess menus');
  const b = z.object({
    overrideDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD'),
    mealType: z.enum(['Breakfast', 'Lunch', 'Snacks', 'Dinner']),
    items: z.string().trim().min(3).max(1000),
    reason: z.string().trim().max(255).optional().nullable(),
  }).parse(req.body);

  const [r] = await db.pool.query(
    `INSERT INTO mess_menu_overrides (override_date, meal_type, items, reason, created_by)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE items = VALUES(items), reason = VALUES(reason), created_by = VALUES(created_by)`,
    [b.overrideDate, b.mealType, b.items, b.reason || null, req.user.id],
  );

  await audit(req, {
    action: 'MESS_MENU_OVERRIDE_SAVED',
    module: 'mess',
    summary: `Menu override for ${b.overrideDate} ${b.mealType}: ${b.items}${b.reason ? ` (${b.reason})` : ''}`,
    newValue: b,
  });

  created(res, { id: r.insertId, ...b });
});

/**
 * DELETE /api/mess/menu/override/:id
 * Delete override and revert meal back to default.
 */
menuRouter.delete('/override/:id', async (req, res) => {
  if (!isStaffOrAdmin(req.user)) throw forbidden('Only hostel staff and wardens can remove mess menu overrides');
  const id = Number(req.params.id);
  const row = await db.one('SELECT * FROM mess_menu_overrides WHERE id = ?', [id]);
  if (!row) throw notFound('Menu override');

  await db.query('DELETE FROM mess_menu_overrides WHERE id = ?', [id]);
  await audit(req, {
    action: 'MESS_MENU_OVERRIDE_DELETED',
    module: 'mess',
    recordId: id,
    summary: `Removed menu override for ${row.override_date} ${row.meal_type}`,
    oldValue: row,
  });

  ok(res, { id, deleted: true });
});

// Mount under both /api/mess/menu/* (used by frontend) and /api/mess/* (legacy direct paths)
router.use('/menu', menuRouter);
router.use('/', menuRouter);

/**
 * GET /api/mess/price-list
 * Boys Hostel Food Price List & Daily Tariff (11.07.2026)
 */
router.get('/price-list', async (_req, res) => {
  const rows = await db.query(
    `SELECT * FROM hostel_food_price_list WHERE active = 1 ORDER BY FIELD(section, 'Boys Hostel Food Price List', 'CBSE Food Price List', 'CBSE Standard', 'Monthly & Daily Tariff'), sort_order, id`,
  );
  ok(res, rows);
});

/**
 * PUT /api/mess/price-list/:id
 * Update food item or tariff rate (hostel admin / warden / accounts / super admin)
 */
router.put('/price-list/:id', async (req, res) => {
  if (!['super_admin', 'hostel_admin', 'accounts', 'warden'].includes(req.user.role)) {
    throw forbidden('Only authorized staff or accounts personnel can update food price rates');
  }
  const id = Number(req.params.id);
  const before = await db.one('SELECT * FROM hostel_food_price_list WHERE id = ?', [id]);
  if (!before) throw notFound('Price list item');
  const b = z.object({
    existingPrice: z.coerce.number().min(0).max(100000).optional(),
    revisedPrice: z.coerce.number().min(0).max(100000),
    effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  }).parse(req.body);
  await db.query(
    'UPDATE hostel_food_price_list SET existing_price = COALESCE(?, existing_price), revised_price = ?, effective_date = COALESCE(?, effective_date) WHERE id = ?',
    [b.existingPrice ?? null, b.revisedPrice, b.effectiveDate ?? null, id],
  );
  await audit(req, {
    action: 'FOOD_PRICE_UPDATED', module: 'mess', recordId: id,
    summary: `Updated ${before.item_name} rate to ₹${b.revisedPrice}`,
    oldValue: before, newValue: b,
  });
  ok(res, { id, revisedPrice: b.revisedPrice });
});

module.exports = router;
