"use client";
import { useState } from "react";
import type { ForumNoticeModel } from "@/data/models";
import { deleteForumNoticeAction } from "@/app/actions/forum";
import { Modal, Notice, useTask } from "./Ui";

export default function ForumNoticeDelete({
  notice: item,
}: {
  notice: ForumNoticeModel;
}) {
  const { run, pending, notice, setNotice } = useTask();
  const [selected, setSelected] = useState(false);

  async function confirmDelete() {
    const result = await run(
      () => deleteForumNoticeAction(item.id),
      "Aviso excluído.",
    );
    if (result) setSelected(false);
  }

  return (
    <>
      {!selected && <Notice value={notice} />}
      <button
        className="danger ghost"
        disabled={pending}
        onClick={() => {
          setNotice(null);
          setSelected(true);
        }}
        type="button"
      >
        Excluir
      </button>
      {selected && (
        <Modal
          title="Excluir aviso"
          close={() => {
            if (!pending) setSelected(false);
          }}
          busy={pending}
        >
          <Notice value={notice} />
          <p>Deseja excluir este aviso?</p>
          <p className="muted">
            {item.image_path
              ? "A imagem anexada também será removida do armazenamento."
              : "Esta ação remove o aviso da linha do tempo."}
          </p>
          <div className="modal-footer">
            <button
              className="secondary"
              onClick={() => setSelected(false)}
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
