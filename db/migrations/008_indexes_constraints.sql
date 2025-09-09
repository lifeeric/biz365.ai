-- Additional indexes for performance
create index if not exists idx_users_email_lower on app.users(lower(email));
create index if not exists idx_users_active on app.users(is_active) where is_active = true;
create index if not exists idx_organizations_active on app.organizations(deleted_at) where deleted_at is null;
create index if not exists idx_stores_active on app.stores(is_active) where is_active = true;

-- Composite indexes for common queries
create index if not exists idx_analytics_org_event_time on app.analytics(organization_id, event_type, created_at desc);
create index if not exists idx_analytics_nfc_time on app.analytics(nfc_tag_id, created_at desc);
create index if not exists idx_customers_org_name on app.customers(organization_id, first_name, last_name);

-- Constraints
alter table app.users add constraint if not exists chk_users_email_not_empty check (email != '');
alter table app.organizations add constraint if not exists chk_org_name_not_empty check (name != '');
alter table app.stores add constraint if not exists chk_store_name_not_empty check (name != '');

-- Add foreign key constraints that might be missing
alter table app.nfc_tags add constraint if not exists fk_nfc_tags_org 
  foreign key (organization_id) references app.organizations(id) on delete cascade;
alter table app.nfc_redirects add constraint if not exists fk_nfc_redirects_org 
  foreign key (organization_id) references app.organizations(id) on delete cascade;
