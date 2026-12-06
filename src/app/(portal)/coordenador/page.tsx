import { singleParam, type SearchParams } from "@/data/models";
import { requireProfile, allRows } from "@/services/auth";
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
  const [students, teachers, classes, profiles] = await Promise.all([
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
  ]);
  const data = {
    students,
    classes,
    teachers: teachers.map((t) => ({
      ...t,
      ativo: profiles.find((p) => p.id === t.id)?.ativo ?? false,
    })),
  };
  return (
    <Coordinator
      key={query.tab || "inicio"}
      data={data}
      initialTab={query.tab}
    />
  );
}
