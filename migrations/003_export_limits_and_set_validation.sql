-- Existing history is preserved. These checks cover new rows and edits,
-- including writes through PostgREST and both workout RPCs.
alter table public.workout_sets
  add constraint workout_sets_valid_weight check
    (weight is not null and weight > 0 and weight < 1000000) not valid,
  add constraint workout_sets_valid_reps check
    (reps is not null and reps between 1 and 1000000 and reps = trunc(reps)) not valid;

create table public.workout_export_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  format text not null check (format in ('excel', 'png')),
  available_at timestamptz not null,
  primary key (user_id, format)
);
alter table public.workout_export_limits enable row level security;
revoke all on public.workout_export_limits from public, anon, authenticated;

create function public.request_workout_export(p_format text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  account uuid := auth.uid();
  deadline timestamptz;
begin
  if account is null then raise insufficient_privilege; end if;
  if p_format is null or p_format not in ('excel','png') then
    raise exception 'Invalid export format' using errcode = '22023';
  end if;
  insert into public.workout_export_limits as quota (user_id, format, available_at)
    values (account, p_format, clock_timestamp() + interval '5 minutes')
    on conflict (user_id, format) do update
      set available_at = clock_timestamp() + interval '5 minutes'
      where quota.available_at <= clock_timestamp();
  if found then return 0; end if;
  select available_at into strict deadline from public.workout_export_limits
    where user_id = account and format = p_format;
  return greatest(1, ceil(extract(epoch from (deadline - clock_timestamp())))::integer);
end;
$$;
revoke all on function public.request_workout_export(text) from public, anon;
grant execute on function public.request_workout_export(text) to authenticated;
