-- "Not interested": posts a person asked not to see again.
create table post_hidden (
  user_id    uuid not null references users(id) on delete cascade,
  post_id    uuid not null references posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
