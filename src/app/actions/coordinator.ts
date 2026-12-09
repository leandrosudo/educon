"use server";
import { revalidatePath } from "next/cache";
import type { ActionResult, AccountKind, Credentials } from "@/data/models";
import { accounts } from "@/services/supabase";
import { requireProfile, databaseError } from "@/services/auth";
import {
  errorMessage,
  classInput,
  accountInput,
  uuid,
  objectInput,
  scheduleInput,
} from "@/services/domain.ts";

export async function createAccountAction(
  kind: AccountKind,
  input: unknown,
): Promise<ActionResult<{ credentials: Credentials }>> {
  const { client } = await requireProfile(["coordenacao"]);
  try {
    const data = accountInput(kind, input);
    const {
      data: { session },
    } = await client.auth.getSession();
    if (!session) throw new Error("Sessão expirada. Entre novamente.");
    const result = await accounts(
      { action: "create", kind, data },
      session.access_token,
    );
    revalidatePath("/coordenador");
    return { ok: true, credentials: result };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}
export async function saveClassAction(input: unknown): Promise<ActionResult> {
  const { client } = await requireProfile(["coordenacao"]);
  try {
    const data = classInput(input);
    const { error } = await client.rpc("educon_save_class", { p_data: data });
    databaseError(error);
    revalidatePath("/coordenador");
    revalidatePath("/professor");
    return { ok: true };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}
export async function enrollAction(
  studentId: string,
  classId: string | null,
): Promise<ActionResult> {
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
    return { error: errorMessage(error) };
  }
}
export async function saveScheduleAction(input: unknown): Promise<ActionResult> {
  const { client } = await requireProfile(["coordenacao"]);
  try {
    const raw = objectInput(input);
    const classId = uuid(raw.turma_id);
    const { data: classRecord, error: classError } = await client
      .from("educon_classes")
      .select("turno")
      .eq("id", classId)
      .maybeSingle();
    databaseError(classError);
    if (!classRecord) throw new Error("Turma não encontrada.");
    const data = scheduleInput(raw, classRecord.turno);
    const { error } = await client.rpc("educon_save_schedule", { p_data: data });
    databaseError(error);
    revalidatePath("/coordenador");
    revalidatePath("/professor");
    revalidatePath("/aluno");
    return { ok: true };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}
export async function deleteScheduleAction(id: string): Promise<ActionResult> {
  const { client } = await requireProfile(["coordenacao"]);
  try {
    const { error } = await client.rpc("educon_delete_schedule", {
      p_id: uuid(id),
    });
    databaseError(error);
    revalidatePath("/coordenador");
    revalidatePath("/professor");
    revalidatePath("/aluno");
    return { ok: true };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}
export async function closeSchoolYearAction(): Promise<ActionResult> {
  const { client } = await requireProfile(["coordenacao"]);
  try {
    const year = Number(
      new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        timeZone: "America/Fortaleza",
      }).format(new Date()),
    );
    const { error } = await client.rpc("educon_close_school_year", {
      p_year: year,
    });
    databaseError(error);
    revalidatePath("/coordenador");
    revalidatePath("/professor");
    revalidatePath("/aluno");
    return { ok: true };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}
export async function resolvePasswordRecoveryAction(
  id: string,
): Promise<ActionResult> {
  const { client } = await requireProfile(["coordenacao"]);
  try {
    const { error } = await client.rpc(
      "educon_resolve_password_recovery_request",
      { p_id: uuid(id) },
    );
    databaseError(error);
    revalidatePath("/coordenador");
    return { ok: true };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}
export async function deleteClassAction(id: string): Promise<ActionResult> {
  const { client } = await requireProfile(["coordenacao"]);
  try {
    const { data, error } = await client
      .from("educon_classes")
      .delete()
      .eq("id", uuid(id))
      .select("id");
    databaseError(error);
    if (!data?.length) throw new Error("Turma não encontrada.");
    revalidatePath("/coordenador");
    return { ok: true };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}
export async function manageAccountAction(
  action: "delete-student" | "teacher-status",
  id: string,
  active?: boolean,
): Promise<ActionResult> {
  const { client } = await requireProfile(["coordenacao"]);
  try {
    if (!["delete-student", "teacher-status"].includes(action))
      throw new Error("Operação inválida.");
    const {
      data: { session },
    } = await client.auth.getSession();
    if (!session) throw new Error("Sessão expirada. Entre novamente.");
    await accounts({ action, id: uuid(id), active }, session.access_token);
    revalidatePath("/coordenador");
    return { ok: true };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}
