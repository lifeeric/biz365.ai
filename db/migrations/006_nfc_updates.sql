-- Update NFC tags table with missing columns
alter table app.nfc_tags add column if not exists organization_id uuid references app.organizations(id) on delete cascade;
alter table app.nfc_tags add column if not exists redirect_url text;
alter table app.nfc_tags add column if not exists title text;
alter table app.nfc_tags add column if not exists description text;
alter table app.nfc_tags add column if not exists is_active boolean not null default true;
alter table app.nfc_tags add column if not exists click_count int not null default 0;

-- Add indexes
create index if not exists idx_nfc_tags_org on app.nfc_tags(organization_id);
create index if not exists idx_nfc_tags_active on app.nfc_tags(is_active) where is_active = true;

-- Update NFC redirects table
alter table app.nfc_redirects add column if not exists organization_id uuid references app.organizations(id) on delete cascade;
create index if not exists idx_nfc_redirects_org on app.nfc_redirects(organization_id);
