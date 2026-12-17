CREATE TABLE memory_contents (
    memory_id CHAR(36) PRIMARY KEY,
    collage_json JSON NULL,
    keepsakes_json JSON NULL,
    version BIGINT NOT NULL DEFAULT 0,
    keepsakes_version BIGINT NOT NULL DEFAULT 0,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    FOREIGN KEY (memory_id) REFERENCES travel_memories(id) ON DELETE CASCADE
);
