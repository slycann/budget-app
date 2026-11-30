-- Shared Budget App: initial schema
-- Tables, row-level security (RLS), RPC functions, and the realtime publication.
-- Money is stored in integer cents. Dates are plain dates; "today" uses the household's timezone.

create extension if not exists btree_gist with schema extensions;

-- ─── Tables ──────────────────────────────────────────────────────────────────

create table public.households (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(trim(name)) between 1 and 80),
  timezone   text not null default 'America/New_York',
  created_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households on delete cascade,
  user_id      uuid not null references auth.users on delete cascade,
  display_name text not null check (length(trim(display_name)) between 1 and 40),
  role         text not null default 'member' check (role in ('owner', 'member')),
  joined_at    timestamptz not null default now(),
  primary key (household_id, user_id)
);
create index household_members_user_idx on public.household_members (user_id);

create table public.invites (
  token        text primary key,
  household_id uuid not null references public.households on delete cascade,
  created_by   uuid not null references auth.users on delete cascade,
  expires_at   timestamptz not null,
  used_by      uuid references auth.users on delete set null,
  used_at      timestamptz
);

create table public.budget_periods (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  start_date   date not null,
  end_date     date not null,
  amount_cents bigint not null check (amount_cents >= 0),
  check (end_date >= start_date),
  -- no two periods in the same household may overlap
  exclude using gist (household_id with =, daterange(start_date, end_date, '[]') with &&)
);

create table public.categories (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  name         text not null check (length(trim(name)) between 1 and 40),
  color        text,
  icon         text,
  archived     boolean not null default false,
  unique (household_id, name)
);

