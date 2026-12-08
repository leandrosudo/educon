# Educon — Next.js, React e Supabase

Portal acadêmico do Colégio Primeiro Sol. Esta branch migra os fluxos implementados na `develop` para Next.js App Router, React e persistência real no Supabase.

## Funcionalidades

| Perfil      | O que está implementado                                                                                                                                                                                                                                                             |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Público     | Página institucional, login por usuário/matrícula e seleção de perfil                                                                                                                                                                                                               |
| Coordenação | Cadastro, busca e exclusão de alunos; geração de matrícula e conta; cadastro e ativação/desativação de professores; criação, edição, busca e exclusão de turmas; seleção de regente; enturmação, remoção e transferência; publicação e exclusão de avisos com público-alvo e imagem |
| Professor   | Consulta das próprias turmas; chamada por data, presença/falta e observação; notas N1/N2 nas cinco disciplinas e quatro bimestres; médias; conceito e parecer da Educação Infantil; leitura dos avisos destinados a professores                                                     |
| Aluno       | Primeiro acesso, troca de senha, boletim numérico ou conceitual, frequência, histórico por turma/ano, impressão e leitura dos avisos destinados a alunos                                                                                                                            |
| Todos       | Sessão validada no servidor, proteção por perfil, logout, tratamento de erros e telas responsivas                                                                                                                                                                                   |

O detalhamento da paridade está em [docs/migracao.md](docs/migracao.md). A recuperação de alunos usa código por e-mail quando o provedor estiver configurado; sem ele, registra pedidos para a coordenação. O encerramento do ano letivo bloqueia alterações nos registros acadêmicos do ano encerrado.

## Executar

Requisitos: Node.js 22 ou superior, npm e um projeto Supabase configurado.

```bash
npm ci
cp .env.example .env.local
# Preencha NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY com a chave publicável do projeto.
npm run dev
```

Abra `http://localhost:3000`. Em ambientes que restringem interfaces de rede, use `npm run dev -- --hostname 127.0.0.1`.

```bash
npm run build
npm start
npm test
npm run test:db
npm run check
npm run format:check
```

O Next.js precisa apenas da URL e da chave **publicável**. Chaves secretas e `service_role` não devem ter prefixo `NEXT_PUBLIC_` nem ser colocadas no Git.

## Banco de dados

A migração inicial está em `supabase/migrations/20261206005032_educon_nextjs.sql`; a migração `20261206170000_forum_notices.sql` adiciona o fórum e o bucket privado de imagens. As tabelas da aplicação têm prefixo `educon_`. O bucket `educon-forum` aceita imagens JPG, PNG e WEBP de até 5 MB e é criado pela migração. As seis tabelas experimentais antigas (`alunos`, `frequencias`, `notas`, `perfis`, `professores` e `turmas`) foram removidas pela migração `20261206143256_remove_unused_legacy_tables.sql`, após confirmar que estavam vazias e sem uso. A migração interrompe a limpeza se encontrar dados ou dependências externas, sem `CASCADE`. Os dados da antiga aplicação ficam no navegador e não são importados automaticamente. As contas de demonstração da `develop` original estão em `supabase/seed.sql`, para execução explícita pelo administrador.

O gerenciamento de horários usa `educon_schedules` e a migração `20261207140000_school_schedules.sql`. A recuperação de acesso e o encerramento do ano usam as tabelas e regras da migração `20261208110000_password_recovery_and_school_year_close.sql`. No projeto Educon já conectado, aplique apenas as novas migrações pelo SQL Editor do Supabase, na ordem; não reaplique a migração inicial. Sem a última migração, o portal informa que a recuperação e o fechamento do ano ainda não estão habilitados.

Para um projeto novo, aplique a migração pelo fluxo oficial de migrations do Supabase. Para desenvolvimento local, o CLI usa `supabase/config.jsonc`, PostgreSQL 17 e cadastro público desabilitado.

A migração `20261208152551_allow_enrollment_after_school_year_close.sql` permite transferir alunos de um ano encerrado para um ano posterior aberto pela tela de enturmação. Notas, frequência e conceitos permanecem vinculados à turma original. Não é permitido remover a enturmação do ano fechado sem um destino posterior, nem transferir para um ano fechado ou anterior.

