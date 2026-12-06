import Link from "next/link";
export default function NotFound() {
  return (
    <main className="password-page" id="conteudo">
      <section className="card">
        <h1>Página não encontrada</h1>
        <Link href="/">Voltar ao início</Link>
      </section>
    </main>
  );
}
