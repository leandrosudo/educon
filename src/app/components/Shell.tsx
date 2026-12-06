import Image from "next/image";
import type { ReactNode } from "react";
import type { ProfileModel } from "@/data/models";
import Link from "next/link";
import { logoutAction } from "@/app/actions/auth";
import { HOME } from "@/services/domain.ts";
export default function Shell({
  profile,
  children,
}: {
  profile: ProfileModel;
  children: ReactNode;
}) {
  const roleNames = {
    coordenacao: "Coordenação",
    professor: "Professor",
    aluno: "Aluno",
  };
  return (
    <div className="app-shell">
      <header className="app-header">
        <Link className="brand" href={HOME[profile.perfil]}>
          <Image src="/primeiro-sol.svg" width={40} height={40} alt="" />
          <span>
            Primeiro Sol<small>PORTAL ACADÊMICO</small>
          </span>
        </Link>
        <div className="header-user">
          <span className="avatar">
            {profile.nome
              .split(" ")
              .filter(Boolean)
              .map((x) => x[0])
              .slice(0, 2)
              .join("")}
          </span>
          <div>
            <strong>{profile.nome}</strong>
            <small>{roleNames[profile.perfil]}</small>
          </div>
          <form action={logoutAction}>
            <button className="ghost logout-button">
              Sair <i className="bi bi-box-arrow-right" aria-hidden="true" />
            </button>
          </form>
        </div>
      </header>
      <div className="app-body">
        <aside className="sidebar">
          <p className="eyebrow">
            ESPAÇO {roleNames[profile.perfil].toUpperCase()}
          </p>
          <nav aria-label="Menu principal">
            <Link href={HOME[profile.perfil]}>▦ &nbsp; Meu painel</Link>
            {profile.perfil === "coordenacao" && (
              <>
                <Link href="/coordenador?tab=alunos">♙ &nbsp; Alunos</Link>
                <Link href="/coordenador?tab=turmas">▤ &nbsp; Turmas</Link>
                <Link href="/coordenador?tab=professores">
                  ♧ &nbsp; Professores
                </Link>
                <Link href="/coordenador?tab=enturmar">
                  ⇄ &nbsp; Enturmação
                </Link>
                <Link href="/coordenador/avisos">▤ &nbsp; Publicar aviso</Link>
              </>
            )}
            <Link href="/forum">▤ &nbsp; Fórum de avisos</Link>
            <Link href="/alterar-senha">⚿ &nbsp; Alterar senha</Link>
          </nav>
          <div className="sidebar-foot">
            <Image src="/educon.svg" alt="Educon" width={40} height={40} />
            <small>Educação que conecta.</small>
          </div>
        </aside>
        <main id="conteudo" className="workspace">
          {children}
        </main>
      </div>
    </div>
  );
}
