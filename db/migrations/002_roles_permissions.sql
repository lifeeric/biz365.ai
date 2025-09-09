-- Roles and permissions
create table if not exists app.roles(
  id uuid primary key default uuid_generate_v4(),
  name text not null unique,
  display_name text not null,
  description text,
  permissions jsonb not null default '[]',
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_roles_touch before update on app.roles
for each row execute procedure app.touch_updated_at();

-- User roles (many-to-many relationship)
create table if not exists app.user_roles(
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references app.users(id) on delete cascade,
  role_id uuid not null references app.roles(id) on delete cascade,
  organization_id uuid references app.organizations(id) on delete cascade,
  assigned_at timestamptz not null default now(),
  assigned_by uuid references app.users(id),
  unique(user_id, role_id, organization_id)
);
create index if not exists idx_user_roles_user on app.user_roles(user_id);
create index if not exists idx_user_roles_role on app.user_roles(role_id);
create index if not exists idx_user_roles_org on app.user_roles(organization_id);
