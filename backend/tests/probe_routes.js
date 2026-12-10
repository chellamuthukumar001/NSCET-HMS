const app = require('../src/app');
const request = require('supertest');
const db = require('../src/config/db');
const jwt = require('jsonwebtoken');
const env = require('../src/config/env');

async function testAll() {
  const admin = await db.one('SELECT u.id, u.token_version FROM users u WHERE u.id = 1');
  const token = jwt.sign({ sub: admin.id, tv: admin.token_version }, env.jwt.secret, { expiresIn: '1h' });
  const auth = `Bearer ${token}`;

  const endpoints = [
    '/api/health',
    '/api/dashboard/command',
    '/api/dashboard/actions',
    '/api/dashboard/security',
    '/api/students?limit=5',
    '/api/students/1',
    '/api/students/lookup?search=Arun',
    '/api/hostels',
    '/api/hostels/1',
    '/api/rooms',
    '/api/rooms/1',
    '/api/departments',
    '/api/applications?limit=5',
    '/api/applications/1',
    '/api/allocations?limit=5',
    '/api/exits?limit=5',
    '/api/attendance?limit=5',
    '/api/attendance/exceptions',
    '/api/attendance/sessions/roster?hostelId=1',
    '/api/attendance/sessions/report/day?hostelId=1',
    '/api/attendance/sessions/report/month?hostelId=1',
    '/api/attendance/sessions/report/blocks',
    '/api/leaves?limit=5',
    '/api/complaints?limit=5',
    '/api/complaints/1',
    '/api/maintenance?limit=5',
    '/api/maintenance/1',
    '/api/mess/weekly',
    '/api/mess/billing/rules',
    '/api/fees?limit=5',
    '/api/fees/structures',
    '/api/payments?limit=5',
    '/api/visitors?limit=5',
    '/api/activities?limit=5',
    '/api/announcements?limit=5',
    '/api/notifications?limit=5',
    '/api/reports',
    '/api/reports/daily-status',
    '/api/reports/occupancy',
    '/api/reports/defaulters',
    '/api/reports/attendance-summary',
    '/api/reports/complaint-sla',
    '/api/reports/leaves',
    '/api/audit?limit=5',
    '/api/settings',
    '/api/users?limit=5',
    '/api/guest/rooms',
    '/api/guest/allocations',
    '/api/guest/report',
    '/api/parents/children',
  ];

  console.log('--- PROBING ALL DETAILED ENDPOINTS ---');
  let issues = 0;
  for (const ep of endpoints) {
    const res = await request(app).get(ep).set('Authorization', auth);
    if (res.status >= 500) {
      console.error(`❌ ${res.status} on ${ep}:`, res.body?.message || res.text?.slice(0, 120));
      issues++;
    } else if (res.status === 404) {
      console.warn(`⚠️  404 on ${ep}`);
    } else {
      console.log(`✔ ${res.status} on ${ep}`);
    }
  }

  console.log(`\nProbe finished. Issues found: ${issues}`);
  process.exit(0);
}

testAll().catch(console.error);
