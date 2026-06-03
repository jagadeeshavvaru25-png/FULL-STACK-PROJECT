-- ============================================
-- TechFest 2025 - MySQL Database Setup
-- Run this file first in MySQL Workbench or CLI
-- ============================================

CREATE DATABASE IF NOT EXISTS techfest_db;
USE techfest_db;

-- ─── EVENTS TABLE ─────────────────────────
CREATE TABLE IF NOT EXISTS events (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  department VARCHAR(100) NOT NULL,
  event_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  venue VARCHAR(200) NOT NULL,
  description TEXT,
  standard_price DECIMAL(10,2) NOT NULL DEFAULT 299.00,
  vip_price DECIMAL(10,2) NOT NULL DEFAULT 499.00,
  total_tickets INT NOT NULL DEFAULT 50,
  booked_tickets INT NOT NULL DEFAULT 0,
  status ENUM('open','closed','cancelled') DEFAULT 'open',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ─── BOOKINGS TABLE ───────────────────────
CREATE TABLE IF NOT EXISTS bookings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  booking_id VARCHAR(20) UNIQUE NOT NULL,
  event_id INT NOT NULL,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(150) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  department VARCHAR(100) NOT NULL,
  year_role VARCHAR(50) NOT NULL,
  ticket_type ENUM('standard','vip') NOT NULL DEFAULT 'standard',
  num_tickets INT NOT NULL DEFAULT 1,
  price_per_ticket DECIMAL(10,2) NOT NULL,
  total_amount DECIMAL(10,2) NOT NULL,
  seat_numbers VARCHAR(200),
  status ENUM('confirmed','cancelled','pending') DEFAULT 'confirmed',
  booked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
);

-- ─── SEAT MAP TABLE ────────────────────────
CREATE TABLE IF NOT EXISTS seats (
  id INT AUTO_INCREMENT PRIMARY KEY,
  event_id INT NOT NULL,
  seat_number VARCHAR(10) NOT NULL,
  seat_type ENUM('standard','vip') NOT NULL DEFAULT 'standard',
  status ENUM('available','booked','reserved') DEFAULT 'available',
  booking_id VARCHAR(20),
  UNIQUE KEY unique_seat (event_id, seat_number),
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
);

-- ─── OTP TABLE ────────────────────────────
CREATE TABLE IF NOT EXISTS otp_verifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  phone VARCHAR(20) NOT NULL,
  otp_code VARCHAR(6) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  is_used BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ─── SEED EVENT DATA ──────────────────────
INSERT INTO events (name, department, event_date, start_time, end_time, venue, description, standard_price, vip_price, total_tickets)
VALUES (
  'National TechFest Symposium 2025',
  'Computer Science & Engineering',
  '2025-06-15',
  '09:00:00',
  '18:00:00',
  'Main Auditorium, Block C',
  'A premier gathering of innovators, researchers and tech visionaries. Features keynotes, workshops, hackathon and paper presentations.',
  299.00,
  499.00,
  50
);

-- ─── SEED SEAT MAP ────────────────────────
-- Rows A-B are VIP, C-G are Standard
INSERT INTO seats (event_id, seat_number, seat_type) VALUES
(1,'A1','vip'),(1,'A2','vip'),(1,'A3','vip'),(1,'A4','vip'),(1,'A5','vip'),(1,'A6','vip'),(1,'A7','vip'),(1,'A8','vip'),
(1,'B1','vip'),(1,'B2','vip'),(1,'B3','vip'),(1,'B4','vip'),(1,'B5','vip'),(1,'B6','vip'),(1,'B7','vip'),(1,'B8','vip'),
(1,'C1','standard'),(1,'C2','standard'),(1,'C3','standard'),(1,'C4','standard'),(1,'C5','standard'),(1,'C6','standard'),(1,'C7','standard'),(1,'C8','standard'),
(1,'D1','standard'),(1,'D2','standard'),(1,'D3','standard'),(1,'D4','standard'),(1,'D5','standard'),(1,'D6','standard'),(1,'D7','standard'),(1,'D8','standard'),
(1,'E1','standard'),(1,'E2','standard'),(1,'E3','standard'),(1,'E4','standard'),(1,'E5','standard'),(1,'E6','standard'),(1,'E7','standard'),(1,'E8','standard'),
(1,'F1','standard'),(1,'F2','standard'),(1,'F3','standard'),(1,'F4','standard'),(1,'F5','standard'),(1,'F6','standard'),(1,'F7','standard'),(1,'F8','standard'),
(1,'G1','standard'),(1,'G2','standard');

-- Mark a few seats as already booked (demo data)
UPDATE seats SET status='booked' WHERE event_id=1 AND seat_number IN ('A3','A7','B2','C5','D1','D8','E4','F6');
UPDATE events SET booked_tickets=8 WHERE id=1;

SELECT 'Database setup complete!' AS message;
SELECT name, department, event_date, total_tickets, booked_tickets FROM events;
