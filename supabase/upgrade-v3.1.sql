-- Run once on an existing V3 database. No stored files or events are removed.
begin;
create index if not exists edu_views_by_file on public.views(resource_id,created_at desc,user_id);
create index if not exists edu_downloads_by_file on public.downloads(resource_id,created_at desc,user_id);
create index if not exists edu_likes_by_file on public.likes(resource_id,created_at desc,user_id);
create or replace function public.activity_people(subject uuid, kind text, skip_rows integer default 0)
returns table(id uuid, username text, full_name text, avatar_path text)
language plpgsql stable security definer set search_path='' as $$
begin
 if kind in ('views','downloads','likes') then
  if not public.verified() or not exists(
   select 1 from public.resources r where r.id=$1 and
   (r.user_id=auth.uid() or (kind='likes' and r.published))
  ) then raise exception 'Restricted activity' using errcode='42501'; end if;
 elsif kind is null or kind not in ('followers','following') then
  raise exception 'Unknown category';
 end if;
 return query
 select p.id,p.username,p.full_name,p.avatar_path
 from (
  select v.user_id as person,v.created_at as stamp from public.views v where kind='views' and v.resource_id=$1
  union all select d.user_id,d.created_at from public.downloads d where kind='downloads' and d.resource_id=$1
  union all select l.user_id,l.created_at from public.likes l where kind='likes' and l.resource_id=$1
  union all select f.follower_id,f.created_at from public.follows f where kind='followers' and f.following_id=$1
  union all select f.following_id,f.created_at from public.follows f where kind='following' and f.follower_id=$1
 ) events join public.profiles p on p.id=events.person
 order by events.stamp desc,p.id
 limit 31 offset greatest(0,skip_rows);
end $$;
revoke all on function public.activity_people(uuid,text,integer) from public;
grant execute on function public.activity_people(uuid,text,integer) to anon,authenticated;

-- A verified account counts once per resource, only after mounting the detail page.
create or replace function public.open_resource(subject uuid) returns integer
language plpgsql security definer set search_path='' as $$
declare total integer;
begin
 if not public.verified() then raise exception 'Verify your email'; end if;
 perform public.record_view(subject);
 select r.view_count into total from public.resources r where r.id=$1 and r.published;
 return total;
end $$;
revoke all on function public.open_resource(uuid) from public,anon;
grant execute on function public.open_resource(uuid) to authenticated;
commit;
