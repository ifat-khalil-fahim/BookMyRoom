import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, fmtDate, fmtRange } from "../api.js";

export default function MyRequests() {
  const [list, setList] = useState(null);
  const [filter, setFilter] = useState("All");
  const [error, setError] = useState("");

  const load = () => api("/bookings/mine").then((d) => setList(d.bookings)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const cancel = async (id) => {
    if (!confirm("Cancel this request?")) return;
    try { await api(`/bookings/${id}/cancel`, { method: "PUT" }); load(); } catch (e) { alert(e.message); }
  };

  const shown = (list || []).filter((b) => filter === "All" || b.status === filter);

  return (
    <section className="section">
      <div className="container narrow">
        <span className="section-tag">My requests</span>
        <h2>My room requests</h2>
        <div className="tabs">
          {["All", "Pending", "Approved", "Rejected", "Cancelled"].map((s) => (
            <button key={s} className={filter === s ? "tab active" : "tab"} onClick={() => setFilter(s)}>{s}</button>
          ))}
        </div>
        {error && <div className="alert error">{error}</div>}
        {list && shown.length === 0 && <div className="card center muted pad">No requests yet. <Link to="/book" className="text-primary">Request a room</Link></div>}
        {shown.map((b) => (
          <div className="card request-card" key={b.booking_id}>
            <div className="request-top">
              <div>
                <span className="request-id">BMR-{String(b.booking_id).padStart(6, "0")}</span>
                {b.booking_type === "Emergency" && <span className="status rejected ml">🚨 Emergency</span>}
              </div>
              <span className={`status ${b.status.toLowerCase()}`}>{b.status}</span>
            </div>
            <h3>{b.event_name}</h3>
            <div className="details">
              <div><small>Room</small><b>Room {b.room_number}</b></div>
              <div><small>Date</small><b>{fmtDate(b.booking_date)}</b></div>
              <div><small>Time</small><b>{fmtRange(b.start_time, b.end_time)}</b></div>
              <div><small>Participants</small><b>{b.participants}</b></div>
            </div>
            {b.emergency_reason && <p className="small"><b>Emergency reason:</b> {b.emergency_reason}</p>}
            {b.status === "Rejected" && <div className="alert error"><b>Rejected:</b> {b.rejection_reason}</div>}
            {(b.status === "Pending") && (
              <button className="btn btn-outline" onClick={() => cancel(b.booking_id)}>Cancel request</button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
