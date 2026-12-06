"use client";
import Image from "next/image";
import type { ReactNode } from "react";
import type { ProfileModel } from "@/data/models";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
  const pathname = usePathname();
  const initials = profile.nome
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("");

  return (
    <div className="app-shell">
      <div className="app-body">
        <aside className="sidebar">
          <Link className="brand sidebar-brand" href={HOME[profile.perfil]}>
            <Image src="/primeiro-sol.svg" width={40} height={40} alt="" />
            <span>
              Primeiro Sol<small>PORTAL ACADÊMICO</small>
            </span>
          </Link>
          <div className="sidebar-profile">
            <span className="avatar">{initials}</span>
            <div>
              <strong>{profile.nome}</strong>
              <small>
                {profile.perfil === "coordenacao"
                  ? "COORDENAÇÃO GERAL"
                  : roleNames[profile.perfil].toUpperCase()}
              </small>
            </div>
          </div>
          <p className="sidebar-section-label">NAVEGAÇÃO</p>
          <nav aria-label="Menu principal">
            {profile.perfil === "coordenacao" && (
              <Link
                href="/coordenador?tab=inicio"
                aria-current={pathname === "/coordenador" ? "page" : undefined}
              >
                <i className="bi bi-grid" aria-hidden="true" />
                Meu painel
              </Link>
            )}
            {profile.perfil !== "coordenacao" && (
              <Link
                href={HOME[profile.perfil]}
                aria-current={
                  pathname === HOME[profile.perfil] ? "page" : undefined
                }
              >
                <i className="bi bi-grid" aria-hidden="true" />
                Meu painel
              </Link>
            )}
            <Link
              href="/forum"
              aria-current={pathname === "/forum" ? "page" : undefined}
            >
              <i className="bi bi-chat-square-text" aria-hidden="true" />
              Fórum de Avisos
            </Link>
            <Link
              href="/alterar-senha"
              aria-current={pathname === "/alterar-senha" ? "page" : undefined}
            >
              <i className="bi bi-key" aria-hidden="true" />
              Alterar senha
            </Link>
          </nav>
          <form className="sidebar-logout" action={logoutAction}>
            <button className="ghost logout-button">
              <i className="bi bi-box-arrow-right" aria-hidden="true" />
              Sair do sistema
            </button>
          </form>
        </aside>
        <main id="conteudo" className="workspace">
          {children}
        </main>
      </div>
    </div>
  );
}
