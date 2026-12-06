import type { ReactNode } from "react";
import type { Metadata } from "next";
import "./globals.css";
import "bootstrap-icons/font/bootstrap-icons.css";
export const metadata: Metadata = {
  title: { default: "Educon · Colégio Primeiro Sol", template: "%s · Educon" },
  description:
    "Portal acadêmico do Colégio Primeiro Sol. Coordenação, professores e alunos em um só lugar.",
  icons: { icon: "/primeiro-sol.svg" },
};
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <a className="skip" href="#conteudo">
          Pular para o conteúdo
        </a>
        {children}
      </body>
    </html>
  );
}
