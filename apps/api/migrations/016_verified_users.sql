-- A verified badge (the blue tick) that only staff can give or take away.
alter table users add column verified_at timestamptz;
alter table users add column verified_by uuid references users(id) on delete set null;
create index users_verified_idx on users (verified_at) where verified_at is not null;
