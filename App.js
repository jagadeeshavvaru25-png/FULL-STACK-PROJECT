// App.js — TechFest Ticket Booking System (MySQL Connected)
import React, { useState, useEffect, useCallback } from 'react';
import { fetchEvent, fetchSeats, sendOTP, verifyOTP, bookTickets } from './api';
import './App.css';

// ─────────────────────────────────────────────
// COMPONENT: EventDetails
// ─────────────────────────────────────────────
function EventDetails({ event }) {
  const [timeLeft, setTimeLeft] = useState({});

  useEffect(() => {
    const tick = () => {
      const diff = new Date(event.event_date + 'T' + event.start_time) - new Date();
      if (diff <= 0) return;
      setTimeLeft({
        d: Math.floor(diff / 86400000),
        h: Math.floor((diff % 86400000) / 3600000),
        m: Math.floor((diff % 3600000) / 60000),
        s: Math.floor((diff % 60000) / 1000),
      });
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [event]);

  const available = event.total_tickets - event.booked_tickets;
  const pct = Math.round((available / event.total_tickets) * 100);

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-icon purple">📋</span>
        <span className="card-title">Event Details</span>
        <span className="badge green ml-auto">● Open</span>
      </div>
      <div className="card-body">
        <div className="hero-section">
          <div className="hero-badge">🎓 {event.department}</div>
          <h1 className="event-name">{event.name}</h1>
          <p className="event-desc">{event.description}</p>
        </div>

        {/* Countdown */}
        {timeLeft.d !== undefined && (
          <div className="countdown">
            {[['d','Days'],['h','Hrs'],['m','Min'],['s','Sec']].map(([k,l])=>(
              <div key={k} className="count-item">
                <div className="count-num">{String(timeLeft[k]).padStart(2,'0')}</div>
                <div className="count-label">{l}</div>
              </div>
            ))}
          </div>
        )}

        <div className="info-grid">
          <div className="info-item"><div className="info-label">📅 Date</div><div className="info-value">{new Date(event.event_date).toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'})}</div></div>
          <div className="info-item"><div className="info-label">🕘 Time</div><div className="info-value">{event.start_time} – {event.end_time}</div></div>
          <div className="info-item"><div className="info-label">📍 Venue</div><div className="info-value">{event.venue}</div></div>
          <div className="info-item"><div className="info-label">🎫 Available</div><div className="info-value available">{available} / {event.total_tickets}</div></div>
        </div>

        <div className="availability-bar">
          <div className="bar-label"><span>Availability</span><span>{available} left</span></div>
          <div className="progress-track"><div className="progress-fill" style={{width: pct+'%'}}/></div>
          <div className="bar-label muted"><span>{event.booked_tickets} booked</span><span>{event.total_tickets} total</span></div>
        </div>

        <div className="price-row">
          <div className="price-box">
            <div className="price-label">Standard</div>
            <div className="price-amount">₹{Number(event.standard_price).toLocaleString()}</div>
            <div className="price-sub">per person · lunch + kit</div>
          </div>
          <div className="price-box vip">
            <div className="price-label">VIP ⭐</div>
            <div className="price-amount yellow">₹{Number(event.vip_price).toLocaleString()}</div>
            <div className="price-sub">front row + networking</div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// COMPONENT: SeatMap
// ─────────────────────────────────────────────
function SeatMap({ seats, onSeatSelect, selectedSeats }) {
  const rows = ['A','B','C','D','E','F','G'];

  const getSeat = (row, num) => seats.find(s => s.seat_number === row + num);

  const toggle = (seat) => {
    if (seat.status === 'booked') return;
    const id = seat.seat_number;
    const isSelected = selectedSeats.find(s => s.seat_number === id);
    if (isSelected) {
      onSeatSelect(selectedSeats.filter(s => s.seat_number !== id));
    } else {
      if (selectedSeats.length >= 5) { alert('Max 5 seats per booking'); return; }
      onSeatSelect([...selectedSeats, seat]);
    }
  };

  const total = selectedSeats.reduce((s,x) => s + (x.seat_type === 'vip' ? 499 : 299), 0);

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-icon blue">🗺️</span>
        <span className="card-title">Seat Map — Main Auditorium</span>
      </div>
      <div className="seat-map-body">
        <div className="stage-bar">🎤 STAGE</div>
        <div className="seat-legend">
          <div className="legend-item"><div className="leg-dot purple-dot"/><span>Standard</span></div>
          <div className="legend-item"><div className="leg-dot yellow-dot"/><span>VIP</span></div>
          <div className="legend-item"><div className="leg-dot accent-dot"/><span>Selected</span></div>
          <div className="legend-item"><div className="leg-dot gray-dot"/><span>Booked</span></div>
        </div>
        <div className="seat-rows">
          {rows.map(row => (
            <div key={row} className="seat-row">
              <span className="row-label">{row}</span>
              <div className="seats">
                {[1,2,3,4,5,6,7,8].map(n => {
                  const s = getSeat(row, n);
                  if (!s) return null;
                  const isSel = !!selectedSeats.find(x => x.seat_number === s.seat_number);
                  const cls = s.status === 'booked' ? 'seat booked'
                    : isSel ? 'seat selected'
                    : s.seat_type === 'vip' ? 'seat vip'
                    : 'seat available';
                  return (
                    <React.Fragment key={n}>
                      {n === 5 && <div className="aisle"/>}
                      <div className={cls} onClick={() => toggle(s)} title={s.seat_type === 'vip' ? 'VIP ₹499' : 'Standard ₹299'}>{n}</div>
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        {selectedSeats.length > 0 && (
          <div className="seat-summary">
            <span className="muted">Selected: <b className="white">{selectedSeats.map(s=>s.seat_number).join(', ')}</b></span>
            <span>Subtotal: <b className="accent">₹{total.toLocaleString()}</b></span>
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// COMPONENT: BookingForm (Step 1 of 3)
// ─────────────────────────────────────────────
function BookingForm({ event, selectedSeats, onProceed }) {
  const [form, setForm] = useState({
    name:'', email:'', phone:'', department:'', year_role:'',
    ticket_type:'standard', num_tickets: selectedSeats.length || 1
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (selectedSeats.length > 0) {
      const type = selectedSeats.some(s => s.seat_type === 'vip') ? 'vip' : 'standard';
      setForm(f => ({ ...f, num_tickets: selectedSeats.length, ticket_type: type }));
    }
  }, [selectedSeats]);

  const available = event.total_tickets - event.booked_tickets;
  const price = form.ticket_type === 'vip' ? Number(event.vip_price) : Number(event.standard_price);
  const total = price * form.num_tickets;

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Name is required';
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Valid email required';
    if (!form.phone.trim() || form.phone.replace(/\s/g,'').length < 10) e.phone = 'Valid phone required';
    if (!form.department) e.department = 'Select department';
    if (!form.year_role) e.year_role = 'Select year/role';
    if (!form.num_tickets || form.num_tickets < 1) e.num_tickets = 'Enter at least 1';
    else if (form.num_tickets > 5) e.num_tickets = 'Max 5 tickets';
    else if (form.num_tickets > available) e.num_tickets = `Only ${available} available`;
    return e;
  };

  const handleSendOTP = async () => {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setErrors({});
    try {
      const res = await sendOTP(form.phone);
      onProceed({ form, price, total, selectedSeats, demoOtp: res.data.demo_otp });
    } catch (err) {
      setErrors({ api: err.response?.data?.error || 'Failed to send OTP' });
    }
  };

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-icon green">🎫</span>
        <span className="card-title">Book Tickets</span>
      </div>
      <div className="card-body">
        <StepIndicator step={1}/>
        {errors.api && <div className="alert-error">{errors.api}</div>}
        <div className="form-group">
          <label className="form-label">Full Name</label>
          <input className={`form-input${errors.name?' error':''}`} value={form.name} onChange={e=>set('name',e.target.value)} placeholder="e.g. Arjun Krishnan"/>
          {errors.name && <div className="err">{errors.name}</div>}
        </div>
        <div className="form-group">
          <label className="form-label">Email ID</label>
          <input className={`form-input${errors.email?' error':''}`} value={form.email} onChange={e=>set('email',e.target.value)} placeholder="you@college.edu" type="email"/>
          {errors.email && <div className="err">{errors.email}</div>}
        </div>
        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Department</label>
            <select className={`form-input${errors.department?' error':''}`} value={form.department} onChange={e=>set('department',e.target.value)}>
              <option value="">Select</option>
              {['CSE','ECE','EEE','MECH','CIVIL','IT','FACULTY'].map(d=><option key={d}>{d}</option>)}
            </select>
            {errors.department && <div className="err">{errors.department}</div>}
          </div>
          <div className="form-group">
            <label className="form-label">Year / Role</label>
            <select className={`form-input${errors.year_role?' error':''}`} value={form.year_role} onChange={e=>set('year_role',e.target.value)}>
              <option value="">Select</option>
              {['1st Year','2nd Year','3rd Year','4th Year','PG Student','Faculty'].map(y=><option key={y}>{y}</option>)}
            </select>
            {errors.year_role && <div className="err">{errors.year_role}</div>}
          </div>
        </div>
        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Ticket Type</label>
            <select className="form-input" value={form.ticket_type} onChange={e=>set('ticket_type',e.target.value)}>
              <option value="standard">Standard — ₹{Number(event.standard_price).toLocaleString()}</option>
              <option value="vip">VIP — ₹{Number(event.vip_price).toLocaleString()}</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">No. of Tickets</label>
            <input className={`form-input${errors.num_tickets?' error':''}`} type="number" min="1" max="5" value={form.num_tickets} onChange={e=>set('num_tickets',parseInt(e.target.value)||1)}/>
            {errors.num_tickets && <div className="err">{errors.num_tickets}</div>}
          </div>
        </div>
        <div className="form-group">
          <label className="form-label">Phone (for OTP)</label>
          <input className={`form-input${errors.phone?' error':''}`} value={form.phone} onChange={e=>set('phone',e.target.value)} placeholder="+91 98765 43210" type="tel"/>
          {errors.phone && <div className="err">{errors.phone}</div>}
        </div>
        <div className="total-preview">
          <span className="muted">Total Amount</span>
          <span className="total-amount">₹{total.toLocaleString()}</span>
        </div>
        <button className="btn-primary" onClick={handleSendOTP}>Send OTP & Continue →</button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// COMPONENT: OTPStep (Step 2 of 3)
// ─────────────────────────────────────────────
function OTPStep({ bookingData, onVerified, onBack }) {
  const [otp, setOtp] = useState(['','','','','','']);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleInput = (i, val) => {
    if (!/^\d?$/.test(val)) return;
    const next = [...otp];
    next[i] = val;
    setOtp(next);
    if (val && i < 5) document.getElementById(`otp-${i+1}`).focus();
  };

  const handleKey = (i, e) => {
    if (e.key === 'Backspace' && !otp[i] && i > 0) document.getElementById(`otp-${i-1}`).focus();
  };

  const handleVerify = async () => {
    const code = otp.join('');
    if (code.length < 6) { setError('Enter all 6 digits'); return; }
    setLoading(true);
    setError('');
    try {
      await verifyOTP(bookingData.form.phone, code);
      // Now book tickets in MySQL
      const res = await bookTickets({
        ...bookingData.form,
        seat_numbers: bookingData.selectedSeats.map(s => s.seat_number)
      });
      onVerified(res.data.booking);
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-icon blue">📱</span>
        <span className="card-title">Verify OTP</span>
      </div>
      <div className="card-body" style={{textAlign:'center'}}>
        <StepIndicator step={2}/>
        <div className="otp-icon">📲</div>
        <h3>Enter the 6-digit code</h3>
        <p className="muted" style={{margin:'8px 0 20px'}}>Sent to {bookingData.form.phone}</p>
        {bookingData.demoOtp && <div className="demo-otp-hint">Demo OTP: <b>{bookingData.demoOtp}</b></div>}
        <div className="otp-boxes">
          {otp.map((v,i)=>(
            <input key={i} id={`otp-${i}`} className="otp-box" maxLength={1} value={v}
              onChange={e=>handleInput(i,e.target.value)}
              onKeyDown={e=>handleKey(i,e)}
              autoFocus={i===0}
            />
          ))}
        </div>
        {error && <div className="alert-error">{error}</div>}
        <button className="btn-primary" onClick={handleVerify} disabled={loading}>
          {loading ? 'Verifying & Booking...' : 'Verify & Confirm Booking'}
        </button>
        <button className="btn-ghost" onClick={onBack}>← Go Back</button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// COMPONENT: Confirmation (Step 3 of 3)
// ─────────────────────────────────────────────
function Confirmation({ booking, onReset }) {
  return (
    <div className="card">
      <div className="card-header">
        <span className="card-icon green">✅</span>
        <span className="card-title">Booking Confirmed!</span>
      </div>
      <div className="card-body confirm-body">
        <div className="confirm-icon">✓</div>
        <h2>All Set!</h2>
        <p className="muted">Your booking has been saved in the database</p>
        <div className="booking-id-box">{booking.booking_id}</div>
        <div className="summary-grid">
          <div className="summary-item"><div className="summary-label">Name</div><div className="summary-val">{booking.name}</div></div>
          <div className="summary-item"><div className="summary-label">Tickets</div><div className="summary-val">{booking.num_tickets} × {booking.ticket_type.toUpperCase()}</div></div>
          <div className="summary-item"><div className="summary-label">Event</div><div className="summary-val">{booking.event_name}</div></div>
          <div className="summary-item"><div className="summary-label">Total Paid</div><div className="summary-val green-text">₹{Number(booking.total_amount).toLocaleString()}</div></div>
        </div>
        {booking.seat_numbers?.length > 0 && (
          <div className="seats-assigned">Seats: <b>{booking.seat_numbers.join(', ')}</b></div>
        )}
        <p className="muted small">Confirmation sent to: <b>{booking.email}</b></p>
        <button className="btn-ghost" onClick={onReset}>Book More Tickets</button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// COMPONENT: StepIndicator
// ─────────────────────────────────────────────
function StepIndicator({ step }) {
  return (
    <div className="steps">
      {[1,2,3].map((s,i) => (
        <React.Fragment key={s}>
          {i > 0 && <div className={`step-line${step > i ? ' done' : ''}`}/>}
          <div className={`step-dot${step > s ? ' done' : step === s ? ' active' : ''}`}>
            {step > s ? '✓' : s}
          </div>
        </React.Fragment>
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────
// MAIN APP COMPONENT
// ─────────────────────────────────────────────
export default function App() {
  const [activeTab, setActiveTab]       = useState('event');
  const [event, setEvent]               = useState(null);
  const [seats, setSeats]               = useState([]);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [step, setStep]                 = useState(1); // 1=form, 2=otp, 3=confirmed
  const [bookingData, setBookingData]   = useState(null);
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState('');

  // Load event + seats from MySQL on mount
  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [evtRes, seatsRes] = await Promise.all([fetchEvent(), fetchSeats()]);
      setEvent(evtRes.data.event);
      setSeats(seatsRes.data.seats);
    } catch (err) {
      setError('Could not connect to server. Make sure the backend is running on port 5000.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleConfirmed = (booking) => {
    setConfirmedBooking(booking);
    setStep(3);
    loadData(); // Refresh ticket counts from DB
  };

  const handleReset = () => {
    setStep(1);
    setBookingData(null);
    setConfirmedBooking(null);
    setSelectedSeats([]);
    loadData();
  };

  if (loading) return (
    <div className="loading-screen">
      <div className="spinner"/>
      <p>Connecting to database...</p>
    </div>
  );

  if (error) return (
    <div className="error-screen">
      <div className="error-icon">⚠️</div>
      <h2>Connection Error</h2>
      <p>{error}</p>
      <button className="btn-primary" onClick={loadData}>Retry</button>
    </div>
  );

  const available = event ? event.total_tickets - event.booked_tickets : 0;

  return (
    <div className="app">
      {/* NAV */}
      <nav className="navbar">
        <div className="nav-logo">⚡ TechFest '25</div>
        <div className="nav-tabs">
          {['event','seats'].map(t=>(
            <button key={t} className={`nav-tab${activeTab===t?' active':''}`} onClick={()=>setActiveTab(t)}>
              {t === 'event' ? '🎪 Event' : '🗺️ Seat Map'}
            </button>
          ))}
        </div>
        <div className="nav-live">
          <span className="live-dot"/>
          <span>{available} tickets left</span>
        </div>
      </nav>

      {/* EVENT TAB */}
      {activeTab === 'event' && (
        <div className="main-grid">
          <div className="left-col">
            {event && <EventDetails event={event}/>}
          </div>
          <div className="right-col">
            {step === 1 && event && (
              <BookingForm
                event={event}
                selectedSeats={selectedSeats}
                onProceed={data => { setBookingData(data); setStep(2); }}
              />
            )}
            {step === 2 && bookingData && (
              <OTPStep
                bookingData={bookingData}
                onVerified={handleConfirmed}
                onBack={() => setStep(1)}
              />
            )}
            {step === 3 && confirmedBooking && (
              <Confirmation booking={confirmedBooking} onReset={handleReset}/>
            )}
          </div>
        </div>
      )}

      {/* SEATS TAB */}
      {activeTab === 'seats' && (
        <div className="single-col">
          <SeatMap seats={seats} selectedSeats={selectedSeats} onSeatSelect={setSelectedSeats}/>
          {selectedSeats.length > 0 && (
            <button className="btn-primary" style={{marginTop:'16px'}} onClick={()=>setActiveTab('event')}>
              Book {selectedSeats.length} Selected Seat(s) →
            </button>
          )}
        </div>
      )}
    </div>
  );
}
