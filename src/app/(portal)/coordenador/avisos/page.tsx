import ForumPublisher from "@/app/components/ForumPublisher";
import { requireProfile, allRows } from "@/services/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Publicar aviso" };

export default async function ForumAdminPage() {
  const { client } = await requireProfile(["coordenacao"]);
  const notices = await allRows(() =>
    client
      .from("educon_forum_notices")
      .select("*")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false }),
  );
  return <ForumPublisher notices={notices} />;
}
