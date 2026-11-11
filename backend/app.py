"""BookMyRoom backend - Flask + Supabase (PostgreSQL)."""
import os
import re
from datetime import datetime, timedelta, timezone
from functools import wraps
from zoneinfo import ZoneInfo

import jwt
from dotenv import load_dotenv
from flask import Flask, jsonify, request, g
from flask_cors import CORS
from supabase import create_client
from werkzeug.security import check_password_hash, generate_password_hash

load_dotenv()

# ---------------------------------------------------------------- config
ALLOWED_ROOMS = ["401", "115", "501", "502", "410", "413"]
REGISTER_ROLES = ["Student CR", "Faculty", "Club", "OSA"]          # Admin is created by script only
MIN_DAYS_AHEAD = 2                                   # normal requests: at least 2 days before
TZ = ZoneInfo("Asia/Dhaka")
JWT_SECRET = os.environ["JWT_SECRET"]

sb = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_KEY"])

app = Flask(__name__)
CORS(
    app,
    resources={
        r"/*": {
            "origins": [
                "http://localhost:5173",
                "https://pubookmyroom.vercel.app"
            ]
        }
    },
    methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"]
)


# ---------------------------------------------------------------- helpers
def today():
    return datetime.now(TZ).date()


def err(message, code=400):
    return jsonify({"status": "error", "message": message}), code


def norm_time(value):
    """'9:00' / '09:00:00' -> '09:00'. Returns None if invalid."""
    m = re.match(r"^(\d{1,2}):(\d{2})(?::\d{2})?$", str(value or "").strip())
    if not m:
        return None
    h, mi = int(m.group(1)), int(m.group(2))
    if h > 23 or mi > 59:
        return None
    return f"{h:02d}:{mi:02d}"


def norm_room(value):
    """'Room 401' / ' 401 ' -> '401'"""
    return re.sub(r"(?i)^room", "", str(value or "")).strip()


def flatten(row):
    room = row.pop("rooms", None) or {}
    row["room_number"] = room.get("room_number")
    row["building"] = room.get("building")
    row["capacity"] = room.get("capacity")
    row["room_type"] = room.get("room_type")
    return row


BOOKING_SELECT = "*, rooms(room_number, building, capacity, room_type)"


def public_user(u):
    return {k: u[k] for k in ("user_id", "name", "email", "user_type", "phone")}


def make_token(user):
    payload = {
        "sub": user["user_id"],
        "role": user["user_type"],
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm="HS256")


def auth_required(admin=False):
    def deco(fn):
        @wraps(fn)
        def wrapper(*a, **kw):
            header = request.headers.get("Authorization", "")
            if not header.startswith("Bearer "):
                return err("Please login first.", 401)
            try:
                data = jwt.decode(header[7:], JWT_SECRET, algorithms=["HS256"])
            except jwt.PyJWTError:
                return err("Session expired. Please login again.", 401)
            res = sb.table("users").select("*").eq("user_id", data["sub"]).limit(1).execute()
            if not res.data:
                return err("User not found.", 401)
            g.user = res.data[0]
            if admin and g.user["user_type"] != "Admin":
                return err("Admin access only.", 403)
            return fn(*a, **kw)
        return wrapper
    return deco


# ---------------------------------------------------------------- basic
@app.get("/")
def home():
    return jsonify({"message": "BookMyRoom backend is running", "status": "success"})


# ---------------------------------------------------------------- auth
@app.post("/api/register")
def register():
    d = request.get_json(silent=True) or {}
    user_id = str(d.get("user_id", "")).strip()
    name = str(d.get("name", "")).strip()
    email = str(d.get("email", "")).strip().lower()
    password = str(d.get("password", ""))
    user_type = d.get("user_type")
    phone = str(d.get("phone", "")).strip() or None

    if not all([user_id, name, email, password, user_type]):
        return err("All required fields must be filled.")
    if user_type not in REGISTER_ROLES:
        return err("Role must be Student CR, Faculty, Club or OSA.")
    if len(password) < 6:
        return err("Password must be at least 6 characters.")
    if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
        return err("Invalid email address.")

    if sb.table("users").select("user_id").eq("user_id", user_id).execute().data:
        return err("This ID is already registered.", 409)
    if sb.table("users").select("user_id").eq("email", email).execute().data:
        return err("This email is already registered.", 409)

    user = {
        "user_id": user_id, "name": name, "email": email,
        "password_hash": generate_password_hash(password),
        "user_type": user_type, "phone": phone,
    }
    sb.table("users").insert(user).execute()
    return jsonify({"status": "success", "message": "Registration successful!",
                    "user": public_user(user), "token": make_token(user)}), 201


