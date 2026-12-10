const router = require('express').Router();
const db = require('../../config/db');
const { authenticate, authorize } = require('../../middleware/auth');
const { ok } = require('../../utils/respond');

router.use(authenticate);

/** GET /api/notifications?unread=true&limit=  -> { items, unread } */
router.get('/', async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 30, 100);
  const unreadOnly = req.query.unread === 'true';
  const [items, count] = await Promise.all([
    db.query(`SELECT id, type, title, message, link, is_read, created_at FROM notifications
               WHERE user_id = ? ${unreadOnly ? 'AND is_read = 0' : ''} ORDER BY created_at DESC, id DESC LIMIT ?`, [req.user.id, limit]),
    db.one('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND is_read = 0', [req.user.id]),
  ]);
  ok(res, { items, unread: count.n });
});

/** GET /api/notifications/count */
router.get('/count', async (req, res) => {
  ok(res, { unread: (await db.one('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND is_read = 0', [req.user.id])).n });
});

/** GET /api/notifications/parent-communications  audit of parent/guardian alerts via approved channels */
router.get('/parent-communications', authorize('parents.manage', 'reports.view', 'dashboard.command'), async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const rows = await db.query(
    `SELECT pc.*, u.name AS parent_name, u.email AS parent_email, u.phone AS parent_phone,
            s.name AS student_name, s.register_number
       FROM parent_communications pc
       JOIN users u ON u.id = pc.parent_user_id
       LEFT JOIN students s ON s.id = pc.student_id
      ORDER BY pc.created_at DESC, pc.id DESC
      LIMIT ?`,
    [limit]
  );
  ok(res, rows);
});

/** PATCH /api/notifications/:id/read */
router.patch('/:id/read', async (req, res) => {
  await db.query('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  ok(res, { id: Number(req.params.id) });
});

/** PATCH /api/notifications/read-all */
router.patch('/read-all', async (req, res) => {
  await db.query('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0', [req.user.id]);
  ok(res, { done: true });
});

module.exports = router;
