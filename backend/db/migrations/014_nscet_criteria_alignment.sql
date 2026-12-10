-- Migration 014: Align schema with NSCET criteria
-- 1) Remove CGPA column from student_profiles
-- 2) Define NSCET BLOCK-A, NSCET BLOCK-B, and NSCET-only branding
-- 3) Add per-room annual_fee so each room consists of its own fee
-- 4) Ensure NS-CBSE has active fee_structures_v2 coverage and enable automated admission flow

-- 1. Drop check constraint and cgpa column on student_profiles if present
SET @chkExists := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'student_profiles' AND CONSTRAINT_NAME = 'chk_cgpa'
);
SET @sql := IF(@chkExists > 0, 'ALTER TABLE student_profiles DROP CONSTRAINT chk_cgpa', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @cgpaExists := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'student_profiles' AND COLUMN_NAME = 'cgpa'
);
SET @sql := IF(@cgpaExists > 0, 'ALTER TABLE student_profiles DROP COLUMN cgpa', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 2. Define NSCET BLOCK-A, NSCET BLOCK-B & NSCET Campus details exclusively
UPDATE hostels
SET
  name = 'NSCET BLOCK-A',
  address = 'Nadar Saraswathi College of Engineering & Technology (NSCET), Vadapudupatti, Theni - 625531',
  contact_email = 'block.a@nscet.org'
WHERE id = 1 OR code = 'A';

UPDATE hostels
SET
  name = 'NSCET BLOCK-B',
  address = 'Nadar Saraswathi College of Engineering & Technology (NSCET), Vadapudupatti, Theni - 625531',
  contact_email = 'block.b@nscet.org'
WHERE id = 2 OR code = 'B';

UPDATE hostels
SET
  name = 'NSCET Girls Block-G',
  address = 'Nadar Saraswathi College of Engineering & Technology (NSCET), Vadapudupatti, Theni - 625531',
  contact_email = 'block.g@nscet.org'
WHERE id = 3 OR code = 'G';

-- Clean up any leftover demo institution references in announcements
UPDATE announcements
SET
  title = REPLACE(REPLACE(title, 'DEMO INSTITUTE', 'NSCET'), 'Demo Institute', 'NSCET'),
  body = REPLACE(REPLACE(body, 'Demo Institute of Engineering & Technology', 'Nadar Saraswathi College of Engineering & Technology (NSCET)'), 'Demo Institute', 'NSCET')
WHERE title LIKE '%Demo%' OR title LIKE '%DEMO%' OR body LIKE '%Demo%';

-- 3. Add per-room annual_fee column and backfill distinct category/room fees
SET @feeColExists := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rooms' AND COLUMN_NAME = 'annual_fee'
);
SET @sql := IF(@feeColExists = 0, 'ALTER TABLE rooms ADD COLUMN annual_fee DECIMAL(10,2) NULL DEFAULT NULL AFTER attached_bath', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

UPDATE rooms
SET annual_fee = CASE
  WHEN room_category = 'AC Room' OR is_ac = 1 THEN 132300.00
  WHEN room_category = 'Attached Toilet' OR attached_bath = 1 THEN 88300.00
  ELSE 69800.00
END
WHERE annual_fee IS NULL OR annual_fee = 0;

-- 4. Ensure NS-CBSE also has active AC Room coverage in fee_structures_v2 for automated fee allocation
INSERT INTO fee_structures_v2 (
  name, student_type, room_category, category_tier, sharing_capacity, academic_year,
  admission_fee, caution_deposit, room_rent, eb_water_charges, mess_charges, per_day_mess_rate, other_charges,
  term1_establishment, term1_eb_water, term1_mess_deposit, term1_total,
  term2_establishment, term2_eb_water, term2_mess_deposit, term2_total,
  total_amount, due_date, status, remarks, created_by
)
SELECT
  'NS-CBSE - AC Room (2026-27)', 'NS-CBSE', 'AC Room', 'CBSE Premium', 3, '2026-27',
  3000.00, 5000.00, 22000.00, 4000.00, 25000.00, 130.00, 2000.00,
  11000.00, 2000.00, 12500.00, 35500.00,
  11000.00, 2000.00, 12500.00, 25500.00,
  61000.00, '2026-08-31', 'active', 'NS-CBSE Class 6-12 AC Room Tariff', 1
WHERE NOT EXISTS (
  SELECT 1 FROM fee_structures_v2
  WHERE student_type = 'NS-CBSE' AND room_category = 'AC Room' AND academic_year = '2026-27' AND deleted_at IS NULL
);

-- Enable automated application -> room category -> fee allocation flow
INSERT INTO system_settings (setting_key, setting_value, description)
VALUES ('feature_new_admission_flow', 'true', 'Automate fee allocation from student type and room category on admission flow')
ON DUPLICATE KEY UPDATE setting_value = 'true';
