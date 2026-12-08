-- turma_id representa a enturmação atual; notas, frequência e conceitos
-- mantêm seus próprios vínculos com a turma e o ano de origem.
create or replace function educon_private.guard_student_enrollment_year()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  previous_year integer;
  next_year integer;
begin
  if new.turma_id is not null then
    select ano into next_year from public.educon_classes where id = new.turma_id;
    if found then perform educon_private.assert_school_year_open(next_year); end if;
  end if;

  if old.turma_id is not null then
    select ano into previous_year from public.educon_classes where id = old.turma_id;
    -- Após o fechamento, só permite avançar para outro ano aberto.
    -- Remoções e transferências para anos anteriores continuam bloqueadas.
    if found and (next_year is null or next_year <= previous_year) then
      perform educon_private.assert_school_year_open(previous_year);
    end if;
  end if;
  return new;
end
$$;
