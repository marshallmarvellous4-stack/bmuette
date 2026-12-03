-- Stories: photos and short videos that disappear after 24 hours.
create table stories (
  id         uuid primary key default gen_random_uuid(),
  author_id  uuid not null references users(id) on delete cascade,
  media_id   uuid not null references media_assets(id) on delete cascade,
  caption    text not null default '' check (length(caption) <= 200),
  view_count int  not null default 0,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours',
  deleted_at timestamptz
);
create index stories_author_idx on stories (author_id, created_at) where deleted_at is null;
create index stories_expiry_idx on stories (expires_at) where deleted_at is null;

create table story_views (
  story_id  uuid not null references stories(id) on delete cascade,
  viewer_id uuid not null references users(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (story_id, viewer_id)
);
create index story_views_viewer_idx on story_views (viewer_id, story_id);
