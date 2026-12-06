"use client";
export default function ErrorPage({ reset }) {
  return (
    <main className="password-page" id="conteudo">
      <section className="card">
        <h1>Não foi possível carregar esta página.</h1>
        <p>Confira sua conexão e tente novamente.</p>
        <button onClick={reset}>Tentar novamente</button>
        <a className="back-link" href="/login">
          Voltar ao acesso
        </a>
      </section>
    </main>
  );
}
