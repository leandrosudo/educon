import test from "node:test";
import assert from "node:assert/strict";
import {
  validCpf,
  teacherUsername,
  accountInput,
  classInput,
  teacherHasClassInShift,
  canEnrollInSchoolYear,
  diaryInput,
  grade,
  mean,
  average,
  frequency,
  date,
  password,
  today,
  isRole,
  isSegment,
  objectInput,
  forumNoticeInput,
  forumImageInput,
  forumImageSignatureValid,
  FORUM_IMAGE_MAX_BYTES,
  scheduleInput,
} from "../src/services/domain.ts";
const id = "11111111-1111-4111-8111-111111111111";
test("entradas externas continuam validadas em runtime após a conversão TypeScript", () => {
  for (const value of [null, undefined, [], "dados", 42]) {
    assert.throws(() => objectInput(value));
    assert.throws(() => accountInput("aluno", value));
    assert.throws(() => classInput(value));
    assert.throws(() => diaryInput(value));
  }
  assert.equal(isRole("professor"), true);
  assert.equal(isRole("toString"), false);
  assert.equal(isSegment("PREZINHO"), true);
  assert.equal(isSegment("constructor"), false);
});
test("CPF: dígitos verificadores e sequências repetidas", () => {
  assert.equal(validCpf("529.982.247-25"), true);
  for (const s of ["11111111111", "12345678900", "52998224724", ""])
    assert.equal(validCpf(s), false);
});
test("login de professor normaliza acentos e exige sobrenome", () => {
  assert.equal(teacherUsername("Prof. João da Conceição"), "joao.conceicao");
  assert.throws(() => teacherUsername("João"));
});
test("cadastro valida nascimento, CPF, telefone, e-mail e segmento", () => {
  const base = {
    nome: "Aluno Teste",
    email: "RESPONSAVEL@example.com",
    telefone: "(83) 99999-2222",
    segmento: "FUNDAMENTAL_1",
    nascimento: "2018-02-01",
    responsavel: "Responsável Teste",
  };
  assert.equal(accountInput("aluno", base).email, "responsavel@example.com");
  for (const patch of [
    { nascimento: "2018-02-31" },
    { nascimento: "2999-01-01" },
    { segmento: "INVENTADO" },
    { telefone: "1234" },
    { email: "abc" },
  ])
    assert.throws(() => accountInput("aluno", { ...base, ...patch }));
  assert.throws(() => accountInput("coordenacao", base));
  assert.throws(() => accountInput("professor", { ...base, cpf: null }));
  assert.throws(() => accountInput("professor", { ...base, cpf: "" }));
});
test("turmas: nome compatível, UUIDs, turno e ano", () => {
  const data = {
    nome: "1º Ano A",
    segmento: "FUNDAMENTAL_1",
    turno: "Matutino",
    ano: 2026,
    professor_id: id,
    alunos: [id, id],
  };
  assert.equal(classInput(data).alunos.length, 1);
  assert.throws(() => classInput({ ...data, segmento: "PREZINHO" }));
  assert.throws(() => classInput({ ...data, ano: "NaN" }));
});
test("disponibilidade do regente considera turno, ano e a própria turma em edição", () => {
  const classes = [
    {
      id: "turma-atual",
      professor_id: id,
      turno: "Matutino" as const,
      ano: 2026,
    },
  ];
  assert.equal(teacherHasClassInShift(classes, id, "Matutino", 2026), true);
  assert.equal(teacherHasClassInShift(classes, id, "Vespertino", 2026), false);
  assert.equal(teacherHasClassInShift(classes, id, "Matutino", 2027), false);
  assert.equal(
    teacherHasClassInShift(classes, "outro-professor", "Matutino", 2026),
    false,
  );
  assert.equal(
    teacherHasClassInShift(classes, id, "Matutino", 2026, "turma-atual"),
    false,
  );
  assert.equal(
    teacherHasClassInShift(classes, id, "Matutino", 2026, "outra-turma"),
    true,
  );
});
test("enturmação permite progressão após fechamento e recusa destino fechado ou retrocesso", () => {
  assert.equal(canEnrollInSchoolYear(2026, 2027, [2026]), true);
  assert.equal(canEnrollInSchoolYear(2026, 2026, [2026]), false);
  assert.equal(canEnrollInSchoolYear(2026, 2025, [2026]), false);
  assert.equal(canEnrollInSchoolYear(2026, 2027, [2026, 2027]), false);
  assert.equal(canEnrollInSchoolYear(2026, undefined, [2026]), false);
  assert.equal(canEnrollInSchoolYear(undefined, 2027, [2026]), true);
  assert.equal(canEnrollInSchoolYear(undefined, 2026, [2026]), false);
  assert.equal(canEnrollInSchoolYear(2026, 2026, []), true);
});
test("notas vazias não são zero; médias exigem N1 e N2 e arredondam", () => {
  assert.equal(grade(""), null);
  assert.equal(grade("7,5"), 7.5);
  assert.equal(mean(null, 10), null);
  assert.equal(mean(0, 10), 5);
  assert.equal(mean(7.3, 7.6), 7.5);
  assert.equal(average([null, 8, 6]), 7);
  assert.equal(average([null]), null);
  for (const n of [NaN, Infinity, -1, 11, "texto", true])
    assert.throws(() => grade(n));
});
test("lotes validam duplicação, conceitos, disciplinas, bimestre e limites", () => {
  const base = {
    turma: id,
    kind: "notas",
    bimestre: 1,
    rows: [{ aluno_id: id, disciplina: "Matemática", n1: "8,5", n2: "" }],
  };
  assert.equal(diaryInput(base).rows[0].n1, 8.5);
  assert.throws(() =>
    diaryInput({ ...base, rows: [...base.rows, ...base.rows] }),
  );
  assert.throws(() => diaryInput({ ...base, bimestre: 5 }));
  assert.throws(() =>
    diaryInput({ ...base, rows: [{ ...base.rows[0], n1: 15 }] }),
  );
  assert.throws(() =>
    diaryInput({
      ...base,
      kind: "conceitos",
      rows: [{ aluno_id: id, conceito: "xyz" }],
    }),
  );
  assert.throws(() =>
    diaryInput({
      ...base,
      kind: "frequencias",
      data: today(),
      rows: [{ aluno_id: id, status: "X" }],
    }),
  );
});
test("horários escolares aceitam somente períodos do turno da turma", () => {
  assert.deepEqual(
    scheduleInput(
      {
        id: null,
        turma_id: id,
        dia_semana: "2",
        periodo: "07:00-07:50",
        disciplina: "  Matemática  ",
        sala: " Sala 12 ",
      },
      "Matutino",
    ),
    {
      id: null,
      turma_id: id,
      dia_semana: 2,
      inicio: "07:00",
      fim: "07:50",
      disciplina: "Matemática",
      sala: "Sala 12",
    },
  );
  assert.deepEqual(
    scheduleInput(
      {
        turma_id: id,
        dia_semana: 1,
        periodo: "13:00-13:50",
        disciplina: "Ciências",
        sala: "",
      },
      "Vespertino",
    ),
    {
      id: null,
      turma_id: id,
      dia_semana: 1,
      inicio: "13:00",
      fim: "13:50",
      disciplina: "Ciências",
      sala: "",
    },
  );
  for (const patch of [
    { dia_semana: 0 },
    { periodo: "09:30-09:50" },
    { periodo: "13:00-13:50" },
    { disciplina: "" },
    { disciplina: "Inglês" },
  ])
    assert.throws(() =>
      scheduleInput(
        {
          turma_id: id,
          dia_semana: 1,
          periodo: "07:00-07:50",
          disciplina: "Matemática",
          sala: "",
          ...patch,
        },
        "Matutino",
      ),
    );
});
test("frequência: zero aulas é ausência de dados, não 0%", () => {
  assert.equal(frequency([]).percentual, null);
  assert.deepEqual(
    frequency([{ status: "P" }, { status: "F" }, { status: "P" }]),
    { total: 3, presentes: 2, faltas: 1, percentual: 67 },
  );
});
test("datas e senha são validadas sem coerção permissiva", () => {
  assert.throws(() => date("2026-02-29"));
  assert.equal(date("2024-02-29"), "2024-02-29");
  assert.throws(() => password("123456"));
  assert.equal(password("novaSenha123"), "novaSenha123");
});
test("avisos exigem conteúdo e público-alvo válido", () => {
  assert.deepEqual(
    forumNoticeInput({
      content: "  Reunião às 14h  ",
      publico_alvo: "professores",
    }),
    { content: "Reunião às 14h", publico_alvo: "professores" },
  );
  for (const input of [
    { content: "", publico_alvo: "alunos" },
    { content: "Aviso", publico_alvo: "todos" },
    { content: "a".repeat(4001), publico_alvo: "ambos" },
    null,
  ])
    assert.throws(() => forumNoticeInput(input));
});
test("imagens do fórum aceitam somente formatos seguros e tamanho limitado", () => {
  assert.equal(forumImageInput(null), null);
  assert.equal(
    forumImageInput(new File(["image"], "aviso.webp", { type: "image/webp" }))
      ?.extension,
    "webp",
  );
  assert.throws(() =>
    forumImageInput(
      new File(["image"], "aviso.svg", { type: "image/svg+xml" }),
    ),
  );
  assert.throws(() =>
    forumImageInput(
      new File([new Uint8Array(FORUM_IMAGE_MAX_BYTES + 1)], "aviso.png", {
        type: "image/png",
      }),
    ),
  );
  assert.equal(
    forumImageSignatureValid(
      "image/png",
      new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    ),
    true,
  );
  assert.equal(
    forumImageSignatureValid("image/png", new Uint8Array([1, 2, 3])),
    false,
  );
});
