// server.js — TechFest Backend API Server
const express    = require('express');
const cors       = require('cors');
const bodyParser = require('body-parser');
require('dotenv').config();

const db  = require('./db');
const app = express();
const PORT = process.env.PORT || 5000;

// ─── Middleware ────────────────────────────
app.use(cors({ origin: 'http://localhost:3000', credentials: true }));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// ─── Helper: generate booking ID ──────────
function genBookingId() {
  return 'TF25-' + Math.random().toString(36).substring(2, 6).toUpperCase();
}

// ─── Helper: generate 6-digit OTP ─────────
function genOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// ════════════════════════════════════════════
// ROUTE 1: GET /api/event
// Fetch event details from DB
// ════════════════════════════════════════════
app.get('/api/event', async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT id, name, department, event_date, start_time, end_time,
              venue, description, standard_price, vip_price,
              total_tickets, booked_tickets, status
       FROM events WHERE id = 1 LIMIT 1`
    );
    if (!rows.length) return res.status(404).json({ error: 'Event not found' });
    const event = rows[0];
    event.available_tickets = event.total_tickets - event.booked_tickets;
    res.json({ success: true, event });
  } catch (err) {
    console.error('GET /api/event error:', err.message);
    res.status(500).json({ error: 'Database error', details: err.message });
  }
});

// ════════════════════════════════════════════
// ROUTE 2: GET /api/seats
// Fetch all seats and their status
// ════════════════════════════════════════════
app.get('/api/seats', async (req, res) => {
  try {
    const [seats] = await db.query(
      `SELECT seat_number, seat_type, status FROM seats
       WHERE event_id = 1 ORDER BY seat_number`
    );
    res.json({ success: true, seats });
  } catch (err) {
    console.error('GET /api/seats error:', err.message);
    res.status(500).json({ error: 'Database error', details: err.message });
  }
});

// ════════════════════════════════════════════
// ROUTE 3: POST /api/otp/send
// Generate & "send" OTP for phone verification
// Body: { phone }
// ════════════════════════════════════════════
app.post('/api/otp/send', async (req, res) => {
  const { phone } = req.body;
  if (!phone) return res.status(400).json({ error: 'Phone number is required' });

  try {
    // Delete old OTPs for this phone
    await db.query('DELETE FROM otp_verifications WHERE phone = ?', [phone]);

    const otp = genOTP();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    await db.query(
      'INSERT INTO otp_verifications (phone, otp_code, expires_at) VALUES (?, ?, ?)',
      [phone, otp, expiresAt]
    );

    // In production: integrate SMS API (Twilio / MSG91 / Fast2SMS)
    // For demo, we return OTP in response
    console.log(`📱 OTP for ${phone}: ${otp}`);

    res.json({
      success: true,
      message: 'OTP sent successfully',
      // Remove `otp` field in production — only for demo!
      demo_otp: otp
    });
  } catch (err) {
    console.error('POST /api/otp/send error:', err.message);
    res.status(500).json({ error: 'Failed to generate OTP', details: err.message });
  }
});

// ════════════════════════════════════════════
// ROUTE 4: POST /api/otp/verify
// Verify OTP before booking
// Body: { phone, otp }
// ════════════════════════════════════════════
app.post('/api/otp/verify', async (req, res) => {
  const { phone, otp } = req.body;
  if (!phone || !otp) return res.status(400).json({ error: 'Phone and OTP are required' });

  try {
    const [rows] = await db.query(
      `SELECT * FROM otp_verifications
       WHERE phone = ? AND otp_code = ? AND is_used = FALSE AND expires_at > NOW()
       ORDER BY created_at DESC LIMIT 1`,
      [phone, otp]
    );

    if (!rows.length) {
      return res.status(400).json({ error: 'Invalid or expired OTP. Please try again.' });
    }

    // Mark OTP as used
    await db.query('UPDATE otp_verifications SET is_used = TRUE WHERE id = ?', [rows[0].id]);

    res.json({ success: true, message: 'OTP verified successfully' });
  } catch (err) {
    console.error('POST /api/otp/verify error:', err.message);
    res.status(500).json({ error: 'OTP verification failed', details: err.message });
  }
});

// ════════════════════════════════════════════
// ROUTE 5: POST /api/book
// Create a booking (after OTP verified)
// Body: { name, email, phone, department, year_role,
//         ticket_type, num_tickets, seat_numbers[] }
// ════════════════════════════════════════════
app.post('/api/book', async (req, res) => {
  const {
    name, email, phone, department, year_role,
    ticket_type, num_tickets, seat_numbers
  } = req.body;

  // ── Validation ──
  if (!name || !email || !phone || !department || !year_role || !ticket_type || !num_tickets) {
    return res.status(400).json({ error: 'All fields are required' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Invalid email format' });
  }
  if (num_tickets < 1 || num_tickets > 5) {
    return res.status(400).json({ error: 'Tickets must be between 1 and 5' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Check availability
    const [[event]] = await conn.query(
      'SELECT total_tickets, booked_tickets, standard_price, vip_price FROM events WHERE id = 1 FOR UPDATE'
    );
    const available = event.total_tickets - event.booked_tickets;
    if (num_tickets > available) {
      await conn.rollback();
      return res.status(400).json({ error: `Only ${available} tickets available` });
    }

    // 2. Validate & lock requested seats (if seat_numbers provided)
    if (seat_numbers && seat_numbers.length > 0) {
      const [seats] = await conn.query(
        `SELECT seat_number, status FROM seats
         WHERE event_id = 1 AND seat_number IN (?) FOR UPDATE`,
        [seat_numbers]
      );
      const unavailable = seats.filter(s => s.status !== 'available').map(s => s.seat_number);
      if (unavailable.length > 0) {
        await conn.rollback();
        return res.status(400).json({ error: `Seats already taken: ${unavailable.join(', ')}` });
      }
    }

    // 3. Calculate price
    const pricePerTicket = ticket_type === 'vip' ? event.vip_price : event.standard_price;
    const totalAmount    = pricePerTicket * num_tickets;

    // 4. Generate unique booking ID
    let bookingId, tries = 0;
    do {
      bookingId = genBookingId();
      const [[exists]] = await conn.query(
        'SELECT id FROM bookings WHERE booking_id = ?', [bookingId]
      );
      if (!exists) break;
    } while (++tries < 5);

    // 5. Insert booking
    await conn.query(
      `INSERT INTO bookings
       (booking_id, event_id, name, email, phone, department, year_role,
        ticket_type, num_tickets, price_per_ticket, total_amount, seat_numbers)
       VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        bookingId, name, email, phone, department, year_role,
        ticket_type, num_tickets, pricePerTicket, totalAmount,
        seat_numbers ? seat_numbers.join(',') : null
      ]
    );

    // 6. Update seat statuses
    if (seat_numbers && seat_numbers.length > 0) {
      await conn.query(
        `UPDATE seats SET status = 'booked', booking_id = ?
         WHERE event_id = 1 AND seat_number IN (?)`,
        [bookingId, seat_numbers]
      );
    }

    // 7. Increment booked count on event
    await conn.query(
      'UPDATE events SET booked_tickets = booked_tickets + ? WHERE id = 1',
      [num_tickets]
    );

    await conn.commit();

    res.json({
      success: true,
      message: 'Booking confirmed!',
      booking: {
        booking_id:       bookingId,
        name,
        email,
        event_name:       'National TechFest Symposium 2025',
        ticket_type,
        num_tickets,
        price_per_ticket: pricePerTicket,
        total_amount:     totalAmount,
        seat_numbers:     seat_numbers || [],
        booked_at:        new Date().toISOString()
      }
    });
  } catch (err) {
    await conn.rollback();
    console.error('POST /api/book error:', err.message);
    res.status(500).json({ error: 'Booking failed. Please try again.', details: err.message });
  } finally {
    conn.release();
  }
});

