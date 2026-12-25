create table public.days (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  date       date not null,
  weekday    text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint days_weekday_len check (char_length(weekday) <= 16),
  constraint days_user_date unique (user_id, date)
);

create index days_user_date_idx on public.days (user_id, date);

create table public.appointments (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  day_id      uuid not null references public.days (id) on delete cascade,
  position    int  not null default 0,
  start_time  text not null default '',
  end_time    text not null default '',
  title       text not null default '',
  person      text not null default '',
  room        text not null default '',
  location    text not null default '',
  note        text not null default '',
  highlighted boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint appointments_start_len check (char_length(start_time) <= 8),
  constraint appointments_end_len check (char_length(end_time) <= 8),
  constraint appointments_title_len check (char_length(title) <= 240),
  constraint appointments_person_len check (char_length(person) <= 120),
  constraint appointments_room_len check (char_length(room) <= 32),
  constraint appointments_location_len check (char_length(location) <= 120),
  constraint appointments_note_len check (char_length(note) <= 240)
);

create index appointments_user_day on public.appointments (user_id, day_id, position);

alter table public.days enable row level security;
alter table public.appointments enable row level security;

create policy days_own on public.days
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy appointments_own on public.appointments
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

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

    insert into public.days (user_id, date, weekday, updated_at)
    values (uid, day_date, left(coalesce(day_row->>'weekday', ''), 16), now())
    on conflict (user_id, date) do update
      set weekday = excluded.weekday,
          updated_at = now()
    returning id into current_day_id;

    delete from public.appointments
    where user_id = uid and appointments.day_id = current_day_id;

    appointment_pos := 0;
    for appointment_row in
      select value from jsonb_array_elements(coalesce(day_row->'appointments', '[]'::jsonb))
    loop
      insert into public.appointments (
        user_id, day_id, position, start_time, end_time, title, person, room, location, note, highlighted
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
        coalesce((appointment_row->>'highlighted')::boolean, false)
      );
      appointment_pos := appointment_pos + 1;
    end loop;
  end loop;
end;
$$;

revoke all on function public.upsert_days(jsonb) from public;
grant execute on function public.upsert_days(jsonb) to authenticated;
grant select, insert, update, delete on public.days, public.appointments to authenticated;
