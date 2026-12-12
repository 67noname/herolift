alter table public.workout_sets
  add constraint workout_weight_range check (weight is not null and weight > 0 and weight <= 1000),
  add constraint workout_reps_range check (reps is not null and reps between 1 and 100);
alter table public.workouts
  add constraint workout_note_length check (char_length(notes) <= 100),
  add constraint workout_feeling_options check (feeling is not null and feeling in ('excellent','good','normal','hard')),
  add constraint workout_tag_options check (tags <@ array['Техника','Разгрузка','Силовая','Легкая']::text[]);

-- All client mutations pass through owner-checked transactional functions.
revoke insert, update, delete, truncate, references, trigger on public.workouts, public.workout_sets
  from public, anon, authenticated;

create function public.check_workout_sets(items jsonb) returns void
language plpgsql set search_path = '' as $$
begin
  if jsonb_typeof(items) is distinct from 'array' then
    raise exception using errcode='HL030', message='Expected sets';
  end if;
  if jsonb_array_length(items) not between 1 and 30 then
    raise exception using errcode='HL030', message='Expected 1 to 30 sets';
  end if;
  if exists (select from jsonb_array_elements(items) s where
    case when jsonb_typeof(s->'weight') = 'number' and jsonb_typeof(s->'reps') = 'number'
    then not ((s->>'weight')::numeric > 0 and (s->>'weight')::numeric <= 1000
      and (s->>'reps')::numeric between 1 and 100
      and trunc((s->>'reps')::numeric) = (s->>'reps')::numeric)
    else true end) then
    raise exception using errcode='HL100', message='Invalid weight or reps';
  end if;
end;
$$;
revoke all on function public.check_workout_sets(jsonb) from public, anon, authenticated;

create or replace function public.create_workout_v1(p_id uuid,p_date date,p_feeling text,p_notes text,p_tags text[],p_sets jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare account uuid := auth.uid();
begin
  if account is null then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(hashtextextended(account::text,0));
  if exists(select from public.workouts where id=p_id and user_id=account) then return; end if;
  if (select count(*) from public.workouts where user_id=account) >= 5000 then
    raise exception using errcode='HL500', message='Workout limit';
  end if;
  if p_date is null then raise exception using errcode='22023', message='Date required'; end if;
  perform public.check_workout_sets(p_sets);
  insert into public.workouts(id,user_id,date,feeling,notes,tags)
    values(p_id,account,p_date,p_feeling,p_notes,p_tags);
  insert into public.workout_sets(workout_id,weight,reps)
    select p_id,s.weight,s.reps from jsonb_to_recordset(p_sets) s(weight numeric,reps numeric);
end;
$$;

alter function public.edit_workout_v1(uuid,date,text,text,text[],jsonb) rename to edit_workout_validated_payload;
revoke all on function public.edit_workout_validated_payload(uuid,date,text,text,text[],jsonb) from public,anon,authenticated;
create function public.edit_workout_v1(p_workout_id uuid,p_date date,p_feeling text,p_notes text,p_tags text[],p_sets jsonb)
returns void language plpgsql security definer set search_path='' as $$
begin
  perform public.check_workout_sets(p_sets);
  perform public.edit_workout_validated_payload(p_workout_id,p_date,p_feeling,p_notes,p_tags,p_sets);
end;
$$;

alter table public.workout_export_limits drop constraint workout_export_limits_format_check,
  add constraint workout_export_limits_format_check check(format in ('excel','png','clear'));
alter function public.request_workout_export(text) rename to acquire_workout_quota;
revoke all on function public.acquire_workout_quota(text) from public,anon,authenticated;
create or replace function public.acquire_workout_quota(p_format text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  account uuid := auth.uid();
  deadline timestamptz;
begin
  if account is null then raise insufficient_privilege; end if;
  if p_format is null or p_format not in ('excel','png','clear') then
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
create function public.request_workout_export(p_format text) returns integer
language plpgsql security definer set search_path='' as $$
begin
  if p_format not in ('excel','png') then raise exception using errcode='22023',message='Invalid export format'; end if;
  return public.acquire_workout_quota(p_format);
end;
$$;
create function public.clear_workouts_v1() returns integer
language plpgsql security definer set search_path='' as $$
declare remaining integer;
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
  remaining := public.acquire_workout_quota('clear');
  if remaining=0 then delete from public.workouts where user_id=auth.uid(); end if;
  return remaining;
end;
$$;
revoke all on function public.clear_workouts_v1(),public.request_workout_export(text),public.edit_workout_v1(uuid,date,text,text,text[],jsonb) from public,anon;
grant execute on function public.clear_workouts_v1(),public.request_workout_export(text),public.edit_workout_v1(uuid,date,text,text,text[],jsonb) to authenticated;
