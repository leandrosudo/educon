import ForumPublisher from "@/app/components/ForumPublisher";
import { requireProfile } from "@/services/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Publicar aviso" };

export default async function ForumAdminPage() {
  await requireProfile(["coordenacao"]);
  return <ForumPublisher />;
}
