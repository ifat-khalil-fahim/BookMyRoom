# BookMyRoom – React + Flask + Supabase

```
BookMyRoom/
├── supabase/schema.sql      ← run in Supabase SQL Editor
├── backend/                 ← Flask API (Python)
└── frontend/                ← React (Vite)
```

## 1. Supabase (database) – step by step

1. Go to https://supabase.com → **Sign in** → **New project**.
2. Choose a name (`bookmyroom`), set a **database password** (save it), pick the nearest region (e.g. Singapore) → **Create project**. Wait ~2 minutes.
3. Left menu → **SQL Editor** → **New query** → paste everything from `supabase/schema.sql` → **Run**.
   This creates 3 tables and inserts the 6 rooms (401, 115, 501, 502, 410, 413):

| Table | Purpose | Important columns |
|---|---|---|
| `users` | CR / Faculty / Admin accounts | user_id (PK), name, email, password_hash, user_type, phone |
| `rooms` | Only the 6 allowed rooms | room_id, room_number, capacity, room_type, description |
| `bookings` | Every request | user_id→users, room_id→rooms, booking_date, start_time, end_time, booking_type (Normal/Emergency), **typed_room_name**, emergency_reason, status (Pending/Approved/Rejected/Cancelled), rejection_reason |

4. Check: left menu → **Table Editor** → you should see `users`, `rooms`, `bookings`; `rooms` has 6 rows.
   Edit capacities there if my sample numbers are wrong.
5. Get your keys: **Project Settings (gear) → API**
   - **Project URL** → `SUPABASE_URL`
   - **service_role key** (click *Reveal*) → `SUPABASE_SERVICE_KEY`
   ⚠️ The service_role key is a secret. Use it **only** in `backend/.env`. Never put it in React or upload it to GitHub.

Security: Row Level Security is enabled with no policies, so nobody can read the database directly from the browser. Only your Flask backend can.
The schema also has a database rule that makes two **Approved** bookings in the same room at overlapping times impossible (a clash can't happen even if two admins click at once).

## 2. Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate          # Windows   (Mac/Linux: source venv/bin/activate)
pip install -r requirements.txt
copy .env.example .env         # Mac/Linux: cp .env.example .env
```
Open `.env` and fill `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `JWT_SECRET`.

Create the admin account (once):
```bash
python create_admin.py
```
Run the server:
```bash
python app.py                  # http://127.0.0.1:5000
```

## 3. Frontend

```bash
cd frontend
npm install
copy .env.example .env         # API URL (default is fine locally)
npm run dev                    # http://localhost:5173
```

## 4. Rules implemented

- **Rooms:** only 401, 115, 501, 502, 410, 413 (checked in React, Flask and the database).
- **Roles:** register as *Student CR*, *Faculty*, *Club* or *OSA*. Only the admin (created by script) can open the dashboard and approve/reject.
- **2-day rule:** a Normal request needs an event date at least 2 days after today (Bangladesh time). 5, 10 or more days ahead is fine. Enforced in Flask, and the date picker blocks earlier dates.
- **Emergency:** exempt from the 2-day rule (today or later). The requester must **write the room name** (must match the selected room) and give a **reason**. The admin sees it highlighted in red, sorted first, with "Room written by requester".
- **Clash protection:** a request is refused if an Approved booking overlaps; the admin can't approve an overlapping one either.
- Users can cancel their Pending/Approved requests; rejected requests show the admin's reason.

## 5. Deploy later (optional)
Backend → Render/Railway (set the same env vars, start command `gunicorn app:app`, add `gunicorn` to requirements, and set `FRONTEND_ORIGIN` to your site URL).
Frontend → Vercel/Netlify (`VITE_API_URL` = your backend URL + `/api`).
