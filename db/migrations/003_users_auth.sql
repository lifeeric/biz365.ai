-- Add missing columns to users table
alter table app.users add column if not exists password_hash text;
alter table app.users add column if not exists first_name text;
alter table app.users add column if not exists last_name text;
alter table app.users add column if not exists last_login timestamptz;
alter table app.users add column if not exists is_active boolean not null default true;

-- Add missing columns to organizations table  
alter table app.organizations add column if not exists owner_id uuid references app.users(id);
alter table app.organizations add column if not exists settings jsonb not null default '{}';

-- Add missing columns to stores table
alter table app.stores add column if not exists settings jsonb not null default '{}';
alter table app.stores add column if not exists is_active boolean not null default true;
