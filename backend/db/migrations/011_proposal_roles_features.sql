-- Migration 011: Proposal User Roles, Fee Concessions, Complaint Categories, Parent Portal & Configurable Sessions
-- Additive only, non-breaking with existing data

-- 1. Ensure parent_students table exists (required by parent portal)
CREATE TABLE IF NOT EXISTS parent_students (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  parent_user_id INT UNSIGNED NOT NULL,
  student_id INT UNSIGNED NOT NULL,
  relation VARCHAR(30) NOT NULL DEFAULT 'Parent',
  is_primary TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_parent_student (parent_user_id, student_id),
  KEY idx_ps_student (student_id),
  CONSTRAINT fk_ps_parent FOREIGN KEY (parent_user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_ps_student FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. Extend complaints category enum to explicitly support sanitation and room categories per proposal 5.7
ALTER TABLE complaints
  MODIFY COLUMN category ENUM('electrical','plumbing','sanitation','room','cleaning','internet','furniture','food','security','other') NOT NULL;

-- 3. Fee concession / scholarship adjustment requests (subject to institutional approval, proposal 5.4)
CREATE TABLE IF NOT EXISTS fee_concession_requests (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_fee_id INT UNSIGNED NOT NULL,
  student_id INT UNSIGNED NOT NULL,
  concession_type ENUM('scholarship','merit','financial_aid','waiver','other') NOT NULL DEFAULT 'scholarship',
  requested_discount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  waive_fee TINYINT(1) NOT NULL DEFAULT 0,
  reason VARCHAR(500) NOT NULL,
  status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  requested_by INT UNSIGNED NOT NULL,
  reviewed_by INT UNSIGNED NULL DEFAULT NULL,
  review_remarks VARCHAR(500) NULL DEFAULT NULL,
  reviewed_at DATETIME NULL DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_fcr_status (status, created_at),
  KEY idx_fcr_fee (student_fee_id),
  CONSTRAINT fk_fcr_fee FOREIGN KEY (student_fee_id) REFERENCES student_fees (id) ON DELETE CASCADE,
  CONSTRAINT fk_fcr_student FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE CASCADE,
  CONSTRAINT fk_fcr_req_by FOREIGN KEY (requested_by) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_fcr_rev_by FOREIGN KEY (reviewed_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Parent communication channel dispatch log (proposal 5.5, 5.8)
CREATE TABLE IF NOT EXISTS parent_communications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  parent_user_id INT UNSIGNED NOT NULL,
  student_id INT UNSIGNED NULL DEFAULT NULL,
  channel ENUM('in_app','sms','email') NOT NULL DEFAULT 'in_app',
  event_type VARCHAR(50) NOT NULL,
  title VARCHAR(150) NOT NULL,
  message VARCHAR(500) NOT NULL,
  status ENUM('delivered','queued','failed') NOT NULL DEFAULT 'delivered',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_pc_parent (parent_user_id, created_at),
  KEY idx_pc_student (student_id, created_at),
  CONSTRAINT fk_pc_parent FOREIGN KEY (parent_user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_pc_student FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. Configurable attendance sessions and notification settings (proposal 5.3 & 5.8)
INSERT INTO system_settings (setting_key, setting_value, description)
VALUES
  ('attendance_morning_cutoff', '08:30', 'Morning session attendance cut-off time'),
  ('attendance_evening_cutoff', '21:30', 'Evening session attendance cut-off time'),
  ('attendance_absence_alerts', 'true', 'Send automatic absence alerts to students and linked parents/guardians'),
  ('parent_notification_channel', 'in_app', 'Approved parent communication channel (in_app, sms, email)')
ON DUPLICATE KEY UPDATE description = VALUES(description);
