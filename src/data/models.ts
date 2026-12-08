import type { Role, Row } from "./database.ts";

export type ProfileModel = Row<"educon_profiles">;
export type StudentModel = Row<"educon_students">;
export type TeacherModel = Row<"educon_teachers"> & { ativo: boolean };
export type ClassModel = Row<"educon_classes">;
export type AttendanceModel = Row<"educon_attendance">;
export type GradeModel = Row<"educon_grades">;
export type ConceptModel = Row<"educon_concepts">;
export type ScheduleModel = Row<"educon_schedules">;
export type ForumNoticeModel = Row<"educon_forum_notices">;
export type PasswordRecoveryRequest = Row<"educon_password_recovery_requests">;
export type ForumAudience = ForumNoticeModel["publico_alvo"];
export type DiaryRecord = AttendanceModel | GradeModel | ConceptModel;
export type ClassStudent = Pick<
  StudentModel,
  "id" | "nome" | "matricula" | "turma_id"
>;
export type AccountKind = Exclude<Role, "coordenacao">;
export type EmailDelivery = {
  status: "sent" | "failed" | "not_configured" | "no_email";
  recipient?: string;
};
export type Credentials = {
  usuario: string;
  senha: string;
  perfil: AccountKind;
  email_delivery?: EmailDelivery;
};
export type ActionResult<T extends object = Record<never, never>> =
  ({ ok: true; error?: never } & T) | { error: string; ok?: never };
export type FormState = { error?: string; message?: string };
export type RecoveryState = FormState & {
  mode?: "code" | "manual";
  identifier?: string;
};
export type NoticeValue =
  { error: string; message?: never } | { message: string; error?: never };
export type SearchParams = Promise<
  Record<string, string | string[] | undefined>
>;

export function singleParam(
  value: string | string[] | undefined,
): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
