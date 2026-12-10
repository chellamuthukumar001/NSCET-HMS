-- Migration 013: Add admission_quota categories ('7.5% Scheme', 'Sports Quota', etc.) to hostel_applications

ALTER TABLE hostel_applications
  ADD COLUMN admission_quota ENUM('government', 'management', 'nri', 'lateral', '7.5% Scheme', 'Sports Quota') NOT NULL DEFAULT 'government' AFTER academic_year;

UPDATE hostel_applications a
  JOIN students s ON s.id = a.student_id
   SET a.admission_quota = s.admission_quota;
