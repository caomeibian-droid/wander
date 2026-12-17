CREATE TABLE users (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  nickname VARCHAR(100) NOT NULL,
  avatar_url VARCHAR(1000),
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)
);
CREATE TABLE trips (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  title VARCHAR(200) NOT NULL,
  destination VARCHAR(200) NOT NULL,
  cover_image_url VARCHAR(1000),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  budget DECIMAL(12,2) NOT NULL DEFAULT 0,
  status ENUM('WISHLIST','PLANNING','COMPLETED') NOT NULL DEFAULT 'WISHLIST',
  expectation_rating TINYINT NOT NULL DEFAULT 3,
  preparation_progress TINYINT NOT NULL DEFAULT 0,
  notes TEXT,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_trips_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT ck_trip_dates CHECK (end_date >= start_date),
  CONSTRAINT ck_trip_rating CHECK (expectation_rating BETWEEN 1 AND 5),
  CONSTRAINT ck_trip_progress CHECK (preparation_progress BETWEEN 0 AND 100),
  INDEX idx_trips_user_updated (user_id, updated_at)
);
CREATE TABLE itinerary_days (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  trip_id BIGINT NOT NULL,
  day_number INT NOT NULL,
  date DATE,
  title VARCHAR(200),
  notes TEXT,
  CONSTRAINT fk_days_trip FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE,
  UNIQUE KEY uq_trip_day (trip_id, day_number)
);
CREATE TABLE itinerary_items (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  itinerary_day_id BIGINT NOT NULL,
  start_time TIME,
  end_time TIME,
  title VARCHAR(200) NOT NULL,
  location VARCHAR(300),
  notes TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_items_day FOREIGN KEY (itinerary_day_id) REFERENCES itinerary_days(id) ON DELETE CASCADE,
  INDEX idx_items_day_sort (itinerary_day_id, sort_order)
);
