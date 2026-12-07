create table public.educon_schedules (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid not null references public.educon_classes(id) on delete cascade,
  dia_semana integer not null check (dia_semana between 1 and 6),
  inicio time not null,
  fim time not null,
  disciplina text not null check (length(trim(disciplina)) between 1 and 80),
  sala text not null default '' check (length(sala) <= 40),
  created_at timestamptz not null default now(),
  unique (turma_id, dia_semana, inicio, fim, disciplina),
  check (fim > inicio)
);
create index educon_schedules_class_week
  on public.educon_schedules(turma_id, dia_semana, inicio);

alter table public.educon_schedules enable row level security;

drop policy if exists schedules_read on public.educon_schedules;
create policy schedules_read on public.educon_schedules
  for select to authenticated
  using (
    (select educon_private.role()) = 'coordenacao'
    or educon_private.teaches(turma_id)
    or educon_private.student_class(turma_id)
  );
drop policy if exists schedules_insert on public.educon_schedules;
create policy schedules_insert on public.educon_schedules
  for insert to authenticated
  with check ((select educon_private.role()) = 'coordenacao');
drop policy if exists schedules_update on public.educon_schedules;
create policy schedules_update on public.educon_schedules
  for update to authenticated
  using ((select educon_private.role()) = 'coordenacao')
  with check ((select educon_private.role()) = 'coordenacao');
drop policy if exists schedules_delete on public.educon_schedules;
create policy schedules_delete on public.educon_schedules
  for delete to authenticated
  using ((select educon_private.role()) = 'coordenacao');

revoke all on public.educon_schedules from anon, authenticated;
grant all on public.educon_schedules to service_role;
grant select, insert, update, delete on public.educon_schedules to authenticated;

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
begin
  if educon_private.role() is distinct from 'coordenacao' then
    raise exception 'Acesso restrito à coordenação.';
  end if;
  if not exists(select 1 from public.educon_classes where id = class_id) then
    raise exception 'Turma não encontrada.';
  end if;
  if weekday not between 1 and 6 then
    raise exception 'Dia da semana inválido.';
  end if;
  if end_time <= start_time then
    raise exception 'O horário final deve ser posterior ao inicial.';
  end if;
  if length(trim(coalesce(p_data->>'disciplina',''))) not between 1 and 80 then
    raise exception 'Informe a disciplina.';
  end if;
  if length(coalesce(p_data->>'sala','')) > 40 then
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
    trim(p_data->>'disciplina'), coalesce(trim(p_data->>'sala'),'')
  )
  on conflict(id) do update set
    turma_id = excluded.turma_id,
    dia_semana = excluded.dia_semana,
    inicio = excluded.inicio,
    fim = excluded.fim,
    disciplina = excluded.disciplina,
    sala = excluded.sala;
  return schedule_id;
end $$;

create or replace function public.educon_delete_schedule(p_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if educon_private.role() is distinct from 'coordenacao' then
    raise exception 'Acesso restrito à coordenação.';
  end if;
  delete from public.educon_schedules where id = p_id;
  if not found then raise exception 'Horário não encontrado.'; end if;
end $$;
