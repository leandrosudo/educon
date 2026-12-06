import "server-only";
import { redirect } from "next/navigation";
import { supabase, configured } from "./supabase";
import { HOME } from "./domain.mjs";
export async function requireProfile(roles, allowFirstAccess = false) {
  if (!configured()) redirect("/login?config=1");
  const client = await supabase();
  const {
    data: { user },
    error,
  } = await client.auth.getUser();
  if (error || !user) redirect("/login");
  const { data: profile, error: profileError } = await client
    .from("educon_profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError || !profile?.ativo) redirect("/login?acesso=negado");
  if (!allowFirstAccess && profile.primeiro_acesso) redirect("/alterar-senha");
  if (roles && !roles.includes(profile.perfil))
    redirect(HOME[profile.perfil] || "/login");
  return { client, user, profile };
}
export function databaseError(error) {
  if (!error) return;
  if (error.code === "23505")
    throw new Error(
      "Já existe um cadastro com esses dados. Confira matrícula, CPF ou turma.",
    );
  if (error.code === "23503")
    throw new Error(
      "Este cadastro possui vínculos ou histórico escolar. Remova os vínculos permitidos antes de excluir.",
    );
  if (error.code === "42501")
    throw new Error("Você não tem permissão para esta operação.");
  if (error.code === "P0001") throw new Error(error.message);
  throw new Error(
    "Não foi possível salvar ou carregar os dados. Tente novamente.",
  );
}
export async function allRows(query) {
  const rows = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await query().range(from, from + 499);
    databaseError(error);
    rows.push(...data);
    if (data.length < 500) return rows;
  }
}
