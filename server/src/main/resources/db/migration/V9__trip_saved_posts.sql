ALTER TABLE trip_plans ADD COLUMN version BIGINT NOT NULL DEFAULT 0;

CREATE TABLE trip_saved_posts (
  trip_id BIGINT NOT NULL,
  post_id BIGINT NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (trip_id, post_id),
  INDEX (post_id, trip_id),
  FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE,
  FOREIGN KEY (post_id) REFERENCES community_posts(id) ON DELETE CASCADE
);
