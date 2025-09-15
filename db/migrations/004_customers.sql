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
  -- (removed) partial unique constraints handled by indexes below
);
create index if not exists idx_customers_org on app.customers(organization_id);
create index if not exists idx_customers_email on app.customers(email);
create index if not exists idx_customers_phone on app.customers(phone);
create trigger trg_customers_touch before update on app.customers
for each row execute procedure app.touch_updated_at();

-- Ensure uniqueness on (organization_id, email) when email is present and not deleted
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c 
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE c.relkind='i' AND c.relname='ux_customers_org_email' AND n.nspname='app'
  ) THEN
    EXECUTE 'CREATE UNIQUE INDEX ux_customers_org_email
             ON app.customers(organization_id, email)
             WHERE email IS NOT NULL AND deleted_at IS NULL';
  END IF;
END $$;

-- Ensure uniqueness on (organization_id, phone) when phone is present and not deleted
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c 
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE c.relkind='i' AND c.relname='ux_customers_org_phone' AND n.nspname='app'
  ) THEN
    EXECUTE 'CREATE UNIQUE INDEX ux_customers_org_phone
             ON app.customers(organization_id, phone)
             WHERE phone IS NOT NULL AND deleted_at IS NULL';
  END IF;
END $$;
 -c "\dn"