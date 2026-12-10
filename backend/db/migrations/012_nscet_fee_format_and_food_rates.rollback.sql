-- Rollback Migration 012
DROP TABLE IF EXISTS hostel_food_price_list;
ALTER TABLE student_fees DROP COLUMN billing_term;
ALTER TABLE fee_structures_v2
  DROP COLUMN term2_total,
  DROP COLUMN term2_mess_deposit,
  DROP COLUMN term2_eb_water,
  DROP COLUMN term2_establishment,
  DROP COLUMN term1_total,
  DROP COLUMN term1_mess_deposit,
  DROP COLUMN term1_eb_water,
  DROP COLUMN term1_establishment,
  DROP COLUMN eb_water_charges,
  DROP COLUMN sharing_capacity,
  DROP COLUMN category_tier;
