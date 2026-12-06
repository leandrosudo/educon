-- Remove somente as seis tabelas experimentais que antecedem a aplicação Next.js.
-- Auditoria: todas vazias; sem referências no cliente, Edge Function ou rotinas
-- atuais. As tabelas educon_* e os schemas internos do Supabase são preservados.
do $cleanup$
declare
  legacy_table text;
  has_rows boolean;
begin
  perform set_config('lock_timeout', '5s', true);
  -- Mantém a verificação e a remoção na mesma transação, sem escritas concorrentes.
  foreach legacy_table in array array['alunos', 'frequencias', 'notas', 'perfis', 'professores', 'turmas']
  loop
    if to_regclass(format('public.%I', legacy_table)) is not null then
      execute format('lock table public.%I in access exclusive mode', legacy_table);
    end if;
  end loop;
  foreach legacy_table in array array['alunos', 'frequencias', 'notas', 'perfis', 'professores', 'turmas']
  loop
    if to_regclass(format('public.%I', legacy_table)) is not null then
      execute format('select exists(select 1 from public.%I)', legacy_table) into has_rows;
      if has_rows then
        raise exception 'Limpeza cancelada: public.% contém dados. Nenhuma tabela foi removida.', legacy_table;
      end if;
    end if;
  end loop;
  -- RESTRICT é o padrão: qualquer dependência externa inesperada cancela a operação.
  -- A lista única permite remover as FKs entre as próprias tabelas antigas.
  drop table if exists public.frequencias, public.notas, public.alunos,
    public.turmas, public.professores, public.perfis restrict;
end
$cleanup$;
