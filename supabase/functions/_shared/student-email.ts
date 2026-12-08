import type { EmailDelivery } from "../../../src/data/models.ts";

type MailConfig = { apiKey?: string; from?: string; portalUrl?: string };
type Student = { name: string; email: string; username: string };
type Message = { subject: string; text: string; html: string };
const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ]!,
  );

export function createStudentMailer(
  config: MailConfig,
  send: typeof fetch = fetch,
) {
  const configured = Boolean(config.apiKey?.trim() && config.from?.trim());
  let portalUrl = "";
  if (config.portalUrl) {
    try {
      const url = new URL(config.portalUrl);
      if (url.protocol === "https:" && !url.username && !url.password) {
        portalUrl = new URL("/login", url).href;
      }
    } catch {
      /* Um endereço inválido não deve entrar no e-mail. */
    }
  }
  const makeMessage = (subject: string, lines: string[]): Message => ({
    subject,
    text: lines.join("\n\n"),
    html: `<div lang="pt-BR" style="font-family:Arial,sans-serif;line-height:1.6;color:#1e293b"><h1 style="font-size:22px">EDUCON</h1>${lines.map((line) => `<p style="white-space:pre-wrap">${escapeHtml(line)}</p>`).join("")}</div>`,
  });
  async function deliver(
    student: Student,
    message: Message,
  ): Promise<EmailDelivery> {
    if (!student.email.trim()) return { status: "no_email" };
    if (!configured)
      return { status: "not_configured", recipient: student.email };
    try {
      const response = await send("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(10000),
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          from: config.from,
          to: [student.email],
          ...message,
        }),
      });
      const result: unknown = await response.json().catch(() => null);
      const accepted =
        response.ok &&
        result !== null &&
        typeof result === "object" &&
        "id" in result &&
        typeof result.id === "string" &&
        result.id.length > 0;
      return { status: accepted ? "sent" : "failed", recipient: student.email };
    } catch {
      // Não registra senha, código, destinatário nem resposta do provedor em logs.
      return { status: "failed", recipient: student.email };
    }
  }
  return {
    configured,
    sendCredentials(student: Student, temporaryPassword: string) {
      return deliver(
        student,
        makeMessage("Seu acesso ao Educon", [
          `Olá, ${student.name}!`,
          "Seu cadastro de aluno foi criado no Educon.",
          `Matrícula (usuário): ${student.username}\nSenha temporária: ${temporaryPassword}`,
          "Selecione o perfil Aluno na tela de login. No primeiro acesso, você deverá criar uma nova senha com pelo menos 10 caracteres, incluindo letras e números.",
          ...(portalUrl ? [`Acesse: ${portalUrl}`] : []),
          "Guarde seus dados de acesso e não compartilhe sua senha.",
        ]),
      );
    },
    sendRecoveryCode(student: Student, code: string) {
      return deliver(
        student,
        makeMessage("Código para recuperar seu acesso ao Educon", [
          `Olá, ${student.name}!`,
          `Matrícula: ${student.username}\nCódigo de recuperação: ${code}`,
          "Volte à tela de recuperação do Educon e informe esse código para definir uma nova senha. O código é de uso único e tem validade limitada.",
          "Se você não solicitou a recuperação, ignore esta mensagem. Sua senha atual continua válida até que uma nova senha seja confirmada com o código.",
        ]),
      );
    },
  };
}
