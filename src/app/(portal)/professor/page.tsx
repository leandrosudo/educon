import type { ClassStudent, DiaryRecord, ScheduleModel } from "@/data/models";
import { singleParam, type SearchParams } from "@/data/models";
import { requireProfile, allRows, allRowsOptional } from "@/services/auth";
import { today, TERMS } from "@/services/domain.ts";
import Teacher from "@/app/components/Teacher";

export const dynamic = "force-dynamic";
export const metadata = { title: "Diário do professor" };
export default async function TeacherPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { client, profile } = await requireProfile(["professor"]);
  const params = await searchParams;
  const query = Object.fromEntries(
    Object.entries(params).map(([key, value]) => [key, singleParam(value)]),
  );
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
    Number.isFinite(Date.parse(query.data || ""))
      ? query.data!
      : today();
  const term = TERMS.includes(Number(query.bimestre))
    ? Number(query.bimestre)
    : 1;
  const tab =
    query.tab === "notas"
      ? "notas"
      : query.tab === "horarios"
        ? "horarios"
        : "diario";
  const schoolYearResult = await allRowsOptional(() =>
    client
      .from("educon_school_years")
      .select("ano,fechado_em,fechado_por")
      .order("ano", { ascending: false }),
  );
  let students: ClassStudent[] = [];
  let records: DiaryRecord[] = [];
  let schedules: ScheduleModel[] = [];
  let schedulesAvailable = true;
  if (selected) {
    if (tab === "horarios") {
      const scheduleResult = await allRowsOptional(() =>
        client
          .from("educon_schedules")
          .select("*")
          .eq("turma_id", selected.id)
          .order("dia_semana")
          .order("inicio")
          .order("id"),
      );
      schedules = scheduleResult.rows;
      schedulesAvailable = scheduleResult.available;
    }
    students = await allRows(() =>
      client
        .from("educon_students")
        .select("id,nome,matricula,turma_id")
        .eq("turma_id", selected.id)
        .order("nome")
        .order("id"),
    );
    if (tab === "diario") {
      records = await allRows(() =>
        client
          .from("educon_attendance")
          .select("*")
          .eq("turma_id", selected.id)
          .eq("data", day)
          .order("id"),
      );
    } else if (tab === "notas" && selected.segmento === "PREZINHO") {
      records = await allRows(() =>
        client
          .from("educon_concepts")
          .select("*")
          .eq("turma_id", selected.id)
          .eq("bimestre", term)
          .order("id"),
      );
    } else if (tab === "notas") {
      records = await allRows(() =>
        client
          .from("educon_grades")
          .select("*")
          .eq("turma_id", selected.id)
          .eq("bimestre", term)
          .order("id"),
      );
    }
  }
  return (
    <Teacher
      key={`${selected?.id}:${day}:${term}:${tab}`}
      classes={classes}
      selected={selected}
      day={day}
      term={term}
      tab={tab}
      students={students}
      records={records}
      schedules={schedules}
      schedulesAvailable={schedulesAvailable}
      closedSchoolYears={
        schoolYearResult.available
          ? schoolYearResult.rows.map((row) => row.ano)
          : []
      }
    />
  );
}
