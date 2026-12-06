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
export async function createAccountAction(kind, input) {
  const { client } = await requireProfile(["coordenacao"]);
  try {
    const data = accountInput(kind, input);
    const {
      data: { session },
    } = await client.auth.getSession();
    const result = await accounts(
      { action: "create", kind, data },
      session.access_token,
    );
    revalidatePath("/coordenador");
    return { ok: true, credentials: result };
  } catch (error) {
    return { error: error.message };
  }
}
export async function saveClassAction(input) {
  const { client } = await requireProfile(["coordenacao"]);
  try {
    const data = classInput(input);
    const { error } = await client.rpc("educon_save_class", { p_data: data });
    databaseError(error);
    revalidatePath("/coordenador");
    revalidatePath("/professor");
    return { ok: true };
  } catch (error) {
    return { error: error.message };
  }
}
export async function enrollAction(studentId, classId) {
  const { client } = await requireProfile(["coordenacao"]);
  try {
    const { error } = await client.rpc("educon_enroll", {
      p_student: uuid(studentId),
      p_class: classId ? uuid(classId) : null,
    });
    databaseError(error);
    revalidatePath("/coordenador");
    revalidatePath("/professor");
    revalidatePath("/aluno");
    return { ok: true };
  } catch (error) {
    return { error: error.message };
  }
}
export async function deleteClassAction(id) {
  const { client } = await requireProfile(["coordenacao"]);
  try {
    const { data, error } = await client
      .from("educon_classes")
      .delete()
      .eq("id", uuid(id))
      .select("id");
    databaseError(error);
    if (!data.length) throw new Error("Turma não encontrada.");
    revalidatePath("/coordenador");
    return { ok: true };
  } catch (error) {
    return { error: error.message };
  }
}
export async function manageAccountAction(action, id, active) {
  const { client } = await requireProfile(["coordenacao"]);
  try {
    if (!["delete-student", "teacher-status"].includes(action))
      throw new Error("Operação inválida.");
    const {
      data: { session },
    } = await client.auth.getSession();
    await accounts({ action, id: uuid(id), active }, session.access_token);
    revalidatePath("/coordenador");
    return { ok: true };
  } catch (error) {
    return { error: error.message };
  }
}
export async function saveDiaryAction(input) {
  const { client } = await requireProfile(["professor"]);
  try {
    const data = diaryInput(input);
    const { error } = await client.rpc("educon_save_diary", {
      p_turma: data.turma,
      p_kind: data.kind,
      p_date: data.data,
      p_bimestre: data.bimestre,
      p_rows: data.rows,
    });
    databaseError(error);
    revalidatePath("/professor");
    revalidatePath("/aluno");
    return { ok: true };
  } catch (error) {
    return { error: error.message };
  }
}
