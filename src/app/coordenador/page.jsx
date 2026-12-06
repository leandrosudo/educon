export const dynamic = "force-dynamic";
import { requireProfile, allRows } from "@/lib/auth";
import Shell from "@/components/shell";
import Coordinator from "@/components/coordinator";
export const metadata = { title: "Coordenação" };
export default async function CoordinatorPage({ searchParams }) {
  const { client, profile } = await requireProfile(["coordenacao"]);
  const query = await searchParams;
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
    <Shell profile={profile}>
      <Coordinator
        key={query.tab || "inicio"}
        data={data}
        initialTab={query.tab}
      />
    </Shell>
  );
}
