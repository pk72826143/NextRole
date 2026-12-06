begin;

create table if not exists public.nextrole_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.nextrole_admins enable row level security;
revoke all on public.nextrole_admins from public, anon, authenticated;

create or replace function public.nextrole_is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.nextrole_admins where user_id = (select auth.uid()));
$$;
revoke all on function public.nextrole_is_admin() from public;
grant execute on function public.nextrole_is_admin() to anon, authenticated;

create table if not exists public.nextrole_posts (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('Job', 'Article')),
  status text not null check (status in ('Draft', 'Published', 'Scheduled', 'Closed')),
  title text not null check (length(trim(title)) between 1 and 240),
  category text not null check (length(trim(category)) between 1 and 240),
  body text not null check (length(trim(body)) between 1 and 18000),
  company text not null default '',
  location text not null default '',
  mode text not null default '',
  experience text not null default '',
  skills text not null default '',
  url text not null default '',
  url_key text unique,
  job_type text not null default '',
  salary text not null default '',
  deadline date,
  published_at timestamptz,
  link_checked_at timestamptz,
  updated_at timestamptz not null default now(),
  check (status not in ('Published','Scheduled') or published_at is not null),
  check (url = '' or (length(url) <= 2000 and url ~* '^https?://[^[:space:]]+$')),
  check (kind <> 'Job' or status not in ('Published','Scheduled') or (
      url <> '' and company <> '' and location <> '' and mode <> '' and experience <> '' and job_type <> ''
  ))
);
create index if not exists nextrole_publication_idx on public.nextrole_posts (status, published_at desc);
alter table public.nextrole_posts enable row level security;
revoke all on public.nextrole_posts from public, anon, authenticated;
grant select on public.nextrole_posts to anon, authenticated;
grant insert, update on public.nextrole_posts to authenticated;

drop policy if exists nextrole_public_read on public.nextrole_posts;
create policy nextrole_public_read on public.nextrole_posts for select to anon,authenticated
  using (status in ('Published','Scheduled','Closed') and published_at <= now());
drop policy if exists nextrole_owner_read on public.nextrole_posts;
create policy nextrole_owner_read on public.nextrole_posts for select to authenticated
  using ((select public.nextrole_is_admin()));
drop policy if exists nextrole_owner_insert on public.nextrole_posts;
create policy nextrole_owner_insert on public.nextrole_posts for insert to authenticated
  with check ((select public.nextrole_is_admin()));
drop policy if exists nextrole_owner_update on public.nextrole_posts;
create policy nextrole_owner_update on public.nextrole_posts for update to authenticated
  using ((select public.nextrole_is_admin())) with check ((select public.nextrole_is_admin()));

create table if not exists public.nextrole_reports (
  post_id uuid not null references public.nextrole_posts(id),
  reason text not null check (reason in ('Broken application link','Suspicious listing','Role already closed')),
  day date not null,
  created_at timestamptz not null default now(),
  primary key(post_id, reason, day)
);
alter table public.nextrole_reports enable row level security;
revoke all on public.nextrole_reports from public, anon, authenticated;
grant select on public.nextrole_reports to authenticated;
drop policy if exists nextrole_owner_reports on public.nextrole_reports;
create policy nextrole_owner_reports on public.nextrole_reports for select to authenticated
  using ((select public.nextrole_is_admin()));

create or replace function public.nextrole_report_job(job_id uuid, report_reason text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if report_reason is null or report_reason not in ('Broken application link','Suspicious listing','Role already closed') then
    raise exception 'Choose a report reason.';
  end if;
  insert into public.nextrole_reports (post_id, reason, day)
    select id, report_reason, (now() at time zone 'Asia/Kolkata')::date
    from public.nextrole_posts
    where id = job_id and kind = 'Job' and status in ('Published','Scheduled') and published_at <= now()
      and (deadline is null or deadline >= (now() at time zone 'Asia/Kolkata')::date)
    on conflict do nothing;
end;
$$;
revoke all on function public.nextrole_report_job(uuid,text) from public;
grant execute on function public.nextrole_report_job(uuid,text) to anon, authenticated;

commit;
