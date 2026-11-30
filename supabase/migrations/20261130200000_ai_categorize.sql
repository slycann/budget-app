-- Phase 5: AI categorizing.
--
-- The `categorize` Edge Function asks Claude for a category when a note matches no household rule
-- and no built-in keyword. It runs as the signed-in person (their RLS applies), and before each
-- request to Claude it calls claim_ai_call(), which counts calls per household per day and says
-- whether the household is still under its daily limit.
--
-- Additive only (one table, one function), so it's safe while dev and production share this database.

create table public.ai_usage (
  household_id uuid not null references public.households on delete cascade,
  on_date      date not null,
  calls        int  not null default 0,
  primary key (household_id, on_date)
);
alter table public.ai_usage enable row level security;
-- No policies and no grants: only claim_ai_call() reads or writes this table.
revoke all on public.ai_usage from anon, authenticated;

-- Counts one AI call for the household and returns true while it's within today's limit (UTC days).
-- Calls past the limit are still counted, so retrying doesn't help until the next day.
create function public.claim_ai_call(p_household uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit constant int := 100;
  v_calls int;
begin
  if not public.is_member(p_household) then
    raise exception 'Not a member of this budget' using errcode = '42501';
  end if;

  insert into public.ai_usage as u (household_id, on_date, calls)
  values (p_household, (now() at time zone 'utc')::date, 1)
  on conflict (household_id, on_date) do update set calls = u.calls + 1
  returning u.calls into v_calls;

  return v_calls <= v_limit;
end;
$$;

revoke execute on function public.claim_ai_call(uuid) from public, anon;
grant execute on function public.claim_ai_call(uuid) to authenticated;
