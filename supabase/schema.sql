-- =====================================================
-- BookMyRoom - Supabase (PostgreSQL) schema
-- Run this whole file in: Supabase Dashboard > SQL Editor
-- =====================================================

create extension if not exists btree_gist;

-- ---------- USERS ----------
create table if not exists public.users (
  user_id        text primary key,                 -- university ID
  name           text not null,
  email          text not null unique,
  password_hash  text not null,
  user_type      text not null
                 check (user_type in ('Student CR','Faculty','Club','OSA','Admin')),
  phone          text,
  created_at     timestamptz not null default now()
);

-- ---------- ROOMS (only the 6 allowed rooms) ----------
create table if not exists public.rooms (
  room_id      serial primary key,
  room_number  text not null unique
               check (room_number in ('401','115','501','502','410','413')),
  building     text not null default 'Main Building',
  capacity     int  not null check (capacity > 0),
  room_type    text not null default 'Classroom',
  description  text,
  created_at   timestamptz not null default now()
);

-- ---------- BOOKINGS ----------
create table if not exists public.bookings (
  booking_id        bigserial primary key,
  user_id           text not null references public.users(user_id) on delete cascade,
  requester_name    text not null,
  requester_type    text not null check (requester_type in ('Student CR','Faculty','Club','OSA')),
  organization      text,                          -- department / batch / section
  phone             text,
  room_id           int  not null references public.rooms(room_id),
  typed_room_name   text,                          -- room name typed by requester (required for emergency)
  event_name        text not null,
  event_type        text not null,
  event_description text,
  participants      int  not null check (participants > 0),
  booking_date      date not null,
  start_time        time not null,
  end_time          time not null,
  booking_type      text not null default 'Normal'
                    check (booking_type in ('Normal','Emergency')),
  emergency_reason  text,
  special_request   text,
  status            text not null default 'Pending'
                    check (status in ('Pending','Approved','Rejected','Cancelled')),
  rejection_reason  text,
  created_at        timestamptz not null default now(),
  reviewed_at       timestamptz,

  check (end_time > start_time),
  check (booking_type <> 'Emergency' or (emergency_reason is not null and typed_room_name is not null)),

  -- Database-level guarantee: two APPROVED bookings can never overlap in the same room
  constraint no_overlapping_approved
    exclude using gist (
      room_id with =,
      tsrange(booking_date + start_time, booking_date + end_time) with &&
    ) where (status = 'Approved')
);

create index if not exists idx_bookings_user   on public.bookings(user_id);
create index if not exists idx_bookings_date   on public.bookings(booking_date);
create index if not exists idx_bookings_status on public.bookings(status);

-- ---------- SECURITY ----------
-- RLS ON + no policies = the public (anon) key can read/write NOTHING.
-- Only your Flask backend (service_role key) can touch the tables.
alter table public.users    enable row level security;
alter table public.rooms    enable row level security;
alter table public.bookings enable row level security;

-- ---------- SEED ROOMS (edit capacity/type to match your campus) ----------
insert into public.rooms (room_number, building, capacity, room_type, description) values
 ('115','Main Building', 60, 'Classroom',    'Ground floor classroom, projector available.'),
 ('401','Main Building', 50, 'Classroom',    '4th floor classroom with projector and whiteboard.'),
 ('410','Main Building', 40, 'Classroom',    '4th floor classroom.'),
 ('413','Main Building', 40, 'Classroom',    '4th floor classroom.'),
 ('501','Main Building', 60, 'Seminar Room', '5th floor room suitable for seminars and meetings.'),
 ('502','Main Building', 60, 'Seminar Room', '5th floor room suitable for seminars and meetings.')
on conflict (room_number) do nothing;
