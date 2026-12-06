-- Modelo Next.js isolado das tabelas experimentais existentes, que não são alteradas.
create schema educon_private;
revoke all on schema educon_private from public;
grant usage on schema educon_private to authenticated, service_role;

create table public.educon_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null check (length(trim(nome)) between 3 and 120),
  perfil text not null check (perfil in ('coordenacao','professor','aluno')),
  ativo boolean not null default true,
  primeiro_acesso boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.educon_accounts (
  id uuid primary key references public.educon_profiles(id) on delete cascade,
  usuario text not null unique check (usuario = lower(usuario) and length(usuario) between 3 and 100),
  auth_email text not null unique
);
create sequence public.educon_matricula_seq;
create table public.educon_teachers (
  id uuid primary key references public.educon_profiles(id) on delete cascade,
  nome text not null, email text not null, telefone text not null,
  cpf text not null unique check (cpf ~ '^[0-9]{11}$'),
  created_at timestamptz not null default now()
);
create unique index educon_teachers_email on public.educon_teachers (lower(email));
create table public.educon_classes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  segmento text not null check (segmento in ('PREZINHO','FUNDAMENTAL_1')),
  turno text not null check (turno in ('Matutino','Vespertino')),
  ano integer not null check (ano between 2000 and 2100),
  professor_id uuid not null references public.educon_teachers(id),
  created_at timestamptz not null default now(),
  unique (nome, ano),
  check ((segmento = 'PREZINHO' and nome in ('Infantil 1','Infantil 2','Infantil 3','Alfabetização'))
    or (segmento = 'FUNDAMENTAL_1' and nome ~ '^[1-5]º Ano [ABC]$'))
);
create index educon_classes_teacher on public.educon_classes(professor_id);
create table public.educon_students (
  id uuid primary key references public.educon_profiles(id) on delete cascade,
  matricula text not null unique,
  nome text not null, segmento text not null check (segmento in ('PREZINHO','FUNDAMENTAL_1')),
  nascimento date not null, responsavel text not null, telefone text not null, email text not null,
  turma_id uuid references public.educon_classes(id) on delete set null,
  created_at timestamptz not null default now()
);
create index educon_students_class on public.educon_students(turma_id);
create table public.educon_attendance (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid not null references public.educon_classes(id),
  aluno_id uuid not null references public.educon_students(id),
  data date not null, status text not null check (status in ('P','F')),
  observacao text not null default '' check (length(observacao) <= 160),
  updated_at timestamptz not null default now(),
  unique (turma_id, data, aluno_id)
);
create index educon_attendance_student on public.educon_attendance(aluno_id);
create table public.educon_grades (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid not null references public.educon_classes(id),
  aluno_id uuid not null references public.educon_students(id),
  bimestre integer not null check (bimestre between 1 and 4),
  disciplina text not null check (disciplina in ('Língua Portuguesa','Matemática','Ciências','História','Geografia')),
  n1 numeric(3,1) check (n1 between 0 and 10), n2 numeric(3,1) check (n2 between 0 and 10),
  updated_at timestamptz not null default now(),
  unique (turma_id, aluno_id, bimestre, disciplina)
);
create index educon_grades_student on public.educon_grades(aluno_id);
create table public.educon_concepts (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid not null references public.educon_classes(id),
  aluno_id uuid not null references public.educon_students(id),
  bimestre integer not null check (bimestre between 1 and 4),
  conceito text not null default '' check (conceito in ('','Desenvolvimento Satisfatório','Em Desenvolvimento')),
  parecer text not null default '' check (length(parecer) <= 400),
  updated_at timestamptz not null default now(),
  unique (turma_id, aluno_id, bimestre)
);
create index educon_concepts_student on public.educon_concepts(aluno_id);
create table public.educon_login_limits (key text primary key, started_at timestamptz not null, attempts integer not null);

-- Helpers somente para autorização; sem consultas recursivas às policies.
create function educon_private.role() returns text language sql stable security definer set search_path = '' as $$
  select perfil from public.educon_profiles where auth.uid() is not null and id = auth.uid() and ativo and not primeiro_acesso
