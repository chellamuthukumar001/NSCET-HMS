-- Migration 012: NSCET Hostel Fee Format (Odd/Even Semester Term I & Term II) and Food Price List
-- Additive and backward-compatible with existing fee_structures_v2 columns

ALTER TABLE fee_structures_v2
  ADD COLUMN category_tier VARCHAR(60) NULL DEFAULT NULL AFTER room_category,
  ADD COLUMN sharing_capacity TINYINT UNSIGNED NOT NULL DEFAULT 3 AFTER category_tier,
  ADD COLUMN eb_water_charges DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER room_rent,
  ADD COLUMN term1_establishment DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER other_charges,
  ADD COLUMN term1_eb_water DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER term1_establishment,
  ADD COLUMN term1_mess_deposit DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER term1_eb_water,
  ADD COLUMN term1_total DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER term1_mess_deposit,
  ADD COLUMN term2_establishment DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER term1_total,
  ADD COLUMN term2_eb_water DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER term2_establishment,
  ADD COLUMN term2_mess_deposit DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER term2_eb_water,
  ADD COLUMN term2_total DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER term2_mess_deposit;

ALTER TABLE student_fees
  ADD COLUMN billing_term VARCHAR(20) NOT NULL DEFAULT 'annual' AFTER academic_year;

-- Update 2026-27 NSCET Hostel Fee Structures to match official NSCET Boys Hostel Fee Format (2026-27)
-- Budget Category: 3 sharing Ordinary Room (Normal Room)
--   Term I: 300 + 2500 + 7000 + 1000 + 25000 + 1000 = 36,800
--   Term II: 7000 + 1000 + 25000 = 33,000 | Grand Total = 69,800
UPDATE fee_structures_v2
SET
  name = 'Budget Category - 3 Sharing Ordinary Room (2026-27)',
  category_tier = 'Budget Category',
  sharing_capacity = 3,
  admission_fee = 300.00,
  caution_deposit = 2500.00,
  room_rent = 14000.00,
  eb_water_charges = 2000.00,
  mess_charges = 50000.00,
  other_charges = 1000.00,
  term1_establishment = 7000.00,
  term1_eb_water = 1000.00,
  term1_mess_deposit = 25000.00,
  term1_total = 36800.00,
  term2_establishment = 7000.00,
  term2_eb_water = 1000.00,
  term2_mess_deposit = 25000.00,
  term2_total = 33000.00,
  total_amount = 69800.00,
  remarks = 'Application Fee remitted at the time of admission only'
WHERE student_type = 'NSCET' AND room_category = 'Normal Room' AND academic_year = '2026-27' AND deleted_at IS NULL;

-- Elite Category: 3 sharing Room Non AC with Attached Toilet
--   Term I: 300 + 5000 + 14000 + 2000 + 25000 + 1000 = 47,300
--   Term II: 14000 + 2000 + 25000 = 41,000 | Grand Total = 88,300
UPDATE fee_structures_v2
SET
  name = 'Elite Category - 3 Sharing Non-AC Attached Toilet (2026-27)',
  category_tier = 'Elite Category',
  sharing_capacity = 3,
  admission_fee = 300.00,
  caution_deposit = 5000.00,
  room_rent = 28000.00,
  eb_water_charges = 4000.00,
  mess_charges = 50000.00,
  other_charges = 1000.00,
  term1_establishment = 14000.00,
  term1_eb_water = 2000.00,
  term1_mess_deposit = 25000.00,
  term1_total = 47300.00,
  term2_establishment = 14000.00,
  term2_eb_water = 2000.00,
  term2_mess_deposit = 25000.00,
  term2_total = 41000.00,
  total_amount = 88300.00,
  remarks = 'Application Fee remitted at the time of admission only'
WHERE student_type = 'NSCET' AND room_category = 'Attached Toilet' AND academic_year = '2026-27' AND deleted_at IS NULL;

-- Premium Category: 3 sharing AC Room with Attached Toilet
--   Term I: 300 + 10000 + 30000 + 5000 + 25000 + 2000 = 72,300
--   Term II: 30000 + 5000 + 25000 = 60,000 | Grand Total = 1,32,300
UPDATE fee_structures_v2
SET
  name = 'Premium Category - 3 Sharing AC Attached Toilet (2026-27)',
  category_tier = 'Premium Category',
  sharing_capacity = 3,
  admission_fee = 300.00,
  caution_deposit = 10000.00,
  room_rent = 60000.00,
  eb_water_charges = 10000.00,
  mess_charges = 50000.00,
  other_charges = 2000.00,
  term1_establishment = 30000.00,
  term1_eb_water = 5000.00,
  term1_mess_deposit = 25000.00,
  term1_total = 72300.00,
  term2_establishment = 30000.00,
  term2_eb_water = 5000.00,
  term2_mess_deposit = 25000.00,
  term2_total = 60000.00,
  total_amount = 132300.00,
  remarks = 'Application Fee remitted at the time of admission only'
