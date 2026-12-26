-- Apply once after the EduShare 2.x schema. Original files stay in resource-files.
begin;
alter table public.resources add column has_preview boolean not null default false;
grant update(has_preview) on public.resources to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values ('edu-previews','edu-previews',false,524288,array['image/jpeg']);
create policy preview_read on storage.objects for select to anon, authenticated using
 (bucket_id='edu-previews' and exists(select 1 from public.resources r where r.published and storage.objects.name=r.id::text||'.jpg'));
create policy preview_add on storage.objects for insert to authenticated with check
 (bucket_id='edu-previews' and public.verified() and exists(select 1 from public.resources r where r.user_id=auth.uid() and storage.objects.name=r.id::text||'.jpg'));
create policy preview_remove on storage.objects for delete to authenticated using
 (bucket_id='edu-previews' and exists(select 1 from public.resources r where r.user_id=auth.uid() and storage.objects.name=r.id::text||'.jpg'));

create table public.follows(
 follower_id uuid references public.profiles(id) on delete cascade,
 following_id uuid references public.profiles(id) on delete cascade,
 created_at timestamptz default now(),primary key(follower_id,following_id),check(follower_id<>following_id));
create index follows_target on public.follows(following_id);
alter table public.follows enable row level security;
revoke all on public.follows from anon,authenticated;
grant select on public.follows to anon,authenticated;
grant insert(follower_id,following_id),delete on public.follows to authenticated;
create policy follows_show on public.follows for select using(true);
create policy follows_create on public.follows for insert to authenticated with check(follower_id=auth.uid() and public.verified());
create policy follows_remove on public.follows for delete to authenticated using(follower_id=auth.uid());

create table public.account_details(
 user_id uuid primary key references public.profiles(id) on delete cascade,
 gender text check(length(gender)<=40),phone text check(length(phone)<=25),birthday date,language text check(length(language)<=60));
alter table public.account_details enable row level security;
revoke all on public.account_details from anon,authenticated;
grant select,insert,update on public.account_details to authenticated;
create policy details_self on public.account_details for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid() and public.verified());

create table public.feedback(
 id uuid primary key default gen_random_uuid(),created_at timestamptz not null default now(),
 name text not null check(length(trim(name)) between 1 and 80),
 email text not null check(length(email)<=254 and position('@' in email)>1),
 kind text not null check(kind in ('Grievance','Suggestion','Question')),
 body text not null check(length(trim(body)) between 8 and 2000));
alter table public.feedback enable row level security;
revoke all on public.feedback from anon,authenticated;
grant insert(name,email,kind,body) on public.feedback to anon,authenticated;
grant select on public.feedback to authenticated;
create policy feedback_post on public.feedback for insert to anon,authenticated with check(true);
create policy feedback_read on public.feedback for select to authenticated using(public.is_admin());
create index messages_pair on public.messages(sender_id,recipient_id,created_at desc);
create function public.mark_as_read(peer uuid) returns void language sql security definer set search_path='' as $$
 update public.messages set read_at=now() where recipient_id=auth.uid() and sender_id=peer and read_at is null;
$$;
revoke all on function public.mark_as_read(uuid) from public,anon;
grant execute on function public.mark_as_read(uuid) to authenticated;
commit;
