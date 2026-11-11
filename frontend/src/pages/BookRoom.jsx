import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, ROOMS, MIN_DAYS_AHEAD, todayStr, fmtRange } from "../api.js";
import { useAuth } from "../auth.jsx";

const EVENT_TYPES = ["Class / Makeup Class", "Seminar", "Workshop", "Meeting", "Club Event", "Exam / Quiz", "Other"];

export default function BookRoom() {
  const { room: preRoom } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();

  const [emergency, setEmergency] = useState(false);
  const [rooms, setRooms] = useState([]);
  const [booked, setBooked] = useState([]);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({
    room: ROOMS.includes(preRoom) ? preRoom : "",
    typed_room_name: "", emergency_reason: "",
    event_name: "", event_type: EVENT_TYPES[0], event_description: "", participants: "",
    booking_date: "", start_time: "", end_time: "",
    organization: "", phone: user?.phone || "", special_request: "",
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    api("/rooms", { auth: false }).then((d) => setRooms(d.rooms)).catch(() => {});
    api("/availability", { auth: false }).then((d) => setBooked(d.bookings)).catch(() => {});
  }, []);

  const minDate = emergency ? todayStr() : todayStr(MIN_DAYS_AHEAD);
  const selected = rooms.find((r) => r.room_number === f.room);
  const roomBusy = booked.filter((b) => b.room_number === f.room && b.booking_date === f.booking_date);

  // if user flips to Normal and chosen date is too early, clear it
  useEffect(() => { if (f.booking_date && f.booking_date < minDate) setF((p) => ({ ...p, booking_date: "" })); }, [emergency]); // eslint-disable-line

  const submit = async (e) => {
    e.preventDefault();
    setMsg(null);
    if (f.start_time >= f.end_time) return setMsg({ t: "error", m: "End time must be later than start time." });
    if (emergency && f.typed_room_name.trim().replace(/^room/i, "").trim() !== f.room)
      return setMsg({ t: "error", m: "The room name you wrote must match the selected room." });
    setBusy(true);
    try {
      const d = await api("/bookings", { method: "POST", body: { ...f, booking_type: emergency ? "Emergency" : "Normal" } });
      setMsg({ t: "success", m: `Request submitted! Reference: ${d.booking_reference}` });
      setTimeout(() => nav("/my-requests"), 1500);
    } catch (err) { setMsg({ t: "error", m: err.message }); }
    setBusy(false);
  };

  return (
    <section className="section">
      <div className="container narrow">
        <span className="section-tag">Request</span>
        <h2>Request a room</h2>

        <div className="tabs">
          <button type="button" className={!emergency ? "tab active" : "tab"} onClick={() => setEmergency(false)}>Normal request</button>
          <button type="button" className={emergency ? "tab active danger" : "tab"} onClick={() => setEmergency(true)}>🚨 Emergency</button>
        </div>

        {emergency
          ? <div className="alert warn">Emergency requests can be for today or any future date. You <b>must write the room name</b> and the reason so the admin can understand the urgency.</div>
          : <div className="alert info">Normal requests must be made <b>at least {MIN_DAYS_AHEAD} days before</b> the event (earliest date: <b>{minDate}</b>). You can choose any later date — 5, 10 days or more.</div>}

        <form className="card form" onSubmit={submit}>
          <div className="form-grid">
            <label>Room *
              <select value={f.room} onChange={set("room")} required>
                <option value="">Select room</option>
                {rooms.map((r) => <option key={r.room_id} value={r.room_number}>Room {r.room_number} ({r.capacity} seats)</option>)}
              </select>
            </label>
            <label>Participants *
              <input type="number" min="1" max={selected?.capacity || undefined} value={f.participants} onChange={set("participants")} required />
            </label>
          </div>

          {emergency && (
            <div className="emergency-box">
              <label>Write the room name/number *
                <input placeholder={f.room ? `Type "${f.room}"` : "e.g. 401"} value={f.typed_room_name} onChange={set("typed_room_name")} required />
              </label>
              <label>Emergency reason *
                <textarea rows="3" value={f.emergency_reason} onChange={set("emergency_reason")} required placeholder="Why do you need this room urgently?" />
              </label>
            </div>
          )}

          <div className="form-grid">
            <label>Event name *<input value={f.event_name} onChange={set("event_name")} required /></label>
            <label>Event type *
              <select value={f.event_type} onChange={set("event_type")}>{EVENT_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
            </label>
          </div>

          <div className="form-grid three">
            <label>Date *<input type="date" min={minDate} value={f.booking_date} onChange={set("booking_date")} required /></label>
            <label>Start *<input type="time" value={f.start_time} onChange={set("start_time")} required /></label>
            <label>End *<input type="time" value={f.end_time} onChange={set("end_time")} required /></label>
          </div>

          {f.room && f.booking_date && (
            <div className={`alert ${roomBusy.length ? "warn" : "success"}`}>
              {roomBusy.length
                ? <>Room {f.room} already has approved bookings that day: {roomBusy.map((b) => fmtRange(b.start_time, b.end_time)).join(", ")}</>
                : <>Room {f.room} has no approved bookings on this date.</>}
            </div>
          )}

          <div className="form-grid">
            <label>{["Club","OSA"].includes(user?.user_type) ? "Club / Organization" : "Department / Batch / Section"}<input placeholder={user?.user_type === "Club" ? "e.g. CSE Club" : ""} value={f.organization} onChange={set("organization")} /></label>
            <label>Phone<input value={f.phone} onChange={set("phone")} /></label>
          </div>
          <label>Description<textarea rows="3" value={f.event_description} onChange={set("event_description")} /></label>
          <label>Special requirements<textarea rows="2" value={f.special_request} onChange={set("special_request")} placeholder="Projector, microphone, extra chairs..." /></label>

          {msg && <div className={`alert ${msg.t}`}>{msg.m}</div>}
          <button className={`btn btn-large full ${emergency ? "btn-danger" : "btn-primary"}`} disabled={busy}>
            {busy ? "Submitting..." : emergency ? "Send emergency request" : "Submit request"}
          </button>
        </form>
      </div>
    </section>
  );
}