A migração `20261208152646_allow_teachers_to_read_closed_school_years.sql` permite que professores ativos, com primeiro acesso concluído, consultem os anos encerrados para bloquear a edição do diário na tela. Ela não concede permissão para encerrar, reabrir ou alterar anos. Aplique as duas correções depois de `20261208110000_password_recovery_and_school_year_close.sql`.

Cada professor regente pode assumir **uma turma por turno em cada ano letivo**: uma matutina e uma vespertina. O formulário de criação e edição oferece apenas professores ativos disponíveis no turno/ano selecionados, sem considerar a própria turma em edição como conflito. A migração `limit_teacher_classes_per_shift` adiciona uma constraint única sobre `(professor_id, turno, ano)`, protegendo também a API direta e gravações simultâneas. O salvamento retorna uma mensagem específica quando o horário do professor já está ocupado e desfaz toda a operação, preservando a enturmação. A migração recusa duplicidades anteriores; elas precisam ser resolvidas explicitamente, sem exclusões automáticas de cadastros ou histórico.

**Projeto Educon já conectado:** o esquema foi aplicado pelo SQL Editor e a função `educon-accounts` foi publicada. As migrações posteriores `20261206141437_allow_legacy_teacher_cpf.sql` e `20261206143256_remove_unused_legacy_tables.sql` estão registradas no histórico do CLI. A migração inicial ainda não foi conciliada; não reaplique a migração inicial sobre esse banco. Antes de automatizar novos deploys, confira o esquema e faça a conciliação pelo procedimento oficial de baseline/repair do CLI. Não edite as tabelas internas de histórico manualmente.

A configuração remota de Auth é independente do arquivo local. O portal não oferece cadastro público e contas Auth sem perfil escolar não acessam os dados. Para produção, também desative novos cadastros públicos nas configurações de Auth.

## Função de contas

`supabase/functions/educon-accounts/index.ts` concentra criação de contas, validação de login e registro das solicitações de recuperação. Após autenticar o CLI e selecionar o projeto correto, publique a versão atualizada da Edge Function `educon-accounts`.

`verify_jwt = false` permite receber o login ainda sem sessão. As demais operações validam o bearer token com `auth.getUser()` e verificam o perfil atual no banco. Criação de alunos/professores e mudanças de situação exigem coordenação ativa e primeiro acesso concluído. A chave de serviço fica apenas no ambiente da Edge Function.

- Alunos entram com a matrícula; professores, com `nome.sobrenome`, com sufixo em caso de colisão.
- As identidades de autenticação usam aliases técnicos `@acesso.educon.invalid`. Os e-mails de alunos são enviados ao contato informado no cadastro, que pode ser compartilhado por irmãos; nunca ao alias técnico.
- Solicitações de recuperação não confirmam publicamente se o identificador existe. Para alunos ativos com contato cadastrado, o serviço configurado envia um código do Supabase Auth. Só a validação desse código permite definir uma nova senha. Sem provedor configurado, o atendimento continua pela coordenação; marcar um pedido como atendido apenas registra o acompanhamento.
- Senhas temporárias são aleatórias e exibidas uma única vez à coordenação. No cadastro de aluno com e-mail informado, matrícula e senha temporária também são enviadas ao contato quando o serviço de e-mail estiver configurado. A primeira troca exige a senha atual.
- O login limita tentativas por identificador. Use também os controles de abuso do Supabase na implantação pública.

## Envio de e-mail aos alunos

