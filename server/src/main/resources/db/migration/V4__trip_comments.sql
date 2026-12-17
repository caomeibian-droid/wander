CREATE TABLE trip_members (
  trip_id BIGINT NOT NULL,
  user_id BIGINT NOT NULL,
  invited_by BIGINT NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (trip_id, user_id),
  FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (invited_by) REFERENCES users(id)
);
CREATE TABLE trip_comments (
  id CHAR(36) PRIMARY KEY,
  trip_id BIGINT NOT NULL,
  author_id BIGINT NULL,
  author_type ENUM('USER','AI') NOT NULL,
  author_name VARCHAR(100) NOT NULL,
  content TEXT NOT NULL,
  anchor_type ENUM('POSITION','TARGET') NOT NULL,
  section VARCHAR(30),
  x_ratio DOUBLE,
  y_ratio DOUBLE,
  target_type VARCHAR(30),
  target_id VARCHAR(240),
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE,
  FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_comments_trip (trip_id, created_at),
  CHECK ((author_type='USER' AND anchor_type='POSITION' AND section IS NOT NULL AND x_ratio BETWEEN 0 AND 1 AND y_ratio BETWEEN 0 AND 1 AND target_type IS NULL AND target_id IS NULL)
      OR (author_type='AI' AND anchor_type='TARGET' AND target_type IS NOT NULL AND target_id IS NOT NULL AND section IS NULL AND x_ratio IS NULL AND y_ratio IS NULL))
);
