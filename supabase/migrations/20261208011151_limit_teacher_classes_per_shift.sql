-- Um professor pode assumir uma turma por turno no mesmo ano letivo.
-- O índice único também protege gravações simultâneas e acesso direto à API.
-- Nenhum cadastro é excluído automaticamente para resolver duplicidades antigas.
do $$
begin
  set local lock_timeout = '5s';
  lock table public.educon_classes in access exclusive mode;
  if exists (
    select 1 from public.educon_classes
    group by professor_id, turno, ano having count(*) > 1
  ) then
    raise exception 'Há professores vinculados a mais de uma turma no mesmo turno e ano letivo. Corrija os vínculos antes de aplicar esta migração.';
  end if;
  alter table public.educon_classes
    add constraint educon_classes_teacher_shift_year_key
    unique (professor_id, turno, ano);
end $$;

create or replace function public.educon_save_class(p_data jsonb) returns uuid language plpgsql security invoker set search_path = '' as $$
declare class_id uuid := coalesce((p_data->>'id')::uuid, gen_random_uuid()); selected uuid[]; conflict_constraint text;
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
exception when unique_violation then
  get stacked diagnostics conflict_constraint = constraint_name;
  if conflict_constraint = 'educon_classes_teacher_shift_year_key' then
    raise exception 'Este professor já possui uma turma neste turno e ano letivo. Selecione outro professor ou turno.';
  end if;
  raise;
end $$;
