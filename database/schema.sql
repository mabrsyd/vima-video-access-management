-- VIMA - Video Access Management System
-- Schema Definition for MySQL 8.0+

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS watch_logs;
DROP TABLE IF EXISTS access_grants;
DROP TABLE IF EXISTS access_requests;
DROP TABLE IF EXISTS videos;
DROP TABLE IF EXISTS users;

-- 1. Users Table
CREATE TABLE users (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('admin','customer') NOT NULL DEFAULT 'customer',
  is_active     TINYINT(1) NOT NULL DEFAULT 1,
  deleted_at    DATETIME NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_email (email),
  INDEX idx_users_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Videos Table
CREATE TABLE videos (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title         VARCHAR(150) NOT NULL,
  description   TEXT NULL,
  file_name     VARCHAR(255) NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  mime_type     VARCHAR(50)  NOT NULL,
  size_bytes    BIGINT UNSIGNED NOT NULL,
  duration_sec  INT UNSIGNED NULL,
  status        ENUM('draft','published') NOT NULL DEFAULT 'published',
  created_by    BIGINT UNSIGNED NOT NULL,
  deleted_at    DATETIME NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_videos_status (status),
  INDEX idx_videos_created_by (created_by),
  CONSTRAINT fk_videos_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Access Requests Table
CREATE TABLE access_requests (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id      BIGINT UNSIGNED NOT NULL,
  video_id     BIGINT UNSIGNED NOT NULL,
  status       ENUM('pending','approved','rejected','cancelled') NOT NULL DEFAULT 'pending',
  note         VARCHAR(255) NULL,
  admin_note   VARCHAR(255) NULL,
  decided_by   BIGINT UNSIGNED NULL,
  decided_at   DATETIME NULL,
  pending_flag TINYINT GENERATED ALWAYS AS (IF(status = 'pending', 1, NULL)) STORED,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_one_pending (user_id, video_id, pending_flag),
  INDEX idx_status (status),
  INDEX idx_requests_user (user_id),
  INDEX idx_requests_video (video_id),
  CONSTRAINT fk_requests_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_requests_video FOREIGN KEY (video_id) REFERENCES videos(id) ON DELETE RESTRICT,
  CONSTRAINT fk_requests_decided_by FOREIGN KEY (decided_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Access Grants Table
CREATE TABLE access_grants (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  request_id  BIGINT UNSIGNED NOT NULL UNIQUE,
  user_id     BIGINT UNSIGNED NOT NULL,
  video_id    BIGINT UNSIGNED NOT NULL,
  starts_at   DATETIME NOT NULL,
  expires_at  DATETIME NOT NULL,
  revoked_at  DATETIME NULL,
  revoked_by  BIGINT UNSIGNED NULL,
  created_by  BIGINT UNSIGNED NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_lookup (user_id, video_id, expires_at),
  INDEX idx_grants_user (user_id),
  INDEX idx_grants_video (video_id),
  CONSTRAINT fk_grants_request FOREIGN KEY (request_id) REFERENCES access_requests(id) ON DELETE RESTRICT,
  CONSTRAINT fk_grants_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_grants_video FOREIGN KEY (video_id) REFERENCES videos(id) ON DELETE RESTRICT,
  CONSTRAINT fk_grants_revoked_by FOREIGN KEY (revoked_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_grants_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Watch Logs Table
CREATE TABLE watch_logs (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  grant_id   BIGINT UNSIGNED NULL,
  user_id    BIGINT UNSIGNED NOT NULL,
  video_id   BIGINT UNSIGNED NOT NULL,
  event      ENUM('start','denied') NOT NULL,
  ip         VARCHAR(45) NULL,
  user_agent VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_video (user_id, video_id),
  INDEX idx_watch_grant (grant_id),
  CONSTRAINT fk_watch_grant FOREIGN KEY (grant_id) REFERENCES access_grants(id) ON DELETE SET NULL,
  CONSTRAINT fk_watch_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_watch_video FOREIGN KEY (video_id) REFERENCES videos(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Audit Logs Table
CREATE TABLE audit_logs (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor_id    BIGINT UNSIGNED NULL,
  action      VARCHAR(50) NOT NULL,
  entity_type VARCHAR(30) NOT NULL,
  entity_id   BIGINT UNSIGNED NULL,
  meta        JSON NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_actor (actor_id),
  INDEX idx_audit_action (action),
  INDEX idx_audit_entity (entity_type, entity_id),
  CONSTRAINT fk_audit_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
