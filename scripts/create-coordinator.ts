import type { Database } from "../src/data/database.ts";
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
const nome = process.env.COORDENADOR_NOME || "Coordenação Educon";
const usuario = process.env.COORDENADOR_USUARIO || "coordenacao";
if (!url || !secret)
  throw new Error(
    "Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY somente no ambiente local do script.",
  );
if (!/^[a-z0-9._-]{3,100}$/.test(usuario))
  throw new Error(
    "Usuário inválido. Use letras minúsculas, números, ponto, _ ou -.",
  );
if (nome.trim().length < 3 || nome.trim().length > 120)
  throw new Error("Nome deve ter de 3 a 120 caracteres.");
const client = createClient<Database>(url, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const { count, error: checkError } = await client
  .from("educon_profiles")
  .select("id", { count: "exact", head: true })
  .eq("perfil", "coordenacao");
if (checkError) throw checkError;
if (count)
  throw new Error(
    "A primeira conta de coordenação já existe. Nenhum cadastro foi alterado.",
  );
const senha = `Ec7!${randomBytes(16).toString("base64url")}`,
  email = `${usuario}@acesso.educon.invalid`;
const { data, error } = await client.auth.admin.createUser({
  email,
  password: senha,
  email_confirm: true,
});
if (error) throw error;
const { error: profileError } = await client.rpc("educon_provision", {
  p_id: data.user.id,
  p_kind: "coordenacao",
  p_data: { nome: nome.trim() },
  p_username: usuario,
  p_email: email,
});
if (profileError) {
  const cleanup = await client.auth.admin.deleteUser(data.user.id);
  if (cleanup.error)
    console.error("Remova a conta incompleta pelo painel Auth:", data.user.id);
  throw profileError;
}
console.log(
  `Conta criada. Usuário: ${usuario}\nSenha temporária: ${senha}\nTroca obrigatória no primeiro acesso. Guarde a senha com segurança; ela não será exibida novamente.`,
);
