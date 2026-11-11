import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api.js";
import { useAuth } from "../auth.jsx";

export default function Login() {
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const { login } = useAuth();
  const nav = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setMsg(""); setBusy(true);
    try {
      const d = await api("/login", { method: "POST", auth: false, body: { user_id: id, password: pw } });
      login(d.user, d.token);
      nav(d.user.user_type === "Admin" ? "/admin" : "/my-requests");
    } catch (err) { setMsg(err.message); }
    setBusy(false);
  };

  return (
    <section className="section auth-wrap">
      <form className="card auth-card" onSubmit={submit}>
        <h2>Welcome back</h2>
        <p className="muted">Login with your university ID (or email). Admins login here too.</p>
        {msg && <div className="alert error">{msg}</div>}
        <label>ID or Email<input value={id} onChange={(e) => setId(e.target.value)} required /></label>
        <label>Password
          <div className="pw-row">
            <input type={show ? "text" : "password"} value={pw} onChange={(e) => setPw(e.target.value)} required />
            <button type="button" className="btn btn-outline" onClick={() => setShow(!show)}>{show ? "Hide" : "Show"}</button>
          </div>
        </label>
        <button className="btn btn-primary btn-large full" disabled={busy}>{busy ? "Checking..." : "Login →"}</button>
        <p className="center muted">No account? <Link to="/register" className="text-primary">Register</Link></p>
      </form>
    </section>
  );
}
