-- Run once in the SQL Editor of a new, dedicated Supabase project.
begin;
create table public.atlas_sync_v1 (
 owner uuid primary key references auth.users(id) on delete cascade,
 revision bigint not null check (revision > 0),
 payload jsonb not null check (jsonb_typeof(payload) = 'object')
);
alter table public.atlas_sync_v1 enable row level security;
revoke all on public.atlas_sync_v1 from public, anon, authenticated;
grant select, insert on public.atlas_sync_v1 to authenticated;
grant update (revision, payload) on public.atlas_sync_v1 to authenticated;
create policy atlas_read on public.atlas_sync_v1 for select to authenticated
 using ((select auth.uid()) = owner);
create policy atlas_insert on public.atlas_sync_v1 for insert to authenticated
 with check ((select auth.uid()) = owner and revision = 1);
create policy atlas_write on public.atlas_sync_v1 for update to authenticated
 using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);
commit;
