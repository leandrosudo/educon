import type { ForumNoticeModel } from "@/data/models";
import { FORUM_AUDIENCES } from "@/services/domain.ts";

export default function ForumTimeline({
  notices,
}: {
  notices: ForumNoticeModel[];
}) {
  return (
    <section className="forum-list" aria-label="Avisos publicados">
      {notices.map((notice) => (
        <article className="card forum-post" key={notice.id}>
          <header className="forum-post-header">
            <div>
              <strong>Coordenação</strong>
              <time dateTime={notice.created_at}>
                {new Intl.DateTimeFormat("pt-BR", {
                  dateStyle: "long",
                  timeStyle: "short",
                  timeZone: "America/Fortaleza",
                }).format(new Date(notice.created_at))}
              </time>
            </div>
            <span className="badge">
              {FORUM_AUDIENCES[notice.publico_alvo]}
            </span>
          </header>
          <p className="forum-post-content">{notice.content}</p>
        </article>
      ))}
    </section>
  );
}
