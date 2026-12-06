"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabase, accounts } from "@/lib/supabase";
import { requireProfile, databaseError } from "@/lib/auth";
import {
  HOME,
  classInput,
  accountInput,
  diaryInput,
  password,
  uuid,
} from "@/lib/domain.mjs";

export async function loginAction(_previous, form) {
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
      !HOME[role]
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
    return { error: error.message };
  }
  redirect(destination);
}
export async function logoutAction() {
  const client = await supabase();
  await client.auth.signOut();
  redirect("/login");
}
export async function passwordAction(_previous, form) {
  const { client, profile } = await requireProfile(null, true);
  try {
    const next = password(form.get("senha"));
    if (next !== form.get("confirmacao"))
      return { error: "As senhas não conferem." };
    const {
      data: { session },
    } = await client.auth.getSession(); // Identidade validada com getUser acima.
    await accounts(
      {
        action: "password",
        password: next,
        currentPassword: String(form.get("atual") || ""),
      },
      session.access_token,
    );
  } catch (error) {
    return { error: error.message };
  }
  revalidatePath("/", "layout");
  redirect(HOME[profile.perfil]);
}
