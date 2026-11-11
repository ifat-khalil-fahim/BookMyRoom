import { useEffect, useState } from "react";
import { api, fmtDate, fmtRange, todayStr } from "../api.js";

export default function Admin() {
  const [tab, setTab] = useState("requests");
  const [stats, setStats] = useState({});
  const [bookings, setBookings] = useState([]);
  const [users, setUsers] = useState([]);
  const [filter, setFilter] = useState("Pending");
  const [reject, setReject] = useState(null);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState(null);

  const load = async () => {
    try {
      const [s, b] = await Promise.all([api("/admin/stats"), api("/admin/bookings")]);
      setStats(s.stats); setBookings(b.bookings);
    } catch (e) { setMsg({ t: "error", m: e.message }); }
  };
  useEffect(() => { load(); }, []);
  useEffect(() => { if (tab === "users") api("/admin/users").then((d) => setUsers(d.users)).catch(() => {}); }, [tab]);

  const approve = async (id) => {
    try { const d = await api(`/admin/bookings/${id}/approve`, { method: "PUT" }); setMsg({ t: "success", m: d.message }); }
    catch (e) { setMsg({ t: "error", m: e.message }); }
    load();
  };
  const doReject = async () => {
    try { await api(`/admin/bookings/${reject.booking_id}/reject`, { method: "PUT", body: { rejection_reason: reason } }); setReject(null); setReason(""); setMsg({ t: "success", m: "Booking rejected." }); }
    catch (e) { setMsg({ t: "error", m: e.message }); }
    load();
  };

  let shown = bookings;
  if (filter === "Emergency") shown = bookings.filter((b) => b.booking_type === "Emergency" && b.status === "Pending");
  else if (filter !== "All") shown = bookings.filter((b) => b.status === filter);
  // emergency first among pending
  shown = [...shown].sort((a, b) => (b.booking_type === "Emergency") - (a.booking_type === "Emergency"));

  const today = bookings.filter((b) => b.status === "Approved" && b.booking_date === todayStr());

  return (
    <section className="section">
      <div className="container">
        <span className="section-tag">Admin</span>
        <h2>Admin dashboard</h2>

        <div className="grid-5">
          {[["Total", stats.total], ["Pending", stats.pending], ["Approved", stats.approved], ["Rejected", stats.rejected], ["🚨 Emergency pending", stats.emergency]].map(([l, v]) => (
            <div className="card stat-card" key={l}><div className="stat-number">{v ?? "–"}</div><small>{l}</small></div>
          ))}
        </div>

        <div className="tabs">
          {[["requests", "Requests"], ["today", "Today's schedule"], ["users", "Users"]].map(([k, l]) => (
            <button key={k} className={tab === k ? "tab active" : "tab"} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>
        {msg && <div className={`alert ${msg.t}`} onClick={() => setMsg(null)}>{msg.m}</div>}

        {tab === "requests" && (
          <>
            <div className="tabs small-tabs">
              {["Pending", "Emergency", "Approved", "Rejected", "Cancelled", "All"].map((s) => (
                <button key={s} className={filter === s ? "tab active" : "tab"} onClick={() => setFilter(s)}>{s}</button>
              ))}
            </div>
            {shown.length === 0 && <div className="card center muted pad">Nothing here.</div>}
            {shown.map((b) => (
              <div className={`card request-card ${b.booking_type === "Emergency" ? "emergency" : ""}`} key={b.booking_id}>
                <div className="request-top">
                  <div>
                    <span className="request-id">BMR-{String(b.booking_id).padStart(6, "0")}</span>
                    {b.booking_type === "Emergency" && <span className="status rejected ml">🚨 Emergency</span>}
                  </div>
                  <span className={`status ${b.status.toLowerCase()}`}>{b.status}</span>
                </div>
                <h3>{b.event_name} <small className="muted">· {b.event_type}</small></h3>
                <div className="details">
                  <div><small>Requested room</small><b>Room {b.room_number}</b></div>
                  <div><small>Date</small><b>{fmtDate(b.booking_date)}</b></div>
                  <div><small>Time</small><b>{fmtRange(b.start_time, b.end_time)}</b></div>
                  <div><small>Participants</small><b>{b.participants} / {b.capacity}</b></div>
                  <div><small>Requester</small><b>{b.requester_name} ({b.requester_type})</b></div>
                  <div><small>Dept / Batch</small><b>{b.organization || "-"}</b></div>
                  <div><small>Phone</small><b>{b.phone || "-"}</b></div>
                  <div><small>ID</small><b>{b.user_id}</b></div>
                </div>
                {b.booking_type === "Emergency" && (
                  <div className="alert warn">
                    <b>Room written by requester:</b> {b.typed_room_name}<br />
                    <b>Reason:</b> {b.emergency_reason}
                  </div>
                )}
                {b.event_description && <p className="small"><b>Description:</b> {b.event_description}</p>}
                {b.special_request && <p className="small"><b>Special request:</b> {b.special_request}</p>}
                {b.rejection_reason && <p className="small"><b>Rejection reason:</b> {b.rejection_reason}</p>}
                <div className="actions">
                  {b.status === "Pending" && <button className="btn btn-success" onClick={() => approve(b.booking_id)}>Approve</button>}
                  {(b.status === "Pending" || b.status === "Approved") && <button className="btn btn-danger" onClick={() => { setReject(b); setReason(""); }}>Reject</button>}
                </div>
              </div>
            ))}
          </>
        )}

        {tab === "today" && (
          <div className="card table-wrap">
            <table>
              <thead><tr><th>Room</th><th>Event</th><th>Time</th><th>Requester</th></tr></thead>
              <tbody>
                {today.length === 0 && <tr><td colSpan="4" className="center muted">No approved bookings today.</td></tr>}
                {today.map((b) => <tr key={b.booking_id}><td><b>Room {b.room_number}</b></td><td>{b.event_name}</td><td>{fmtRange(b.start_time, b.end_time)}</td><td>{b.requester_name}</td></tr>)}
              </tbody>
            </table>
          </div>
        )}

        {tab === "users" && (
          <div className="card table-wrap">
            <table>
              <thead><tr><th>ID</th><th>Name</th><th>Role</th><th>Email</th><th>Phone</th></tr></thead>
              <tbody>{users.map((u) => <tr key={u.user_id}><td>{u.user_id}</td><td>{u.name}</td><td>{u.user_type}</td><td>{u.email}</td><td>{u.phone || "-"}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </div>

      {reject && (
        <div className="modal-bg" onClick={() => setReject(null)}>
          <div className="card modal" onClick={(e) => e.stopPropagation()}>
            <h3>Reject BMR-{String(reject.booking_id).padStart(6, "0")}</h3>
            <label>Reason (the requester will see this)
              <textarea rows="4" value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
            </label>
            <div className="actions">
              <button className="btn btn-outline" onClick={() => setReject(null)}>Cancel</button>
              <button className="btn btn-danger" disabled={!reason.trim()} onClick={doReject}>Reject request</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
