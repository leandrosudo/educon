-- A seed original da develop não informa CPF para a professora Helena.
-- Preserva o dado ausente, sem inventar um documento. Novos cadastros continuam
-- exigindo CPF válido na validação da aplicação e na Edge Function.
alter table public.educon_teachers alter column cpf drop not null;
