import test from "node:test";
import assert from "node:assert/strict";
import { createDiaryDraft, diaryRows } from "../src/services/diary.ts";
import { diaryInput } from "../src/services/domain.ts";
import type { ClassStudent, DiaryRecord } from "../src/data/models.ts";

const turma = "11111111-1111-4111-8111-111111111111";
const aluno = "22222222-2222-4222-8222-222222222222";
const students: ClassStudent[] = [
  { id: aluno, nome: "Aluno Teste", matricula: "20260001", turma_id: turma },
];
const base = {
  id: "33333333-3333-4333-8333-333333333333",
  aluno_id: aluno,
  turma_id: turma,
  updated_at: "2026-01-01",
};

test("diário TS preserva zero e distingue campos de nota vazios no carregamento e salvamento", () => {
  const records: DiaryRecord[] = [
    { ...base, bimestre: 1, disciplina: "Matemática", n1: 0, n2: null },
  ];
  const draft = createDiaryDraft(students, records);
  assert.deepEqual(draft[aluno].grades["Matemática"], { n1: 0, n2: "" });
  draft[aluno].grades["Matemática"].n2 = "8,5";
  const result = diaryInput({
    turma,
    kind: "notas",
    bimestre: 1,
    rows: diaryRows(students, draft, "notas"),
  });
  const math = result.rows.find((row) => row.disciplina === "Matemática");
  assert.equal(math?.n1, 0);
  assert.equal(math?.n2, 8.5);
  assert.equal(result.rows.length, 5);
});

test("diário TS mantém falta e observação e inclui somente alunos da turma selecionada", () => {
  const records: DiaryRecord[] = [
    { ...base, data: "2026-03-05", status: "F", observacao: "Justificada" },
  ];
  const draft = createDiaryDraft(students, records);
  assert.deepEqual(diaryRows(students, draft, "frequencias"), [
    { aluno_id: aluno, status: "F", observacao: "Justificada" },
  ]);
  assert.deepEqual(diaryRows([], draft, "frequencias"), []);
});

test("diário TS carrega e limpa conceito e parecer sem misturar os campos de notas", () => {
  const records: DiaryRecord[] = [
    {
      ...base,
      bimestre: 1,
      conceito: "Em Desenvolvimento",
      parecer: "Progresso observado.",
    },
  ];
  const draft = createDiaryDraft(students, records);
  assert.equal(draft[aluno].parecer, "Progresso observado.");
  draft[aluno].conceito = "";
  draft[aluno].parecer = "";
  const result = diaryInput({
    turma,
    kind: "conceitos",
    bimestre: 1,
    rows: diaryRows(students, draft, "conceitos"),
  });
  assert.deepEqual(result.rows, [
    { aluno_id: aluno, conceito: "", parecer: "" },
  ]);
});
