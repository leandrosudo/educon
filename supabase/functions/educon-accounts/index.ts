import type { Database } from "../../../src/data/database.ts";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { createStudentMailer } from "../_shared/student-email.ts";
import {
  requestStudentRecovery,
  confirmStudentRecovery,
  type RecoveryBackend,
  type RecoveryStudent,
} from "../_shared/student-recovery.ts";
import {
  accountInput,
  objectInput,
  isRole,
  teacherUsername,
  password,
  uuid,
  recoveryConfirmationInput,
} from "../../../src/services/domain.ts";

// verify_jwt=false apenas porque login não possui JWT. Todas as outras ações
// verificam o token com Auth e consultam o perfil atual no banco (não metadata).
const url = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const mailer = createStudentMailer({
  apiKey: Deno.env.get("RESEND_API_KEY"),
  from: Deno.env.get("EDUCON_EMAIL_FROM"),
  portalUrl: Deno.env.get("EDUCON_PORTAL_URL"),
});
const response = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "private, no-store",
    },
  });
const failure = (error: { code?: string; message?: string } | null) => {
  if (!error) return;
  if (error.code === "23505")
    throw new Error("Já existe um cadastro com esse CPF, e-mail ou usuário.");
  if (error.code === "23503")
    throw new Error(
      "O cadastro possui histórico escolar e não pode ser excluído.",
    );
  throw new Error("Não foi possível concluir o cadastro. Tente novamente.");
};
async function hash(value: string) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
    ),
  )
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("");
}
function temporaryPassword() {
  const alphabet =
    "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#";
  return (
    "Ec7!" +
    Array.from(crypto.getRandomValues(new Uint8Array(16)))
      .map((x) => alphabet[x % alphabet.length])
      .join("")
  );
}
function recoveryBackend(
  admin: ReturnType<typeof createClient<Database>>,
): RecoveryBackend {
  return {
    async findStudent(identifier): Promise<RecoveryStudent | null> {
      let accountId: string | undefined;
      if (identifier.includes("@")) {
        const { data, error } = await admin
          .from("educon_students")
          .select("id")
          .eq("email", identifier)
          .limit(2);
        failure(error);
        // Contato compartilhado: a matrícula identifica qual aluno deseja recuperar.
        if (data?.length !== 1) return null;
        accountId = data[0].id;
      }
      const query = admin
        .from("educon_accounts")
        .select("id,usuario,auth_email");
      const { data: account, error: accountError } = await (
        accountId ? query.eq("id", accountId) : query.eq("usuario", identifier)
      ).maybeSingle();
      failure(accountError);
      if (!account) return null;
      const { data: profile, error: profileError } = await admin
        .from("educon_profiles")
        .select("perfil,ativo")
        .eq("id", account.id)
        .maybeSingle();
      failure(profileError);
      if (profile?.perfil !== "aluno" || !profile.ativo) return null;
      const { data: student, error } = await admin
        .from("educon_students")
        .select("nome,email")
        .eq("id", account.id)
        .maybeSingle();
      failure(error);
      if (!student?.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(student.email))
        return null;
      return {
        id: account.id,
        name: student.nome,
        email: student.email,
        username: account.usuario,
        authEmail: account.auth_email,
      };
    },
    async issueCode(student) {
      const { data, error } = await admin.auth.admin.generateLink({
        type: "recovery",
        email: student.authEmail,
      });
      if (error || data.user?.id !== student.id) return null;
      return data.properties?.email_otp || null;
    },
    async consumeCode(student, code) {
      const auth = createClient<Database>(url, anonKey, options);
      const { data, error } = await auth.auth.verifyOtp({
        email: student.authEmail,
        token: code,
        type: "recovery",
      });
      if (error || !data.session || !data.user) return null;
      return { userId: data.user.id, accessToken: data.session.access_token };
    },
    async changePassword(accessToken, password) {
      const result = await fetch(`${url}/auth/v1/user`, {
        method: "PUT",
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ password }),
      });
      if (!result.ok)
        throw new Error(
          "Não foi possível definir a nova senha. Solicite outro código e tente novamente.",
        );
    },
    async finishRecovery(student, identifier) {
      failure(
        (
          await admin
            .from("educon_profiles")
            .update({ primeiro_acesso: false })
            .eq("id", student.id)
        ).error,
      );
      failure(
        (
          await admin
            .from("educon_password_recovery_requests")
            .update({
              status: "atendida",
              handled_at: new Date().toISOString(),
              handled_by: null,
            })
            .eq("identifier", identifier)
            .eq("status", "pendente")
        ).error,
      );
      await admin
        .from("educon_login_limits")
        .delete()
        .eq("key", await hash(student.username));
    },
    async signOut(accessToken) {
      const { error } = await admin.auth.admin.signOut(accessToken, "global");
      if (error) throw error;
    },
  };
}
Deno.serve(async (request) => {
  if (request.method !== "POST")
    return response({ error: "Método não permitido." }, 405);
  try {
    const raw = await request.text();
    if (raw.length > 16000)
      return response({ error: "Requisição muito grande." }, 413);
    const input = objectInput(JSON.parse(raw));
    const admin = createClient<Database>(url, serviceKey, options);
    if (input.action === "login") {
      const identifier = String(input.identifier || "")
        .trim()
        .toLowerCase();
      if (
        !/^[a-z0-9._-]{3,100}$/.test(identifier) ||
        typeof input.password !== "string" ||
        input.password.length > 128 ||
        !isRole(input.role)
      )
        return response({ error: "Usuário, senha ou perfil inválidos." }, 401);
      const key = await hash(identifier);
      const { data: permitted, error: limitError } = await admin.rpc(
        "educon_login_attempt",
        { p_key: key },
      );
      if (limitError || !permitted)
        return response(
          { error: "Muitas tentativas. Aguarde 15 minutos e tente novamente." },
          429,
        );
      const { data: account } = await admin
        .from("educon_accounts")
        .select("auth_email,id")
        .eq("usuario", identifier)
        .maybeSingle();
      // Mesmo caminho de autenticação para usuário inexistente: evita enumeração por resposta.
      const auth = createClient<Database>(url, anonKey, options);
      const { data, error } = await auth.auth.signInWithPassword({
        email: account?.auth_email || `${identifier}@acesso.educon.invalid`,
        password: input.password,
      });
      if (error || !data.session || !account)
        return response({ error: "Usuário, senha ou perfil inválidos." }, 401);
      const { data: profile } = await admin
        .from("educon_profiles")
        .select("perfil,ativo,primeiro_acesso")
        .eq("id", data.user.id)
        .single();
      if (!profile?.ativo || profile.perfil !== input.role) {
        await auth.auth.signOut({ scope: "local" });
        return response({ error: "Usuário, senha ou perfil inválidos." }, 401);
      }
      await admin.from("educon_login_limits").delete().eq("key", key);
      return response({
        session: {
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        },
        perfil: profile.perfil,
        primeiro_acesso: profile.primeiro_acesso,
      });
    }
    if (input.action === "recovery-request") {
      const identifier = String(input.identifier || "")
        .trim()
        .toLowerCase();
      if (!identifier || identifier.length > 254)
        return response(
          { error: "Informe seu usuário ou e-mail cadastrado." },
          400,
        );

      // As Server Actions compartilham o IP de saída. Limite por identificador.
      const recoveryKey = await hash(`recovery:${identifier}`);
      const { data: permitted, error: limitError } = await admin.rpc(
        "educon_login_attempt",
        { p_key: recoveryKey },
      );
      if (limitError || !permitted)
        return response(
          {
            error: "Muitas solicitações. Aguarde 15 minutos e tente novamente.",
          },
          429,
        );

      const { data: existing, error: lookupError } = await admin
        .from("educon_password_recovery_requests")
        .select("id")
        .eq("identifier", identifier)
        .eq("status", "pendente")
        .limit(1)
        .maybeSingle();
      if (lookupError)
        return response(
          { error: "Não foi possível registrar a solicitação." },
          500,
        );
      if (!existing) {
        const { error } = await admin
          .from("educon_password_recovery_requests")
          .insert({ identifier });
        if (error)
          return response(
            { error: "Não foi possível registrar a solicitação." },
            500,
          );
      }
      return response(
        await requestStudentRecovery(
          recoveryBackend(admin),
          mailer,
          identifier,
        ),
      );
    }
    if (input.action === "recovery-confirm") {
      const clean = recoveryConfirmationInput(input);
      const { data: permitted, error } = await admin.rpc(
        "educon_login_attempt",
        {
          p_key: await hash(`recovery-confirm:${clean.identifier}`),
        },
      );
      if (error || !permitted)
        return response(
          { error: "Muitas tentativas. Aguarde 15 minutos e tente novamente." },
          429,
        );
      return response(
        await confirmStudentRecovery(recoveryBackend(admin), clean),
      );
    }
    const token = request.headers
      .get("Authorization")
      ?.replace(/^Bearer\s+/i, "");
    if (!token) return response({ error: "Sessão inválida." }, 401);
    const {
      data: { user },
      error: authError,
    } = await admin.auth.getUser(token);
    if (authError || !user)
      return response({ error: "Sessão expirada. Entre novamente." }, 401);
    const { data: profile } = await admin
      .from("educon_profiles")
      .select("*")
      .eq("id", user.id)
      .single();
    if (!profile?.ativo)
      return response({ error: "Conta sem acesso ao portal." }, 403);
    if (input.action === "password") {
      const next = password(input.password);
      if (
        typeof input.currentPassword !== "string" ||
        !input.currentPassword ||
        input.currentPassword.length > 128
      )
        return response({ error: "Informe a senha atual." }, 400);
      if (next === input.currentPassword)
        return response(
          { error: "Escolha uma senha diferente da atual." },
          400,
        );
      const verifier = createClient<Database>(url, anonKey, options);
      const { error } = await verifier.auth.signInWithPassword({
        email: user.email!,
        password: input.currentPassword,
      });
      if (error) return response({ error: "Senha atual incorreta." }, 400);
      await verifier.auth.signOut({ scope: "local" });
      const updated = await fetch(`${url}/auth/v1/user`, {
        method: "PUT",
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          password: next,
          current_password: input.currentPassword,
        }),
      });
      if (!updated.ok)
        return response(
          {
            error:
              "Não foi possível alterar a senha. Confira os requisitos e tente novamente.",
          },
          400,
        );
      failure(
        (
          await admin
            .from("educon_profiles")
            .update({ primeiro_acesso: false })
            .eq("id", user.id)
        ).error,
      );
      await admin.auth.admin.signOut(token, "others");
      return response({ ok: true });
    }
    if (profile.perfil !== "coordenacao" || profile.primeiro_acesso)
      return response({ error: "Acesso restrito à coordenação." }, 403);
    if (input.action === "create") {
      if (input.kind !== "aluno" && input.kind !== "professor")
        return response({ error: "Tipo de cadastro inválido." }, 400);
      const clean = accountInput(input.kind, input.data || {});
      let username;
      if (input.kind === "aluno") {
        const { data, error } = await admin.rpc("educon_next_matricula");
        failure(error);
        if (!data) throw new Error("Não foi possível gerar a matrícula.");
        username = data;
      } else {
        const base = teacherUsername(clean.nome);
        username = base;
        for (let n = 2; n < 10000; n++) {
          const { data, error } = await admin
            .from("educon_accounts")
            .select("id")
            .eq("usuario", username)
            .maybeSingle();
          failure(error);
          if (!data) break;
          username = base + n;
        }
      }
      const email = `${username}@acesso.educon.invalid`,
        temporary = temporaryPassword();
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password: temporary,
        email_confirm: true,
      });
      if (error || !data.user)
        return response(
          {
            error:
              "Não foi possível criar o acesso. Verifique se o cadastro já existe.",
          },
          400,
        );
      const result = await admin.rpc("educon_provision", {
        p_id: data.user.id,
        p_kind: input.kind,
        p_data: clean,
        p_username: username,
        p_email: email,
      });
      if (result.error) {
        const cleanup = await admin.auth.admin.deleteUser(data.user.id);
        if (cleanup.error)
          console.error(
            "educon: falha ao remover conta incompleta",
            data.user.id,
          );
        failure(result.error);
      }
      // A conta já foi criada. Falhas de entrega não desfazem o cadastro.
      const emailDelivery =
        input.kind === "aluno"
          ? await mailer.sendCredentials(
              { name: clean.nome, email: clean.email, username },
              temporary,
            )
          : undefined;
      return response({
        usuario: username,
        senha: temporary,
        perfil: input.kind,
        ...(emailDelivery ? { email_delivery: emailDelivery } : {}),
      });
    }
    const id = uuid(input.id);
    if (input.action === "teacher-status") {
      if (typeof input.active !== "boolean")
        return response({ error: "Situação inválida." }, 400);
      const { data, error } = await admin
        .from("educon_profiles")
        .update({ ativo: input.active })
        .eq("id", id)
        .eq("perfil", "professor")
        .select("id");
      failure(error);
      return data?.length
        ? response({ ok: true })
        : response({ error: "Professor não encontrado." }, 404);
    }
    if (input.action === "delete-student") {
      const { data: target } = await admin
        .from("educon_profiles")
        .select("id,ativo")
        .eq("id", id)
        .eq("perfil", "aluno")
        .maybeSingle();
      if (!target) return response({ error: "Aluno não encontrado." }, 404);
      // Negação imediata pela RLS, inclusive para tokens já emitidos.
      failure(
        (
          await admin
            .from("educon_profiles")
            .update({ ativo: false })
            .eq("id", id)
        ).error,
      );
      const { error } = await admin.auth.admin.deleteUser(id);
      if (error) {
        await admin
          .from("educon_profiles")
          .update({ ativo: target.ativo })
          .eq("id", id);
        return response(
          {
            error:
              "Não foi possível excluir. Alunos com histórico de frequência ou avaliações devem ser preservados.",
          },
          400,
        );
      }
      return response({ ok: true });
    }
    return response({ error: "Operação inválida." }, 400);
  } catch (error) {
    return response(
      {
        error:
          error instanceof SyntaxError
            ? "Dados inválidos."
            : error instanceof Error
              ? error.message
              : "Não foi possível concluir.",
      },
      400,
    );
  }
});