@app.post("/api/login")
def login():
    d = request.get_json(silent=True) or {}
    ident = str(d.get("user_id", "")).strip()
    password = str(d.get("password", ""))
    if not ident or not password:
        return err("ID and password are required.")

    res = sb.table("users").select("*").eq("user_id", ident).limit(1).execute()
    if not res.data:
        res = sb.table("users").select("*").eq("email", ident.lower()).limit(1).execute()
    if not res.data or not check_password_hash(res.data[0]["password_hash"], password):
        return err("Invalid ID or password.", 401)

    user = res.data[0]
    return jsonify({"status": "success", "user": public_user(user), "token": make_token(user)})


@app.get("/api/me")
@auth_required()
def me():
    return jsonify({"status": "success", "user": public_user(g.user)})


# ---------------------------------------------------------------- rooms
@app.get("/api/rooms")
def get_rooms():
    res = sb.table("rooms").select("*").in_("room_number", ALLOWED_ROOMS).order("room_number").execute()
    return jsonify({"status": "success", "rooms": res.data})


@app.get("/api/availability")
def availability():
    """Public: approved bookings from today onwards (used to show busy slots)."""
    res = (sb.table("bookings").select(BOOKING_SELECT)
           .eq("status", "Approved").gte("booking_date", today().isoformat())
           .order("booking_date").order("start_time").execute())
    out = []
    for r in res.data:
        r = flatten(r)
        out.append({k: r[k] for k in ("booking_id", "room_id", "room_number", "event_name",
                                      "requester_type", "booking_date", "start_time", "end_time")})
    return jsonify({"status": "success", "bookings": out})


# ---------------------------------------------------------------- bookings (user)
@app.post("/api/bookings")
@auth_required()
def create_booking():
    user = g.user
    if user["user_type"] not in REGISTER_ROLES:
        return err("Only Student CR, Faculty, Club and OSA accounts can request rooms.", 403)

    d = request.get_json(silent=True) or {}
    booking_type = d.get("booking_type", "Normal")
    room_number = norm_room(d.get("room"))
    typed_room = norm_room(d.get("typed_room_name"))
    event_name = str(d.get("event_name", "")).strip()
    event_type = str(d.get("event_type", "")).strip()
    date_str = str(d.get("booking_date", "")).strip()
    start = norm_time(d.get("start_time"))
    end = norm_time(d.get("end_time"))
    emergency_reason = str(d.get("emergency_reason", "")).strip()

    if booking_type not in ("Normal", "Emergency"):
        return err("Invalid booking type.")
    if not all([room_number, event_name, event_type, date_str, start, end]):
        return err("Please fill all required fields.")
    if room_number not in ALLOWED_ROOMS:
        return err(f"Room must be one of: {', '.join(ALLOWED_ROOMS)}.")
    try:
        participants = int(d.get("participants"))
        booking_date = datetime.strptime(date_str, "%Y-%m-%d").date()
    except (TypeError, ValueError):
        return err("Invalid participants number or date.")
    if participants < 1:
        return err("Participants must be at least 1.")
    if end <= start:
        return err("End time must be later than start time.")

    # ---- date rules
    if booking_date < today():
        return err("You cannot book a past date.")
    if booking_type == "Normal":
        earliest = today() + timedelta(days=MIN_DAYS_AHEAD)
        if booking_date < earliest:
            return err(f"Normal requests must be made at least {MIN_DAYS_AHEAD} days before the event. "
                       f"Earliest allowed date: {earliest.isoformat()}. "
                       "For urgent needs, use an Emergency request.")
        emergency_reason = None
        typed_room = typed_room or None
    else:
        if not emergency_reason:
            return err("Emergency reason is required.")
        if not typed_room:
            return err("For emergency requests you must write the room name/number.")
        if typed_room != room_number:
            return err("The room name you wrote does not match the selected room.")

    room = sb.table("rooms").select("*").eq("room_number", room_number).limit(1).execute().data
    if not room:
        return err("Selected room does not exist.", 404)
    room = room[0]
    if participants > room["capacity"]:
        return err(f"Room {room_number} capacity is {room['capacity']} people.", 409)

    # ---- conflict with already APPROVED bookings (pending ones don't block; admin decides)
    clash = (sb.table("bookings").select("booking_id")
             .eq("room_id", room["room_id"]).eq("booking_date", date_str).eq("status", "Approved")
             .lt("start_time", end).gt("end_time", start).limit(1).execute().data)
    if clash:
        return err("This room is already booked for the selected time.", 409)

    row = {
        "user_id": user["user_id"],
        "requester_name": user["name"],
        "requester_type": user["user_type"],
        "organization": str(d.get("organization", "")).strip() or None,
        "phone": str(d.get("phone", "")).strip() or user.get("phone"),
        "room_id": room["room_id"],
        "typed_room_name": typed_room,
        "event_name": event_name,
        "event_type": event_type,
        "event_description": str(d.get("event_description", "")).strip() or None,
        "participants": participants,
        "booking_date": date_str,
        "start_time": start,
        "end_time": end,
        "booking_type": booking_type,
        "emergency_reason": emergency_reason,
        "special_request": str(d.get("special_request", "")).strip() or None,
        "status": "Pending",
    }
    res = sb.table("bookings").insert(row).execute()
    bid = res.data[0]["booking_id"]
    return jsonify({"status": "success", "message": "Request submitted successfully.",
                    "booking_id": bid, "booking_reference": f"BMR-{bid:06d}"}), 201


