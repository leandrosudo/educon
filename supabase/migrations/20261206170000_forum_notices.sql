create table if not exists public.educon_forum_notices (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.educon_profiles(id),
  content text not null check (length(trim(content)) between 1 and 4000),
  publico_alvo text not null check (publico_alvo in ('alunos', 'professores', 'ambos')),
  image_path text,
  created_at timestamptz not null default now(),
  check (
    image_path is null or
    image_path ~ ('^' || author_id::text || '/' || id::text || '[.](jpg|png|webp)$')
  )
);
create index if not exists educon_forum_notices_timeline
  on public.educon_forum_notices(created_at desc, id desc);

create or replace function educon_private.forum_can_read(p_publico_alvo text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case educon_private.role()
    when 'coordenacao' then true
    when 'professor' then p_publico_alvo in ('professores', 'ambos')
    when 'aluno' then p_publico_alvo in ('alunos', 'ambos')
    else false
  end
$$;
revoke all on function educon_private.forum_can_read(text) from public;
grant execute on function educon_private.forum_can_read(text) to authenticated;

alter table public.educon_forum_notices enable row level security;
drop policy if exists forum_notices_read on public.educon_forum_notices;
create policy forum_notices_read on public.educon_forum_notices
  for select to authenticated
  using (educon_private.forum_can_read(publico_alvo));
drop policy if exists forum_notices_insert on public.educon_forum_notices;
create policy forum_notices_insert on public.educon_forum_notices
  for insert to authenticated
  with check (
    (select educon_private.role()) = 'coordenacao'
    and author_id = (select auth.uid())
  );
drop policy if exists forum_notices_delete on public.educon_forum_notices;
create policy forum_notices_delete on public.educon_forum_notices
  for delete to authenticated
  using ((select educon_private.role()) = 'coordenacao');

revoke all on public.educon_forum_notices from anon, authenticated;
grant all on public.educon_forum_notices to service_role;
grant select, insert, delete on public.educon_forum_notices to authenticated;

insert into storage.buckets (
  id, name, public, file_size_limit, allowed_mime_types
) values (
  'educon-forum',
  'educon-forum',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists educon_forum_images_read on storage.objects;
create policy educon_forum_images_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'educon-forum'
    and exists (
      select 1
      from public.educon_forum_notices n
      where n.image_path = name
        and educon_private.forum_can_read(n.publico_alvo)
    )
  );
drop policy if exists educon_forum_images_insert on storage.objects;
create policy educon_forum_images_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'educon-forum'
    and (select educon_private.role()) = 'coordenacao'
    and name ~ ('^' || (select auth.uid())::text || '/[0-9a-f-]{36}[.](jpg|png|webp)$')
  );
drop policy if exists educon_forum_images_delete on storage.objects;
create policy educon_forum_images_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'educon-forum'
    and (select educon_private.role()) = 'coordenacao'
  );
