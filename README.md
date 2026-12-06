# Educon — Next.js, React e Supabase

Portal acadêmico do Colégio Primeiro Sol. Esta branch migra os fluxos implementados na `develop` para Next.js App Router, React e persistência real no Supabase.

## Funcionalidades

| Perfil      | O que está implementado                                                                                                                                                                                                            |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Público     | Página institucional, login por usuário/matrícula e seleção de perfil                                                                                                                                                              |
| Coordenação | Cadastro, busca e exclusão de alunos; geração de matrícula e conta; cadastro e ativação/desativação de professores; criação, edição, busca e exclusão de turmas; seleção de regente; enturmação, remoção e transferência de alunos |
| Professor   | Consulta das próprias turmas; chamada por data, presença/falta e observação; notas N1/N2 nas cinco disciplinas e quatro bimestres; médias; conceito e parecer da Educação Infantil                                                 |
| Aluno       | Primeiro acesso, troca de senha, boletim numérico ou conceitual, frequência, histórico por turma/ano, impressão                                                                                                                    |
| Todos       | Sessão validada no servidor, proteção por perfil, logout, tratamento de erros e telas responsivas                                                                                                                                  |

O detalhamento da paridade está em [docs/migracao.md](docs/migracao.md). Itens que eram somente links/alertas na versão anterior, como fórum, horários e recuperação automática por e-mail, não são apresentados como funcionalidades concluídas.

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

A migração está em `supabase/migrations/20261206005032_educon_nextjs.sql`. As tabelas da aplicação têm prefixo `educon_`; as seis tabelas experimentais antigas do projeto foram preservadas. Os dados da antiga aplicação ficam no navegador e não são importados automaticamente. Não há contas demo ou senhas fixas no código novo.

Para um projeto novo, aplique a migração pelo fluxo oficial de migrations do Supabase. Para desenvolvimento local, o CLI usa `supabase/config.jsonc`, PostgreSQL 17 e cadastro público desabilitado.

**Projeto Educon já conectado:** o esquema foi aplicado pelo SQL Editor e a função `educon-accounts` foi publicada. O histórico do CLI ainda não foi sincronizado; não reaplique a migração inicial sobre esse banco. Antes de automatizar novos deploys, confira o esquema e faça a conciliação pelo procedimento oficial de baseline/repair do CLI. Não edite as tabelas internas de histórico manualmente.

A configuração remota de Auth é independente do arquivo local. O portal não oferece cadastro público e contas Auth sem perfil escolar não acessam os dados. Para produção, também desative novos cadastros públicos nas configurações de Auth.

## Função de contas

`supabase/functions/educon-accounts/index.ts` concentra criação de contas e validação de login. Após autenticar o CLI e selecionar o projeto correto, use o comando oficial de deploy de Edge Functions para `educon-accounts`.

`verify_jwt = false` permite receber o login ainda sem sessão. As demais operações validam o bearer token com `auth.getUser()` e verificam o perfil atual no banco. Criação de alunos/professores e mudanças de situação exigem coordenação ativa e primeiro acesso concluído. A chave de serviço fica apenas no ambiente da Edge Function.

- Alunos entram com a matrícula; professores, com `nome.sobrenome`, com sufixo em caso de colisão.
- As identidades de autenticação usam aliases técnicos `@acesso.educon.invalid`. O e-mail informado no cadastro é um contato, podendo ser compartilhado por irmãos; não recebe mensagens automáticas.
- Senhas temporárias são aleatórias e exibidas uma única vez à coordenação. A primeira troca exige a senha atual.
- O login limita tentativas por identificador. Use também os controles de abuso do Supabase na implantação pública.

## Primeira coordenação em um projeto novo

Uma conta inicial já foi criada no projeto Educon. As credenciais são entregues separadamente e não estão neste repositório.

Para **outro projeto vazio**, o script abaixo usa a API administrativa oficial. Crie um arquivo local ignorado pelo Git, como `.env.admin.local`, com `SUPABASE_SECRET_KEY`. Não envie essa chave ao navegador nem ao repositório.

```bash
node --env-file=.env.local --env-file=.env.admin.local scripts/create-coordinator.mjs
```

Os nomes padrão são `Coordenação Educon` e usuário `coordenacao`; podem ser substituídos por `COORDENADOR_NOME` e `COORDENADOR_USUARIO`. O script se recusa a alterar um projeto que já possui coordenação. A senha temporária aparece somente no terminal.

## Regras e proteção dos dados

- RLS em todas as nove tabelas; `educon_accounts` e `educon_login_limits` são exclusivas do servidor.
- O papel vem de uma tabela protegida, nunca de metadata editável pelo usuário.
- Professor desativado perde acesso aos dados mesmo com um token ainda válido.
- Professores só lançam dados em suas turmas e para alunos vinculados a elas.
- Notas de 0 a 10; bimestres de 1 a 4; ausência de nota não equivale a zero.
- Chamada única por turma, aluno e data. Data precisa pertencer ao ano letivo.
- Cadastros com histórico escolar não são apagados; transferência mantém os registros da turma anterior.
- Operações em lote são transacionais. Se uma linha falha, o lote não fica parcialmente salvo.
- Matrículas são reservadas por sequência no banco, evitando colisões entre cadastros simultâneos. Lacunas após falhas são normais.

## Estrutura

- `src/app`: páginas, Server Actions e CSS.
- `src/components`: componentes React dos painéis e formulários.
- `src/lib`: sessão, cliente Supabase e regras compartilhadas.
- `src/proxy.js`: renovação de sessão e respostas privadas sem cache.
- `supabase/migrations`: tabelas, constraints, RLS, triggers e operações transacionais.
- `supabase/functions`: operações administrativas de contas.
- `tests`: regras de domínio e testes reais de PostgreSQL/RLS via PGlite, sem depender de credenciais.

Os caminhos HTML antigos redirecionam para as novas rotas. A implementação Vite anterior continua disponível no histórico da `develop`.
