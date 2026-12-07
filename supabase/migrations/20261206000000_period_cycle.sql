-- Custom budget periods: a monthly cycle that starts on any day from the 1st to the 28th, e.g. the
-- 15th for a payday budget (Dec 15 – Jan 14). The 1st, calendar months, stays the default, so
-- nothing changes for a household that never picks another day.
--
-- There's no setting column: the cycle is read from the periods themselves. Each new period starts
-- on the day of the month after the previous one ends, so a period that ends on the 14th means the
-- cycle starts on the 15th. set_period_start_day changes the cycle by moving where the current
-- period ends. The 29th–31st aren't offered because some months don't have them.
--
-- Backward-compatible: ensure_current_period keeps its signature and, for calendar months, its
-- behaviour, so older app versions keep working.

-- The cycle period containing a date, for a cycle starting on p_day (1–28) of each month.
create function public.period_cycle_bounds(p_date date, p_day int, out start_date date, out end_date date)
language sql immutable set search_path = '' as $$
  select s, (s + interval '1 month')::date - 1
  from (
    select case
      when extract(day from p_date) >= p_day
        then make_date(extract(year from p_date)::int, extract(month from p_date)::int, p_day)
      else (make_date(extract(year from p_date)::int, extract(month from p_date)::int, p_day) - interval '1 month')::date
    end as s
  ) cycle_start;
$$;

-- Same as before, except a new period follows the household's cycle instead of always being a
-- calendar month.
create or replace function public.ensure_current_period(p_household uuid)
returns public.budget_periods
language plpgsql security definer set search_path = '' as $$
declare
  v_tz     text;
  v_today  date;
  v_start  date;
  v_end    date;
  v_amount bigint;
  v_day    int;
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

  -- The latest earlier period sets the amount and the cycle: the new period starts on the day of
  -- the month after that one ends (the 1st after a calendar month).
  select amount_cents, extract(day from end_date + 1)::int into v_amount, v_day
  from public.budget_periods
  where household_id = p_household and end_date < v_today
  order by end_date desc limit 1;
  if v_day is null or v_day > 28 then
    v_day := 1;
  end if;

  select b.start_date, b.end_date into v_start, v_end from public.period_cycle_bounds(v_today, v_day) b;

  -- Trimmed so it doesn't overlap periods that already exist.
  select greatest(v_start, max(end_date) + 1) into v_start from public.budget_periods
  where household_id = p_household and end_date >= v_start and end_date < v_today;

  select least(v_end, min(start_date) - 1) into v_end from public.budget_periods
  where household_id = p_household and start_date > v_today and start_date <= v_end;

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

-- Any member. Changes the day periods start on (1–28; 1 = calendar months), taking effect now:
--   * If the new cycle's period containing today started after the current period did, the current
--     period closes the day before it, and that new-cycle period starts (with the same budget).
--     E.g. on Dec 7, Nov 15 – Dec 14 switching to the 1st → Nov 15 – Nov 30, then Dec 1 – Dec 31.
--   * Otherwise the current period keeps its start and ends where the new cycle's period ends.
--     E.g. on Dec 7, Dec 1 – Dec 31 switching to the 15th → Dec 1 – Dec 14, then Dec 15 – Jan 14.
-- Either way no period runs longer than a month. A period someone already set up after the current
-- one (next month's budget, set early) is rebuilt on the new cycle and keeps its amount.
-- Returns the period containing today.
create function public.set_period_start_day(p_household uuid, p_day int)
returns public.budget_periods
language plpgsql security definer set search_path = '' as $$
declare
  v_tz          text;
  v_today       date;
  v_start       date;
  v_end         date;
  v_next_amount bigint;
  v_current     public.budget_periods;
begin
  if not public.is_member(p_household) then
    raise exception 'Not a member of this household' using errcode = '42501';
  end if;
  if p_day is null or p_day < 1 or p_day > 28 then
    raise exception 'Periods can start on day 1 to 28 of the month' using errcode = '22023';
  end if;

  v_current := public.ensure_current_period(p_household);
  select timezone into v_tz from public.households where id = p_household;
  v_today := (now() at time zone v_tz)::date;
  -- The new cycle's period containing today.
  select b.start_date, b.end_date into v_start, v_end from public.period_cycle_bounds(v_today, p_day) b;

  -- Already on this cycle: nothing to do.
  if v_end = v_current.end_date and v_start <= v_current.start_date then
    return v_current;
  end if;

  select amount_cents into v_next_amount from public.budget_periods
  where household_id = p_household and start_date > v_current.end_date
  order by start_date limit 1;
  delete from public.budget_periods where household_id = p_household and start_date > v_current.end_date;

  if v_start > v_current.start_date then
    update public.budget_periods set end_date = v_start - 1 where id = v_current.id;
    insert into public.budget_periods (household_id, start_date, end_date, amount_cents)
    values (p_household, v_start, v_end, v_current.amount_cents)
    returning * into v_current;
  else
    update public.budget_periods set end_date = v_end where id = v_current.id
    returning * into v_current;
  end if;

  if v_next_amount is not null then
    insert into public.budget_periods (household_id, start_date, end_date, amount_cents)
    select p_household, b.start_date, b.end_date, v_next_amount
    from public.period_cycle_bounds(v_end + 1, p_day) b;
  end if;

  return v_current;
end $$;

-- period_cycle_bounds is only used inside the functions above.
revoke execute on function public.period_cycle_bounds(date, int) from public, anon, authenticated;
revoke execute on function public.set_period_start_day(uuid, int) from public, anon;
grant execute on function public.set_period_start_day(uuid, int) to authenticated;