$$;
create function educon_private.teaches(p_class uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and educon_private.role() = 'professor'
    and exists(select 1 from public.educon_classes where id = p_class and professor_id = auth.uid())
$$;
create function educon_private.student_class(p_class uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and educon_private.role() = 'aluno' and (
    exists(select 1 from public.educon_students where id = auth.uid() and turma_id = p_class)
    or exists(select 1 from public.educon_grades where aluno_id = auth.uid() and turma_id = p_class)
    or exists(select 1 from public.educon_concepts where aluno_id = auth.uid() and turma_id = p_class)
    or exists(select 1 from public.educon_attendance where aluno_id = auth.uid() and turma_id = p_class))
$$;
revoke all on all functions in schema educon_private from public;
grant execute on all functions in schema educon_private to authenticated;

alter table public.educon_profiles enable row level security;
alter table public.educon_accounts enable row level security;
alter table public.educon_teachers enable row level security;
alter table public.educon_classes enable row level security;
alter table public.educon_students enable row level security;
alter table public.educon_attendance enable row level security;
alter table public.educon_grades enable row level security;
alter table public.educon_concepts enable row level security;
alter table public.educon_login_limits enable row level security;

create policy profiles_read on public.educon_profiles for select to authenticated
  using (id = (select auth.uid()) or (select educon_private.role()) = 'coordenacao');
create policy teachers_read on public.educon_teachers for select to authenticated
  using ((select educon_private.role()) = 'coordenacao' or (id = (select auth.uid()) and (select educon_private.role()) = 'professor'));
create policy classes_read on public.educon_classes for select to authenticated
  using ((select educon_private.role()) = 'coordenacao' or educon_private.teaches(id) or educon_private.student_class(id));
create policy classes_insert on public.educon_classes for insert to authenticated with check ((select educon_private.role()) = 'coordenacao');
create policy classes_update on public.educon_classes for update to authenticated using ((select educon_private.role()) = 'coordenacao') with check ((select educon_private.role()) = 'coordenacao');
create policy classes_delete on public.educon_classes for delete to authenticated using ((select educon_private.role()) = 'coordenacao');
create policy students_read on public.educon_students for select to authenticated
  using ((select educon_private.role()) = 'coordenacao' or educon_private.teaches(turma_id) or (id = (select auth.uid()) and (select educon_private.role()) = 'aluno'));
create policy students_update on public.educon_students for update to authenticated using ((select educon_private.role()) = 'coordenacao') with check ((select educon_private.role()) = 'coordenacao');

do $$ declare tab text; begin
  foreach tab in array array['educon_attendance','educon_grades','educon_concepts'] loop
    execute format('create policy record_read on public.%I for select to authenticated using ((select educon_private.role()) = ''coordenacao'' or educon_private.teaches(turma_id) or (aluno_id = (select auth.uid()) and (select educon_private.role()) = ''aluno''))', tab);
    execute format('create policy record_insert on public.%I for insert to authenticated with check (educon_private.teaches(turma_id))', tab);
    execute format('create policy record_update on public.%I for update to authenticated using (educon_private.teaches(turma_id)) with check (educon_private.teaches(turma_id))', tab);
    execute format('create policy record_delete on public.%I for delete to authenticated using (educon_private.teaches(turma_id))', tab);
  end loop;
end $$;

-- Permissões explícitas, inclusive para projetos que não expõem tabelas novas automaticamente.
revoke all on public.educon_profiles, public.educon_accounts, public.educon_teachers, public.educon_students,
  public.educon_classes, public.educon_grades, public.educon_concepts, public.educon_attendance, public.educon_login_limits from anon, authenticated;
grant all on public.educon_profiles, public.educon_accounts, public.educon_teachers, public.educon_students,
  public.educon_classes, public.educon_grades, public.educon_concepts, public.educon_attendance, public.educon_login_limits to service_role;
grant usage, select on sequence public.educon_matricula_seq to service_role;
grant select on public.educon_profiles, public.educon_teachers, public.educon_students to authenticated;
grant update(turma_id) on public.educon_students to authenticated;
grant select, insert, update, delete on public.educon_classes, public.educon_attendance, public.educon_grades, public.educon_concepts to authenticated;

-- Integridade também para clientes que acessam diretamente a API REST.
create function educon_private.check_student_class() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.turma_id is not null and not exists(select 1 from public.educon_classes where id = new.turma_id and segmento = new.segmento) then
    raise exception 'O aluno não pertence ao segmento desta turma.';
  end if;
  return new;
end $$;
create trigger student_class_check before insert or update on public.educon_students for each row execute function educon_private.check_student_class();
create function educon_private.check_class() returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists(select 1 from public.educon_profiles where id = new.professor_id and perfil = 'professor' and ativo) then raise exception 'Selecione um professor ativo.'; end if;
  if exists(select 1 from public.educon_students where turma_id = new.id and segmento <> new.segmento) then raise exception 'Há alunos de outro segmento nesta turma.'; end if;
  if tg_op = 'UPDATE' and (old.segmento <> new.segmento or old.ano <> new.ano) and (
    exists(select 1 from public.educon_grades where turma_id = new.id) or exists(select 1 from public.educon_attendance where turma_id = new.id) or exists(select 1 from public.educon_concepts where turma_id = new.id)) then
    raise exception 'Turma com histórico: preserve o segmento e o ano letivo.';
  end if;
  return new;
end $$;
create trigger class_check before insert or update on public.educon_classes for each row execute function educon_private.check_class();
create function educon_private.check_record() returns trigger language plpgsql set search_path = '' as $$
declare segment text; school_year integer;
begin
  select c.segmento, c.ano into segment, school_year from public.educon_classes c join public.educon_students a on a.turma_id = c.id where c.id = new.turma_id and a.id = new.aluno_id;
  if not found then raise exception 'Aluno não está matriculado nesta turma.'; end if;
  if tg_table_name = 'educon_grades' and segment <> 'FUNDAMENTAL_1' then raise exception 'Use conceitos para a Educação Infantil.'; end if;
  if tg_table_name = 'educon_concepts' and segment <> 'PREZINHO' then raise exception 'Use notas para o Ensino Fundamental.'; end if;
  if tg_table_name = 'educon_attendance' then
    if extract(year from new.data) <> school_year then raise exception 'A data deve pertencer ao ano letivo da turma.'; end if;
  end if;
  new.updated_at = now();
  return new;
end $$;
create trigger grade_check before insert or update on public.educon_grades for each row execute function educon_private.check_record();
create trigger concept_check before insert or update on public.educon_concepts for each row execute function educon_private.check_record();
create trigger attendance_check before insert or update on public.educon_attendance for each row execute function educon_private.check_record();

create function public.educon_save_class(p_data jsonb) returns uuid language plpgsql security invoker set search_path = '' as $$
declare class_id uuid := coalesce((p_data->>'id')::uuid, gen_random_uuid()); selected uuid[];
begin
  if educon_private.role() is distinct from 'coordenacao' then raise exception 'Acesso restrito à coordenação.'; end if;
  select coalesce(array_agg(value::uuid), '{}'::uuid[]) into selected from jsonb_array_elements_text(p_data->'alunos');
  if cardinality(selected) > 200 then raise exception 'Seleção de alunos inválida.'; end if;
  -- Ordem estável de locks evita alterações simultâneas da mesma matrícula.
  perform id from public.educon_students where id = any(selected) or turma_id = class_id order by id for update;
  if (select count(*) from public.educon_students where id = any(selected) and segmento = p_data->>'segmento') <> cardinality(selected) then raise exception 'Selecione alunos válidos do mesmo segmento.'; end if;
  if exists(select 1 from public.educon_students where id = any(selected) and turma_id is not null and turma_id <> class_id) then raise exception 'Um aluno já está em outra turma. Use a enturmação para transferi-lo.'; end if;
  if p_data->>'id' is not null then
    perform id from public.educon_classes where id = class_id for update;
    if not found then raise exception 'Turma não encontrada.'; end if;
  end if;
  update public.educon_students set turma_id = null where turma_id = class_id and not (id = any(selected));
  insert into public.educon_classes(id,nome,segmento,turno,ano,professor_id)
    values(class_id,p_data->>'nome',p_data->>'segmento',p_data->>'turno',(p_data->>'ano')::integer,(p_data->>'professor_id')::uuid)
    on conflict(id) do update set nome=excluded.nome,segmento=excluded.segmento,turno=excluded.turno,ano=excluded.ano,professor_id=excluded.professor_id;
  update public.educon_students set turma_id = class_id where id = any(selected);
  return class_id;
end $$;
create function public.educon_enroll(p_student uuid, p_class uuid) returns void language plpgsql security invoker set search_path = '' as $$
begin
  if educon_private.role() is distinct from 'coordenacao' then raise exception 'Acesso restrito à coordenação.'; end if;
  update public.educon_students set turma_id=p_class where id=p_student;
  if not found then raise exception 'Aluno não encontrado.'; end if;
end $$;
create function public.educon_save_diary(p_turma uuid,p_kind text,p_date date,p_bimestre integer,p_rows jsonb) returns integer language plpgsql security invoker set search_path = '' as $$
declare r jsonb; total integer := 0;
begin
  if not coalesce(educon_private.teaches(p_turma),false) then raise exception 'Acesso restrito ao professor desta turma.'; end if;
  if p_kind not in ('frequencias','notas','conceitos') or p_kind is null or p_bimestre not between 1 and 4 or p_bimestre is null then raise exception 'Lançamento inválido.'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) not between 1 and 1000 then raise exception 'Selecione alunos para salvar.'; end if;
  if p_kind = 'frequencias' and p_date is null then raise exception 'Informe a data da chamada.'; end if;
  for r in select value from jsonb_array_elements(p_rows) loop
    if not exists(select 1 from public.educon_students where id=(r->>'aluno_id')::uuid and turma_id=p_turma) then raise exception 'Aluno não está matriculado nesta turma.'; end if;
    if p_kind='frequencias' then
      insert into public.educon_attendance(turma_id,aluno_id,data,status,observacao) values(p_turma,(r->>'aluno_id')::uuid,p_date,r->>'status',coalesce(r->>'observacao',''))
      on conflict(turma_id,data,aluno_id) do update set status=excluded.status,observacao=excluded.observacao;
    elsif p_kind='notas' then
      if r->>'n1' is null and r->>'n2' is null then
        delete from public.educon_grades where turma_id=p_turma and aluno_id=(r->>'aluno_id')::uuid and bimestre=p_bimestre and disciplina=r->>'disciplina';
      else
        insert into public.educon_grades(turma_id,aluno_id,bimestre,disciplina,n1,n2) values(p_turma,(r->>'aluno_id')::uuid,p_bimestre,r->>'disciplina',(r->>'n1')::numeric,(r->>'n2')::numeric)
        on conflict(turma_id,aluno_id,bimestre,disciplina) do update set n1=excluded.n1,n2=excluded.n2;
      end if;
    else
      if coalesce(r->>'conceito','')='' and coalesce(r->>'parecer','')='' then
        delete from public.educon_concepts where turma_id=p_turma and aluno_id=(r->>'aluno_id')::uuid and bimestre=p_bimestre;
      else
        insert into public.educon_concepts(turma_id,aluno_id,bimestre,conceito,parecer) values(p_turma,(r->>'aluno_id')::uuid,p_bimestre,coalesce(r->>'conceito',''),coalesce(r->>'parecer',''))
        on conflict(turma_id,aluno_id,bimestre) do update set conceito=excluded.conceito,parecer=excluded.parecer;
      end if;
    end if;
    total := total + 1;
  end loop;
  return total;
end $$;

-- Somente a função de contas, autenticada e autorizada, usa estas operações.
create function public.educon_next_matricula() returns text language sql security invoker set search_path = '' as $$
  select to_char(now() at time zone 'America/Fortaleza','YYYY') || lpad(nextval('public.educon_matricula_seq')::text,6,'0')
$$;
create function public.educon_provision(p_id uuid,p_kind text,p_data jsonb,p_username text,p_email text) returns void language plpgsql security invoker set search_path = '' as $$
begin
  if p_kind not in ('aluno','professor','coordenacao') then raise exception 'Perfil inválido.'; end if;
  insert into public.educon_profiles(id,nome,perfil) values(p_id,p_data->>'nome',p_kind);
  insert into public.educon_accounts(id,usuario,auth_email) values(p_id,p_username,p_email);
  if p_kind='aluno' then
    insert into public.educon_students(id,matricula,nome,segmento,nascimento,responsavel,telefone,email) values(p_id,p_username,p_data->>'nome',p_data->>'segmento',(p_data->>'nascimento')::date,p_data->>'responsavel',p_data->>'telefone',p_data->>'email');
  elsif p_kind='professor' then
    insert into public.educon_teachers(id,nome,email,cpf,telefone) values(p_id,p_data->>'nome',p_data->>'email',p_data->>'cpf',p_data->>'telefone');
  end if;
end $$;
create function public.educon_login_attempt(p_key text) returns boolean language plpgsql security invoker set search_path = '' as $$
declare n integer;
begin
  insert into public.educon_login_limits(key,started_at,attempts) values(p_key,now(),1)
  on conflict(key) do update set
    attempts=case when public.educon_login_limits.started_at < now()-interval '15 minutes' then 1 else public.educon_login_limits.attempts+1 end,
    started_at=case when public.educon_login_limits.started_at < now()-interval '15 minutes' then now() else public.educon_login_limits.started_at end
  returning attempts into n;
  delete from public.educon_login_limits where started_at < now()-interval '1 day';
  return n <= 15;
end $$;
revoke all on function public.educon_save_class(jsonb), public.educon_enroll(uuid,uuid), public.educon_save_diary(uuid,text,date,integer,jsonb), public.educon_next_matricula(), public.educon_provision(uuid,text,jsonb,text,text), public.educon_login_attempt(text) from public, anon, authenticated;
grant execute on function public.educon_save_class(jsonb), public.educon_enroll(uuid,uuid), public.educon_save_diary(uuid,text,date,integer,jsonb) to authenticated;
grant execute on function public.educon_next_matricula(), public.educon_provision(uuid,text,jsonb,text,text), public.educon_login_attempt(text) to service_role;
revoke all on all functions in schema educon_private from public;
