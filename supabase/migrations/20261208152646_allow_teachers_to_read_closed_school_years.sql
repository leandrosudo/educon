-- O estado do ano letivo é compartilhado com os professores para que o
-- diário seja exibido somente para consulta. As permissões de escrita
-- continuam restritas; role() exige perfil ativo e primeiro acesso concluído.
alter policy school_years_read on public.educon_school_years
  using ((select educon_private.role()) in ('coordenacao', 'professor'));