WHERE student_type = 'NSCET' AND room_category = 'AC Room' AND academic_year = '2026-27' AND deleted_at IS NULL;

-- Align existing NS-CBSE rows with Term I / Term II fields
UPDATE fee_structures_v2
SET
  category_tier = IF(room_category = 'Attached Toilet', 'CBSE Elite', 'CBSE Budget'),
  sharing_capacity = 3,
  term1_establishment = ROUND(room_rent / 2, 2),
  term2_establishment = ROUND(room_rent / 2, 2),
  term1_mess_deposit = ROUND(mess_charges / 2, 2),
  term2_mess_deposit = ROUND(mess_charges / 2, 2),
  term1_total = admission_fee + caution_deposit + ROUND(room_rent / 2, 2) + ROUND(mess_charges / 2, 2) + other_charges,
  term2_total = ROUND(room_rent / 2, 2) + ROUND(mess_charges / 2, 2)
WHERE student_type = 'NS-CBSE' AND term1_total = 0;

-- Boys Hostel Food Price List & Daily Stay Rates (Effective 11.07.2026)
CREATE TABLE IF NOT EXISTS hostel_food_price_list (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  section VARCHAR(60) NOT NULL,
  item_name VARCHAR(120) NOT NULL,
  existing_price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  revised_price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  unit_label VARCHAR(40) NOT NULL DEFAULT 'per item',
  effective_date DATE NOT NULL DEFAULT '2026-07-11',
  sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  active TINYINT(1) NOT NULL DEFAULT 1,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_section_item (section, item_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO hostel_food_price_list (section, item_name, existing_price, revised_price, unit_label, effective_date, sort_order) VALUES
  ('Boys Hostel Food Price List', 'Tea', 10.00, 10.00, 'per cup', '2026-07-11', 1),
  ('Boys Hostel Food Price List', 'Coffee', 12.00, 12.00, 'per cup', '2026-07-11', 2),
  ('Boys Hostel Food Price List', 'Vadai', 8.00, 8.00, 'per pc', '2026-07-11', 3),
  ('Boys Hostel Food Price List', 'Morning Tiffin', 40.00, 50.00, 'per meal', '2026-07-11', 4),
  ('Boys Hostel Food Price List', 'Veg. Lunch', 60.00, 60.00, 'per meal', '2026-07-11', 5),
  ('Boys Hostel Food Price List', 'Non.Veg. Lunch Mutton', 120.00, 150.00, 'per meal', '2026-07-11', 6),
  ('Boys Hostel Food Price List', 'Non.Veg. Lunch Chicken', 100.00, 120.00, 'per meal', '2026-07-11', 7),
  ('Boys Hostel Food Price List', 'Night Dinner', 40.00, 50.00, 'per meal', '2026-07-11', 8),
  ('CBSE Food Price List', 'Snacks', 25.00, 25.00, 'per serving', '2026-07-11', 1),
  ('CBSE Food Price List', 'LKG & UKG Veg. Lunch', 40.00, 45.00, 'per meal', '2026-07-11', 2),
  ('CBSE Food Price List', 'LKG & UKG Non.Veg. Lunch Mutton', 80.00, 80.00, 'per meal', '2026-07-11', 3),
  ('CBSE Standard', 'Non.Veg. Lunch Mutton', 90.00, 90.00, 'per meal', '2026-07-11', 1),
  ('CBSE Standard', 'Veg. Lunch', 50.00, 50.00, 'per meal', '2026-07-11', 2),
  ('Monthly & Daily Tariff', 'Staff & Students Monthly Lunch', 1200.00, 1500.00, 'per month', '2026-07-11', 1),
  ('Monthly & Daily Tariff', 'Room, Food & Accommodation', 300.00, 300.00, 'per day', '2026-07-11', 2),
  ('Monthly & Daily Tariff', 'Room Accommodation Only', 150.00, 150.00, 'per day', '2026-07-11', 3)
ON DUPLICATE KEY UPDATE
  existing_price = VALUES(existing_price),
  revised_price = VALUES(revised_price),
  unit_label = VALUES(unit_label),
  effective_date = VALUES(effective_date);
