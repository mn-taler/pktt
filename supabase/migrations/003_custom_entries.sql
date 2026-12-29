alter table public.days
  add column if not exists custom boolean not null default false;

alter table public.appointments
  add column if not exists custom boolean not null default false;

create or replace function public.upsert_days(payload jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  day_row jsonb;
  appointment_row jsonb;
  current_day_id uuid;
  day_count int;
  appointment_count int;
  appointment_pos int;
  day_date date;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;

  if jsonb_typeof(coalesce(payload->'days', '[]'::jsonb)) <> 'array' then
    raise exception 'invalid payload';
  end if;

  select coalesce(jsonb_array_length(payload->'days'), 0) into day_count;
  if day_count > 366 then
    raise exception 'too many days';
  end if;

  for day_row in
    select value from jsonb_array_elements(coalesce(payload->'days', '[]'::jsonb))
  loop
    if coalesce(day_row->>'date', '') !~ '^\d{4}-\d{2}-\d{2}$' then
      raise exception 'invalid date';
    end if;

    day_date := (day_row->>'date')::date;
    appointment_count := coalesce(jsonb_array_length(coalesce(day_row->'appointments', '[]'::jsonb)), 0);
    if appointment_count > 40 then
      raise exception 'too many appointments';
    end if;

    insert into public.days (user_id, date, weekday, custom, updated_at)
    values (
      uid,
      day_date,
      left(coalesce(day_row->>'weekday', ''), 16),
      coalesce((day_row->>'custom')::boolean, false),
      now()
    )
    on conflict (user_id, date) do update
      set weekday = excluded.weekday,
          custom = excluded.custom,
          updated_at = now()
    returning id into current_day_id;

    delete from public.appointments
    where user_id = uid and appointments.day_id = current_day_id;

    appointment_pos := 0;
    for appointment_row in
      select value from jsonb_array_elements(coalesce(day_row->'appointments', '[]'::jsonb))
    loop
      insert into public.appointments (
        user_id, day_id, position, start_time, end_time, title, person, room, location, note, highlighted, custom
      )
      values (
        uid,
        current_day_id,
        appointment_pos,
        left(coalesce(appointment_row->>'start', ''), 8),
        left(coalesce(appointment_row->>'end', ''), 8),
        left(coalesce(appointment_row->>'title', ''), 240),
        left(coalesce(appointment_row->>'person', ''), 120),
        left(coalesce(appointment_row->>'room', ''), 32),
        left(coalesce(appointment_row->>'location', ''), 120),
        left(coalesce(appointment_row->>'note', ''), 240),
        coalesce((appointment_row->>'highlighted')::boolean, false),
        coalesce((appointment_row->>'custom')::boolean, false)
      );
      appointment_pos := appointment_pos + 1;
    end loop;
  end loop;
end;
$$;

revoke all on function public.upsert_days(jsonb) from public;
grant execute on function public.upsert_days(jsonb) to authenticated;
