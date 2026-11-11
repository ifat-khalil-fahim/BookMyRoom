import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, ROOMS, MIN_DAYS_AHEAD, todayStr, fmtRange, overlaps } from "../api.js";
import { useAuth } from "../auth.jsx";

export default function Home() {
  const { user, isAdmin } = useAuth();
  const [rooms, setRooms] = useState([]);
  const [booked, setBooked] = useState([]);
  const [q, setQ] = useState({ date: todayStr(), start: "09:00", end: "10:00" });
  const [result, setResult] = useState(null);

  useEffect(() => {
    api("/rooms", { auth: false }).then((d) => setRooms(d.rooms)).catch(() => {});
    api("/availability", { auth: false }).then((d) => setBooked(d.bookings)).catch(() => {});
  }, []);

  const todays = booked.filter((b) => b.booking_date === todayStr());
  const busyNow = new Set(todays.map((b) => b.room_id));

  const check = () => {
    if (q.start >= q.end) return setResult({ error: "End time must be later than start time." });
    const busy = new Set(
      booked.filter((b) => b.booking_date === q.date && overlaps(b.start_time, b.end_time, q.start, q.end)).map((b) => b.room_id)
    );
    setResult({ free: rooms.filter((r) => !busy.has(r.room_id)) });
  };

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <span className="hero-badge"><i className="status-dot" /> Live room availability</span>
            <h1>Book your varsity room <span className="text-primary">without clashes.</span></h1>
            <p className="lead">
              Class Representatives, Faculty, Clubs and OSA can request rooms <b>{ROOMS.join(", ")}</b> for events, makeup classes and
              meetings. The admin reviews every request, so no more room clashes.
            </p>
            <div className="hero-actions">
              {isAdmin ? <Link to="/admin" className="btn btn-primary btn-large">Open Dashboard</Link>
                : user ? <Link to="/book" className="btn btn-primary btn-large">Request a Room</Link>
                : <Link to="/register" className="btn btn-primary btn-large">Get Started</Link>}
              <Link to="/rooms" className="btn btn-outline btn-large">View Rooms</Link>
            </div>
          </div>
          <div className="card hero-card">
            <h3>Today's room status</h3>
            {rooms.map((r) => (
              <div className="room-status-item" key={r.room_id}>
                <div className="room-icon">{r.room_number}</div>
                <div className="grow"><strong>Room {r.room_number}</strong><small>{r.capacity} seats · {r.room_type}</small></div>
                <span className={`status ${busyNow.has(r.room_id) ? "rejected" : "approved"}`}>{busyNow.has(r.room_id) ? "Booked" : "Available"}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <span className="section-tag">Check availability</span>
          <h2>Find a free room</h2>
          <div className="card form-row">
            <label>Date<input type="date" min={todayStr()} value={q.date} onChange={(e) => setQ({ ...q, date: e.target.value })} /></label>
            <label>Start<input type="time" value={q.start} onChange={(e) => setQ({ ...q, start: e.target.value })} /></label>
            <label>End<input type="time" value={q.end} onChange={(e) => setQ({ ...q, end: e.target.value })} /></label>
            <button className="btn btn-primary" onClick={check}>Check</button>
          </div>
          {result?.error && <div className="alert error">{result.error}</div>}
          {result?.free && (
            <div className={`alert ${result.free.length ? "success" : "error"}`}>
              {result.free.length ? <>
                <b>{result.free.length} room(s) free:</b>{" "}
                {result.free.map((r) => <span className="chip" key={r.room_id}>Room {r.room_number}</span>)}
              </> : "No rooms are free for that time."}
            </div>
          )}
        </div>
      </section>

      <section className="section alt">
        <div className="container">
          <span className="section-tag">Today</span>
          <h2>Today's approved bookings</h2>
          <div className="card table-wrap">
            <table>
              <thead><tr><th>Room</th><th>Event</th><th>Time</th><th>By</th></tr></thead>
              <tbody>
                {todays.length === 0 && <tr><td colSpan="4" className="center muted">No bookings today — all rooms are free.</td></tr>}
                {todays.map((b) => (
                  <tr key={b.booking_id}><td><b>Room {b.room_number}</b></td><td>{b.event_name}</td><td>{fmtRange(b.start_time, b.end_time)}</td><td>{b.requester_type}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <span className="section-tag">How it works</span>
          <h2>Simple rules</h2>
          <div className="grid-3">
            <div className="card step"><div className="step-no">1</div><h4>Register</h4><p>Sign up as a Student CR, Faculty member, Club or OSA.</p></div>
            <div className="card step"><div className="step-no">2</div><h4>Request ≥ {MIN_DAYS_AHEAD} days ahead</h4><p>Normal requests must be submitted at least {MIN_DAYS_AHEAD} days before your event (you can plan 5, 10 or more days ahead).</p></div>
            <div className="card step"><div className="step-no">3</div><h4>Admin decides</h4><p>The admin approves or rejects. Need it urgently? Send an <b>Emergency</b> request with the room name and reason.</p></div>
          </div>
        </div>
      </section>
    </>
  );
}