@app.get("/api/bookings/mine")
@auth_required()
def my_bookings():
    res = (sb.table("bookings").select(BOOKING_SELECT)
           .eq("user_id", g.user["user_id"]).order("booking_id", desc=True).execute())
    return jsonify({"status": "success", "bookings": [flatten(r) for r in res.data]})


@app.put("/api/bookings/<int:booking_id>/cancel")
@auth_required()
def cancel_booking(booking_id):
    res = sb.table("bookings").select("*").eq("booking_id", booking_id).limit(1).execute().data
    if not res or res[0]["user_id"] != g.user["user_id"]:
        return err("Booking not found.", 404)
    if res[0]["status"] not in ("Pending", "Approved"):
        return err("This request can no longer be cancelled.")
    sb.table("bookings").update({"status": "Cancelled"}).eq("booking_id", booking_id).execute()
    return jsonify({"status": "success", "message": "Request cancelled."})


# ---------------------------------------------------------------- admin
@app.get("/api/admin/bookings")
@auth_required(admin=True)
def admin_bookings():
    res = sb.table("bookings").select(BOOKING_SELECT).order("booking_id", desc=True).execute()
    return jsonify({"status": "success", "bookings": [flatten(r) for r in res.data]})


@app.get("/api/admin/stats")
@auth_required(admin=True)
def admin_stats():
    rows = sb.table("bookings").select("status, booking_type").execute().data
    return jsonify({"status": "success", "stats": {
        "total": len(rows),
        "pending": sum(r["status"] == "Pending" for r in rows),
        "approved": sum(r["status"] == "Approved" for r in rows),
        "rejected": sum(r["status"] == "Rejected" for r in rows),
        "emergency": sum(r["status"] == "Pending" and r["booking_type"] == "Emergency" for r in rows),
    }})


@app.put("/api/admin/bookings/<int:booking_id>/approve")
@auth_required(admin=True)
def approve(booking_id):
    b = sb.table("bookings").select("*").eq("booking_id", booking_id).limit(1).execute().data
    if not b:
        return err("Booking not found.", 404)
    b = b[0]
    if b["status"] != "Pending":
        return err(f"Only pending requests can be approved (this one is {b['status']}).")
    clash = (sb.table("bookings").select("booking_id")
             .eq("room_id", b["room_id"]).eq("booking_date", b["booking_date"]).eq("status", "Approved")
             .neq("booking_id", booking_id)
             .lt("start_time", b["end_time"]).gt("end_time", b["start_time"]).limit(1).execute().data)
    if clash:
        return err("Cannot approve: another approved booking overlaps this time.", 409)
    try:
        sb.table("bookings").update({
            "status": "Approved", "rejection_reason": None,
            "reviewed_at": datetime.now(timezone.utc).isoformat(),
        }).eq("booking_id", booking_id).execute()
    except Exception:  # DB exclusion constraint = last line of defence
        return err("Cannot approve: room clash detected.", 409)
    return jsonify({"status": "success", "message": "Booking approved."})


@app.put("/api/admin/bookings/<int:booking_id>/reject")
@auth_required(admin=True)
def reject(booking_id):
    reason = str((request.get_json(silent=True) or {}).get("rejection_reason", "")).strip()
    if not reason:
        return err("Rejection reason is required.")
    b = sb.table("bookings").select("status").eq("booking_id", booking_id).limit(1).execute().data
    if not b:
        return err("Booking not found.", 404)
    if b[0]["status"] not in ("Pending", "Approved"):
        return err(f"This request is already {b[0]['status']}.")
    sb.table("bookings").update({
        "status": "Rejected", "rejection_reason": reason,
        "reviewed_at": datetime.now(timezone.utc).isoformat(),
    }).eq("booking_id", booking_id).execute()
    return jsonify({"status": "success", "message": "Booking rejected."})


@app.get("/api/admin/users")
@auth_required(admin=True)
def admin_users():
    res = sb.table("users").select("user_id,name,email,user_type,phone,created_at").order("name").execute()
    return jsonify({"status": "success", "users": res.data})


if __name__ == "__main__":
    app.run(debug=True, port=5000)
