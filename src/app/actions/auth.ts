"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { FormState } from "@/data/models";
import { supabase, accounts } from "@/services/supabase";
import { requireProfile } from "@/services/auth";
import { errorMessage, isRole, HOME, password } from "@/services/domain.ts";

export async function loginAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  let destination;
  try {
    const client = await supabase();
    const identifier = String(form.get("usuario") || "")
      .trim()
      .toLowerCase();
    const pass = String(form.get("senha") || "");
    const role = String(form.get("perfil") || "");
    if (
      !identifier ||
      identifier.length > 254 ||
      !pass ||
      pass.length > 128 ||
      !isRole(role)
    )
      return { error: "Preencha usuário, senha e perfil." };
    const result = await accounts({
      action: "login",
      identifier,
      password: pass,
      role,
    });
    const { error } = await client.auth.setSession(result.session);
    if (error)
      return { error: "Não foi possível iniciar sua sessão. Tente novamente." };
    destination = result.primeiro_acesso
      ? "/alterar-senha"
      : HOME[result.perfil];
  } catch (error) {
    return { error: errorMessage(error) };
  }
  redirect(destination);
}
export async function recoveryAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const identifier = String(form.get("identifier") || "")
    .trim()
    .toLowerCase();
  if (!identifier || identifier.length > 254)
    return { error: "Informe seu usuário ou e-mail cadastrado." };
  try {
    await accounts({ action: "recovery-request", identifier });
    return {
      message:
        "Solicitação enviada. A coordenação verificará o cadastro e entrará em contato.",
    };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}
export async function logoutAction() {
  const client = await supabase();
  await client.auth.signOut();
  redirect("/login");
}
export async function passwordAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const { client, profile } = await requireProfile(null, true);
  try {
    const next = password(form.get("senha"));
    if (next !== form.get("confirmacao"))
      return { error: "As senhas não conferem." };
    const {
      data: { session },
    } = await client.auth.getSession(); // Identidade validada com getUser acima.
    if (!session) throw new Error("Sessão expirada. Entre novamente.");
    await accounts(
      {
        action: "password",
        password: next,
        currentPassword: String(form.get("atual") || ""),
      },
      session.access_token,
    );
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/", "layout");
  redirect(HOME[profile.perfil]);
}
