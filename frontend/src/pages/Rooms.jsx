import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, todayStr, fmtRange } from "../api.js";
import { useAuth } from "../auth.jsx";

export default function Rooms() {
  const { user, isAdmin } = useAuth();
  const [rooms, setRooms] = useState([]);
  const [booked, setBooked] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/rooms", { auth: false }).then((d) => setRooms(d.rooms)).catch((e) => setError(e.message));
    api("/availability", { auth: false }).then((d) => setBooked(d.bookings)).catch(() => {});
  }, []);

  return (
    <section className="section">
      <div className="container">
        <span className="section-tag">Rooms</span>
        <h2>Available rooms</h2>
        {error && <div className="alert error">{error}</div>}
        <div className="grid-3">
          {rooms.map((r) => {
            const upcoming = booked.filter((b) => b.room_id === r.room_id).slice(0, 3);
            const busyToday = upcoming.some((b) => b.booking_date === todayStr());
            return (
              <div className="card room-card" key={r.room_id}>
                <div className="room-card-header">
                  <div className="room-number">{r.room_number}</div>
                  <span className={`status ${busyToday ? "rejected" : "approved"}`}>{busyToday ? "Booked today" : "Free today"}</span>
                </div>
                <h3>Room {r.room_number}</h3>
                <p className="muted">{r.room_type} · {r.capacity} seats · {r.building}</p>
                <p>{r.description}</p>
                <div className="upcoming">
                  <small className="muted">Upcoming bookings</small>
                  {upcoming.length === 0 ? <div className="muted small">None</div> :
                    upcoming.map((b) => <div className="small" key={b.booking_id}>{b.booking_date} · {fmtRange(b.start_time, b.end_time)}</div>)}
                </div>
                {!isAdmin && (user
                  ? <Link className="btn btn-primary" to={`/book/${r.room_number}`}>Request this room</Link>
                  : <Link className="btn btn-outline" to="/login">Login to request</Link>)}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
