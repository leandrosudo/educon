import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { Database, Role } from "../data/database.ts";
import type {
  AccountKind,
  Credentials,
  EmailDelivery,
} from "../data/models.ts";
import { objectInput, isRole } from "./domain.ts";
import { cookies } from "next/headers";
export function configured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}
export async function supabase() {
  if (!configured())
    throw new Error("Configure a conexão do Supabase conforme o README.");
  const jar = await cookies();
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => jar.getAll(),
        setAll(values) {
          try {
            values.forEach(({ name, value, options }) =>
              jar.set(name, value, options),
            );
          } catch {
            /* Server Components: proxy atualiza os cookies. */
          }
        },
      },
    },
  );
}
type LoginRequest = {
  action: "login";
  identifier: string;
  password: string;
  role: Role;
};
type LoginResponse = {
  session: { access_token: string; refresh_token: string };
  perfil: Role;
  primeiro_acesso: boolean;
};
type CreateRequest = { action: "create"; kind: AccountKind; data: unknown };
type ManageRequest =
  | { action: "password"; password: string; currentPassword: string }
  | {
      action: "delete-student" | "teacher-status";
      id: string;
      active?: boolean;
    };
type RecoveryRequest = {
  action: "recovery-request";
  identifier: string;
};
type RecoveryConfirmation = {
  action: "recovery-confirm";
  identifier: string;
  code: string;
  password: string;
};
export function accounts(
  body: LoginRequest,
  token?: string,
): Promise<LoginResponse>;
export function accounts(
  body: CreateRequest,
  token: string,
): Promise<Credentials>;
export function accounts(
  body: ManageRequest,
  token: string,
): Promise<{ ok: true }>;
export function accounts(
  body: RecoveryRequest,
): Promise<{ ok: true; mode: "code" | "manual" }>;
export function accounts(body: RecoveryConfirmation): Promise<{ ok: true }>;
export async function accounts(
  body:
    | LoginRequest
    | CreateRequest
    | ManageRequest
    | RecoveryRequest
    | RecoveryConfirmation,
  token?: string,
) {
  const response = await fetch(
    `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/educon-accounts`,
    {
      method: "POST",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    },
  );
  const result = objectInput(await response.json().catch(() => ({})));
  if (!response.ok)
    throw new Error(
      (typeof result.error === "string" ? result.error : "") ||
        "Não foi possível concluir a operação de acesso. Tente novamente.",
    );
  if (body.action === "login") {
    const session = objectInput(result.session);
    if (
      typeof session.access_token !== "string" ||
      typeof session.refresh_token !== "string" ||
      !isRole(result.perfil) ||
      typeof result.primeiro_acesso !== "boolean"
    )
      throw new Error("Resposta de autenticação inválida.");
    return {
      session: {
        access_token: session.access_token,
        refresh_token: session.refresh_token,
      },
      perfil: result.perfil,
      primeiro_acesso: result.primeiro_acesso,
    };
  }
  if (body.action === "create") {
    if (
      typeof result.usuario !== "string" ||
      typeof result.senha !== "string" ||
      (result.perfil !== "aluno" && result.perfil !== "professor")
    )
      throw new Error("Resposta de cadastro inválida.");
    let emailDelivery: EmailDelivery | undefined;
    if (result.email_delivery && typeof result.email_delivery === "object") {
      const delivery = objectInput(result.email_delivery);
      if (
        delivery.status === "sent" ||
        delivery.status === "failed" ||
        delivery.status === "not_configured" ||
        delivery.status === "no_email"
      ) {
        emailDelivery = {
          status: delivery.status,
          ...(typeof delivery.recipient === "string"
            ? { recipient: delivery.recipient }
            : {}),
        };
      }
    }
    return {
      usuario: result.usuario,
      senha: result.senha,
      perfil: result.perfil,
      email_delivery: emailDelivery,
    };
  }
  if (body.action === "recovery-request") {
    if (result.ok !== true)
      throw new Error("Não foi possível registrar a solicitação.");
    return {
      ok: true as const,
      mode: result.mode === "code" ? ("code" as const) : ("manual" as const),
    };
  }
  if (result.ok !== true)
    throw new Error("Não foi possível concluir a operação.");
  return { ok: true as const };
}
