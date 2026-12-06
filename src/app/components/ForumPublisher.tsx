"use client";
import Image from "next/image";
import { useState } from "react";
import type { SubmitEvent } from "react";
import type { ForumNoticeModel } from "@/data/models";
import {
  deleteForumNoticeAction,
  publishForumNoticeAction,
} from "@/app/actions/forum";
import { FORUM_AUDIENCES } from "@/services/domain.ts";
import { Empty, Modal, Notice, useTask } from "./Ui";

export default function ForumPublisher({
  notices,
}: {
  notices: (ForumNoticeModel & { imageUrl: string | null })[];
}) {
  const { run, pending, notice, setNotice } = useTask();
  const [selected, setSelected] = useState<ForumNoticeModel | null>(null);

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const result = await run(
      () => publishForumNoticeAction(new FormData(form)),
      "Aviso publicado.",
    );
    if (result) form.reset();
  }

  async function confirmDelete() {
    if (!selected) return;
    const result = await run(
      () => deleteForumNoticeAction(selected.id),
      "Aviso excluído.",
    );
    if (result) setSelected(null);
  }

  return (
    <>
      <section className="card">
        {!selected && <Notice value={notice} />}
        <div className="section-heading">
          <div>
            <h2>Publicar aviso</h2>
            <p className="muted small">
              Compartilhe uma informação com alunos, professores ou ambos.
            </p>
          </div>
        </div>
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
      <section className="card">
        <div className="section-heading">
          <div>
            <h2>Avisos publicados</h2>
            <p className="muted small">
              Gerencie as publicações da linha do tempo.
            </p>
          </div>
        </div>
        {notices.length ? (
          <div className="forum-list">
            {notices.map((item) => (
              <article className="forum-post card" key={item.id}>
                <header className="forum-post-header">
                  <div>
                    <strong>
                      {FORUM_AUDIENCES[item.publico_alvo]}
                      {item.image_path ? " · Com imagem" : ""}
                    </strong>
                    <time dateTime={item.created_at}>
                      {new Intl.DateTimeFormat("pt-BR", {
                        dateStyle: "long",
                        timeStyle: "short",
                        timeZone: "America/Fortaleza",
                      }).format(new Date(item.created_at))}
                    </time>
                  </div>
                  <button
                    className="danger ghost"
                    disabled={pending}
                    onClick={() => {
                      setNotice(null);
                      setSelected(item);
                    }}
                  >
                    Excluir
                  </button>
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
          </div>
        ) : (
          <Empty>Nenhum aviso publicado.</Empty>
        )}
      </section>
      {selected && (
        <Modal
          title="Excluir aviso"
          close={() => {
            if (!pending) setSelected(null);
          }}
          busy={pending}
        >
          <Notice value={notice} />
          <p>Deseja excluir este aviso?</p>
          <p className="muted">
            {selected.image_path
              ? "A imagem anexada também será removida do armazenamento."
              : "Esta ação remove o aviso da linha do tempo."}
          </p>
          <div className="modal-footer">
            <button
              className="secondary"
              onClick={() => setSelected(null)}
              disabled={pending}
            >
              Cancelar
            </button>
            <button
              className="danger-button"
              onClick={confirmDelete}
              disabled={pending}
            >
              {pending ? "Excluindo…" : "Confirmar exclusão"}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
