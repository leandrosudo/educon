export const dynamic = "force-dynamic";
import { requireProfile, allRows } from "@/lib/auth";
import { today, TERMS } from "@/lib/domain.mjs";
import Shell from "@/components/shell";
import Teacher from "@/components/teacher";
export const metadata = { title: "Diário do professor" };
export default async function TeacherPage({ searchParams }) {
  const { client, profile } = await requireProfile(["professor"]);
  const query = await searchParams;
  const classes = await allRows(() =>
    client
      .from("educon_classes")
      .select("*")
      .eq("professor_id", profile.id)
      .order("ano", { ascending: false })
      .order("nome")
      .order("id"),
  );
  const selected = classes.find((c) => c.id === query.turma) || classes[0];
  const day =
    /^\d{4}-\d{2}-\d{2}$/.test(query.data || "") &&
    Number.isFinite(Date.parse(query.data))
      ? query.data
      : today();
  const term = TERMS.includes(Number(query.bimestre))
    ? Number(query.bimestre)
    : 1;
  const tab = query.tab === "notas" ? "notas" : "diario";
  let students = [],
    records = [];
  if (selected) {
    students = await allRows(() =>
      client
        .from("educon_students")
        .select("id,nome,matricula,turma_id")
        .eq("turma_id", selected.id)
        .order("nome")
        .order("id"),
    );
    const table =
      tab === "diario"
        ? "educon_attendance"
        : selected.segmento === "PREZINHO"
          ? "educon_concepts"
          : "educon_grades";
    records = await allRows(() =>
      client
        .from(table)
        .select("*")
        .eq("turma_id", selected.id)
        .eq(
          tab === "diario" ? "data" : "bimestre",
          tab === "diario" ? day : term,
        )
        .order("id"),
    );
  }
  return (
    <Shell profile={profile}>
      <Teacher
        key={`${selected?.id}:${day}:${term}:${tab}`}
        classes={classes}
        selected={selected}
        day={day}
        term={term}
        tab={tab}
        students={students}
        records={records}
      />
    </Shell>
  );
}
