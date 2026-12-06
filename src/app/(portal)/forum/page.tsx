import { Empty } from "@/app/components/Ui";
import ForumTimeline from "@/app/components/ForumTimeline";
import { requireProfile, allRows } from "@/services/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Fórum de avisos" };

export default async function ForumPage() {
  const { client } = await requireProfile([
    "coordenacao",
    "professor",
    "aluno",
  ]);
  const notices = await allRows(() =>
    client
      .from("educon_forum_notices")
      .select("*")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false }),
  );

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">COMUNICAÇÃO ESCOLAR</p>
          <h1>Fórum de avisos</h1>
          <p className="muted">
            Acompanhe as informações publicadas pela coordenação.
          </p>
        </div>
      </div>
      {notices.length ? (
        <ForumTimeline notices={notices} />
      ) : (
        <section className="card">
          <Empty>Nenhum aviso publicado para você ainda.</Empty>
        </section>
      )}
    </>
  );
}
