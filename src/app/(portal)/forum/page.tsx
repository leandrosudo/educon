import { Empty } from "@/app/components/Ui";
import ForumPublisher from "@/app/components/ForumPublisher";
import ForumTimeline from "@/app/components/ForumTimeline";
import { requireProfile, allRows } from "@/services/auth";
import { FORUM_IMAGE_BUCKET } from "@/services/domain.ts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Fórum de avisos" };

export default async function ForumPage() {
  const { client, profile } = await requireProfile([
    "coordenacao",
    "professor",
    "aluno",
  ]);
  const records = await allRows(() =>
    client
      .from("educon_forum_notices")
      .select("*")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false }),
  );
  const notices = await Promise.all(
    records.map(async (notice) => {
      if (!notice.image_path) return { ...notice, imageUrl: null };
      const { data, error } = await client.storage
        .from(FORUM_IMAGE_BUCKET)
        .createSignedUrl(notice.image_path, 3600);
      if (error || !data?.signedUrl)
        throw new Error("Não foi possível carregar a imagem de um aviso.");
      return { ...notice, imageUrl: data.signedUrl };
    }),
  );

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">COMUNICAÇÃO ESCOLAR</p>
          <h1>Fórum de avisos</h1>
          <p className="muted">
            {profile.perfil === "coordenacao"
              ? "Publique avisos e acompanhe as publicações da comunidade."
              : "Acompanhe as informações publicadas pela coordenação."}
          </p>
        </div>
      </div>
      {profile.perfil === "coordenacao" && <ForumPublisher />}
      {notices.length ? (
        <ForumTimeline
          notices={notices}
          canDelete={profile.perfil === "coordenacao"}
        />
      ) : (
        <section className="card">
          <Empty>
            {profile.perfil === "coordenacao"
              ? "Nenhum aviso publicado."
              : "Nenhum aviso publicado para você ainda."}
          </Empty>
        </section>
      )}
    </>
  );
}
