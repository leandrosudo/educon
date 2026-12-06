import Link from "next/link";
import { PasswordForm } from "@/app/components/AuthForms";
import { requireProfile } from "@/services/auth";
import { HOME } from "@/services/domain.ts";
import { logoutAction } from "@/app/actions/auth";

export const dynamic = "force-dynamic";
export default async function ChangePassword() {
  const { profile } = await requireProfile(null, true);
  return (
    <main className="password-page" id="conteudo">
      <section className="card password-card">
        <p className="eyebrow">SEGURANÇA DA CONTA</p>
        <h1>{profile.primeiro_acesso ? "Primeiro acesso" : "Alterar senha"}</h1>
        <PasswordForm first={profile.primeiro_acesso} />
        {!profile.primeiro_acesso && (
          <Link href={HOME[profile.perfil]}>Voltar ao painel</Link>
        )}
        <form action={logoutAction}>
          <button className="ghost">Sair da conta</button>
        </form>
      </section>
    </main>
  );
}
