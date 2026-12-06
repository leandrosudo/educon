export const dynamic = "force-dynamic";
import Link from "next/link";
import { PasswordForm } from "@/components/auth-forms";
import { requireProfile } from "@/lib/auth";
import { HOME } from "@/lib/domain.mjs";
import { logoutAction } from "@/app/actions";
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
