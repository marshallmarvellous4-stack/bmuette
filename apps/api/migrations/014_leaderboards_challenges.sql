-- Gift leaderboards and seasonal challenges.
alter table users add column hide_gift_rank boolean not null default false;

create table challenges (
  slug      text primary key,
  title     text not null,
  tag       text not null,          -- the hashtag that enters a post, lower case, no #
  blurb     text not null,
  prize     text,
  starts_at timestamptz not null,
  ends_at   timestamptz not null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index gift_sends_created_idx on gift_sends (created_at);

insert into challenges (slug, title, tag, blurb, prize, starts_at, ends_at) values
  ('detty-december', 'Detty December', 'bmuettedecember',
   'Show us your December: owambe, outfits, food, travel, family, the joy. Post a video or photo with #BMUETTEDecember. The creators who receive the most gifts on their entries rise to the top.',
   'The top 3 creators are featured by the BMUETTE team.',
   '2026-12-01 00:00:00+01', '2027-01-05 00:00:00+01')
  on conflict (slug) do nothing;
