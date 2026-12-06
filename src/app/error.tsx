"use client";
import Link from "next/link";
export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="password-page" id="conteudo">
      <section className="card">
        <h1>Não foi possível carregar esta página.</h1>
        <p>Confira sua conexão e tente novamente.</p>
        <button onClick={reset}>Tentar novamente</button>
        <Link className="back-link" href="/login">
          Voltar ao acesso
        </Link>
      </section>
    </main>
  );
}
