-- Customers table
create table if not exists app.customers(
  id uuid primary key default uuid_generate_v4(),
  organization_id uuid not null references app.organizations(id) on delete cascade,
  email citext,
  phone text,
  first_name text,
  last_name text,
  company text,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique(organization_id, email) where email is not null and deleted_at is null,
  unique(organization_id, phone) where phone is not null and deleted_at is null
);
create index if not exists idx_customers_org on app.customers(organization_id);
create index if not exists idx_customers_email on app.customers(email);
create index if not exists idx_customers_phone on app.customers(phone);
create trigger trg_customers_touch before update on app.customers
for each row execute procedure app.touch_updated_at();
