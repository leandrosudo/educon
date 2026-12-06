import Image from "next/image";
import Link from "next/link";
export default function Home() {
  return (
    <>
      <header className="public-header">
        <Link className="brand" href="/">
          <Image src="/primeiro-sol.svg" alt="" width={46} height={46} />
          <span>
            Primeiro Sol<small>SISTEMA EDUCON</small>
          </span>
        </Link>
        <Link className="button" href="/login">
          Acessar o sistema <span aria-hidden="true">↗</span>
        </Link>
      </header>
      <main id="conteudo">
        <section className="hero">
          <div>
            <p className="eyebrow">COLÉGIO PRIMEIRO SOL</p>
            <h1>
              Aprender hoje.
              <br />
              Transformar o amanhã.
            </h1>
            <p>
              Uma educação que acolhe, inspira e acompanha cada etapa do
              desenvolvimento.
            </p>
            <Link className="button light" href="/login">
              Entrar no portal acadêmico →
            </Link>
          </div>
        </section>
        <section className="home-content">
          <div className="intro">
            <p className="eyebrow">EDUCAÇÃO QUE CONECTA</p>
            <h2>
              O cuidado de sempre.
              <br />
              Mais perto de você.
            </h2>
            <p>
              Famílias, professores e coordenação conectados para acompanhar a
              vida escolar com simplicidade.
            </p>
          </div>
          <div className="feature-grid">
            <article>
              <span>01</span>
              <h3>Educação Infantil</h3>
              <p>
                Descobertas, brincadeiras e afeto. Cada criança cresce no seu
                próprio ritmo.
              </p>
            </article>
            <article>
              <span>02</span>
              <h3>Ensino Fundamental I</h3>
              <p>
                Conhecimento e autonomia para construir uma base sólida para o
                futuro.
              </p>
            </article>
            <article>
              <span>03</span>
              <h3>Plataforma Educon</h3>
              <p>
                Turmas, frequência e avaliações organizadas. Acompanhe o
                aprendizado de onde estiver.
              </p>
            </article>
          </div>
        </section>
      </main>
      <footer className="public-footer">
        <span>© {new Date().getFullYear()} Primeiro Sol · Grupo EDUCON</span>
        <span>João Pessoa, Paraíba</span>
      </footer>
    </>
  );
}
