-- MySQL reference schema for Rutas del Sol Peru V2.
-- The executable demo uses a zero-configuration JSON adapter.

CREATE DATABASE IF NOT EXISTS rutas_del_sol
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE rutas_del_sol;

CREATE TABLE users (
  id CHAR(40) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(180) NOT NULL UNIQUE,
  phone VARCHAR(30),
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('customer', 'admin') NOT NULL DEFAULT 'customer',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  loyalty_points INT NOT NULL DEFAULT 0,
  lifetime_points INT NOT NULL DEFAULT 0,
  loyalty_tier ENUM('Explorador', 'Viajero', 'Aventurero', 'Embajador') NOT NULL DEFAULT 'Explorador',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE destinations (
  id CHAR(40) PRIMARY KEY,
  slug VARCHAR(120) NOT NULL UNIQUE,
  name VARCHAR(140) NOT NULL,
  region VARCHAR(60) NOT NULL,
  category VARCHAR(60) NOT NULL,
  image VARCHAR(255) NOT NULL,
  summary VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  discount_percent DECIMAL(5,2) NOT NULL DEFAULT 0,
  duration_days INT NOT NULL,
  duration_nights INT NOT NULL,
  rating DECIMAL(2,1) NOT NULL DEFAULT 4.5,
  capacity INT NOT NULL DEFAULT 10,
  transport_mode VARCHAR(80) NOT NULL,
  operator_name VARCHAR(120) NOT NULL,
  boarding_point VARCHAR(255) NOT NULL,
  baggage VARCHAR(180) NOT NULL,
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE destination_departures (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  destination_id CHAR(40) NOT NULL,
  departure_time TIME NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT fk_departure_destination
    FOREIGN KEY (destination_id) REFERENCES destinations(id)
);

CREATE TABLE destination_highlights (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  destination_id CHAR(40) NOT NULL,
  position INT NOT NULL,
  description VARCHAR(180) NOT NULL,
  CONSTRAINT fk_highlight_destination
    FOREIGN KEY (destination_id) REFERENCES destinations(id)
);

CREATE TABLE itinerary_items (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  destination_id CHAR(40) NOT NULL,
  day_number INT NOT NULL,
  description VARCHAR(500) NOT NULL,
  CONSTRAINT fk_itinerary_destination
    FOREIGN KEY (destination_id) REFERENCES destinations(id)
);

CREATE TABLE campaigns (
  id CHAR(40) PRIMARY KEY,
  code VARCHAR(30) NOT NULL UNIQUE,
  title VARCHAR(160) NOT NULL,
  description VARCHAR(500) NOT NULL,
  discount_percent DECIMAL(5,2) NOT NULL DEFAULT 0,
  points_multiplier DECIMAL(4,2) NOT NULL DEFAULT 1,
  min_spend DECIMAL(10,2) NOT NULL DEFAULT 0,
  badge VARCHAR(80),
  starts_at DATE NOT NULL,
  ends_at DATE NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE campaign_destinations (
  campaign_id CHAR(40) NOT NULL,
  destination_id CHAR(40) NOT NULL,
  PRIMARY KEY (campaign_id, destination_id),
  CONSTRAINT fk_campaign_destination_campaign
    FOREIGN KEY (campaign_id) REFERENCES campaigns(id),
  CONSTRAINT fk_campaign_destination_destination
    FOREIGN KEY (destination_id) REFERENCES destinations(id)
);

CREATE TABLE reservations (
  id CHAR(40) PRIMARY KEY,
  code VARCHAR(40) NOT NULL UNIQUE,
  user_id CHAR(40) NOT NULL,
  destination_id CHAR(40) NOT NULL,
  travel_date DATE NOT NULL,
  departure_time TIME NOT NULL,
  transport_mode VARCHAR(80) NOT NULL,
  boarding_point VARCHAR(255) NOT NULL,
  people INT NOT NULL,
  lead_passenger_name VARCHAR(120) NOT NULL,
  lead_document_type VARCHAR(30) NOT NULL,
  lead_document_number VARCHAR(30) NOT NULL,
  unit_price DECIMAL(10,2) NOT NULL,
  base_total DECIMAL(10,2) NOT NULL,
  discount_percent DECIMAL(5,2) NOT NULL,
  campaign_discount_percent DECIMAL(5,2) NOT NULL DEFAULT 0,
  fixed_discount DECIMAL(10,2) NOT NULL DEFAULT 0,
  promo_code VARCHAR(30),
  reward_code VARCHAR(30),
  points_multiplier DECIMAL(4,2) NOT NULL DEFAULT 1,
  points_estimated INT NOT NULL DEFAULT 0,
  points_awarded BOOLEAN NOT NULL DEFAULT FALSE,
  total DECIMAL(10,2) NOT NULL,
  status ENUM(
    'awaiting_payment',
    'payment_review',
    'confirmed',
    'checked_in',
    'completed',
    'cancelled'
  ) NOT NULL DEFAULT 'awaiting_payment',
  notes VARCHAR(800),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_reservation_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_reservation_destination FOREIGN KEY (destination_id) REFERENCES destinations(id)
);

CREATE TABLE payments (
  id CHAR(40) PRIMARY KEY,
  reservation_id CHAR(40) NOT NULL,
  user_id CHAR(40) NOT NULL,
  method ENUM('card', 'yape', 'bank') NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  reference VARCHAR(100),
  proof_name VARCHAR(180),
  proof_data MEDIUMTEXT,
  status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TIMESTAMP NULL,
  CONSTRAINT fk_payment_reservation FOREIGN KEY (reservation_id) REFERENCES reservations(id),
  CONSTRAINT fk_payment_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE check_ins (
  id CHAR(40) PRIMARY KEY,
  code VARCHAR(40) NOT NULL UNIQUE,
  reservation_id CHAR(40) NOT NULL UNIQUE,
  user_id CHAR(40) NOT NULL,
  destination_id CHAR(40) NOT NULL,
  travel_date DATE NOT NULL,
  departure_time TIME NOT NULL,
  boarding_point VARCHAR(255) NOT NULL,
  transport_mode VARCHAR(80) NOT NULL,
  operator_name VARCHAR(120) NOT NULL,
  baggage VARCHAR(180) NOT NULL,
  emergency_phone VARCHAR(30),
  status ENUM('ready_to_board', 'boarded', 'cancelled') NOT NULL DEFAULT 'ready_to_board',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_checkin_reservation FOREIGN KEY (reservation_id) REFERENCES reservations(id),
  CONSTRAINT fk_checkin_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_checkin_destination FOREIGN KEY (destination_id) REFERENCES destinations(id)
);

CREATE TABLE check_in_passengers (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  check_in_id CHAR(40) NOT NULL,
  passenger_name VARCHAR(120) NOT NULL,
  document_type VARCHAR(30) NOT NULL,
  document_number VARCHAR(30) NOT NULL,
  seat VARCHAR(5) NOT NULL,
  boarding_code VARCHAR(60) NOT NULL UNIQUE,
  CONSTRAINT fk_passenger_checkin FOREIGN KEY (check_in_id) REFERENCES check_ins(id),
  UNIQUE KEY uq_trip_seat (check_in_id, seat)
);

CREATE TABLE loyalty_transactions (
  id CHAR(40) PRIMARY KEY,
  user_id CHAR(40) NOT NULL,
  type ENUM('earn', 'redeem', 'adjustment') NOT NULL,
  points INT NOT NULL,
  description VARCHAR(255) NOT NULL,
  reference_id VARCHAR(80),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_loyalty_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE rewards (
  id CHAR(40) PRIMARY KEY,
  user_id CHAR(40) NOT NULL,
  code VARCHAR(30) NOT NULL UNIQUE,
  title VARCHAR(120) NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  points_cost INT NOT NULL,
  status ENUM('available', 'used', 'expired') NOT NULL DEFAULT 'available',
  reservation_id CHAR(40) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  used_at TIMESTAMP NULL,
  CONSTRAINT fk_reward_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_reward_reservation FOREIGN KEY (reservation_id) REFERENCES reservations(id)
);

CREATE TABLE contact_messages (
  id CHAR(40) PRIMARY KEY,
  user_id CHAR(40) NULL,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(180) NOT NULL,
  phone VARCHAR(30),
  subject VARCHAR(140) NOT NULL,
  message TEXT NOT NULL,
  status ENUM('new', 'in_progress', 'resolved') NOT NULL DEFAULT 'new',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_message_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE audit_log (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  actor_id CHAR(40) NULL,
  action VARCHAR(100) NOT NULL,
  entity_id VARCHAR(80),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_actor (actor_id),
  INDEX idx_audit_action (action)
);
