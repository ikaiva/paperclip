begin;

create table public.waitlist_signups (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (
    email = lower(btrim(email)) and length(email) <= 254
    and email ~ '^[a-z0-9_][a-z0-9_.+''%-]{0,63}@[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?([.][a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$'
    and email !~ '[.][.]|[.]@'
  ),
  created_at timestamptz not null default now(),
  status text not null default 'subscribed' check (status in ('subscribed','unsubscribed')),
  source text not null default 'landing' check (source = 'landing'),
  consent boolean not null check (consent),
  consent_at timestamptz not null default now()
);
create index waitlist_date on public.waitlist_signups(created_at,id);
create index waitlist_status on public.waitlist_signups(status,created_at,id);

create table public.waitlist_limits (
  bucket text primary key, expires_at timestamptz not null, attempts integer not null
);
create index waitlist_expiry on public.waitlist_limits(expires_at);
alter table public.waitlist_limits enable row level security;
alter table public.waitlist_signups enable row level security;
revoke all on public.waitlist_limits, public.waitlist_signups from public, anon, authenticated, service_role;
grant select,insert,update,delete on public.waitlist_limits to service_role;
grant select,insert,update(status) on public.waitlist_signups to service_role;

create function public.waitlist_join(p_email text, p_consent boolean, p_bucket text)
returns text language plpgsql security invoker set search_path = '' as $$
declare hits int;
begin
  if p_consent is not true or p_email is null or p_bucket !~ '^[a-f0-9]{64}$' or p_bucket is null then
    return 'invalid';
  end if;
  delete from public.waitlist_limits where expires_at <= now();
  insert into public.waitlist_limits as t values (p_bucket,now()+interval '10 minutes',1)
    on conflict (bucket) do update set attempts=t.attempts+1
    returning attempts into hits;
  if hits > 10 then return 'limited'; end if;
  begin
    insert into public.waitlist_signups(email,consent) values(lower(btrim(p_email)),true)
      on conflict(email) do nothing;
    if found then return 'joined'; end if;
    return 'duplicate';
  exception when check_violation then return 'invalid';
  end;
end $$;

create function public.waitlist_page(p_search text, p_status text, p_oldest boolean, p_page int)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'total',count(*),
    'subscribed',count(*) filter(where status='subscribed'),
    'unsubscribed',count(*) filter(where status='unsubscribed'),
    'rows', coalesce((select jsonb_agg(r) from (
      select * from public.waitlist_signups
      where (p_status='all' or status=p_status) and strpos(email,lower(p_search))>0
      order by case when p_oldest then created_at end asc, created_at desc, id
      limit 26 offset (p_page::bigint * 25)
    ) r),'[]'::jsonb)
  ) from public.waitlist_signups
$$;

revoke execute on function public.waitlist_join(text,boolean,text), public.waitlist_page(text,text,boolean,int) from public, anon, authenticated;
grant execute on function public.waitlist_join(text,boolean,text), public.waitlist_page(text,text,boolean,int) to service_role;
-- The email constraint excludes commas, quotes, newlines and formula prefixes.
create function public.waitlist_csv(p_all boolean) returns text
language sql stable security invoker set search_path = '' as $$
  select 'Email,Signup date UTC,Consent' || case when p_all then ',Status' else '' end ||
    E'\r\n' || coalesce(string_agg(email || ',' ||
      to_char(created_at at time zone 'UTC','YYYY-MM-DD HH24:MI:SS') || ',Yes' ||
      case when p_all then ',' || status else '' end, E'\r\n' order by created_at,id),'')
  from public.waitlist_signups where p_all or status='subscribed'
$$;
revoke execute on function public.waitlist_csv(boolean) from public, anon, authenticated;
grant execute on function public.waitlist_csv(boolean) to service_role;
commit;
