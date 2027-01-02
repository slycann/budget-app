-- Phone notifications when someone else adds a purchase or planned cost.
--
-- How it fits together:
--   1. A device that turns notifications on saves its push address (save_push_subscription).
--   2. A new entry puts a row in push_queue and wakes the `notify` Edge Function (pg_net).
--   3. The function takes everything in the queue (take_push_messages) and sends it.
-- The wake-up call carries no data, and calling the function when the queue is empty does nothing,
-- so it's safe that anyone could call it.
--
-- Backward-compatible: app versions that don't know about this keep working, and a problem here
-- never stops an entry from being saved.

create extension if not exists pg_net with schema extensions;

-- ─── Tables (reached only through the functions below) ───────────────────────

-- One row: where the function lives and the key pair that identifies this app to Apple, Google and
-- the other push services. The function fills it in the first time it's used.
create table public.push_config (
  id           boolean primary key default true check (id),
  function_url text not null,
  public_key   text not null,
  private_key  text not null
);

-- A device that wants notifications. The endpoint is its address at the browser maker's push
-- service; only real push services are allowed, because the function sends requests there.
create table public.push_subscriptions (
  endpoint   text primary key check (
    length(endpoint) <= 2000 and
    endpoint ~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|jmt17\.google\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'
  ),
  user_id    uuid not null references auth.users on delete cascade,
  p256dh     text not null check (length(p256dh) between 80 and 100),
  auth       text not null check (length(auth) between 16 and 40),
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- Waiting to be sent: a new entry, or a test asked for by one device.
create table public.push_queue (
  id            bigint generated always as identity primary key,
  entry_id      uuid unique references public.entries on delete cascade,
  test_endpoint text unique references public.push_subscriptions on delete cascade,
  created_at    timestamptz not null default now(),
  check (num_nonnulls(entry_id, test_endpoint) = 1)
);

alter table public.push_config        enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.push_queue         enable row level security;
revoke all on public.push_config, public.push_subscriptions, public.push_queue from anon, authenticated, service_role;
grant select, insert on public.push_config        to service_role;
grant select, delete on public.push_subscriptions to service_role;

-- ─── For the app: this device's notifications ────────────────────────────────

-- If someone else used this device before, it now belongs to the caller.
create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'You must be signed in';
  end if;
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;

create function public.delete_push_subscription(p_endpoint text) returns void
language sql security definer set search_path = '' as $$
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
$$;

-- ─── Sending ─────────────────────────────────────────────────────────────────

-- Asks the function to send what's in the queue. The request goes out after the transaction commits.
create function public.wake_push_sender() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_url text;
begin
  select function_url into v_url from public.push_config;
  if v_url is not null then
    perform net.http_post(url := v_url, body := '{}'::jsonb, timeout_milliseconds := 10000);
  end if;
end $$;

create function public.send_test_push(p_endpoint text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid()) then
    raise exception 'Notifications are not on for this device';
  end if;
  insert into public.push_queue (test_endpoint) values (p_endpoint)
  on conflict (test_endpoint) do update set created_at = now();
  perform public.wake_push_sender();
end $$;

create function public.entries_after_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1
    from public.household_members m
    join public.push_subscriptions s on s.user_id = m.user_id
    where m.household_id = new.household_id and m.user_id <> new.created_by
  ) then
    insert into public.push_queue (entry_id) values (new.id);
    perform public.wake_push_sender();
  end if;
  return null;
exception when others then
  raise warning 'Notification not queued: %', sqlerrm;
  return null;
end $$;

create trigger entries_after_insert after insert on public.entries
  for each row execute function public.entries_after_insert();

-- Empties the queue and returns one row per message to send. Two calls at once never return the same
-- message. Anything that waited over an hour (the function was down) is dropped as old news.
create function public.take_push_messages()
returns table (
  endpoint text, p256dh text, auth text,
  entry_id uuid, added_by text, amount_cents bigint, note text, status text  -- empty for a test
)
language sql volatile security definer set search_path = '' as $$
  with taken as (
    delete from public.push_queue where push_queue.id > 0  -- all of it; Supabase refuses a delete without a "where"
    returning push_queue.entry_id, push_queue.test_endpoint, push_queue.created_at
  )
  select s.endpoint, s.p256dh, s.auth, e.id, a.display_name, e.amount_cents, e.note, e.status
  from taken t
  join public.entries e on e.id = t.entry_id
  join public.household_members m on m.household_id = e.household_id and m.user_id <> e.created_by
  join public.push_subscriptions s on s.user_id = m.user_id
  left join public.household_members a on a.household_id = e.household_id and a.user_id = e.created_by
  where t.created_at > now() - interval '1 hour'
  union all
  select s.endpoint, s.p256dh, s.auth, null, null, null, null, null
  from taken t
  join public.push_subscriptions s on s.endpoint = t.test_endpoint
  where t.created_at > now() - interval '1 hour';
$$;

revoke execute on function public.save_push_subscription(text, text, text) from public, anon;
revoke execute on function public.delete_push_subscription(text) from public, anon;
revoke execute on function public.send_test_push(text) from public, anon;
revoke execute on function public.wake_push_sender() from public, anon, authenticated;
revoke execute on function public.entries_after_insert() from public, anon, authenticated;
revoke execute on function public.take_push_messages() from public, anon, authenticated;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;
grant execute on function public.delete_push_subscription(text) to authenticated;
grant execute on function public.send_test_push(text) to authenticated;
grant execute on function public.take_push_messages() to service_role;
