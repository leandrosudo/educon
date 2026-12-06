# Paridade com a develop

Base: `2d2f64aa7ef15c7474306df8d93edcd057e5114d`. Implementação na branch `develop-nextjs`.

| UC                             | Implementação                                                                                                                                              |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UC01 — Autenticação            | Login por perfil/usuário, Supabase Auth, cookies SSR, renovação, validação no servidor, primeiro acesso, alteração de senha e logout                       |
| UC03 — Cadastro de alunos      | Dados do aluno/responsável, segmento, data de nascimento, contato, matrícula sequencial, conta de acesso, senha temporária, busca e exclusão sem histórico |
| UC04 — Cadastro de professores | Nome, CPF validado, telefone, e-mail, unicidade, usuário normalizado, senha temporária, ativação/desativação                                               |
| UC05 — Criação de turmas       | Infantil/Fundamental I, nomes permitidos, turno, ano, professor ativo e seleção de alunos compatíveis                                                      |
| UC06 — Consulta de turmas      | Lista, busca, regente, segmento, turno, ano e total de alunos                                                                                              |
| UC07 — Alteração de turmas     | Edição de dados e alunos em transação; preservação do segmento/ano após lançamentos                                                                        |
| UC08 — Enturmação              | Incluir, remover e transferir alunos com validação de segmento; histórico preservado                                                                       |
| UC10 — Publicar no fórum       | Coordenação publica texto, imagem opcional e público-alvo (alunos, professores ou ambos)                                                                   |
| UC11 — Excluir publicação      | Coordenação remove o aviso e a imagem anexada, com confirmação                                                                                             |
| UC13 — Visualizar fórum        | Linha do tempo cronológica com leitura filtrada pelo público-alvo                                                                                          |
| UC14 — Frequência              | Professor por turma/data; presença, falta, observação; edição sem duplicação; resumo e consulta do aluno                                                   |
| UC15 — Notas e avaliações      | N1/N2 por disciplina/bimestre, média automática, conceito/parecer infantil, limpeza dos lançamentos e atualização do boletim                               |
| UC18 — Consulta de boletim     | Boletim numérico/conceitual, média parcial/final, frequência, seleção de turma/ano e impressão                                                             |

## Ajustes necessários na migração

A versão anterior guardava contas e senhas em `localStorage`/`sessionStorage`. A nova versão usa Supabase Auth e RLS. Os dados existentes em navegadores não foram enviados ao servidor. Caso existam cadastros reais nesses navegadores, uma importação deve ser planejada separadamente, sem importar senhas antigas em texto puro.

As senhas iniciais de novos cadastros deixaram de ser matrícula ou combinações previsíveis de nome/telefone. A matrícula passou a usar ano + sequência de seis dígitos. Contatos familiares podem compartilhar e-mail; login continua sendo matrícula/usuário.

A pedido do usuário, as três contas de demonstração da `develop` original foram reproduzidas em `supabase/seed.sql`, com os usuários originais. No projeto Educon foram aplicadas as senhas originais; no arquivo versionado elas são recebidas por parâmetros da sessão administrativa. A senha é armazenada como hash no Supabase Auth; a seed não redefine contas existentes. Carla e Helena acessam seus painéis diretamente, e Lucas deve trocar a senha no primeiro acesso. O CPF ausente de Helena foi preservado como `null`, com autorização explícita, sem alterar a exigência de CPF nos novos cadastros.

Foi removido o fallback que mostrava todas as turmas quando um professor não tinha vínculo. Neste caso, a tela apresenta uma mensagem para procurar a coordenação.

A exclusão de turmas/alunos com notas ou frequência é bloqueada no banco. Isso evita perda de histórico que a versão local permitia. Turmas sem histórico podem ser excluídas e os alunos ficam sem turma.

O conceito infantil segue a regra anterior: um conceito geral por bimestre apresentado nas três áreas do boletim, mais o parecer descritivo. Não foi inventada uma avaliação separada por área.

Calendário/horários, mensagens e recuperação automática de senha continuam sem implementação funcional. O canal de recuperação indicado na tela é a coordenação.

O fórum usa a migration `20261206170000_forum_notices.sql`. A coordenação é o único perfil que publica ou exclui avisos. Professores e alunos visualizam somente o público selecionado; a coordenação visualiza todos. O bucket `educon-forum` é privado, aceita JPG/PNG/WEBP de até 5 MB e usa URLs assinadas temporárias para exibição. A ação de exclusão remove a imagem antes do registro e tenta restaurá-la se a exclusão no banco falhar.

## Validação

`npm run check` executa testes de domínio, testes de banco e build de produção. Os testes de banco aplicam o SQL completo em PostgreSQL via PGlite e exercitam os papéis anônimo, coordenação, professor e aluno; não são mocks de consultas.

Os testes também verificam a filtragem de avisos por público-alvo, as permissões de publicação/exclusão e a leitura autorizada das imagens privadas.

As verificações incluem acesso entre perfis, professor inativo, primeiro acesso, notas inválidas, compatibilidade de segmento, histórico, chamadas únicas e rollback de lotes inválidos. Os testes usam uma implementação mínima de `auth.uid()` para simular JWTs; não substituem os testes de integração com o serviço Auth real.

O projeto Supabase foi inspecionado antes da alteração: não havia usuários nem dados escolares. O esquema remoto foi instalado via SQL Editor após expiração das confirmações do conector. O registro manual em tabelas internas de histórico foi bloqueado pela revisão automática e não foi executado. O aplicativo funciona sem esse ajuste, mas o histórico deve ser conciliado pelo CLI antes de automatizar futuras migrações.

## Limpeza do esquema legado

A migração `20261206143256_remove_unused_legacy_tables.sql` remove somente `public.alunos`, `public.frequencias`, `public.notas`, `public.perfis`, `public.professores` e `public.turmas`. As seis tabelas estavam vazias; o código Next.js, a função de contas e as rotinas SQL atuais usam as tabelas `educon_*`.

A remoção verifica novamente a ausência de registros sob bloqueio e usa `RESTRICT`. Dados novos ou dependências externas cancelam a operação inteira. Os testes de PostgreSQL cobrem esses bloqueios, a preservação de Auth/dados atuais e a reexecução em bancos sem as tabelas antigas. As contas da seed, os nove conjuntos de dados atuais e seus controles de acesso permanecem no Supabase.
