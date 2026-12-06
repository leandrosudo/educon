"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
export function Modal({ title, children, close, busy = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      aria-labelledby="modal-title"
    >
      <div className="modal-header">
        <h2 id="modal-title">{title}</h2>
        <button
          type="button"
          className="ghost"
          disabled={busy}
          onClick={close}
          aria-label="Fechar janela"
        >
          ✕
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Empty({ children }) {
  return (
    <div className="empty">
      <span aria-hidden="true">▤</span>
      <p>{children}</p>
    </div>
  );
}
export function Notice({ value }) {
  return (
    value && (
      <p
        role={value.error ? "alert" : "status"}
        className={`notice ${value.error ? "error" : "success"}`}
      >
        {value.error || value.message}
      </p>
    )
  );
}
export function useTask() {
  const [pending, setPending] = useState(false),
    [notice, setNotice] = useState(null);
  const router = useRouter();
  async function run(task, message = "Alterações salvas.") {
    if (pending) return null;
    setPending(true);
    setNotice(null);
    try {
      const result = await task();
      if (result.error) {
        setNotice({ error: result.error });
        return null;
      }
      setNotice({ message });
      router.refresh();
      return result;
    } catch {
      setNotice({
        error:
          "Não foi possível concluir. Confira sua conexão e tente novamente.",
      });
      return null;
    } finally {
      setPending(false);
    }
  }
  return { run, pending, notice, setNotice };
}
export function RefreshButton() {
  const router = useRouter();
  return (
    <button className="secondary" onClick={() => router.refresh()}>
      ↻ Atualizar
    </button>
  );
}
export function PrintButton() {
  return (
    <button className="secondary" onClick={() => window.print()}>
      Imprimir boletim
    </button>
  );
}
export function useRefreshOnFocus() {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [router]);
}
export function Field({ label, ...props }) {
  return (
    <label>
      {label}
      <input {...props} />
    </label>
  );
}
export function Table({ headers, children }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {headers.map((x) => (
              <th key={x} scope="col">
                {x}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
