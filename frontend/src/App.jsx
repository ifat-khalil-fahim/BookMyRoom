import { Routes, Route, Navigate, Link, NavLink, useNavigate } from "react-router-dom";
import { useState } from "react";
import { useAuth } from "./auth.jsx";
import Home from "./pages/Home.jsx";
import Rooms from "./pages/Rooms.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import BookRoom from "./pages/BookRoom.jsx";
import MyRequests from "./pages/MyRequests.jsx";
import Admin from "./pages/Admin.jsx";

function Navbar() {
  const { user, logout, isAdmin } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const out = () => { logout(); nav("/login"); };
  const links = (
    <>
      <NavLink to="/" end className="nav-link" onClick={() => setOpen(false)}>Home</NavLink>
      <NavLink to="/rooms" className="nav-link" onClick={() => setOpen(false)}>Rooms</NavLink>
      {user && !isAdmin && <NavLink to="/my-requests" className="nav-link" onClick={() => setOpen(false)}>My Requests</NavLink>}
      {isAdmin && <NavLink to="/admin" className="nav-link" onClick={() => setOpen(false)}>Admin Dashboard</NavLink>}
    </>
  );
  return (
    <header className="navbar">
      <div className="container nav-container">
        <Link to="/" className="logo">
          <div className="logo-icon">B</div>
          <div className="logo-text"><span>BookMyRoom</span><small>Varsity Room Booking</small></div>
        </Link>
        <nav className="nav-menu">{links}</nav>
        <div className="nav-actions">
          {user ? (
            <>
              <div className="user-avatar">{user.name[0].toUpperCase()}</div>
              <div className="user-info"><strong>{user.name}</strong><small>{user.user_type}</small></div>
              <button className="btn btn-outline" onClick={out}>Logout</button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-outline">Login</Link>
              <Link to="/register" className="btn btn-primary">Register</Link>
            </>
          )}
          {user && !isAdmin && <Link to="/book" className="btn btn-primary">Request a Room</Link>}
        </div>
        <button className="mobile-menu-btn" onClick={() => setOpen(!open)}>☰</button>
      </div>
      {open && <div className="mobile-menu">{links}</div>}
    </header>
  );
}

function Protected({ children, admin = false, user: allowAdmin = true }) {
  const { user, isAdmin } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (admin && !isAdmin) return <Navigate to="/" replace />;
  if (!admin && isAdmin && !allowAdmin) return <Navigate to="/admin" replace />;
  return children;
}

export default function App() {
  return (
    <>
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/rooms" element={<Rooms />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/book" element={<Protected user={false}><BookRoom /></Protected>} />
        <Route path="/book/:room" element={<Protected user={false}><BookRoom /></Protected>} />
        <Route path="/my-requests" element={<Protected user={false}><MyRequests /></Protected>} />
        <Route path="/admin" element={<Protected admin><Admin /></Protected>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <footer className="footer"><div className="container">© {new Date().getFullYear()} BookMyRoom · Varsity Room Booking System</div></footer>
    </>
  );
}
