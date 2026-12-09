import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir } from "node:fs/promises";
import { before, after, beforeEach, afterEach, test } from "node:test";
import assert from "node:assert/strict";
let db: PGlite;
let forumMigration: string;
const ids = Object.fromEntries(
  ["coord", "prof", "other", "student", "otherStudent", "infant", "first"].map(
    (name, i) => [
      name,
      `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
    ],
  ),
);
const c1 = "10000000-0000-4000-8000-000000000001",
  c2 = "10000000-0000-4000-8000-000000000002",
  c3 = "10000000-0000-4000-8000-000000000003";
const q = (sql: string, params: unknown[] = []) =>
  db.query<Record<string, unknown>>(sql, params);
async function login(name: string, role = "authenticated") {
  await db.exec(`reset role; set role ${role};`);
  await q("select set_config('request.jwt.claim.sub',$1,false)", [
    ids[name] || "",
  ]);
}
async function rejected(
  sql: string,
  params: unknown[] = [],
  expected?: RegExp | { code: string; constraint?: string },
) {
  await db.exec("savepoint rejected");
  if (expected) await assert.rejects(q(sql, params), expected);
  else await assert.rejects(q(sql, params));
  await db.exec("rollback to rejected");
}
async function diary(
  rows: Record<string, unknown>[],
  kind = "notas",
  turma = c1,
  term = 1,
) {
  return q("select public.educon_save_diary($1,$2,$3,$4,$5)", [
    turma,
    kind,
    kind === "frequencias" ? "2026-03-05" : null,
    term,
    JSON.stringify(rows),
  ]);
}
const note = (student = ids.student, n1 = 8) => ({
  aluno_id: student,
  disciplina: "Matemática",
  n1,
  n2: 6,
});
before(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; grant usage on schema auth to authenticated,anon,service_role; grant execute on function auth.uid() to authenticated,anon,service_role; create schema storage; create table storage.buckets(id text primary key,name text not null,public boolean not null default false,file_size_limit bigint,allowed_mime_types text[]); create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text not null references storage.buckets(id),name text not null,unique(bucket_id,name)); alter table storage.objects enable row level security; grant usage on schema storage to authenticated; grant select,insert,delete on storage.objects to authenticated;`,
  );
  const files = (
    await readdir(new URL("../../supabase/migrations/", import.meta.url))
  )
    .filter((x) => x.endsWith(".sql"))
    .sort();
  for (const file of files)
    await db.exec(
      await readFile(
        new URL(`../../supabase/migrations/${file}`, import.meta.url),
        "utf8",
      ),
    );
  forumMigration = await readFile(
    new URL(
      "../../supabase/migrations/20261206170000_forum_notices.sql",
      import.meta.url,
    ),
    "utf8",
  );
  for (const [name, id] of Object.entries(ids)) {
    await q("insert into auth.users values($1)", [id]);
    const kind =
      name === "coord"
        ? "coordenacao"
        : ["prof", "other"].includes(name)
          ? "professor"
          : "aluno";
    await q(
      "insert into public.educon_profiles(id,nome,perfil,primeiro_acesso) values($1,$2,$3,$4)",
      [id, `Teste ${name}`, kind, name === "first"],
    );
  }
  for (const name of ["prof", "other"])
    await q(
      "insert into public.educon_teachers(id,nome,email,cpf,telefone) values($1,$2,$3,$4,$5)",
      [
        ids[name],
        `Teste ${name}`,
        `${name}@example.invalid`,
        name === "prof" ? "52998224725" : "11144477735",
        "83999992222",
      ],
    );
  for (const [id, nome, segmento, prof, turno] of [
    [c1, "1º Ano A", "FUNDAMENTAL_1", ids.prof, "Matutino"],
    [c2, "2º Ano A", "FUNDAMENTAL_1", ids.other, "Matutino"],
    [c3, "Infantil 1", "PREZINHO", ids.prof, "Vespertino"],
  ])
    await q(
      "insert into public.educon_classes(id,nome,segmento,turno,ano,professor_id) values($1,$2,$3,$5,2026,$4)",
      [id, nome, segmento, prof, turno],
    );
  for (const [name, turma] of [
    ["student", c1],
    ["otherStudent", c2],
    ["infant", c3],
    ["first", c1],
  ])
    await q(
      "insert into public.educon_students(id,matricula,nome,segmento,nascimento,responsavel,telefone,email,turma_id) values($1,$2,$3,$4,'2018-01-01','Responsável Teste','83999992222','test@example.invalid',$5)",
      [
        ids[name],
        `2026${name}`,
        `Teste ${name}`,
        name === "infant" ? "PREZINHO" : "FUNDAMENTAL_1",
        turma,
      ],
    );
});
after(() => db?.close());
beforeEach(() => db.exec("begin"));
afterEach(async () => {
  await db.exec("rollback");
  await db.exec("reset role");
});
test("professor legado sem CPF preserva o dado ausente e continua com perfil válido", async () => {
  const id = "40000000-0000-4000-8000-000000000001";
  await q("insert into auth.users values($1)", [id]);
  await q(
    "select public.educon_provision($1,'professor',$2,'helena-legado','helena-legado@acesso.educon.invalid')",
    [
      id,
      JSON.stringify({
        nome: "Prof.ª Helena Lima",
        email: "helena-legado@example.invalid",
        cpf: null,
        telefone: "",
      }),
    ],
  );
  assert.deepEqual(
    (
      await q("select cpf,telefone from public.educon_teachers where id=$1", [
        id,
      ])
    ).rows,
    [{ cpf: null, telefone: "" }],
  );
  await rejected(
    "update public.educon_teachers set cpf='documento-invalido' where id=$1",
    [id],
  );
});
test("anônimo não lê cadastros nem executa operações", async () => {
  await login("", "anon");
  await rejected("select * from public.educon_students");
  await rejected("select public.educon_save_class('{}')");
});
test("aluno vê somente seu cadastro e turma, sem privilégios administrativos", async () => {
  await login("student");
  const r = await q("select id from public.educon_students");
  assert.deepEqual(r.rows, [{ id: ids.student }]);
  assert.equal((await q("select * from public.educon_classes")).rows.length, 1);
  await rejected("select * from public.educon_accounts");
  await rejected("update public.educon_profiles set perfil='coordenacao'");
  await rejected("select public.educon_next_matricula()");
});
test("professor vê somente suas turmas e alunos", async () => {
  await login("prof");
  assert.equal((await q("select * from public.educon_classes")).rows.length, 2);
  assert.equal(
    (
      await q("select * from public.educon_students where id=$1", [
        ids.otherStudent,
      ])
    ).rows.length,
    0,
  );
});
test("notas são persistidas, atualizadas e limpas sem duplicação", async () => {
  await login("prof");
  await diary([note()]);
  await diary([note(ids.student, 9)]);
  const r = await q("select * from public.educon_grades");
  assert.equal(r.rows.length, 1);
  assert.equal(Number(r.rows[0].n1), 9);
  await diary([{ ...note(), n1: null, n2: null }]);
  assert.equal((await q("select * from public.educon_grades")).rows.length, 0);
});
test("professor não lança notas para aluno ou turma de outro professor", async () => {
  await login("prof");
  await rejected("select public.educon_save_diary($1,'notas',null,1,$2)", [
    c2,
    JSON.stringify([note(ids.otherStudent)]),
  ]);
  await rejected(
    "insert into public.educon_grades(turma_id,aluno_id,bimestre,disciplina,n1) values($1,$2,1,'Matemática',7)",
    [c1, ids.otherStudent],
  );
});
test("lote inválido é atômico: nenhuma nota é gravada pela metade", async () => {
  await login("prof");
  await rejected("select public.educon_save_diary($1,'notas',null,1,$2)", [
    c1,
    JSON.stringify([note(), { ...note(ids.first), n1: 11 }]),
  ]);
  assert.equal((await q("select * from public.educon_grades")).rows.length, 0);
});
test("chamada é única por aluno/data e rejeita outro ano", async () => {
  await login("prof");
  await diary([{ aluno_id: ids.student, status: "P" }], "frequencias");
  await diary(
    [{ aluno_id: ids.student, status: "F", observacao: "Justificada" }],
    "frequencias",
  );
  const r = await q("select * from public.educon_attendance");
  assert.equal(r.rows.length, 1);
  assert.equal(r.rows[0].status, "F");
  await rejected(
    "select public.educon_save_diary($1,'frequencias','2025-01-01',1,$2)",
    [c1, JSON.stringify([{ aluno_id: ids.student, status: "P" }])],
  );
});
test("conceitos infantis são salvos, e nota numérica no Infantil é rejeitada", async () => {
  await login("prof");
  await diary(
    [
      {
        aluno_id: ids.infant,
        conceito: "Em Desenvolvimento",
        parecer: "Progresso observado.",
      },
    ],
    "conceitos",
    c3,
  );
  assert.equal(
    (await q("select * from public.educon_concepts")).rows.length,
    1,
  );
  await rejected("select public.educon_save_diary($1,'notas',null,1,$2)", [
    c3,
    JSON.stringify([note(ids.infant)]),
  ]);
});
test("coordenação enturma e impede incompatibilidade entre segmentos", async () => {
  await login("coord");
  await rejected("select public.educon_enroll($1,$2)", [ids.student, c3]);
  await q("select public.educon_enroll($1,null)", [ids.student]);
  assert.equal(
    (
      await q("select turma_id from public.educon_students where id=$1", [
        ids.student,
      ])
    ).rows[0].turma_id,
    null,
  );
  await q("select public.educon_enroll($1,$2)", [ids.student, c2]);
});
test("turma e vínculos são salvos em uma transação", async () => {
  await login("coord");
  await q("select public.educon_save_class($1)", [
    JSON.stringify({
      id: c1,
      nome: "1º Ano B",
      segmento: "FUNDAMENTAL_1",
      turno: "Matutino",
      ano: 2026,
      professor_id: ids.prof,
      alunos: [ids.student],
    }),
  ]);
  assert.equal(
    (
      await q("select turma_id from public.educon_students where id=$1", [
        ids.first,
      ])
    ).rows[0].turma_id,
    null,
  );
  assert.equal(
    (await q("select nome from public.educon_classes where id=$1", [c1]))
      .rows[0].nome,
    "1º Ano B",
  );
});
test("regente não pode criar duas turmas no mesmo turno, mesmo em segmentos diferentes", async () => {
  await login("coord");
  for (const turno of ["Matutino", "Vespertino"])
    await rejected(
      "select public.educon_save_class($1)",
      [
        JSON.stringify({
          nome: "3º Ano A",
          segmento: "FUNDAMENTAL_1",
          turno,
          ano: 2026,
          professor_id: ids.prof,
          alunos: [],
        }),
      ],
      /Este professor já possui uma turma neste turno e ano letivo/,
    );
  assert.equal((await q("select * from public.educon_classes")).rows.length, 3);
});
test("regente pode assumir uma turma em cada turno e reutilizar o turno em outro ano", async () => {
  await login("coord");
  for (const [turno, ano] of [
    ["Vespertino", 2026],
    ["Matutino", 2027],
  ])
    await q("select public.educon_save_class($1)", [
      JSON.stringify({
        nome: "3º Ano A",
        segmento: "FUNDAMENTAL_1",
        turno,
        ano,
        professor_id: ids.other,
        alunos: [],
      }),
    ]);
  assert.equal(
    (
      await q("select * from public.educon_classes where professor_id=$1", [
        ids.other,
      ])
    ).rows.length,
    3,
  );
});
test("edição bloqueia troca de professor ou turno conflitante e preserva enturmação", async () => {
  await login("coord");
  const original = {
    id: c1,
    nome: "1º Ano A",
    segmento: "FUNDAMENTAL_1",
    turno: "Matutino",
    ano: 2026,
    professor_id: ids.prof,
    alunos: [],
  };
  for (const patch of [{ turno: "Vespertino" }, { professor_id: ids.other }])
    await rejected(
      "select public.educon_save_class($1)",
      [JSON.stringify({ ...original, ...patch })],
      /Este professor já possui uma turma neste turno e ano letivo/,
    );
  assert.deepEqual(
    (
      await q(
        "select turno,professor_id from public.educon_classes where id=$1",
        [c1],
      )
    ).rows,
    [{ turno: "Matutino", professor_id: ids.prof }],
  );
  assert.equal(
    (await q("select id from public.educon_students where turma_id=$1", [c1]))
      .rows.length,
    2,
  );
});
test("edição bloqueia mudança de ano que duplicaria a regência", async () => {
  await login("coord");
  const data = {
    nome: "3º Ano A",
    segmento: "FUNDAMENTAL_1",
    turno: "Matutino",
    ano: 2027,
    professor_id: ids.prof,
    alunos: [],
  };
  const id = (
    await q("select public.educon_save_class($1) as id", [JSON.stringify(data)])
  ).rows[0].id;
  await rejected(
    "select public.educon_save_class($1)",
    [JSON.stringify({ ...data, id, ano: 2026 })],
    /Este professor já possui uma turma/,
  );
});
test("constraint impede duplicidade por INSERT e UPDATE diretos", async () => {
  await login("coord");
  const expected = {
    code: "23505",
    constraint: "educon_classes_teacher_shift_year_key",
  };
  await rejected(
    "insert into public.educon_classes(nome,segmento,turno,ano,professor_id) values('3º Ano A','FUNDAMENTAL_1','Matutino',2026,$1)",
    [ids.prof],
    expected,
  );
  await rejected(
    "update public.educon_classes set turno='Matutino' where id=$1",
    [c3],
    expected,
  );
});
test("excluir uma turma libera o turno para outra turma do mesmo regente", async () => {
  await login("coord");
  await q("select public.educon_enroll($1,null)", [ids.infant]);
  await q("delete from public.educon_classes where id=$1", [c3]);
  await q("select public.educon_save_class($1)", [
    JSON.stringify({
      nome: "3º Ano A",
      segmento: "FUNDAMENTAL_1",
      turno: "Vespertino",
      ano: 2026,
      professor_id: ids.prof,
      alunos: [],
    }),
  ]);
});
test("migration recusa duplicidades antigas sem apagar turmas", async () => {
  await db.exec(
    "alter table public.educon_classes drop constraint educon_classes_teacher_shift_year_key",
  );
  await q("update public.educon_classes set turno='Matutino' where id=$1", [
    c3,
  ]);
  const file = (
    await readdir(new URL("../../supabase/migrations/", import.meta.url))
  ).find((name) => name.endsWith("_limit_teacher_classes_per_shift.sql"));
  assert.ok(file);
  const sql = await readFile(
    new URL(`../../supabase/migrations/${file}`, import.meta.url),
    "utf8",
  );
  await db.exec("savepoint migration_check");
  await assert.rejects(
    db.exec(sql),
    /Há professores vinculados a mais de uma turma/,
  );
  await db.exec("rollback to migration_check");
  assert.equal((await q("select * from public.educon_classes")).rows.length, 3);
});
test("professor desativado perde acesso mesmo com identidade ainda válida", async () => {
  await q("update public.educon_profiles set ativo=false where id=$1", [
    ids.prof,
  ]);
  await login("prof");
  assert.equal((await q("select * from public.educon_classes")).rows.length, 0);
  await rejected("select public.educon_save_diary($1,'notas',null,1,$2)", [
    c1,
    JSON.stringify([note()]),
  ]);
});
test("primeiro acesso permite somente ler o próprio perfil", async () => {
  await login("first");
  assert.equal(
    (await q("select * from public.educon_profiles")).rows.length,
    1,
  );
  assert.equal(
    (await q("select * from public.educon_students")).rows.length,
    0,
  );
});
test("fórum respeita público-alvo e coordenação pode publicar", async () => {
  await login("coord");
  await q(
    "insert into public.educon_forum_notices(author_id,content,publico_alvo) values($1,'Aviso para professores','professores'),($1,'Aviso para alunos','alunos'),($1,'Aviso geral','ambos')",
    [ids.coord],
  );
  await rejected(
    "insert into public.educon_forum_notices(author_id,content,publico_alvo) values($1,'Autor forjado','ambos')",
    [ids.prof],
  );
  await login("prof");
  assert.deepEqual(
    (
      await q(
        "select publico_alvo from public.educon_forum_notices order by publico_alvo",
      )
    ).rows,
    [{ publico_alvo: "ambos" }, { publico_alvo: "professores" }],
  );
  await rejected(
    "insert into public.educon_forum_notices(author_id,content,publico_alvo) values($1,'Sem permissão','professores')",
    [ids.prof],
  );
  await login("student");
  assert.deepEqual(
    (
      await q(
        "select publico_alvo from public.educon_forum_notices order by publico_alvo",
      )
    ).rows,
    [{ publico_alvo: "alunos" }, { publico_alvo: "ambos" }],
  );
  await login("coord");
  assert.equal(
    (await q("select * from public.educon_forum_notices")).rows.length,
    3,
  );
});
test("migration do fórum pode ser reaplicada sem apagar avisos", async () => {
  await login("coord");
  await q(
    "insert into public.educon_forum_notices(author_id,content,publico_alvo) values($1,'Aviso preservado','ambos')",
    [ids.coord],
  );
  await db.exec("reset role");
  await db.exec(forumMigration);
  await login("coord");
  assert.equal(
    (await q("select * from public.educon_forum_notices")).rows.length,
    1,
  );
});
test("imagens do fórum são privadas e só perfil autorizado as lê", async () => {
  const noticeId = "20000000-0000-4000-8000-000000000001";
  await login("coord");
  await q(
    "insert into storage.objects(bucket_id,name) values('educon-forum',$1)",
    [`${ids.coord}/${noticeId}.png`],
  );
  await q(
    "insert into public.educon_forum_notices(id,author_id,content,publico_alvo,image_path) values($1,$2,'Imagem para professores','professores',$3)",
    [noticeId, ids.coord, `${ids.coord}/${noticeId}.png`],
  );
  await login("student");
  assert.equal((await q("select * from storage.objects")).rows.length, 0);
  await rejected(
    "insert into storage.objects(bucket_id,name) values('educon-forum',$1)",
    [`${ids.student}/20000000-0000-4000-8000-000000000002.png`],
  );
  await login("prof");
  assert.equal((await q("select * from storage.objects")).rows.length, 1);
  assert.equal(
    (
      await q(
        "delete from storage.objects where bucket_id='educon-forum' returning id",
      )
    ).rows.length,
    0,
  );
  assert.equal(
    (
      await q(
        "delete from public.educon_forum_notices where id=$1 returning id",
        [noticeId],
      )
    ).rows.length,
    0,
  );
  await login("coord");
  assert.equal(
    (
      await q(
        "delete from storage.objects where bucket_id='educon-forum' returning id",
      )
    ).rows.length,
    1,
  );
  assert.equal(
    (
      await q(
        "delete from public.educon_forum_notices where id=$1 returning id",
        [noticeId],
      )
    ).rows.length,
    1,
  );
});
test("horários são gerenciados pela coordenação e vistos por professor e aluno", async () => {
  await login("coord");
  await q("select public.educon_save_schedule($1)", [
    JSON.stringify({
      turma_id: c1,
      dia_semana: 1,
      inicio: "07:00",
      fim: "07:50",
      disciplina: "Matemática",
      sala: "Sala 12",
    }),
  ]);
  await rejected("select public.educon_save_schedule($1)", [
    JSON.stringify({
      turma_id: c1,
      dia_semana: 1,
      inicio: "07:00",
      fim: "07:50",
      disciplina: "Português",
      sala: "",
    }),
  ]);
  await rejected(
    "insert into public.educon_schedules(turma_id,dia_semana,inicio,fim,disciplina) values($1,1,'09:30','09:50','Matemática')",
    [c1],
    /intervalo válido/,
  );
  await rejected("select public.educon_save_schedule($1)", [
    JSON.stringify({
      turma_id: c1,
      dia_semana: 2,
      inicio: "13:00",
      fim: "13:50",
      disciplina: "Português",
      sala: "",
    }),
  ]);
  await login("prof");
  assert.equal(
    (await q("select * from public.educon_schedules")).rows.length,
    1,
  );
  await login("student");
  assert.equal(
    (await q("select * from public.educon_schedules")).rows.length,
    1,
  );
  await login("otherStudent");
  assert.equal(
    (await q("select * from public.educon_schedules")).rows.length,
    0,
  );
  await login("coord");
  const scheduleId = (await q("select id from public.educon_schedules")).rows[0]
    .id as string;
  await q("select public.educon_delete_schedule($1)", [scheduleId]);
  assert.equal(
    (await q("select * from public.educon_schedules")).rows.length,
    0,
  );
  await q("select public.educon_save_schedule($1)", [
    JSON.stringify({
      turma_id: c3,
      dia_semana: 1,
      inicio: "13:00",
      fim: "13:50",
      disciplina: "Ciências",
      sala: "",
    }),
  ]);
  assert.equal(
    (await q("select * from public.educon_schedules where turma_id=$1", [c3]))
      .rows.length,
    1,
  );
});
test("histórico impede exclusão e alteração de ano/segmento", async () => {
  await login("prof");
  await diary([note()]);
  await login("coord");
  await rejected("delete from public.educon_classes where id=$1", [c1]);
  await rejected("update public.educon_classes set ano=2027 where id=$1", [c1]);
  await db.exec("reset role");
  await rejected("delete from auth.users where id=$1", [ids.student]);
});
test("boletim histórico continua acessível ao aluno após transferência", async () => {
  await login("prof");
  await diary([note()]);
  await login("coord");
  await q("select public.educon_enroll($1,$2)", [ids.student, c2]);
  await login("student");
  assert.equal((await q("select * from public.educon_classes")).rows.length, 2);
  assert.equal((await q("select * from public.educon_grades")).rows.length, 1);
  assert.equal(
    (await q("update public.educon_grades set n1=10 returning id")).rows.length,
    0,
  );
});
test("encerramento do ano preserva a leitura e bloqueia alterações acadêmicas", async () => {
  const schoolYear = Number(
    new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      timeZone: "America/Fortaleza",
    }).format(new Date()),
  );
  const closedClass = "10000000-0000-4000-8000-000000000004";
  const futureClass = "10000000-0000-4000-8000-000000000005";
  await login("coord");
  await q(
    "insert into public.educon_classes(id,nome,segmento,turno,ano,professor_id) values($1,'5º Ano C','FUNDAMENTAL_1','Vespertino',$2,$3)",
    [closedClass, schoolYear, ids.other],
  );
  await q("select public.educon_enroll($1,$2)", [ids.student, closedClass]);
  await q("select public.educon_close_school_year($1)", [schoolYear]);
  assert.equal(
    (await q("select ano from public.educon_school_years")).rows[0].ano,
    schoolYear,
  );
  await rejected(
    "select public.educon_close_school_year($1)",
    [schoolYear],
    /já está encerrado/,
  );
  await q(
    "insert into public.educon_classes(id,nome,segmento,turno,ano,professor_id) values($1,'1º Ano A','FUNDAMENTAL_1','Matutino',$2,$3)",
    [futureClass, schoolYear + 1, ids.prof],
  );
  assert.equal(
    (
      await q("select id from public.educon_classes where id=$1", [futureClass])
    ).rows.length,
    1,
  );

  await login("other");
  await rejected(
    "select public.educon_save_diary($1,$2,$3,$4,$5)",
    [
      closedClass,
      "notas",
      null,
      1,
      JSON.stringify([note(ids.student)]),
    ],
    /está encerrado/,
  );
  await login("coord");
  await rejected(
    "insert into public.educon_schedules(turma_id,dia_semana,inicio,fim,disciplina) values($1,1,'07:00','07:50','Matemática')",
    [closedClass],
    /está encerrado/,
  );
  await rejected(
    "update public.educon_classes set nome=$1 where id=$2",
    ["5º Ano B", closedClass],
    /está encerrado/,
  );
  await rejected(
    "select public.educon_enroll($1,$2)",
    [ids.otherStudent, closedClass],
    /está encerrado/,
  );
});
test("alunos avançam para um ano aberto após fechamento sem alterar o histórico", async () => {
  const year = Number(
    (
      await q(
        "select extract(year from now() at time zone 'America/Fortaleza')::integer as ano",
      )
    ).rows[0].ano,
  );
  const futureClass = "10000000-0000-4000-8000-000000000004";
  const futureInfantClass = "10000000-0000-4000-8000-000000000005";
  const pastClass = "10000000-0000-4000-8000-000000000006";
  await login("coord");
  await q("update public.educon_classes set ano=$1", [year]);
  await login("prof");
  await diary([note()]);
  await q("select public.educon_save_diary($1,'frequencias',$2,1,$3)", [
    c1,
    `${year}-03-05`,
    JSON.stringify([
      { aluno_id: ids.student, status: "P", observacao: "Presente" },
    ]),
  ]);
  await diary(
    [
      {
        aluno_id: ids.infant,
        conceito: "Em Desenvolvimento",
        parecer: "Em desenvolvimento",
      },
    ],
    "conceitos",
    c3,
  );
  const tables = ["educon_grades", "educon_attendance", "educon_concepts"];
  const history = await Promise.all(
    tables.map((table) => q(`select * from public.${table} order by id`)),
  );
  await login("coord");
  for (const [id, name, segment, shift, classYear] of [
    [futureClass, "2º Ano A", "FUNDAMENTAL_1", "Matutino", year + 1],
    [futureInfantClass, "Infantil 2", "PREZINHO", "Vespertino", year + 1],
    [pastClass, "1º Ano A", "FUNDAMENTAL_1", "Matutino", year - 1],
  ]) {
    await q(
      "insert into public.educon_classes(id,nome,segmento,turno,ano,professor_id) values($1,$2,$3,$4,$5,$6)",
      [id, name, segment, shift, classYear, ids.prof],
    );
  }
  await q("select public.educon_close_school_year($1)", [year]);
  for (const target of [null, c2, pastClass]) {
    await rejected(
      "select public.educon_enroll($1,$2)",
      [ids.student, target],
      /está encerrado/,
    );
  }
  await q("select public.educon_enroll($1,$2)", [ids.student, futureClass]);
  await q("select public.educon_enroll($1,$2)", [
    ids.infant,
    futureInfantClass,
  ]);
  assert.equal(
    (
      await q("select turma_id from public.educon_students where id=$1", [
        ids.student,
      ])
    ).rows[0].turma_id,
    futureClass,
  );
  assert.equal(
    (
      await q("select turma_id from public.educon_students where id=$1", [
        ids.infant,
      ])
    ).rows[0].turma_id,
    futureInfantClass,
  );
  for (const [i, table] of tables.entries()) {
    assert.deepEqual(
      (await q(`select * from public.${table} order by id`)).rows,
      history[i].rows,
    );
  }
  await rejected(
    "select public.educon_enroll($1,$2)",
    [ids.student, c1],
    /está encerrado/,
  );
  await login("student");
  assert.equal(
    (await q("select id from public.educon_classes where id=$1", [c1])).rows
      .length,
    1,
  );
  assert.equal(
    Number(
      (await q("select n1 from public.educon_grades where turma_id=$1", [c1]))
        .rows[0].n1,
    ),
    8,
  );
  assert.equal(
    (
      await q("select status from public.educon_attendance where turma_id=$1", [
        c1,
      ])
    ).rows[0].status,
    "P",
  );
  await login("infant");
  assert.equal(
    (
      await q("select conceito from public.educon_concepts where turma_id=$1", [
        c3,
      ])
    ).rows[0].conceito,
    "Em Desenvolvimento",
  );
});
test("professor consulta anos encerrados sem ganhar permissão para modificá-los", async () => {
  const year = Number(
    (
      await q(
        "select extract(year from now() at time zone 'America/Fortaleza')::integer as ano",
      )
    ).rows[0].ano,
  );
  await login("coord");
  await q("update public.educon_classes set ano=$1", [year]);
  await q("select public.educon_close_school_year($1)", [year]);
  await login("prof");
  assert.deepEqual(
    (await q("select ano from public.educon_school_years")).rows,
    [{ ano: year }],
  );
  await rejected(
    "select public.educon_close_school_year($1)",
    [year],
    /Acesso restrito à coordenação/,
  );
  await rejected("update public.educon_school_years set fechado_em=now()", [], {
    code: "42501",
  });
  await rejected("delete from public.educon_school_years", [], {
    code: "42501",
  });
  await rejected(
    "insert into public.educon_school_years(ano,fechado_por) values($1,$2)",
    [year + 1, ids.prof],
    { code: "42501" },
  );
  await rejected(
    "select public.educon_save_diary($1,'notas',null,1,$2)",
    [c1, JSON.stringify([note()])],
    /está encerrado/,
  );

  await login("student");
  assert.deepEqual(
    (await q("select ano from public.educon_school_years")).rows,
    [],
  );
  await login("", "anon");
  await rejected("select ano from public.educon_school_years", [], {
    code: "42501",
  });
  await login("coord", "service_role");
  await q("update public.educon_profiles set ativo=false where id=$1", [
    ids.prof,
  ]);
  await login("prof");
  assert.deepEqual(
    (await q("select ano from public.educon_school_years")).rows,
    [],
  );
  await login("coord", "service_role");
  await q(
    "update public.educon_profiles set ativo=true, primeiro_acesso=true where id=$1",
    [ids.prof],
  );
  await login("prof");
  assert.deepEqual(
    (await q("select ano from public.educon_school_years")).rows,
    [],
  );
});
test("solicitações de recuperação são privadas e só a coordenação as conclui", async () => {
  await db.exec("reset role; set role service_role");
  const { rows } = await q(
    "insert into public.educon_password_recovery_requests(identifier) values('2026student') returning id",
  );
  const requestId = rows[0].id;

  await login("prof");
  assert.equal(
    (await q("select id from public.educon_password_recovery_requests")).rows
      .length,
    0,
  );
  await rejected(
    "select public.educon_resolve_password_recovery_request($1)",
    [requestId],
    /Acesso restrito à coordenação/,
  );

  await login("coord");
  assert.equal(
    (await q("select id from public.educon_password_recovery_requests")).rows
      .length,
    1,
  );
  await q("select public.educon_resolve_password_recovery_request($1)", [
    requestId,
  ]);
  assert.equal(
    (
      await q(
        "select status from public.educon_password_recovery_requests where id=$1",
        [requestId],
      )
    ).rows[0].status,
    "atendida",
  );
});
