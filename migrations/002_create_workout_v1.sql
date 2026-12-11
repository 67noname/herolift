-- One transaction for the workout and its sets, with a stable client request ID.
create or replace function public.create_workout_v1(
  p_id uuid, p_date date, p_feeling text, p_notes text, p_tags text[], p_sets jsonb
) returns void language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  if p_date is null or jsonb_typeof(p_sets) is distinct from 'array'
     or jsonb_array_length(p_sets) = 0 then
    raise exception 'Invalid workout' using errcode = '22023';
  end if;
  insert into public.workouts(id, user_id, date, feeling, notes, tags)
    values(p_id, auth.uid(), p_date, p_feeling, p_notes, p_tags)
    on conflict (id) do nothing;
  if not found then
    if not exists (select 1 from public.workouts where id = p_id and user_id = auth.uid()) then
      raise insufficient_privilege;
    end if;
    return;
  end if;
  insert into public.workout_sets(workout_id, weight, reps)
    select p_id, s.weight, s.reps from jsonb_to_recordset(p_sets) as s(weight numeric, reps integer);
end;
$$;
revoke all on function public.create_workout_v1(uuid,date,text,text,text[],jsonb) from public, anon;
grant execute on function public.create_workout_v1(uuid,date,text,text,text[],jsonb) to authenticated;
