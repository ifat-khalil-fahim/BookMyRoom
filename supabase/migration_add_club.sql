-- Only needed if you ALREADY ran the old schema.sql (without Club).
-- Run once in Supabase SQL Editor.
alter table public.users    drop constraint if exists users_user_type_check;
alter table public.users    add  constraint users_user_type_check
  check (user_type in ('Student CR','Faculty','Club','OSA','Admin'));

alter table public.bookings drop constraint if exists bookings_requester_type_check;
alter table public.bookings add  constraint bookings_requester_type_check
  check (requester_type in ('Student CR','Faculty','Club','OSA'));
