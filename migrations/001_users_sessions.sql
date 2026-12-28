-- Phase 1A: accounts foundation only. No coins/XP/ratings/matches/submissions/notes.
create table if not exists users (
  id bigserial primary key,
  username_norm text not null unique,
  username text not null,
  display_name text not null,
  password_hash text not null,
  recovery_code_hash text not null,
  recovery_code_issued_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists sessions (
  id bigserial primary key,
  user_id bigint not null references users(id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  last_seen_at timestamptz not null default now()
);

create index if not exists sessions_user_id_idx on sessions(user_id);
create index if not exists sessions_expires_at_idx on sessions(expires_at);
