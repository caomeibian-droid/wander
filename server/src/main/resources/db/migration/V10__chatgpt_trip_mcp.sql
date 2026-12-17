ALTER TABLE trips ADD COLUMN mode ENUM('FRIEND','AI') NOT NULL DEFAULT 'FRIEND';
ALTER TABLE trip_comments ADD COLUMN ai_avatar_url VARCHAR(1000) NULL;

CREATE TABLE mcp_connections (
    trip_id BIGINT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    client_id VARCHAR(255) NOT NULL,
    scopes VARCHAR(100) NOT NULL,
    display_name VARCHAR(80) NOT NULL,
    avatar_url VARCHAR(1000) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    revoked_at DATETIME(6) NULL,
    access_hash CHAR(64) NULL UNIQUE,
    access_until DATETIME(6) NULL,
    refresh_hash CHAR(64) NULL UNIQUE,
    refresh_until DATETIME(6) NULL,
    FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE mcp_oauth_codes (
    code_hash CHAR(64) PRIMARY KEY,
    trip_id BIGINT NOT NULL UNIQUE,
    challenge CHAR(43) NOT NULL,
    expires_at DATETIME(6) NOT NULL,
    FOREIGN KEY (trip_id) REFERENCES mcp_connections(trip_id) ON DELETE CASCADE
);
