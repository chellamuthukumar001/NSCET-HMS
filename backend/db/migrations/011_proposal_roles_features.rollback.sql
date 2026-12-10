-- Rollback Migration 011
DROP TABLE IF EXISTS parent_communications;
DROP TABLE IF EXISTS fee_concession_requests;
DELETE FROM system_settings WHERE setting_key IN ('attendance_morning_cutoff', 'attendance_evening_cutoff', 'attendance_absence_alerts', 'parent_notification_channel');
