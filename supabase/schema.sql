-- EduShare 2.0 -- Run once on a NEW Supabase project. No data is dropped.
begin;
create extension if not exists pgcrypto;
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 username text not null unique check (username ~ '^[a-zA-Z0-9_]{3,30}$'),
 full_name text not null default '' check(char_length(full_name)<=80),
 avatar_path text check(avatar_path is null or split_part(avatar_path,'/',1)=id::text),
 bio text not null default '' check(char_length(bio)<=500),
 institution text not null default '' check(char_length(institution)<=120),
 education text not null default '' check(char_length(education)<=120),
 created_at timestamptz not null default now()
);
create table public.resources (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 title text not null check(char_length(btrim(title)) between 3 and 180),
 description text not null check(char_length(description)<=3000),
 file_name text not null check(char_length(file_name)<=255),
 file_path text not null unique check(split_part(file_path,'/',1)=user_id::text),
 file_type text not null check(file_type in ('pdf','doc','docx','ppt','pptx','jpg','jpeg','png','webp')),
 file_size bigint not null check(file_size > 0 and file_size<=20971520 and (file_type not in ('jpg','jpeg','png','webp') or file_size<=5242880)),
 category text not null check(category in ('Computer Science','Engineering','Science','Research','Business','Humanities','Medicine','Other')),
 subject text not null default '' check(char_length(subject)<=100),
 course text not null default '' check(char_length(course)<=100),
 semester text not null default '' check(char_length(semester)<=30),
 university text not null default '' check(char_length(university)<=100),
 language text not null default 'English' check(char_length(language)<=40),
 tags text[] not null default '{}' check(cardinality(tags)<=12 and char_length(tags::text)<=400),
 published boolean not null default true,
 download_count integer not null default 0 check(download_count>=0),
 view_count integer not null default 0 check(view_count>=0),
 like_count integer not null default 0 check(like_count>=0),
 search_vector tsvector,
 created_at timestamptz not null default now()
);
create table public.comments (
 id uuid primary key default gen_random_uuid(),
 resource_id uuid not null references public.resources(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 parent_id uuid,
 content text not null check(char_length(btrim(content)) between 1 and 2000),
 created_at timestamptz not null default now(),
 unique(id,resource_id),
 foreign key(parent_id,resource_id) references public.comments(id,resource_id) on delete cascade
);
create table public.bookmarks (
 user_id uuid references public.profiles(id) on delete cascade,
 resource_id uuid references public.resources(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(user_id,resource_id)
);
create table public.likes (like public.bookmarks including defaults including constraints);
alter table public.likes add primary key(user_id,resource_id);
alter table public.likes add foreign key(user_id) references public.profiles(id) on delete cascade;
alter table public.likes add foreign key(resource_id) references public.resources(id) on delete cascade;
create table public.downloads (
 user_id uuid references public.profiles(id) on delete cascade,
 resource_id uuid references public.resources(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(user_id,resource_id)
);
create table public.views (
 user_id uuid references public.profiles(id) on delete cascade,
 resource_id uuid references public.resources(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(user_id,resource_id)
);
create table public.messages (
 id uuid primary key default gen_random_uuid(),
 sender_id uuid not null references public.profiles(id) on delete cascade,
 recipient_id uuid not null references public.profiles(id) on delete cascade,
 content text not null check(char_length(btrim(content)) between 1 and 3000),
 created_at timestamptz not null default now(),
 read_at timestamptz,
 check(sender_id<>recipient_id)
);
create table public.notifications (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 resource_id uuid references public.resources(id) on delete cascade,
 message text not null,
 is_read boolean not null default false,
 created_at timestamptz not null default now()
);
create table public.reports (
 id uuid primary key default gen_random_uuid(),
 reporter_id uuid not null references public.profiles(id) on delete cascade,
 resource_id uuid references public.resources(id) on delete set null,
 reason text not null check(char_length(btrim(reason)) between 1 and 500),
 status text not null default 'pending' check(status in ('pending','dismissed','removed')),
 created_at timestamptz not null default now()
);
create table public.admins (user_id uuid primary key references public.profiles(id) on delete cascade);
create table public.admin_log (
 id uuid primary key default gen_random_uuid(),
 admin_id uuid references public.profiles(id) on delete set null,
 report_id uuid references public.reports(id) on delete set null,
 action text not null,
 created_at timestamptz not null default now()
);
create index resources_search on public.resources using gin(search_vector);
create index resources_recent on public.resources(created_at desc) where published;
create index resources_category on public.resources(category,created_at desc) where published;
create index resources_owner on public.resources(user_id,created_at desc);
create index resources_downloads on public.resources(download_count desc) where published;
create index resources_likes on public.resources(like_count desc) where published;
create index resources_views on public.resources(view_count desc) where published;
create index comments_resource on public.comments(resource_id,created_at);
create index messages_sender on public.messages(sender_id,created_at desc);
create index messages_recipient on public.messages(recipient_id,created_at desc);
create index notifications_user on public.notifications(user_id,created_at desc);
create index reports_status on public.reports(status,created_at desc);
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,username,full_name) values(new.id,'u_'||substr(replace(new.id::text,'-',''),1,26),left(coalesce(new.raw_user_meta_data->>'full_name',new.raw_user_meta_data->>'name',''),80));
 return new;
end $$;
create trigger edushare_new_user after insert on auth.users for each row execute function public.handle_new_user();
-- Existing auth accounts in this NEW schema, if any:
insert into public.profiles(id,username,full_name)
 select id,'u_'||substr(replace(id::text,'-',''),1,26),left(coalesce(raw_user_meta_data->>'full_name',raw_user_meta_data->>'name',''),80) from auth.users on conflict(id) do nothing;
create function public.verified() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null);
$$;
create function public.is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select public.verified() and exists(select 1 from public.admins where user_id=auth.uid());
$$;
create function public.build_search() returns trigger language plpgsql set search_path='' as $$
begin new.search_vector=to_tsvector('simple',concat_ws(' ',new.title,new.description,new.subject,new.category,new.course,new.university,new.language,array_to_string(new.tags,' ')));return new;end $$;
create trigger resources_search_update before insert or update of title,description,subject,category,course,university,language,tags on public.resources for each row execute function public.build_search();
create function public.count_like() returns trigger language plpgsql security definer set search_path='' as $$
begin if tg_op='INSERT' then update public.resources set like_count=like_count+1 where id=new.resource_id;return new;else update public.resources set like_count=greatest(0,like_count-1) where id=old.resource_id;return old;end if;end $$;
create trigger likes_count after insert or delete on public.likes for each row execute function public.count_like();
create function public.record_download(rid uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.verified() or not exists(select 1 from public.resources where id=rid and published) then raise exception 'Not authorized';end if;
 insert into public.downloads(user_id,resource_id) values(auth.uid(),rid) on conflict do nothing;
 if found then update public.resources set download_count=download_count+1 where id=rid;end if;
end $$;
create function public.record_view(rid uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.verified() or not exists(select 1 from public.resources where id=rid and published) then return;end if;
 insert into public.views(user_id,resource_id) values(auth.uid(),rid) on conflict do nothing;
 if found then update public.resources set view_count=view_count+1 where id=rid;end if;
end $$;
create function public.notify_comment() returns trigger language plpgsql security definer set search_path='' as $$
begin insert into public.notifications(user_id,resource_id,message) select user_id,id,'New comment on your resource' from public.resources where id=new.resource_id and user_id<>new.user_id;return new;end $$;
create trigger comment_notification after insert on public.comments for each row execute function public.notify_comment();
create function public.notify_message() returns trigger language plpgsql security definer set search_path='' as $$
begin insert into public.notifications(user_id,message) values(new.recipient_id,'You received a new private message');return new;end $$;
create trigger message_notification after insert on public.messages for each row execute function public.notify_message();
create function public.moderate_report(report_id uuid,remove_resource boolean) returns void language plpgsql security definer set search_path='' as $$
declare rid uuid;
begin
 if not public.is_admin() then raise exception 'Not authorized';end if;
 select resource_id into rid from public.reports where id=report_id and status='pending' for update;
 if not found then raise exception 'Report unavailable';end if;
 if remove_resource and rid is not null then update public.resources set published=false where id=rid;end if;
 update public.reports set status=case when remove_resource then 'removed' else 'dismissed' end where id=report_id;
 insert into public.admin_log(admin_id,report_id,action) values(auth.uid(),report_id,case when remove_resource then 'unpublish' else 'dismiss' end);
end $$;
-- Public functions are executable by PUBLIC by default. Remove that and allow only necessary calls.
revoke execute on function public.handle_new_user(),public.build_search(),public.count_like(),public.notify_comment(),public.notify_message(),public.verified(),public.is_admin(),public.record_download(uuid),public.record_view(uuid),public.moderate_report(uuid,boolean) from public,anon,authenticated;
grant execute on function public.verified(),public.is_admin(),public.record_download(uuid),public.record_view(uuid),public.moderate_report(uuid,boolean) to authenticated;
-- Reject all direct table permissions, then grant the minimum needed.
do $$ declare t text; begin
 foreach t in array array['profiles','resources','comments','bookmarks','likes','downloads','views','messages','notifications','reports','admins','admin_log'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon,authenticated',t);
 end loop;
end $$;
grant select on public.profiles,public.resources,public.comments to anon,authenticated;
grant update(full_name,username,avatar_path,bio,institution,education) on public.profiles to authenticated;
grant insert(user_id,title,description,file_name,file_path,file_type,file_size,category,subject,course,semester,university,language,tags) on public.resources to authenticated;
grant update(title,description,category,subject,course,semester,university,language,tags) on public.resources to authenticated;
grant delete on public.resources to authenticated;
grant insert(resource_id,user_id,parent_id,content),delete on public.comments to authenticated;
grant select,delete on public.bookmarks,public.likes to authenticated;
grant insert(user_id,resource_id) on public.bookmarks,public.likes to authenticated;
grant select on public.downloads,public.messages,public.notifications,public.reports,public.admin_log to authenticated;
grant insert(sender_id,recipient_id,content) on public.messages to authenticated;
grant update(is_read) on public.notifications to authenticated;
grant insert(reporter_id,resource_id,reason) on public.reports to authenticated;
create policy profiles_public on public.profiles for select using(true);
create policy profiles_own on public.profiles for update to authenticated using(id=auth.uid() and public.verified()) with check(id=auth.uid() and public.verified());
create policy resources_public on public.resources for select using(published);
create policy resources_owner_read on public.resources for select to authenticated using(user_id=auth.uid() or public.is_admin());
create policy resources_create on public.resources for insert to authenticated with check(user_id=auth.uid() and public.verified() and exists(select 1 from storage.objects o where o.bucket_id='resource-files' and o.name=file_path));
create policy resources_edit on public.resources for update to authenticated using(user_id=auth.uid() and public.verified()) with check(user_id=auth.uid() and public.verified());
create policy resources_delete on public.resources for delete to authenticated using(user_id=auth.uid() and public.verified());
create policy comments_public on public.comments for select using(exists(select 1 from public.resources r where r.id=resource_id and r.published));
create policy comments_create on public.comments for insert to authenticated with check(user_id=auth.uid() and public.verified() and exists(select 1 from public.resources r where r.id=resource_id and r.published));
create policy comments_delete on public.comments for delete to authenticated using(user_id=auth.uid());
create policy bookmarks_read on public.bookmarks for select to authenticated using(user_id=auth.uid());
create policy bookmarks_add on public.bookmarks for insert to authenticated with check(user_id=auth.uid() and public.verified() and exists(select 1 from public.resources r where r.id=resource_id and r.published));
create policy bookmarks_delete on public.bookmarks for delete to authenticated using(user_id=auth.uid());
create policy likes_read on public.likes for select to authenticated using(user_id=auth.uid());
create policy likes_add on public.likes for insert to authenticated with check(user_id=auth.uid() and public.verified() and exists(select 1 from public.resources r where r.id=resource_id and r.published));
create policy likes_delete on public.likes for delete to authenticated using(user_id=auth.uid());
create policy downloads_own on public.downloads for select to authenticated using(user_id=auth.uid());
create policy messages_participants on public.messages for select to authenticated using(auth.uid() in (sender_id,recipient_id));
create policy messages_send on public.messages for insert to authenticated with check(sender_id=auth.uid() and public.verified() and recipient_id<>auth.uid());
create policy notifications_own on public.notifications for select to authenticated using(user_id=auth.uid());
create policy notifications_mark on public.notifications for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy reports_read on public.reports for select to authenticated using(reporter_id=auth.uid() or public.is_admin());
create policy reports_create on public.reports for insert to authenticated with check(reporter_id=auth.uid() and public.verified() and resource_id is not null);
create policy audit_read on public.admin_log for select to authenticated using(public.is_admin());
-- Storage; resource files are not public. Profile pictures are public by design.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('resource-files','resource-files',false,20971520,array['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','image/jpeg','image/png','image/webp']),
 ('profile-photos','profile-photos',true,2097152,array['image/jpeg','image/png','image/webp'])
 on conflict(id) do nothing;
create policy edu_files_upload on storage.objects for insert to authenticated with check(bucket_id='resource-files' and (storage.foldername(name))[1]=auth.uid()::text and public.verified());
create policy edu_files_read on storage.objects for select to authenticated using(bucket_id='resource-files' and public.verified() and ((storage.foldername(name))[1]=auth.uid()::text or exists(select 1 from public.resources r where r.file_path=name and r.published)));
create policy edu_files_delete on storage.objects for delete to authenticated using(bucket_id='resource-files' and (storage.foldername(name))[1]=auth.uid()::text and public.verified());
create policy edu_avatars_upload on storage.objects for insert to authenticated with check(bucket_id='profile-photos' and (storage.foldername(name))[1]=auth.uid()::text and public.verified());
create policy edu_avatars_read on storage.objects for select to authenticated using(bucket_id='profile-photos' and (storage.foldername(name))[1]=auth.uid()::text);
create policy edu_avatars_delete on storage.objects for delete to authenticated using(bucket_id='profile-photos' and (storage.foldername(name))[1]=auth.uid()::text and public.verified());
commit;
