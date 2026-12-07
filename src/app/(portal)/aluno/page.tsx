import { singleParam, type SearchParams } from "@/data/models";
import {
  requireProfile,
  databaseError,
  allRows,
  allRowsOptional,
} from "@/services/auth";
import Student from "@/app/components/Student";

export const dynamic = "force-dynamic";
export const metadata = { title: "Meu painel" };
export default async function StudentPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { client, profile } = await requireProfile(["aluno"]);
  const params = await searchParams;
  const query = Object.fromEntries(
    Object.entries(params).map(([key, value]) => [key, singleParam(value)]),
  );
  const { data: student, error } = await client
    .from("educon_students")
    .select("*")
    .eq("id", profile.id)
    .single();
  databaseError(error);
  if (!student) throw new Error("Cadastro do aluno não encontrado.");
  const classes = await allRows(() =>
    client
      .from("educon_classes")
      .select("*")
      .order("ano", { ascending: false })
      .order("nome")
      .order("id"),
  );
  const selected =
    classes.find((c) => c.id === query.turma) ||
    classes.find((c) => c.id === student.turma_id) ||
    classes[0];
  const [grades, concepts, attendance, scheduleResult] = selected
    ? await Promise.all([
        allRows(() =>
          client
            .from("educon_grades")
            .select("*")
            .eq("aluno_id", profile.id)
            .eq("turma_id", selected.id)
            .order("bimestre")
            .order("id"),
        ),
        allRows(() =>
          client
            .from("educon_concepts")
            .select("*")
            .eq("aluno_id", profile.id)
            .eq("turma_id", selected.id)
            .order("bimestre")
            .order("id"),
        ),
        allRows(() =>
          client
            .from("educon_attendance")
            .select("*")
            .eq("aluno_id", profile.id)
            .eq("turma_id", selected.id)
            .order("data", { ascending: false })
            .order("id"),
        ),
        allRowsOptional(() =>
          client
            .from("educon_schedules")
            .select("*")
            .eq("turma_id", selected.id)
            .order("dia_semana")
            .order("inicio")
            .order("id"),
        ),
      ])
    : [[], [], [], { rows: [], available: true }];
  return (
    <Student
      student={student}
      classes={classes}
      selected={selected}
      grades={grades}
      concepts={concepts}
      attendance={attendance}
      schedules={scheduleResult.rows}
      schedulesAvailable={scheduleResult.available}
      initialTab={query.aba}
    />
  );
}
