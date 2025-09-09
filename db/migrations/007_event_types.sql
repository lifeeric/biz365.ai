-- Event types lookup table
create table if not exists app.event_types(
  id uuid primary key default uuid_generate_v4(),
  name text not null unique,
  display_name text not null,
  description text,
  category text not null,
  is_system boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_event_types_touch before update on app.event_types
for each row execute procedure app.touch_updated_at();

-- Index for category lookups
create index if not exists idx_event_types_category on app.event_types(category);
