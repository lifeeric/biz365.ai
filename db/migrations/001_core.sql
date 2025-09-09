-- Extensions (standard Postgres only)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS "btree_gin";
CREATE EXTENSION IF NOT EXISTS "btree_gist";
create schema if not exists app;

-- touch trigger
create or replace function app.touch_updated_at() returns trigger as $$
begin new.updated_at = now(); return new; end;
$$ language plpgsql;

-- organizations & stores
create table if not exists app.organizations(
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create trigger trg_org_touch before update on app.organizations
for each row execute procedure app.touch_updated_at();

create table if not exists app.stores(
  id uuid primary key default uuid_generate_v4(),
  organization_id uuid not null references app.organizations(id) on delete cascade,
  name text not null,
  timezone text default 'America/New_York',
  locale text default 'en-US',
  currency text default 'USD',
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists idx_stores_org on app.stores(organization_id);
create trigger trg_store_touch before update on app.stores
for each row execute procedure app.touch_updated_at();

-- users & auth
create table if not exists app.users(
  id uuid primary key default uuid_generate_v4(),
  email citext not null,
  email_verified_at timestamptz,
  name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index if not exists uq_users_email_active on app.users(lower(email)) where deleted_at is null;
create trigger trg_users_touch before update on app.users
for each row execute procedure app.touch_updated_at();

create table if not exists app.auth_accounts(
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references app.users(id) on delete cascade,
  provider text not null check (provider in ('google','apple')),
  provider_user_id text not null,
  email_at_provider citext,
  linked_at timestamptz not null default now(),
  unique(provider, provider_user_id),
  unique(user_id, provider)
);

create table if not exists app.otp_requests(
  id uuid primary key default uuid_generate_v4(),
  email citext not null,
  purpose text not null check (purpose in ('login','signup','verify_email','reset_pwd')),
  otp_hash text not null,
  expires_at timestamptz not null,
  attempts int not null default 0,
  created_at timestamptz not null default now()
);

-- outbox & analytics
create table if not exists app.outbox(
  id uuid primary key default uuid_generate_v4(),
  topic text not null,
  payload jsonb not null,
  status text not null default 'queued' check (status in ('queued','sent','failed')),
  retry_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_outbox_touch before update on app.outbox
for each row execute procedure app.touch_updated_at();

create table if not exists app.analytics_events(
  id uuid primary key default uuid_generate_v4(),
  organization_id uuid,
  store_id uuid,
  actor_type text check (actor_type in ('user','member','system')),
  event_type text not null,
  entity_type text,
  entity_id uuid,
  occurred_at timestamptz not null default now(),
  props jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_events_by_store_time on app.analytics_events(store_id, occurred_at desc);

-- NFC tags & redirects
create table if not exists app.nfc_tags(
  id uuid primary key default uuid_generate_v4(),
  uid text not null,
  bizcode text,
  printed boolean not null default true,
  batch text default 'B-Stack',
  source_target_url text,
  active_target_url text,
  assigned_store_id uuid references app.stores(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique(uid),
  unique(bizcode)
);
create trigger trg_nfc_touch before update on app.nfc_tags
for each row execute procedure app.touch_updated_at();

create table if not exists app.nfc_redirects(
  id uuid primary key default uuid_generate_v4(),
  nfc_tag_id uuid not null references app.nfc_tags(id) on delete cascade,
  resolved_url text not null,
  client_ip inet,
  user_agent text,
  created_at timestamptz not null default now()
);
create index if not exists idx_nfc_redirects_tag_time on app.nfc_redirects(nfc_tag_id, created_at desc);
