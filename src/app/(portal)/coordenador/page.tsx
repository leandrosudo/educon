import { singleParam, type SearchParams } from "@/data/models";
import { requireProfile, allRows, allRowsOptional } from "@/services/auth";
import Coordinator from "@/app/components/Coordinator";

export const dynamic = "force-dynamic";
export const metadata = { title: "Coordenação" };
export default async function CoordinatorPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { client } = await requireProfile(["coordenacao"]);
  const params = await searchParams;
  const query = Object.fromEntries(
    Object.entries(params).map(([key, value]) => [key, singleParam(value)]),
  );
  const schoolYear = Number(
    new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      timeZone: "America/Fortaleza",
    }).format(new Date()),
  );
  const [
    students,
    teachers,
    classes,
    profiles,
    scheduleResult,
    schoolYearResult,
    recoveryResult,
  ] =
    await Promise.all([
      allRows(() =>
        client.from("educon_students").select("*").order("nome").order("id"),
      ),
      allRows(() =>
        client.from("educon_teachers").select("*").order("nome").order("id"),
      ),
      allRows(() =>
        client
          .from("educon_classes")
          .select("*")
          .order("ano", { ascending: false })
          .order("nome")
          .order("id"),
      ),
      allRows(() =>
        client.from("educon_profiles").select("id,ativo,perfil").order("id"),
      ),
      allRowsOptional(() =>
        client
          .from("educon_schedules")
          .select("*")
          .order("dia_semana")
          .order("inicio")
          .order("id"),
      ),
      allRowsOptional(() =>
        client
          .from("educon_school_years")
          .select("ano,fechado_em,fechado_por")
          .order("ano", { ascending: false }),
      ),
      allRowsOptional(() =>
        client
          .from("educon_password_recovery_requests")
          .select("*")
          .eq("status", "pendente")
          .order("requested_at", { ascending: false })
          .order("id"),
      ),
    ]);
  const data = {
    students,
    classes,
    schedules: scheduleResult.rows,
    schedulesAvailable: scheduleResult.available,
    teachers: teachers.map((t) => ({
      ...t,
      ativo: profiles.find((p) => p.id === t.id)?.ativo ?? false,
    })),
    schoolYear,
    closedSchoolYears: schoolYearResult.rows.map((row) => row.ano),
    schoolYearClosed: schoolYearResult.rows.some((row) => row.ano === schoolYear),
    schoolYearAvailable: schoolYearResult.available,
    recoveryRequests: recoveryResult.rows,
    recoveryRequestsAvailable: recoveryResult.available,
  };
  return (
    <Coordinator
      key={query.tab || "inicio"}
      data={data}
      initialTab={query.tab}
    />
  );
}