create table public.entries (
  id                   uuid primary key default gen_random_uuid(),
  household_id         uuid not null references public.households on delete cascade,
  status               text not null check (status in ('spent', 'planned')),
  amount_cents         bigint not null check (amount_cents <> 0),  -- negative = refund
  planned_amount_cents bigint,          -- original estimate, kept after "Mark spent"
  note                 text not null check (length(trim(note)) between 1 and 200),
  date                 date not null,   -- purchase date, or expected date if planned
  category_id          uuid references public.categories on delete set null,
  category_source      text check (category_source in ('manual', 'rule', 'keyword', 'ai')),
  created_by           uuid not null default auth.uid() references auth.users on delete cascade,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index entries_household_date_idx on public.entries (household_id, date);

create table public.category_rules (
  household_id uuid not null references public.households on delete cascade,
  keyword      text not null,           -- normalized, e.g. 'olive garden'
  category_id  uuid not null references public.categories on delete cascade,
  source       text not null check (source in ('manual', 'ai')),  -- manual beats ai
  hits         int not null default 0,
  updated_at   timestamptz not null default now(),
  primary key (household_id, keyword)
);

-- Keep updated_at fresh, and stop an update from changing who created an entry or moving it
-- to another household.
create function public.entries_before_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at   := now();
  new.created_by   := old.created_by;
  new.household_id := old.household_id;
  return new;
end $$;

create trigger entries_before_update before update on public.entries
  for each row execute function public.entries_before_update();

-- ─── Membership helpers (used by every policy) ───────────────────────────────

create function public.is_member(h uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.household_members m
    where m.household_id = h and m.user_id = auth.uid()
  );
$$;

create function public.is_owner(h uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.household_members m
    where m.household_id = h and m.user_id = auth.uid() and m.role = 'owner'
  );
$$;

-- ─── Row-level security ──────────────────────────────────────────────────────

alter table public.households        enable row level security;
alter table public.household_members enable row level security;
alter table public.invites           enable row level security;
alter table public.budget_periods    enable row level security;
alter table public.categories        enable row level security;
alter table public.entries           enable row level security;
alter table public.category_rules    enable row level security;

-- Households are created through create_household(); members can read and rename them.
create policy "members read household" on public.households
  for select using (public.is_member(id));
create policy "members update household" on public.households
  for update using (public.is_member(id)) with check (public.is_member(id));

-- Members are added through create_household() / accept_invite().
-- Anyone can leave; the owner can remove others; the owner row itself can't be deleted.
create policy "members read members" on public.household_members
  for select using (public.is_member(household_id));
create policy "leave or remove members" on public.household_members
  for delete using (role <> 'owner' and (user_id = auth.uid() or public.is_owner(household_id)));

-- Invites are created through create_invite(); the owner can list and revoke them.
create policy "owner reads invites" on public.invites
  for select using (public.is_owner(household_id));
create policy "owner revokes invites" on public.invites
  for delete using (public.is_owner(household_id));

-- Every member has equal rights over periods, categories, rules and entries.
create policy "members manage periods" on public.budget_periods
  for all using (public.is_member(household_id)) with check (public.is_member(household_id));
create policy "members manage categories" on public.categories
  for all using (public.is_member(household_id)) with check (public.is_member(household_id));
create policy "members manage rules" on public.category_rules
  for all using (public.is_member(household_id)) with check (public.is_member(household_id));

create policy "members read entries" on public.entries
  for select using (public.is_member(household_id));
create policy "members add entries" on public.entries
  for insert with check (public.is_member(household_id) and created_by = auth.uid());
create policy "members update entries" on public.entries
  for update using (public.is_member(household_id)) with check (public.is_member(household_id));
create policy "members delete entries" on public.entries
  for delete using (public.is_member(household_id));

-- ─── API access ──────────────────────────────────────────────────────────────
-- Signed-in users reach these tables through Supabase's Data API; the RLS policies above decide
-- which rows. Granted explicitly (and only what each table's policies allow) so this works
-- whether or not the project grants new tables to the API automatically.

grant usage on schema public to authenticated;
grant select, update                 on public.households        to authenticated;
grant select, delete                 on public.household_members to authenticated;
grant select, delete                 on public.invites           to authenticated;
grant select, insert, update, delete on public.budget_periods    to authenticated;
grant select, insert, update, delete on public.categories        to authenticated;
grant select, insert, update, delete on public.category_rules    to authenticated;
grant select, insert, update, delete on public.entries           to authenticated;
grant execute on function public.is_member(uuid), public.is_owner(uuid) to authenticated;

-- Signed-out visitors get nothing.
revoke all on public.households, public.household_members, public.invites, public.budget_periods,
  public.categories, public.category_rules, public.entries from anon;

-- ─── RPC functions ───────────────────────────────────────────────────────────

-- Creates a household with the caller as owner, seeds default categories and creates the
-- current month's budget period. Returns the new household id.
create function public.create_household(
  p_name text,
  p_display_name text,
  p_budget_cents bigint,
  p_timezone text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_household uuid;
  v_today     date;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in';
  end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_timezone) then
    p_timezone := 'America/New_York';
  end if;

  insert into public.households (name, timezone)
  values (trim(p_name), p_timezone)
  returning id into v_household;

  insert into public.household_members (household_id, user_id, display_name, role)
  values (v_household, auth.uid(), trim(p_display_name), 'owner');

  insert into public.categories (household_id, name, color, icon)
  select v_household, d.name, d.color, d.icon
  from (values
    ('Groceries',         '#16a34a', '🛒'),
    ('Dining Out',        '#ea580c', '🍽️'),
    ('Coffee',            '#92400e', '☕'),
    ('Transportation',    '#2563eb', '🚗'),
    ('Gas',               '#0891b2', '⛽'),
    ('Shopping',          '#db2777', '🛍️'),
    ('Entertainment',     '#7c3aed', '🎬'),
    ('Subscriptions',     '#4f46e5', '🔁'),
    ('Bills & Utilities', '#475569', '💡'),
    ('Health',            '#dc2626', '🩺'),
    ('Personal Care',     '#c026d3', '💇'),
    ('Household',         '#65a30d', '🏠'),
    ('Gifts',             '#e11d48', '🎁'),
    ('Travel',            '#0284c7', '✈️'),
    ('Other',             '#6b7280', '📦')
  ) as d(name, color, icon);

  v_today := (now() at time zone p_timezone)::date;
  insert into public.budget_periods (household_id, start_date, end_date, amount_cents)
  values (
    v_household,
    date_trunc('month', v_today)::date,
    (date_trunc('month', v_today) + interval '1 month - 1 day')::date,
    p_budget_cents
  );

  return v_household;
end $$;

-- Returns the period that contains "today" (household timezone), creating it from the most
-- recent period's amount if needed. Safe to call on every app open: the overlap constraint
-- stops duplicates when two members open the app at the same moment.
create function public.ensure_current_period(p_household uuid)
returns public.budget_periods
language plpgsql security definer set search_path = '' as $$
declare
  v_tz     text;
  v_today  date;
  v_start  date;
  v_end    date;
  v_amount bigint;
  v_period public.budget_periods;
begin
  if not public.is_member(p_household) then
    raise exception 'Not a member of this household';
  end if;

  select timezone into v_tz from public.households where id = p_household;
  v_today := (now() at time zone v_tz)::date;

  select * into v_period from public.budget_periods
  where household_id = p_household and v_today between start_date and end_date;
  if found then
    return v_period;
  end if;

  -- Default to the calendar month, trimmed so it doesn't overlap custom periods.
  v_start := date_trunc('month', v_today)::date;
  v_end   := (date_trunc('month', v_today) + interval '1 month - 1 day')::date;

  select greatest(v_start, max(end_date) + 1) into v_start from public.budget_periods
  where household_id = p_household and end_date >= v_start and end_date < v_today;

  select least(v_end, min(start_date) - 1) into v_end from public.budget_periods
  where household_id = p_household and start_date > v_today and start_date <= v_end;

  select amount_cents into v_amount from public.budget_periods
  where household_id = p_household and end_date < v_today
  order by end_date desc limit 1;

  begin
    insert into public.budget_periods (household_id, start_date, end_date, amount_cents)
    values (p_household, v_start, v_end, coalesce(v_amount, 0))
    returning * into v_period;
  exception when exclusion_violation then
    -- another member created it at the same moment
    select * into v_period from public.budget_periods
    where household_id = p_household and v_today between start_date and end_date;
  end;

  return v_period;
end $$;

-- Owner only. Returns a token for a /join/<token> link, valid for 7 days, single use.
create function public.create_invite(p_household uuid)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not public.is_owner(p_household) then
    raise exception 'Only the household owner can create invites';
  end if;
  insert into public.invites (token, household_id, created_by, expires_at)
  values (v_token, p_household, auth.uid(), now() + interval '7 days');
  return v_token;
end $$;

-- Lets the join page show "Join <household name>?" before the person accepts.
create function public.invite_info(p_token text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_invite public.invites;
  v_name   text;
begin
  select * into v_invite from public.invites where token = p_token;
  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;
  select name into v_name from public.households where id = v_invite.household_id;
  return jsonb_build_object(
    'household_name', v_name,
    'status', case
      when public.is_member(v_invite.household_id) then 'member'
      when v_invite.used_at is not null then 'used'
      when v_invite.expires_at < now() then 'expired'
      else 'ok'
    end
  );
end $$;

-- Adds the caller to the invite's household. Returns the household id.
create function public.accept_invite(p_token text, p_display_name text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_invite public.invites;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in';
  end if;

  select * into v_invite from public.invites where token = p_token for update;
  if not found then
    raise exception 'This invite link is not valid';
  end if;
  if public.is_member(v_invite.household_id) then
    return v_invite.household_id;
  end if;
  if v_invite.used_at is not null then
    raise exception 'This invite link has already been used';
  end if;
  if v_invite.expires_at < now() then
    raise exception 'This invite link has expired';
  end if;

  insert into public.household_members (household_id, user_id, display_name, role)
  values (v_invite.household_id, auth.uid(), trim(p_display_name), 'member');

  update public.invites set used_by = auth.uid(), used_at = now() where token = p_token;
  return v_invite.household_id;
end $$;

-- Only signed-in users may call the RPCs.
revoke execute on function public.create_household(text, text, bigint, text) from public, anon;
revoke execute on function public.ensure_current_period(uuid) from public, anon;
revoke execute on function public.create_invite(uuid) from public, anon;
revoke execute on function public.invite_info(text) from public, anon;
revoke execute on function public.accept_invite(text, text) from public, anon;
grant execute on function public.create_household(text, text, bigint, text) to authenticated;
grant execute on function public.ensure_current_period(uuid) to authenticated;
grant execute on function public.create_invite(uuid) to authenticated;
grant execute on function public.invite_info(text) to authenticated;
grant execute on function public.accept_invite(text, text) to authenticated;

-- ─── Realtime ────────────────────────────────────────────────────────────────

alter publication supabase_realtime
  add table public.entries, public.budget_periods, public.categories, public.household_members;
