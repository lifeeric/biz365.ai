-- Analytics table (simplified version)
create table if not exists app.analytics(
  id uuid primary key default uuid_generate_v4(),
  organization_id uuid not null references app.organizations(id) on delete cascade,
  store_id uuid references app.stores(id) on delete cascade,
  user_id uuid references app.users(id) on delete set null,
  customer_id uuid references app.customers(id) on delete set null,
  nfc_tag_id uuid references app.nfc_tags(id) on delete set null,
  event_type text not null,
  event_data jsonb not null default '{}',
  ip_address inet,
  user_agent text,
  click_count int not null default 1,
  created_at timestamptz not null default now()
);
create index if not exists idx_analytics_org on app.analytics(organization_id);
create index if not exists idx_analytics_store on app.analytics(store_id);
create index if not exists idx_analytics_event_type on app.analytics(event_type);
create index if not exists idx_analytics_created_at on app.analytics(created_at);
create index if not exists idx_analytics_nfc_tag on app.analytics(nfc_tag_id);
