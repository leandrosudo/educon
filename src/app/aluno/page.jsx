export const dynamic = "force-dynamic";
import { requireProfile, databaseError, allRows } from "@/lib/auth";
import Shell from "@/components/shell";
import Student from "@/components/student";
export const metadata = { title: "Meu boletim" };
export default async function StudentPage({ searchParams }) {
  const { client, profile } = await requireProfile(["aluno"]);
  const query = await searchParams;
  const { data: student, error } = await client
    .from("educon_students")
    .select("*")
    .eq("id", profile.id)
    .single();
  databaseError(error);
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
  const [grades, concepts, attendance] = selected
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
      ])
    : [[], [], []];
  return (
    <Shell profile={profile}>
      <Student
        student={student}
        classes={classes}
        selected={selected}
        grades={grades}
        concepts={concepts}
        attendance={attendance}
      />
    </Shell>
  );
}
