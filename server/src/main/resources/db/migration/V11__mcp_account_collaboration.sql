CREATE TABLE mcp_account_connections (
  user_id BIGINT PRIMARY KEY,
  legacy_trip_id BIGINT NULL,
  client_id VARCHAR(255) NOT NULL,
  scopes VARCHAR(255) NOT NULL,
  display_name VARCHAR(80) NOT NULL,
  avatar_url VARCHAR(1000),
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  revoked_at DATETIME(6),
  access_hash CHAR(64) UNIQUE,
  access_until DATETIME(6),
  refresh_hash CHAR(64) UNIQUE,
  refresh_until DATETIME(6),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

INSERT INTO mcp_account_connections
  (user_id,legacy_trip_id,client_id,scopes,display_name,avatar_url,created_at,revoked_at,access_hash,access_until,refresh_hash,refresh_until)
SELECT user_id,trip_id,client_id,scopes,display_name,avatar_url,created_at,revoked_at,access_hash,access_until,refresh_hash,refresh_until
FROM (
  SELECT c.*, ROW_NUMBER() OVER (PARTITION BY user_id
    ORDER BY (revoked_at IS NULL AND (access_until > CURRENT_TIMESTAMP(6) OR refresh_until > CURRENT_TIMESTAMP(6))) DESC,
      created_at DESC,trip_id DESC) AS preference
  FROM mcp_connections c
) ranked WHERE preference=1;

CREATE TABLE mcp_account_codes (
  code_hash CHAR(64) PRIMARY KEY,
  user_id BIGINT NOT NULL UNIQUE,
  challenge CHAR(43) NOT NULL,
  expires_at DATETIME(6) NOT NULL,
  FOREIGN KEY (user_id) REFERENCES mcp_account_connections(user_id) ON DELETE CASCADE
);

ALTER TABLE travel_memories ADD trip_id BIGINT NULL UNIQUE,
  ADD CONSTRAINT fk_memory_trip FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE SET NULL;

CREATE TABLE mcp_memory_note_requests (
  memory_id CHAR(36) NOT NULL,
  request_id VARBINARY(160) NOT NULL,
  note_id VARCHAR(100) NOT NULL,
  note_text VARCHAR(320) NOT NULL,
  saved_version BIGINT NOT NULL,
  PRIMARY KEY (memory_id,request_id),
  FOREIGN KEY (memory_id) REFERENCES travel_memories(id) ON DELETE CASCADE
);

CREATE TABLE community_drafts (
  id CHAR(36) PRIMARY KEY,
  user_id BIGINT NOT NULL,
  ai_name VARCHAR(80) NOT NULL,
  document JSON NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  INDEX idx_drafts_user (user_id,created_at),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
ALTER TABLE community_posts ADD ai_assisted BOOLEAN NOT NULL DEFAULT FALSE;
