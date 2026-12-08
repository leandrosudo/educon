create table public.educon_password_recovery_requests (
  id uuid primary key default gen_random_uuid(),
  identifier text not null check (length(trim(identifier)) between 1 and 254),
  status text not null default 'pendente' check (status in ('pendente', 'atendida')),
  requested_at timestamptz not null default now(),
  handled_at timestamptz,
  handled_by uuid references public.educon_profiles(id)
);
create index educon_password_recovery_pending
  on public.educon_password_recovery_requests(requested_at desc)
  where status = 'pendente';
alter table public.educon_password_recovery_requests enable row level security;
create policy recovery_requests_read on public.educon_password_recovery_requests
  for select to authenticated
  using ((select educon_private.role()) = 'coordenacao');
revoke all on public.educon_password_recovery_requests from anon, authenticated;
grant all on public.educon_password_recovery_requests to service_role;
grant select on public.educon_password_recovery_requests to authenticated;

create table public.educon_school_years (
  ano integer primary key check (ano between 2000 and 2100),
  fechado_em timestamptz not null default now(),
  fechado_por uuid not null references public.educon_profiles(id)
);
alter table public.educon_school_years enable row level security;
create policy school_years_read on public.educon_school_years
  for select to authenticated
  using ((select educon_private.role()) = 'coordenacao');
revoke all on public.educon_school_years from anon, authenticated;
grant all on public.educon_school_years to service_role;
grant select on public.educon_school_years to authenticated;

create function educon_private.assert_school_year_open(p_year integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists(select 1 from public.educon_school_years where ano = p_year) then
    raise exception 'O ano letivo de % está encerrado. Os registros estão bloqueados.', p_year;
  end if;
end
$$;
revoke all on function educon_private.assert_school_year_open(integer) from public;
grant execute on function educon_private.assert_school_year_open(integer) to authenticated, service_role;

create function educon_private.guard_class_year()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op <> 'INSERT' then
    perform educon_private.assert_school_year_open(old.ano);
  end if;
  if tg_op <> 'DELETE' then
    perform educon_private.assert_school_year_open(new.ano);
    return new;
  end if;
  return old;
end
$$;
create trigger closed_school_year_classes_guard
  before insert or update or delete on public.educon_classes
  for each row execute function educon_private.guard_class_year();

create function educon_private.guard_student_enrollment_year()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare school_year integer;
begin
  if tg_op = 'UPDATE' and old.turma_id is not null then
    select ano into school_year from public.educon_classes where id = old.turma_id;
    if found then perform educon_private.assert_school_year_open(school_year); end if;
  end if;
  if new.turma_id is not null then
    select ano into school_year from public.educon_classes where id = new.turma_id;
    if found then perform educon_private.assert_school_year_open(school_year); end if;
  end if;
  return new;
end
$$;
create trigger closed_school_year_enrollment_guard
  before update of turma_id on public.educon_students
  for each row execute function educon_private.guard_student_enrollment_year();

create function educon_private.guard_class_record_year()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare school_year integer;
begin
  if tg_op <> 'INSERT' then
    select ano into school_year from public.educon_classes where id = old.turma_id;
    if found then perform educon_private.assert_school_year_open(school_year); end if;
  end if;
  if tg_op <> 'DELETE' then
    select ano into school_year from public.educon_classes where id = new.turma_id;
    if found then perform educon_private.assert_school_year_open(school_year); end if;
    return new;
  end if;
  return old;
end
$$;
create trigger closed_school_year_attendance_guard
  before insert or update or delete on public.educon_attendance
  for each row execute function educon_private.guard_class_record_year();
create trigger closed_school_year_grades_guard
  before insert or update or delete on public.educon_grades
  for each row execute function educon_private.guard_class_record_year();
create trigger closed_school_year_concepts_guard
  before insert or update or delete on public.educon_concepts
  for each row execute function educon_private.guard_class_record_year();
create trigger closed_school_year_schedules_guard
  before insert or update or delete on public.educon_schedules
  for each row execute function educon_private.guard_class_record_year();

create function public.educon_close_school_year(p_year integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if educon_private.role() is distinct from 'coordenacao' then
    raise exception 'Acesso restrito à coordenação.';
  end if;
  if p_year <> extract(year from now() at time zone 'America/Fortaleza')::integer then
    raise exception 'Só é possível encerrar o ano letivo atual.';
  end if;
  perform 1 from public.educon_classes where ano = p_year for update;
  insert into public.educon_school_years(ano, fechado_por)
    values(p_year, auth.uid())
    on conflict(ano) do nothing;
  if not found then
    raise exception 'O ano letivo de % já está encerrado.', p_year;
  end if;
end
$$;
revoke all on function public.educon_close_school_year(integer) from public, anon, authenticated;
grant execute on function public.educon_close_school_year(integer) to authenticated;

create function public.educon_resolve_password_recovery_request(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if educon_private.role() is distinct from 'coordenacao' then
    raise exception 'Acesso restrito à coordenação.';
  end if;
  update public.educon_password_recovery_requests
    set status = 'atendida', handled_at = now(), handled_by = auth.uid()
    where id = p_id and status = 'pendente';
  if not found then
    raise exception 'Solicitação não encontrada ou já atendida.';
  end if;
end
$$;
revoke all on function public.educon_resolve_password_recovery_request(uuid) from public, anon, authenticated;
grant execute on function public.educon_resolve_password_recovery_request(uuid) to authenticated;
