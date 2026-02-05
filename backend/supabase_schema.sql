-- Supabase schema for AI Delivery Route Optimizer
-- Run inside Supabase SQL editor.

create extension if not exists "uuid-ossp";

-- Users
create table if not exists users (
  id uuid primary key default uuid_generate_v4(),
  role text not null check (role in ('control','company','driver','customer')),
  name text,
  email text unique,
  phone text,
  created_at timestamptz default now()
);

-- Drivers (profile details)
create table if not exists drivers (
  id uuid primary key references users(id) on delete cascade,
  vehicle_type text,
  active boolean default true,
  rating numeric(3,2) default 4.5,
  current_lat numeric(10,6),
  current_lon numeric(10,6),
  last_seen_at timestamptz
);

-- Orders
create table if not exists orders (
  id uuid primary key default uuid_generate_v4(),
  order_id text not null unique,
  customer_id uuid references users(id) on delete set null,
  phone text,
  address text,
  latitude numeric(10,6) not null,
  longitude numeric(10,6) not null,
  service_level text default 'standard' check (service_level in ('standard','premium','emergency')),
  time_window text default 'any',
  package_size numeric(6,2) default 1.0,
  fragility numeric(3,2) default 0.2,
  co2_priority numeric(3,2) default 0.5,
  emergency boolean default false,
  status text default 'queued' check (status in ('queued','assigned','enroute','arrived','delivered','failed')),
  otp_code text,
  temp_contact text,
  masked_phone text,
  created_at timestamptz default now()
);

-- Routes (cluster assignments)
create table if not exists routes (
  id uuid primary key default uuid_generate_v4(),
  cluster_id integer,
  driver_id uuid references users(id) on delete set null,
  total_distance_km numeric(8,3) default 0,
  baseline_km numeric(8,3) default 0,
  co2_saved_kg numeric(8,3) default 0,
  status text default 'planned' check (status in ('planned','in_progress','completed')),
  created_at timestamptz default now()
);

-- Route stops
create table if not exists route_stops (
  id uuid primary key default uuid_generate_v4(),
  route_id uuid references routes(id) on delete cascade,
  order_id uuid references orders(id) on delete cascade,
  stop_index integer,
  eta timestamptz,
  arrived_at timestamptz,
  delivered_at timestamptz,
  otp_verified boolean default false
);

-- Tracking events
create table if not exists tracking_events (
  id uuid primary key default uuid_generate_v4(),
  driver_id uuid references users(id) on delete cascade,
  route_id uuid references routes(id) on delete cascade,
  latitude numeric(10,6) not null,
  longitude numeric(10,6) not null,
  speed numeric(6,2) default 0,
  created_at timestamptz default now()
);

-- Premium slots per day
create table if not exists premium_slots (
  id uuid primary key default uuid_generate_v4(),
  slot_date date unique,
  total_slots integer default 0,
  used_slots integer default 0
);

-- Notifications
create table if not exists notifications (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references users(id) on delete cascade,
  type text,
  message text,
  read boolean default false,
  created_at timestamptz default now()
);

-- Indexes
create index if not exists idx_orders_status on orders(status);
create index if not exists idx_orders_customer on orders(customer_id);
create index if not exists idx_routes_driver on routes(driver_id);
create index if not exists idx_route_stops_route on route_stops(route_id);
create index if not exists idx_tracking_driver on tracking_events(driver_id);
