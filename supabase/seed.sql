-- Contas de demonstração da develop original, commit 2d2f64aa7ef15c7474306df8d93edcd057e5114d.
-- Fonte: src/js/services/storageService.js e README.md daquela branch.
-- Execução explícita pelo administrador; nunca carregada pelo navegador.
-- Não sobrescreve contas existentes, senhas alteradas ou dados escolares.
-- Deve ser executada depois das migrations do Educon.
-- Senhas são fornecidas por parâmetros da sessão administrativa, fora do Git:
-- educon.seed_password_carla, educon.seed_password_helena, educon.seed_password_aluno.
-- Sem esses parâmetros, contas novas são ignoradas; contas existentes são preservadas.

do $seed$
declare
  item jsonb;
  account_id uuid;
  account_email text;
  seed_password text;
  existing record;
begin
  -- Evita que duas execuções da mesma seed criem as mesmas contas ao mesmo tempo.
  perform pg_advisory_xact_lock(hashtextextended('educon:develop-demo-accounts', 0));
  for item in select value from jsonb_array_elements($accounts$[
    {
      "usuario": "carla.mendes", "senha_config": "educon.seed_password_carla",
      "perfil": "coordenacao", "primeiro_acesso": false,
      "dados": { "nome": "Prof.ª Carla Mendes" }
    },
    {
      "usuario": "helena", "senha_config": "educon.seed_password_helena",
      "perfil": "professor", "primeiro_acesso": false,
      "dados": {
        "nome": "Prof.ª Helena Lima", "email": "helena.lima@primeirosol.edu.br",
        "cpf": null, "telefone": ""
      }
    },
    {
      "usuario": "2026001", "senha_config": "educon.seed_password_aluno",
      "perfil": "aluno", "primeiro_acesso": true,
      "dados": {
        "nome": "Lucas Gabriel Silva", "email": "lucas@escola.com",
        "responsavel": "Maria das Dores Silva", "telefone": "(83) 99999-8888",
        "segmento": "FUNDAMENTAL_1", "nascimento": "2017-05-12"
      }
    }
  ]$accounts$::jsonb)
  loop
    account_email := (item->>'usuario') || '@acesso.educon.invalid';
    select a.id, a.auth_email, p.perfil into existing
      from public.educon_accounts a
      join public.educon_profiles p on p.id = a.id
      where a.usuario = item->>'usuario';
    if found then
      if existing.auth_email <> account_email or existing.perfil <> item->>'perfil' then
        raise exception 'Conta % já existe com outro vínculo. Nenhum dado foi sobrescrito.', item->>'usuario';
      end if;
      continue;
    end if;
    if exists (select 1 from auth.users where lower(email) = account_email) then
      raise exception 'Identidade de % já existe sem vínculo com a seed. Verifique o cadastro.', item->>'usuario';
    end if;

    seed_password := current_setting(item->>'senha_config', true);
    if seed_password is null or seed_password = '' then
      raise notice 'Conta % não criada: forneça % na sessão administrativa.', item->>'usuario', item->>'senha_config';
      continue;
    end if;
    if length(seed_password) < 6 then
      raise exception 'A senha fornecida para % precisa de pelo menos 6 caracteres.', item->>'usuario';
    end if;
    account_id := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      confirmation_token, recovery_token, email_change_token_new, email_change,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at
    ) values (
      '00000000-0000-0000-0000-000000000000', account_id, 'authenticated', 'authenticated',
      account_email, extensions.crypt(seed_password, extensions.gen_salt('bf', 10)), now(),
      '', '', '', '',
      '{"provider":"email","providers":["email"],"educon_seed":"develop-demo-accounts"}'::jsonb,
      '{}'::jsonb, now(), now()
    );
    insert into auth.identities (
      provider_id, user_id, identity_data, provider, created_at, updated_at
    ) values (
      account_id::text, account_id,
      jsonb_build_object('sub', account_id::text, 'email', account_email, 'email_verified', true, 'phone_verified', false),
      'email', now(), now()
    );
    perform public.educon_provision(
      account_id, item->>'perfil', item->'dados', item->>'usuario', account_email
    );
    update public.educon_profiles
      set primeiro_acesso = (item->>'primeiro_acesso')::boolean
      where id = account_id;
  end loop;
end
$seed$;

-- A develop contém turmaNome = '1º Ano A' no aluno, mas a lista de turmas
-- começa vazia. Não inventamos turma, regente, turno ou vínculos inexistentes.
