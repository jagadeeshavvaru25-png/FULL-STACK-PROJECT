// src/api.js — All backend API calls centralized here
import axios from 'axios';

const API = axios.create({
  baseURL: 'http://localhost:5000/api',
  headers: { 'Content-Type': 'application/json' },
});

// ── Fetch event details from MySQL ──────────
export const fetchEvent = () => API.get('/event');

// ── Fetch seat map from MySQL ────────────────
export const fetchSeats = () => API.get('/seats');

// ── Send OTP to phone ────────────────────────
export const sendOTP = (phone) => API.post('/otp/send', { phone });

// ── Verify OTP ───────────────────────────────
export const verifyOTP = (phone, otp) => API.post('/otp/verify', { phone, otp });

// ── Book tickets ─────────────────────────────
export const bookTickets = (data) => API.post('/book', data);

// ── Get bookings by email ────────────────────
export const getBookings = (email) => API.get(`/bookings?email=${email}`);

// ── Cancel booking ───────────────────────────
export const cancelBooking = (bookingId) => API.delete(`/cancel/${bookingId}`);
