import Image from "next/image";
import { singleParam, type SearchParams } from "@/data/models";
import Link from "next/link";
import { LoginForm } from "@/app/components/AuthForms";
import { configured } from "@/services/supabase";

export const dynamic = "force-dynamic";
export const metadata = { title: "Acessar o portal" };
export default async function Login({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const query = Object.fromEntries(
    Object.entries(params).map(([key, value]) => [key, singleParam(value)]),
  );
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
          <p className="eyebrow">JUNTOS, EM CADA ETAPA</p>
          <h1>
            Seu próximo
            <br />
            aprendizado
            <br />
            começa aqui.
          </h1>
          <p>Bem-vindo ao nosso portal acadêmico.</p>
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
          <h2>Que bom ter você aqui.</h2>
          <p className="muted">Acesse sua conta para continuar.</p>
          {!configured() ? (
            <p className="notice error">
              A conexão do portal ainda precisa ser configurada. Consulte o
              README do projeto.
            </p>
          ) : (
            <>
              {query.acesso && (
                <p className="notice error" role="alert">
                  Conta inativa ou sem vínculo com a escola. Procure a
                  coordenação.
                </p>
              )}
              <LoginForm />
            </>
          )}
          <Link className="back-link" href="/">
            ← Voltar para o início
          </Link>
        </div>
      </div>
    </main>
  );
}
