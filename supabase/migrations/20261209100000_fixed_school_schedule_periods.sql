create or replace function educon_private.schedule_period_allowed(
  p_shift text,
  p_start time,
  p_end time
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case p_shift
    when 'Matutino' then
      (p_start = time '07:00' and p_end = time '07:50')
      or (p_start = time '07:50' and p_end = time '08:40')
      or (p_start = time '08:40' and p_end = time '09:30')
      or (p_start = time '09:50' and p_end = time '10:40')
      or (p_start = time '10:40' and p_end = time '11:30')
      or (p_start = time '11:30' and p_end = time '12:20')
    when 'Vespertino' then
      (p_start = time '13:00' and p_end = time '13:50')
      or (p_start = time '13:50' and p_end = time '14:40')
      or (p_start = time '14:40' and p_end = time '15:30')
      or (p_start = time '15:50' and p_end = time '16:40')
      or (p_start = time '16:40' and p_end = time '17:30')
      or (p_start = time '17:30' and p_end = time '18:20')
    else false
  end
$$;

revoke all on function educon_private.schedule_period_allowed(text, time, time)
  from public, anon;
grant execute on function educon_private.schedule_period_allowed(text, time, time)
  to authenticated, service_role;

create or replace function educon_private.enforce_schedule_period()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  class_shift text;
begin
  select turno into class_shift
  from public.educon_classes
  where id = new.turma_id;

  if not found then
    raise exception 'Turma não encontrada.';
  end if;

  if not educon_private.schedule_period_allowed(
    class_shift,
    new.inicio,
    new.fim
  ) then
    raise exception 'Selecione um intervalo válido para o turno da turma.';
  end if;

  return new;
end
$$;

revoke all on function educon_private.enforce_schedule_period() from public, anon;
grant execute on function educon_private.enforce_schedule_period()
  to authenticated, service_role;

drop trigger if exists schedule_period_check on public.educon_schedules;
create trigger schedule_period_check
  before insert or update on public.educon_schedules
  for each row execute function educon_private.enforce_schedule_period();

create or replace function public.educon_save_schedule(p_data jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  schedule_id uuid := coalesce((p_data->>'id')::uuid, gen_random_uuid());
  class_id uuid := (p_data->>'turma_id')::uuid;
  weekday integer := (p_data->>'dia_semana')::integer;
  start_time time := (p_data->>'inicio')::time;
  end_time time := (p_data->>'fim')::time;
  class_shift text;
begin
  if educon_private.role() is distinct from 'coordenacao' then
    raise exception 'Acesso restrito à coordenação.';
  end if;

  select turno into class_shift
  from public.educon_classes
  where id = class_id;
  if not found then
    raise exception 'Turma não encontrada.';
  end if;

  if weekday not between 1 and 6 then
    raise exception 'Dia da semana inválido.';
  end if;
  if not educon_private.schedule_period_allowed(
    class_shift,
    start_time,
    end_time
  ) then
    raise exception 'Selecione um intervalo válido para o turno da turma.';
  end if;
  if length(trim(coalesce(p_data->>'disciplina', ''))) not between 1 and 80 then
    raise exception 'Informe a disciplina.';
  end if;
  if length(coalesce(p_data->>'sala', '')) > 40 then
    raise exception 'A sala deve ter no máximo 40 caracteres.';
  end if;
  if exists(
    select 1 from public.educon_schedules
    where turma_id = class_id
      and dia_semana = weekday
      and id is distinct from schedule_id
      and inicio < end_time
      and fim > start_time
  ) then
    raise exception 'Já existe uma aula nesse horário.';
  end if;

  insert into public.educon_schedules(
    id, turma_id, dia_semana, inicio, fim, disciplina, sala
  ) values (
    schedule_id, class_id, weekday, start_time, end_time,
    trim(p_data->>'disciplina'), coalesce(trim(p_data->>'sala'), '')
  )
  on conflict(id) do update set
    turma_id = excluded.turma_id,
    dia_semana = excluded.dia_semana,
    inicio = excluded.inicio,
    fim = excluded.fim,
    disciplina = excluded.disciplina,
    sala = excluded.sala;

  return schedule_id;
end
$$;
