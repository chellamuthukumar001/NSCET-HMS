-- Rollback Migration 014
ALTER TABLE student_profiles ADD COLUMN cgpa DECIMAL(4,2) NULL DEFAULT NULL AFTER faculty_advisor;
ALTER TABLE rooms DROP COLUMN annual_fee;
