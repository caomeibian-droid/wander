ALTER TABLE users
  MODIFY email VARCHAR(255) NULL,
  MODIFY password_hash VARCHAR(255) NULL;

CREATE TABLE oauth_identities (
  provider VARCHAR(16) NOT NULL,
  subject VARBINARY(255) NOT NULL,
  user_id BIGINT NOT NULL,
  PRIMARY KEY (provider, subject),
  FOREIGN KEY (user_id) REFERENCES users(id)
);