O envio usa [Resend](https://resend.com/docs/api-reference/emails/send-email) na Edge Function `educon-accounts`. Para ativar:

1. Crie uma conta no Resend e [verifique um domínio remetente](https://resend.com/docs/dashboard/domains/introduction) com os registros DNS solicitados. O remetente de teste do Resend tem restrições e não atende ao envio geral para alunos.
2. Crie uma chave de envio e configure nos **Secrets das Edge Functions** do Supabase: `RESEND_API_KEY`, `EDUCON_EMAIL_FROM` (por exemplo, `Educon <acesso@seu-dominio.com.br>`) e, opcionalmente, `EDUCON_PORTAL_URL` com a URL HTTPS do portal. O modelo está em `supabase/functions/.env.example`. Nunca envie a chave ao navegador nem a publique no Git.
3. Publique a versão atualizada de `educon-accounts`, incluindo os arquivos de `supabase/functions/_shared` e suas dependências locais.

O e-mail do aluno é opcional. Se não houver endereço, configuração ou confirmação do provedor, o cadastro continua válido e a coordenação recebe um aviso para entregar as credenciais manualmente. Uma falha de envio não deve levar a cadastrar o aluno novamente. O status de envio indica aceite pelo provedor; a entrega na caixa de entrada depende do serviço de e-mail.

Os testes usam um provedor simulado e não enviam senhas a endereços reais.

Na recuperação, o aluno informa matrícula ou e-mail e depois preenche código, nova senha e confirmação. Se o contato for compartilhado por mais de um aluno, deve usar a matrícula. O destino vem do cadastro, nunca de um endereço alternativo fornecido na solicitação. Professores e coordenação continuam com atendimento pela escola.

O código é gerado e validado pelo Supabase Auth (`generateLink` com tipo `recovery` e `verifyOtp`). A validade segue a configuração de OTP do projeto e o código é consumido na verificação. Solicitar o código não muda a senha atual; códigos, tokens e senhas não são persistidos em texto nas tabelas do Educon, devolvidos pela API pública de recuperação nem registrados em logs. As tentativas de envio e confirmação são limitadas separadamente por identificador. Após a troca, as sessões são encerradas pelo Auth e o aluno entra com a nova senha.

## Contas da seed original

A seed de `develop` no commit `2d2f64aa7ef15c7474306df8d93edcd057e5114d` foi adaptada em `supabase/seed.sql` e aplicada ao projeto Educon. As contas usam Supabase Auth, com senha armazenada como hash e identidade de e-mail; não são um desvio local da autenticação.

| Perfil no portal | Nome                | Usuário        | Primeiro acesso            |
| ---------------- | ------------------- | -------------- | -------------------------- |
| Coordenação      | Prof.ª Carla Mendes | `carla.mendes` | Acesso direto ao painel    |
| Professor        | Prof.ª Helena Lima  | `helena`       | Acesso direto ao painel    |
| Aluno            | Lucas Gabriel Silva | `2026001`      | Troca de senha obrigatória |

Selecione o perfil correspondente no login. As senhas de demonstração foram entregues separadamente ao responsável e não são publicadas nesta branch. A seed não substitui senhas alteradas, não duplica contas e preserva a conta `coordenacao` criada anteriormente.

A fonte contém três contas de acesso. Beatriz, Ana Paula e João aparecem somente como registros de professores, sem usuário ou senha; não foram criados novos acessos para eles. A lista de turmas original começa vazia, então Lucas continua sem vínculo até a coordenação criar a turma. Os dados de contato, responsável, segmento e nascimento de Lucas foram preservados.

O CPF de Helena não existe na fonte e permanece ausente, conforme autorizado para a importação. A migração permite `null` nessa coluna e o painel mostra “Não informado”. Novos cadastros continuam exigindo CPF válido na aplicação e na função de contas.

A seed recebe as senhas nos parâmetros de sessão `educon.seed_password_carla`, `educon.seed_password_helena` e `educon.seed_password_aluno`. Defina-os na mesma sessão administrativa que executará `supabase/seed.sql`, por exemplo com `select set_config('educon.seed_password_carla', '<senha fornecida fora do Git>', false);`. Repita para os outros dois parâmetros e execute a seed. Não salve as senhas em arquivos versionados.

Em um ambiente local, o CLI encontra `supabase/seed.sql` após as migrations conforme `supabase/config.jsonc`. Sem parâmetros de senha, a seed informa quais contas não foram criadas e mantém o banco intacto. Para outro projeto remoto, confira o destino e aplique explicitamente as migrations e a seed parametrizada; a aplicação não cria essas contas ao iniciar.

## Primeira coordenação em um projeto novo

Uma conta inicial já foi criada no projeto Educon. As credenciais são entregues separadamente e não estão neste repositório.

Para **outro projeto vazio**, o script abaixo usa a API administrativa oficial. Crie um arquivo local ignorado pelo Git, como `.env.admin.local`, com `SUPABASE_SECRET_KEY`. Não envie essa chave ao navegador nem ao repositório.

```bash
node --import tsx --env-file=.env.local --env-file=.env.admin.local scripts/create-coordinator.ts
```

Os nomes padrão são `Coordenação Educon` e usuário `coordenacao`; podem ser substituídos por `COORDENADOR_NOME` e `COORDENADOR_USUARIO`. O script se recusa a alterar um projeto que já possui coordenação. A senha temporária aparece somente no terminal.

## Regras e proteção dos dados

- RLS em todas as dez tabelas; `educon_accounts` e `educon_login_limits` são exclusivas do servidor.
- Avisos e imagens usam RLS por público-alvo; imagens ficam em bucket privado e são exibidas por URLs temporárias.
- O papel vem de uma tabela protegida, nunca de metadata editável pelo usuário.
- Professor desativado perde acesso aos dados mesmo com um token ainda válido.
- Professores só lançam dados em suas turmas e para alunos vinculados a elas.
- Notas de 0 a 10; bimestres de 1 a 4; ausência de nota não equivale a zero.
- Chamada única por turma, aluno e data. Data precisa pertencer ao ano letivo.
- Cadastros com histórico escolar não são apagados; transferência mantém os registros da turma anterior.
- Operações em lote são transacionais. Se uma linha falha, o lote não fica parcialmente salvo.
- Matrículas são reservadas por sequência no banco, evitando colisões entre cadastros simultâneos. Lacunas após falhas são normais.

## Estrutura TypeScript

A organização segue exclusivamente o exemplo [invest-app-next](https://github.com/franciscodnn/pw2-2026-2/tree/main/examples/nextjs/invest-app-next): App Router em `src/app`, componentes com nomes PascalCase em `src/app/components`, modelos em `src/data` e integração em `src/services`.

- `src/app/(public)/page.tsx`: página institucional.
- `src/app/(portal)/layout.tsx`: layout compartilhado e protegido da coordenação, professor e aluno. Os grupos não alteram as URLs.
- `src/app/login` e `src/app/alterar-senha`: telas de autenticação.
- `src/app/components`: painéis, formulários tipados e componentes reutilizáveis em TSX.
- `src/app/actions`: Server Actions em TS, separadas por autenticação, coordenação e diário.
- `src/data/data.ts`: constantes escolares; `models.ts`: modelos e contratos de componentes.
- `src/data/database.generated.ts`: tipos gerados do esquema público real do projeto Educon. `database.ts` refina os CHECKs e os argumentos SQL que aceitam `null`.
- `src/services`: cliente Supabase tipado, sessão e validações compartilhadas.
- `src/proxy.ts`: renovação de sessão e respostas privadas sem cache.
- `supabase/migrations`: tabelas, constraints, RLS, triggers e operações transacionais.
- `supabase/functions`: função de contas em TypeScript, com configuração própria do Deno.
- `tests`: testes TypeScript das regras de domínio e de PostgreSQL/RLS via PGlite, sem credenciais.

Páginas e componentes usam `.tsx`; serviços, modelos, testes e scripts usam `.ts`, pois não contêm JSX. O ESLint mantém `eslint.config.mjs`, como no exemplo. O projeto usa `strict: true` e `allowJs: false`, sem `any` ou supressões de tipos no código da aplicação. As permissões continuam verificadas no servidor e por RLS. O CSS e a identidade visual do Educon foram preservados.

```bash
npm run typecheck  # Tipos das rotas e TypeScript estrito
npm run lint       # ESLint Next.js + TypeScript, sem avisos
npm run check      # Tipos, lint, testes de domínio, RLS e build
npm run format:check
```

Para verificar a Edge Function separadamente com Deno 2:

```bash
deno check --config supabase/functions/educon-accounts/deno.json supabase/functions/educon-accounts/index.ts
```

O `tsconfig.json` do Next exclui a função porque ela executa no Deno; ela tem sua própria checagem estrita. Depois de mudanças no esquema, gere novamente `database.generated.ts` e confira os refinamentos em `database.ts`. A conversão TypeScript não altera o esquema do banco.

Os caminhos HTML antigos redirecionam para as novas rotas. A implementação Vite anterior continua disponível no histórico da `develop`.
