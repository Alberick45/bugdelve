create table if not exists scores (
  id bigserial primary key,
  user_id bigint not null references users(id) on delete cascade,
  mode text not null,
  floors int not null,
  floor_reached int not null,
  score int not null,
  stars int not null default 0,
  hints int not null default 0,
  time_ms int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists scores_mode_score_idx on scores(mode, score desc);
create index if not exists scores_user_idx on scores(user_id);
