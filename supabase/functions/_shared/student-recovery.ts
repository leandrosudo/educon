import { recoveryConfirmationInput } from "../../../src/services/domain.ts";
import type { EmailDelivery } from "../../../src/data/models.ts";

export type RecoveryStudent = {
  id: string;
  name: string;
  email: string;
  username: string;
  authEmail: string;
};
type RecoverySession = { userId: string; accessToken: string };
export type RecoveryBackend = {
  findStudent(identifier: string): Promise<RecoveryStudent | null>;
  issueCode(student: RecoveryStudent): Promise<string | null>;
  consumeCode(
    student: RecoveryStudent,
    code: string,
  ): Promise<RecoverySession | null>;
  changePassword(accessToken: string, password: string): Promise<void>;
  finishRecovery(student: RecoveryStudent, identifier: string): Promise<void>;
  signOut(accessToken: string): Promise<void>;
};
type RecoveryMailer = {
  configured: boolean;
  sendRecoveryCode(
    student: RecoveryStudent,
    code: string,
  ): Promise<EmailDelivery>;
};

export async function requestStudentRecovery(
  backend: RecoveryBackend,
  mailer: RecoveryMailer,
  identifier: string,
): Promise<{ ok: true; mode: "code" | "manual" }> {
  if (!mailer.configured) return { ok: true, mode: "manual" };
  try {
    const student = await backend.findStudent(identifier);
    if (student) {
      const code = await backend.issueCode(student);
      if (code) await mailer.sendRecoveryCode(student, code);
    }
  } catch {
    // A resposta pública não revela existência da conta, destinatário ou código.
    console.error(
      "educon: não foi possível processar a entrega de recuperação",
    );
  }
  return { ok: true, mode: "code" };
}

export async function confirmStudentRecovery(
  backend: RecoveryBackend,
  input: unknown,
) {
  const { identifier, code, password } = recoveryConfirmationInput(input);
  const student = await backend.findStudent(identifier);
  const session = student ? await backend.consumeCode(student, code) : null;
  if (!student || !session)
    throw new Error("Código inválido ou expirado. Solicite um novo código.");
  try {
    if (session.userId !== student.id)
      throw new Error("Código inválido ou expirado. Solicite um novo código.");
    await backend.changePassword(session.accessToken, password);
    try {
      await backend.finishRecovery(student, identifier);
    } catch {
      // A senha já foi alterada; não retornar erro que incentive reutilizar o código.
      console.error(
        "educon: senha redefinida, mas acompanhamento da recuperação indisponível",
      );
    }
    return { ok: true as const };
  } finally {
    try {
      await backend.signOut(session.accessToken);
    } catch {
      console.error(
        "educon: não foi possível encerrar a sessão de recuperação",
      );
    }
  }
}
