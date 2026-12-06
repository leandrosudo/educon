import Image from "next/image";
import type { ForumNoticeModel } from "@/data/models";
import { FORUM_AUDIENCES } from "@/services/domain.ts";
import ForumNoticeDelete from "./ForumNoticeDelete";

export default function ForumTimeline({
  notices,
  canDelete = false,
}: {
  notices: (ForumNoticeModel & { imageUrl: string | null })[];
  canDelete?: boolean;
}) {
  return (
    <section className="forum-list" aria-label="Avisos publicados">
      {notices.map((item) => (
        <article className="card forum-post" key={item.id}>
          <header className="forum-post-header">
            <div>
              <strong>Coordenação</strong>
              <time dateTime={item.created_at}>
                {new Intl.DateTimeFormat("pt-BR", {
                  dateStyle: "long",
                  timeStyle: "short",
                  timeZone: "America/Fortaleza",
                }).format(new Date(item.created_at))}
              </time>
            </div>
            {canDelete ? (
              <div className="forum-post-actions">
                <span className="badge">
                  {FORUM_AUDIENCES[item.publico_alvo]}
                </span>
                <ForumNoticeDelete notice={item} />
              </div>
            ) : (
              <span className="badge">
                {FORUM_AUDIENCES[item.publico_alvo]}
              </span>
            )}
          </header>
          <p className="forum-post-content">{item.content}</p>
          {item.imageUrl && (
            <Image
              className="forum-post-image"
              src={item.imageUrl}
              alt="Imagem anexada ao aviso"
              width={1200}
              height={800}
              unoptimized
            />
          )}
        </article>
      ))}
    </section>
  );
}
