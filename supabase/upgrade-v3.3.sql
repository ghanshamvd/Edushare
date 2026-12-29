-- Additive migration for V3.1/V3.2. Deploy before switching the app.
begin;
create index if not exists edu_feed_recent on public.resources(created_at desc,id desc) where published;
create index if not exists edu_profile_recent on public.resources(user_id,created_at desc,id desc);
create index if not exists edu_comments_recent on public.comments(resource_id,created_at desc,id desc);
create index if not exists edu_threads on public.messages(sender_id,recipient_id,created_at desc,id desc);
create index if not exists edu_saved_recent on public.bookmarks(user_id,created_at desc,resource_id desc);
create index if not exists edu_download_recent on public.downloads(user_id,created_at desc,resource_id desc);
create index if not exists edu_follow_in on public.follows(following_id,created_at desc,follower_id);
create index if not exists edu_follow_out on public.follows(follower_id,created_at desc,following_id);

-- Participant RLS remains active. Rank narrow keys before fetching the preview.
create or replace function public.chat_page(before_time timestamptz default null,before_id uuid default null)
returns table(id uuid,username text,full_name text,avatar_path text,last_id uuid,created_at timestamptz,excerpt text,unread bigint,has_more boolean)
language sql stable security invoker set search_path='' as $$
 with ranked as (
 select case when m.sender_id=auth.uid() then m.recipient_id else m.sender_id end peer,
 m.id,m.created_at,m.recipient_id,m.read_at
 from public.messages m where m.sender_id=auth.uid() or m.recipient_id=auth.uid()
 ), latest as (
 select distinct on (r.peer) r.peer,r.id,r.created_at,
 count(*) filter(where r.recipient_id=auth.uid() and r.read_at is null) over(partition by r.peer) as unread
 from ranked r order by r.peer,r.created_at desc,r.id desc
 ), batch as (
 select * from latest l where before_time is null or (l.created_at,l.id)<(before_time,before_id)
 order by l.created_at desc,l.id desc limit 21
 )
 select p.id,p.username,p.full_name,p.avatar_path,b.id,b.created_at,left(m.content,96),b.unread,
 count(*) over()>20 from batch b join public.profiles p on p.id=b.peer join public.messages m on m.id=b.id
 order by b.created_at desc,b.id desc limit 20
$$;
revoke all on function public.chat_page(timestamptz,uuid) from public,anon;
grant execute on function public.chat_page(timestamptz,uuid) to authenticated;
create or replace function public.activity_page(subject uuid, kind text, before_time timestamptz default null,before_id uuid default null)
returns table(id uuid, username text, full_name text, avatar_path text, event_time timestamptz,has_more boolean)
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
 with batch as (select events.person, events.stamp from (
  select v.user_id as person,v.created_at as stamp from public.views v where kind='views' and v.resource_id=$1
  union all select d.user_id,d.created_at from public.downloads d where kind='downloads' and d.resource_id=$1
  union all select l.user_id,l.created_at from public.likes l where kind='likes' and l.resource_id=$1
  union all select f.follower_id,f.created_at from public.follows f where kind='followers' and f.following_id=$1
  union all select f.following_id,f.created_at from public.follows f where kind='following' and f.follower_id=$1
 ) events where before_time is null or events.stamp<before_time or (events.stamp=before_time and events.person>before_id)
 order by events.stamp desc,events.person limit 21)
 select p.id,p.username,p.full_name,p.avatar_path,events.stamp,count(*) over()>20
 from batch events join public.profiles p on p.id=events.person
 order by events.stamp desc,p.id
 limit 20;
end $$;
revoke all on function public.activity_page(uuid,text,timestamptz,uuid) from public;
grant execute on function public.activity_page(uuid,text,timestamptz,uuid) to anon,authenticated;

commit;
