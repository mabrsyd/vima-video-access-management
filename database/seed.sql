-- VIMA - Video Access Management System
-- Initial Seed Data for MySQL 8.0+
-- Demo Credentials:
-- Admin: admin@mediatama.test / Admin#12345
-- Customer 1: customer1@mediatama.test / Customer#12345
-- Customer 2: customer2@mediatama.test / Customer#12345

SET FOREIGN_KEY_CHECKS = 0;

TRUNCATE TABLE audit_logs;
TRUNCATE TABLE watch_logs;
TRUNCATE TABLE access_grants;
TRUNCATE TABLE access_requests;
TRUNCATE TABLE videos;
TRUNCATE TABLE users;

-- 1. Insert Users
-- Passwords hashed with bcrypt cost 12
-- Admin#12345 -> $2a$12$A459e0Pmxw4g7xyj.gB37epCpUJAIMS2XcgJaLr20Sp9bOa/uIYMC
-- Customer#12345 -> $2a$12$w63zlUdAefHl5FTHFZbZA.6yQQmOJ91Mdy/vz3O89.RX.7OuTyVR2
INSERT INTO users (id, name, email, password_hash, role, is_active, created_at, updated_at) VALUES
(1, 'Administrator Mediatama', 'admin@mediatama.test', '$2a$12$A459e0Pmxw4g7xyj.gB37epCpUJAIMS2XcgJaLr20Sp9bOa/uIYMC', 'admin', 1, NOW(), NOW()),
(2, 'Customer Demo 1', 'customer1@mediatama.test', '$2a$12$w63zlUdAefHl5FTHFZbZA.6yQQmOJ91Mdy/vz3O89.RX.7OuTyVR2', 'customer', 1, NOW(), NOW()),
(3, 'Customer Demo 2', 'customer2@mediatama.test', '$2a$12$w63zlUdAefHl5FTHFZbZA.6yQQmOJ91Mdy/vz3O89.RX.7OuTyVR2', 'customer', 1, NOW(), NOW());

-- 2. Insert Videos
INSERT INTO videos (id, title, description, file_name, original_name, mime_type, size_bytes, duration_sec, status, created_by, created_at, updated_at) VALUES
(1, 'Company Profile Mediatama 2026', 'Pengenalan profil perusahaan, visi, misi, dan portofolio solusi teknologi informasi CV Mediatama Solo.', 'seed-sample-video-1.mp4', 'company-profile-mediatama.mp4', 'video/mp4', 40, 180, 'published', 1, NOW(), NOW()),
(2, 'Tutorial & Onboarding Sistem VIMA', 'Panduan lengkap penggunaan fitur video access management system, alur persetujuan, dan pemutaran video.', 'seed-sample-video-2.mp4', 'tutorial-sistem-vima.mp4', 'video/mp4', 40, 240, 'published', 1, NOW(), NOW());

-- 3. Insert Access Requests
-- Request 1: Approved for Customer 1 (Video 1) -> Grant Active
-- Request 2: Pending for Customer 1 (Video 2)
-- Request 3: Approved for Customer 2 (Video 1) -> Grant Expired
INSERT INTO access_requests (id, user_id, video_id, status, note, admin_note, decided_by, decided_at, created_at) VALUES
(1, 2, 1, 'approved', 'Mohon izin menonton company profile untuk kebutuhan evaluasi.', 'Disetujui untuk peninjauan evaluasi.', 1, NOW(), DATE_SUB(NOW(), INTERVAL 15 MINUTE)),
(2, 2, 2, 'pending', 'Ingin mempelajari tutorial onboarding sistem VIMA.', NULL, NULL, NULL, DATE_SUB(NOW(), INTERVAL 5 MINUTE)),
(3, 3, 1, 'approved', 'Permintaan akses menonton video company profile.', 'Akses 1 jam diberikan.', 1, DATE_SUB(NOW(), INTERVAL 2 HOUR), DATE_SUB(NOW(), INTERVAL 2 HOUR));

-- 4. Insert Access Grants
-- Grant 1: Active (Starts 10 mins ago, expires in 2 hours)
-- Grant 2: Expired (Started 2 hours ago, expired 30 mins ago)
INSERT INTO access_grants (id, request_id, user_id, video_id, starts_at, expires_at, created_by, created_at) VALUES
(1, 1, 2, 1, DATE_SUB(NOW(), INTERVAL 10 MINUTE), DATE_ADD(NOW(), INTERVAL 2 HOUR), 1, DATE_SUB(NOW(), INTERVAL 10 MINUTE)),
(2, 3, 3, 1, DATE_SUB(NOW(), INTERVAL 2 HOUR), DATE_SUB(NOW(), INTERVAL 30 MINUTE), 1, DATE_SUB(NOW(), INTERVAL 2 HOUR));

-- 5. Insert Audit Logs
INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, meta, created_at) VALUES
(1, 1, 'system.seed', 'system', NULL, '{"message": "Database initialized with demo seeds"}', NOW());

SET FOREIGN_KEY_CHECKS = 1;