// ════════════════════════════════════════════
// ROUTE 6: GET /api/bookings?email=xxx
// Lookup bookings by email
// ════════════════════════════════════════════
app.get('/api/bookings', async (req, res) => {
  const { email } = req.query;
  if (!email) return res.status(400).json({ error: 'Email is required' });

  try {
    const [rows] = await db.query(
      `SELECT booking_id, name, email, department, ticket_type,
              num_tickets, total_amount, seat_numbers, status, booked_at
       FROM bookings WHERE email = ? ORDER BY booked_at DESC`,
      [email]
    );
    res.json({ success: true, bookings: rows });
  } catch (err) {
    console.error('GET /api/bookings error:', err.message);
    res.status(500).json({ error: 'Database error', details: err.message });
  }
});

// ════════════════════════════════════════════
// ROUTE 7: DELETE /api/cancel/:bookingId
// Cancel a booking and free seats
// ════════════════════════════════════════════
app.delete('/api/cancel/:bookingId', async (req, res) => {
  const { bookingId } = req.params;
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [[booking]] = await conn.query(
      'SELECT * FROM bookings WHERE booking_id = ? AND status = "confirmed"',
      [bookingId]
    );
    if (!booking) {
      await conn.rollback();
      return res.status(404).json({ error: 'Booking not found or already cancelled' });
    }

    await conn.query('UPDATE bookings SET status = "cancelled" WHERE booking_id = ?', [bookingId]);

    if (booking.seat_numbers) {
      const seats = booking.seat_numbers.split(',');
      await conn.query(
        `UPDATE seats SET status = 'available', booking_id = NULL
         WHERE event_id = 1 AND seat_number IN (?)`,
        [seats]
      );
    }

    await conn.query(
      'UPDATE events SET booked_tickets = booked_tickets - ? WHERE id = 1',
      [booking.num_tickets]
    );

    await conn.commit();
    res.json({ success: true, message: 'Booking cancelled successfully' });
  } catch (err) {
    await conn.rollback();
    console.error('DELETE /api/cancel error:', err.message);
    res.status(500).json({ error: 'Cancellation failed', details: err.message });
  } finally {
    conn.release();
  }
});

// ─── Health check ──────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', server: 'TechFest API', time: new Date().toISOString() });
});

// ─── Start Server ──────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀 TechFest Backend running on http://localhost:${PORT}`);
  console.log(`📡 API Endpoints:`);
  console.log(`   GET  /api/event`);
  console.log(`   GET  /api/seats`);
  console.log(`   POST /api/otp/send`);
  console.log(`   POST /api/otp/verify`);
  console.log(`   POST /api/book`);
  console.log(`   GET  /api/bookings?email=xxx`);
  console.log(`   DELETE /api/cancel/:bookingId\n`);
});
