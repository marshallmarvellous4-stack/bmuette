-- Login lockout: failed sign-ins are counted per email address (also for addresses with no account,
-- so the lockout cannot be used to find out who has one).
create table login_failures (
  key          text primary key,
  count        int not null default 0,
  first_at     timestamptz not null default now(),
  locked_until timestamptz
);

-- Gift fraud alerts raised automatically, and reviewed by staff in the admin dashboard.
alter table users add column payout_hold_reason text;

create table fraud_flags (
  id            bigserial primary key,
  kind          text not null,
  severity      text not null check (severity in ('medium', 'high')),
  subject_id    uuid not null references users(id) on delete cascade, -- the account the alert is about
  other_id      uuid references users(id) on delete set null,          -- the other side, when there is one
  coins         int not null default 0,
  detail        text not null,
  status        text not null default 'open' check (status in ('open', 'dismissed', 'confirmed')),
  auto_hold     boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  resolved_at   timestamptz,
  resolved_by   uuid references users(id) on delete set null,
  note          text
);
-- One open alert per kind and account, refreshed as more activity arrives, instead of a flood.
create unique index fraud_flags_open_uq on fraud_flags (kind, subject_id) where status = 'open';
create index fraud_flags_status_idx on fraud_flags (status, created_at desc);
