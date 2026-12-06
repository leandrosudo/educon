import type { ClassStudent, DiaryRecord } from "../data/models.ts";
import { SUBJECTS } from "../data/data.ts";

type GradeDraft = { n1: string | number; n2: string | number };
export type StudentDraft = {
  status: "P" | "F";
  observacao: string;
  conceito: string;
  parecer: string;
  grades: Record<string, GradeDraft>;
};
export type DiaryDraft = Record<string, StudentDraft>;
export type DiaryKind = "frequencias" | "notas" | "conceitos";
type DiaryRow =
  | ({ aluno_id: string; disciplina: string } & GradeDraft)
  | { aluno_id: string; status: "P" | "F"; observacao: string }
  | { aluno_id: string; conceito: string; parecer: string };

export function createDiaryDraft(
  students: ClassStudent[],
  records: DiaryRecord[],
): DiaryDraft {
  return Object.fromEntries(
    students.map((student) => {
      const attendance = records.find(
        (r) => "status" in r && r.aluno_id === student.id,
      );
      const concept = records.find(
        (r) => "conceito" in r && r.aluno_id === student.id,
      );
      return [
        student.id,
        {
          status:
            attendance && "status" in attendance ? attendance.status : "P",
          observacao:
            attendance && "observacao" in attendance
              ? attendance.observacao
              : "",
          conceito: concept && "conceito" in concept ? concept.conceito : "",
          parecer: concept && "parecer" in concept ? concept.parecer : "",
          grades: Object.fromEntries(
            SUBJECTS.map((subject) => {
              const record = records.find(
                (r) =>
                  "disciplina" in r &&
                  r.aluno_id === student.id &&
                  r.disciplina === subject,
              );
              return [
                subject,
                {
                  n1: record && "n1" in record ? (record.n1 ?? "") : "",
                  n2: record && "n2" in record ? (record.n2 ?? "") : "",
                },
              ];
            }),
          ),
        },
      ];
    }),
  );
}

export function diaryRows(
  students: ClassStudent[],
  draft: DiaryDraft,
  kind: DiaryKind,
) {
  return students.flatMap<DiaryRow>((student) => {
    const entry = draft[student.id];
    if (kind === "notas")
      return SUBJECTS.map((disciplina) => ({
        aluno_id: student.id,
        disciplina,
        ...entry.grades[disciplina],
      }));
    if (kind === "frequencias")
      return [
        {
          aluno_id: student.id,
          status: entry.status,
          observacao: entry.observacao,
        },
      ];
    return [
      {
        aluno_id: student.id,
        conceito: entry.conceito,
        parecer: entry.parecer,
      },
    ];
  });
}
