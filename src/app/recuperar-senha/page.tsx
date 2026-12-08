import Image from "next/image";
import Link from "next/link";
import { RecoveryForm } from "@/app/components/AuthForms";
import { configured } from "@/services/supabase";

export const dynamic = "force-dynamic";
export const metadata = { title: "Recuperar acesso" };

export default function RecoverPassword() {
  return (
    <main className="auth-page" id="conteudo">
      <div className="auth-aside">
        <Link className="brand" href="/">
          <Image src="/primeiro-sol.svg" width={60} height={60} alt="" />
          <span>
            Primeiro Sol<small>SISTEMA EDUCON</small>
          </span>
        </Link>
        <div>
          <p className="eyebrow">RECUPERAÇÃO DE ACESSO</p>
          <h1>
            Vamos ajudar
            <br />
            você a voltar.
          </h1>
          <p>Receba um código por e-mail para recuperar seu acesso.</p>
        </div>
        <small>Colégio Primeiro Sol · João Pessoa, PB</small>
      </div>
      <div className="auth-main">
        <div className="auth-card">
          <Link className="login-brand" href="/" aria-label="EDUCON — início">
            <Image src="/educon.svg" width={44} height={44} alt="" />
            <span>
              <strong>EDUCON</strong>
              <small>PLATAFORMA ACADÊMICA</small>
            </span>
          </Link>
          <h2>Recuperar acesso</h2>
          <p className="muted">
            Alunos podem redefinir a senha com um código enviado ao contato
            cadastrado.
          </p>
          {!configured() ? (
            <p className="notice error">
              A conexão do portal ainda precisa ser configurada. Consulte o
              README do projeto.
            </p>
          ) : (
            <RecoveryForm />
          )}
          <Link className="back-link" href="/login">
            ← Voltar para o login
          </Link>
        </div>
      </div>
    </main>
  );
}
