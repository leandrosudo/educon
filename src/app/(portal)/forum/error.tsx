"use client";

export default function ForumError({ reset }: { reset: () => void }) {
  return (
    <section className="card" role="alert">
      <h1>Não foi possível carregar os avisos.</h1>
      <p className="muted">Confira sua conexão e tente novamente.</p>
      <button onClick={reset}>Tentar novamente</button>
    </section>
  );
}
