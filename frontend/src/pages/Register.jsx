import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api.js";
import { useAuth } from "../auth.jsx";

export default function Register() {
  const [f, setF] = useState({ user_type: "Student CR", user_id: "", name: "", email: "", phone: "", password: "", confirm: "" });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const { login } = useAuth();
  const nav = useNavigate();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (f.password !== f.confirm) return setMsg("Passwords do not match.");
    setMsg(""); setBusy(true);
    try {
      const { confirm, ...body } = f;
      const d = await api("/register", { method: "POST", auth: false, body });
      login(d.user, d.token);
      nav("/my-requests");
    } catch (err) { setMsg(err.message); }
    setBusy(false);
  };

  return (
    <section className="section auth-wrap">
      <form className="card auth-card" onSubmit={submit}>
        <h2>Create account</h2>
        <p className="muted">Class Representatives, Faculty, Clubs and OSA can request rooms.</p>
        {msg && <div className="alert error">{msg}</div>}
        <label>I am a
          <select value={f.user_type} onChange={set("user_type")}>
            <option>Student CR</option>
            <option>Faculty</option>
            <option>Club</option>
            <option>OSA</option>
          </select>
        </label>
        <label>University ID<input value={f.user_id} onChange={set("user_id")} required /></label>
        <label>{f.user_type === "Club" ? "Club name / representative name" : "Full name"}<input value={f.name} onChange={set("name")} required /></label>
        <label>Email<input type="email" value={f.email} onChange={set("email")} required /></label>
        <label>Phone<input value={f.phone} onChange={set("phone")} /></label>
        <label>Password (min 6)<input type="password" value={f.password} onChange={set("password")} required minLength={6} /></label>
        <label>Confirm password<input type="password" value={f.confirm} onChange={set("confirm")} required /></label>
        <button className="btn btn-primary btn-large full" disabled={busy}>{busy ? "Creating..." : "Register"}</button>
        <p className="center muted">Already registered? <Link to="/login" className="text-primary">Login</Link></p>
      </form>
    </section>
  );
}
