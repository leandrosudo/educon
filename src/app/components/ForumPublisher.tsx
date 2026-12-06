"use client";
import type { SubmitEvent } from "react";
import { publishForumNoticeAction } from "@/app/actions/forum";
import { FORUM_AUDIENCES } from "@/services/domain.ts";
import { Notice, useTask } from "./Ui";

export default function ForumPublisher() {
  const { run, pending, notice } = useTask();

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const result = await run(
      () => publishForumNoticeAction(new FormData(form)),
      "Aviso publicado.",
    );
    if (result) form.reset();
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">COMUNICAÇÃO ESCOLAR</p>
          <h1>Publicar aviso</h1>
          <p className="muted">
            Compartilhe uma informação com alunos, professores ou ambos.
          </p>
        </div>
      </div>
      <section className="card">
        <Notice value={notice} />
        <form className="stack" onSubmit={submit}>
          <label>
            Texto do aviso
            <textarea
              name="content"
              rows={6}
              maxLength={4000}
              required
              placeholder="Escreva o aviso que deseja publicar..."
            />
          </label>
          <label>
            Público-alvo
            <select name="publico_alvo" defaultValue="ambos" required>
              {Object.entries(FORUM_AUDIENCES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Imagem (opcional, até 5 MB)
            <input
              type="file"
              name="imagem"
              accept="image/jpeg,image/png,image/webp"
              disabled={pending}
            />
            <small className="muted">Formatos aceitos: JPG, PNG e WEBP.</small>
          </label>
          <div className="modal-footer">
            <button type="submit" disabled={pending}>
              {pending ? "Publicando…" : "Publicar aviso"}
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
